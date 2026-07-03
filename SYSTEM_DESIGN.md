# System Design Write-up

## 1. Double-Booking Prevention

The core guard is a **unique compound index on `Slot(doctor, startTime)`**. Every bookable time
unit for a doctor is a pre-materialized `Slot` document (generated from the doctor's working hours
and slot duration by an admin action). Because the index is enforced by MongoDB itself, it is
impossible for two `Slot` documents to exist for the same doctor at the same start time, even under
concurrent writers on different app server instances.

On top of that structural guarantee sits a **state machine** (`open → held → booked`) implemented
with atomic `findOneAndUpdate` calls that include the *current* status in their filter:

```js
Slot.findOneAndUpdate({ _id, status: "open" }, { status: "held", heldBy, holdExpiresAt })
```

MongoDB guarantees this find-and-modify is atomic at the document level, so if two patients hit the
booking endpoint for the same slot at the same instant, only one `findOneAndUpdate` can match
`status: "open"` — the second call returns `null` and the API responds `409 Conflict`, asking the
patient to pick another slot. This avoids relying on multi-document transactions (which add latency
and require a replica-set deployment) for the common case, while still being correct under race
conditions. The booking route performs hold → create Appointment → confirm in sequence, and rolls
back the Appointment if the confirm step fails (e.g., hold expired between requests).

## 2. Slot Hold Mechanism

Booking is a two-phase commit at the application level: **hold** then **confirm**. When a patient
selects a slot, it moves `open → held` with a 5-minute `holdExpiresAt` TTL and is stamped with
`heldBy`. This gives the patient a window to fill in the symptom form without losing the slot to
another patient, while still preventing indefinite holds from starving availability. `confirmSlot`
only succeeds if the slot is still `held` **by that same patient** and the TTL has not lapsed;
otherwise the patient must retry. A cron job (`reminderJob`, every 15 minutes by default) sweeps for
holds whose TTL has passed and releases them back to `open`, so abandoned bookings don't
permanently lock a slot. This mechanism is deliberately implemented as an explicit `Slot` collection
rather than an in-memory lock, so it works correctly across multiple backend instances/processes.

## 3. Doctor Leave Conflict Handling

When an admin marks a doctor on leave for a date (`POST /admin/doctors/:id/leave`):

1. The date is appended to `DoctorProfile.leaveDays` (also consulted by `generateSlotsForDoctor` so
   future slot generation skips leave days automatically).
2. All slots on that date still in `open`/`held` state are transitioned to `blocked` so no new
   bookings can land on them.
3. Slots already `booked` on that date are queried (with their `Appointment` populated) — these are
   the real conflicts. For each one, the appointment status is set to `cancelled` with
   `cancelledBy: "system"` and reason `"Doctor on leave"`, any Google Calendar events for both the
   patient and doctor are deleted, and a `doctor_leave_notice` email is queued to the patient.
4. The endpoint returns the list of affected appointment IDs so the admin gets immediate
   confirmation of blast radius, rather than silently applying the leave.

This keeps leave management a single explicit action with deterministic, auditable side effects
instead of ad-hoc slot deletion.

## 4. Notification Failure Handling

Every outbound email (booking confirmation, reminder, cancellation, leave notice, post-visit
summary, medication reminder) is written to an `EmailLog` document *before* the send is attempted,
with `status: pending`. The send attempt then updates the same document to `sent` or `failed` with
the captured error and an incremented `attempts` counter — nothing is fire-and-forget, so failures
are never silently lost.

A separate cron job (`emailRetryJob`, every 10 minutes by default) re-queries for `status: "failed"`
logs under `MAX_EMAIL_RETRIES` (default 5) and retries them via the same `attemptSend` path used for
the original send. Once a log exceeds the retry cap it is marked `abandoned` — it stops being
retried automatically but remains in the database for manual follow-up/audit, rather than
disappearing. Because logging happens independently of the calendar/LLM calls in the same request,
an email failure never blocks or rolls back the appointment itself; booking, symptom capture, and
clinical workflows all succeed even if SMTP is temporarily down.

## 5. Graceful Degradation

The same "log intent, attempt, record outcome, allow async retry/skip" pattern is applied to LLM
calls (pre-/post-visit summaries) and Google Calendar (event creation): failures are caught,
recorded on the relevant sub-document (`aiSummary.status`, `aiPatientSummary.status`) or simply
skipped (calendar, if the user hasn't linked their account), and surfaced in the UI as "unavailable"
rather than raising an error that would abort the booking or note-submission transaction.

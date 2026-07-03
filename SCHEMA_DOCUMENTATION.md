# Healthcare Appointment Manager — Schema Documentation

This document details the complete Mongoose schema design for the Healthcare Appointment & Follow-up Manager application.

---

## 1. Overview

The system uses **MongoDB** with **Mongoose ODM** to support:
- ✅ **Role-Based Authentication:** `patient`, `doctor`, `admin`
- ✅ **Doctor Profiles:** Specialization, working hours, slot duration, leave days
- ✅ **Appointment Slots:** Concurrency-safe slot state machine (open → held → booked)
- ✅ **Medical Data:** Pre-visit symptoms, LLM-generated summaries, post-visit notes, prescriptions
- ✅ **Notifications:** Email tracking & medication reminders

---

## 2. Core Schema Definitions

### 2.1 **User Schema** (`models/User.js`)

Represents authenticated users with role-based access control.

```javascript
{
  name: String (required, trimmed),
  email: String (required, unique, lowercase, trimmed),
  password: String (required, ≥6 chars, hashed with bcryptjs),
  role: String (enum: "patient" | "doctor" | "admin", required),
  phone: String (optional, trimmed),
  isActive: Boolean (default: true),
  
  // Google Calendar OAuth tokens (user-specific, enables personal calendar sync)
  googleTokens: {
    access_token: String,
    refresh_token: String,
    scope: String,
    token_type: String,
    expiry_date: Number
  },
  
  createdAt: Date (auto),
  updatedAt: Date (auto)
}
```

**Key Features:**
- Passwords hashed via bcryptjs (pre-save middleware)
- `toSafeObject()` method excludes sensitive fields from responses
- `comparePassword()` method for authentication
- Google OAuth tokens stored per-user for dual-calendar support (patients & doctors both sync)
- Unique email enforces single account per address

---

### 2.2 **DoctorProfile Schema** (`models/DoctorProfile.js`)

Extended profile for doctor users containing clinic-specific settings.

```javascript
{
  user: ObjectId (ref: "User", required, unique),  // links to doctor's User
  specialisation: String (required, trimmed),      // e.g. "Cardiology"
  slotDurationMinutes: Number (required, default: 30),
  
  // Working hours per weekday
  workingHours: [
    {
      day: Number (0–6, required),  // 0=Sunday, ..., 6=Saturday
      start: String (required),      // "HH:mm" format
      end: String (required)         // "HH:mm" format
    }
  ],
  
  leaveDays: [Date],  // calendar dates doctor is unavailable
  bio: String (default: ""),
  createdBy: ObjectId (ref: "User", admin who registered the doctor),
  
  createdAt: Date (auto),
  updatedAt: Date (auto)
}
```

**Indexes:**
- `{ specialisation: 1 }` — fast search by specialization

**Business Logic:**
- `slotDurationMinutes` determines how many appointment slots are generated
- `workingHours` defines clinic availability per day
- `leaveDays` blocks slot generation on those dates
- Only referenced by a single User (unique relationship)

---

### 2.3 **Slot Schema** (`models/Slot.js`)

Individual bookable time units for doctors. Implements concurrency-safe state machine.

```javascript
{
  doctor: ObjectId (ref: "DoctorProfile", required),
  startTime: Date (required),    // appointment start
  endTime: Date (required),      // calculated as startTime + slotDurationMinutes
  
  status: String (enum: "open" | "held" | "booked" | "blocked", default: "open"),
  
  heldBy: ObjectId (ref: "User", default: null),      // patient holding the slot
  holdExpiresAt: Date (default: null),                 // 5–10 min expiration
  
  appointment: ObjectId (ref: "Appointment", default: null),  // confirmed appointment
  blockedReason: String (default: null),              // e.g. "doctor_leave"
  
  createdAt: Date (auto),
  updatedAt: Date (auto)
}
```

**Indexes:**
- `{ doctor: 1, startTime: 1 }` (unique) — ensures no double-booking
- `{ doctor: 1, status: 1, startTime: 1 }` — efficient filtering by doctor & status

**State Machine (concurrency-safe via atomic updates):**
```
open ──→ held (patient reserves) ──→ booked (appointment created) ──→ completed
  ↓
blocked (doctor leave / manual block)
```

**Concurrency Safety:**
- Unique index on `(doctor, startTime)` prevents race conditions
- `slotService.js` uses `findOneAndUpdate()` with atomic transitions
- `holdExpiresAt` auto-expires holds if not converted to bookings

---

### 2.4 **Appointment Schema** (`models/Appointment.js`)

Links patients, doctors, and slots. Tracks appointment lifecycle.

```javascript
{
  patient: ObjectId (ref: "User", required),
  doctor: ObjectId (ref: "DoctorProfile", required),
  slot: ObjectId (ref: "Slot", required, unique),    // each slot has ≤1 appointment
  
  status: String (enum: "pending_symptoms" | "confirmed" | "cancelled" | "completed" | "no_show", 
                  default: "pending_symptoms"),
  
  // Pre-visit medical data
  symptomForm: ObjectId (ref: "SymptomForm", default: null),
  
  // Post-visit medical data
  visitNote: ObjectId (ref: "VisitNote", default: null),
  
  // Cancellation tracking
  cancellation: {
    cancelledBy: String (enum: "patient" | "doctor" | "admin" | "system", default: null),
    reason: String (default: null),
    cancelledAt: Date (default: null)
  },
  
  // Calendar integration
  calendarEvents: {
    patientEventId: String,   // patient's calendar event ID
    doctorEventId: String     // doctor's calendar event ID
  },
  
  // Notification flags
  reminders: {
    appointmentReminderSent: Boolean (default: false),
    medicationReminderJobsCreated: Boolean (default: false)
  },
  
  createdAt: Date (auto),
  updatedAt: Date (auto)
}
```

**Indexes:**
- `{ patient: 1, createdAt: -1 }` — fast lookup of patient's appointments
- `{ doctor: 1, createdAt: -1 }` — fast lookup of doctor's appointments

**Workflow:**
1. User books slot → slot status → "held"
2. Appointment created → status: "pending_symptoms"
3. Patient fills symptom form
4. Doctor reviews & appointment → status: "confirmed"
5. After visit → visitNote created → status: "completed"

---

### 2.5 **SymptomForm Schema** (`models/SymptomForm.js`)

Pre-visit patient self-assessment and LLM-generated urgency summary.

```javascript
{
  appointment: ObjectId (ref: "Appointment", required, unique),
  patient: ObjectId (ref: "User", required),
  
  // Patient input
  rawSymptoms: String (required),       // e.g. "fever, cough, sore throat"
  durationDays: Number,                 // how long symptoms present
  severity: String (enum: "mild" | "moderate" | "severe"),
  
  // LLM-generated pre-visit analysis
  aiSummary: {
    urgencyLevel: String (enum: "Low" | "Medium" | "High", default: null),
    chiefComplaint: String,              // concise summary
    suggestedQuestions: [String],        // conversation starters for doctor
    generatedAt: Date,
    status: String (enum: "pending" | "success" | "failed", default: "pending"),
    error: String                        // error message if LLM call failed
  },
  
  createdAt: Date (auto),
  updatedAt: Date (auto)
}
```

**One-to-One Relationship:**
- Each appointment has at most one symptom form
- Unique index enforces 1:1 cardinality

**LLM Integration:**
- `services/llmService.js` processes `rawSymptoms` → generates `aiSummary`
- Runs asynchronously after form submission
- Doctor sees summary before appointment time

---

### 2.6 **VisitNote Schema** (`models/VisitNote.js`)

Post-visit clinical documentation and patient-friendly LLM summary.

```javascript
{
  appointment: ObjectId (ref: "Appointment", required, unique),
  doctor: ObjectId (ref: "DoctorProfile", required),
  
  // Doctor's notes
  clinicalNotes: String (required),     // detailed clinical findings
  diagnosis: String,                     // diagnosis / impression
  
  // Prescription (array of medications)
  prescription: [
    {
      medicine: String (required),       // e.g. "Amoxicillin"
      dosage: String (required),         // e.g. "500mg"
      frequencyPerDay: Number (required),// e.g. 3 → every 8 hours
      durationDays: Number (required),   // treatment duration
      instructions: String               // e.g. "take after food"
    }
  ],
  
  followUpDate: Date,                    // next appointment date
  
  // LLM-generated patient-friendly summary
  aiPatientSummary: {
    summaryText: String,                 // "what happened during visit"
    medicationSchedule: String,          // "how to take medicines"
    followUpSteps: String,               // "next steps & when to return"
    generatedAt: Date,
    status: String (enum: "pending" | "success" | "failed", default: "pending"),
    error: String
  },
  
  createdAt: Date (auto),
  updatedAt: Date (auto)
}
```

**Prescription Structure:**
- Sub-documents (no `_id` to keep lean)
- `frequencyPerDay` calculated into medication reminder tasks
- Example: `frequencyPerDay: 3` → reminders at 8h intervals

**LLM Generation:**
- After visit note creation, `llmService.js` generates patient summary
- Summary includes medication instructions & follow-up guidance
- Patient receives via email

---

### 2.7 **EmailLog Schema** (`models/EmailLog.js`)

Tracks all email attempts with retry logic for failed sends.

```javascript
{
  to: String (required),                 // recipient email
  subject: String (required),
  template: String (required),           // e.g. "booking_confirmation", "reminder"
  payload: Mixed (default: {}),          // template variables
  
  relatedAppointment: ObjectId (ref: "Appointment", default: null),
  
  status: String (enum: "pending" | "sent" | "failed" | "abandoned", default: "pending"),
  attempts: Number (default: 0),         // retry count
  lastError: String,                     // last SMTP error
  lastAttemptAt: Date,
  sentAt: Date,                          // successful send timestamp
  
  createdAt: Date (auto),
  updatedAt: Date (auto)
}
```

**Indexes:**
- `{ status: 1, createdAt: 1 }` — efficient retry queue queries

**Retry Logic (background job):**
- `jobs/emailRetryJob.js` runs every 10 minutes (configurable via `EMAIL_RETRY_CRON`)
- Retries `pending` or `failed` emails up to `MAX_EMAIL_RETRIES` times
- Marks as `abandoned` if max retries exceeded

---

### 2.8 **MedicationReminder Schema** (`models/MedicationReminder.js`)

Scheduled reminders for patients to take medications post-visit.

```javascript
{
  appointment: ObjectId (ref: "Appointment", required),
  patient: ObjectId (ref: "User", required),
  
  medicine: String (required),           // medication name
  dosage: String (required),             // e.g. "500mg"
  instructions: String,                  // e.g. "after breakfast"
  
  scheduledFor: Date (required),         // when to send reminder
  status: String (enum: "scheduled" | "sent" | "failed" | "cancelled", 
                  default: "scheduled"),
  
  createdAt: Date (auto),
  updatedAt: Date (auto)
}
```

**Indexes:**
- `{ status: 1, scheduledFor: 1 }` — find reminders to send

**Generation:**
- Created by `jobs/reminderJob.js` based on visit note prescriptions
- For each medication with `frequencyPerDay: 3` and `durationDays: 7`, creates 21 reminders
- Scheduled at calculated intervals (e.g., 8 AM, 4 PM, 8 PM for 3x/day)

---

## 3. Relationships & Data Model

### Entity Relationship Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│ User (patient / doctor / admin)                            │
│ ├─ name, email, password, role, phone, isActive           │
│ └─ googleTokens {access_token, refresh_token, ...}        │
│                                                             │
└──────────────┬──────────────────────────────────────────────┘
               │
        ┌──────┴──────┐
        │ 1:1         │ 1:M (admin creates)
        ▼             ▼
    DoctorProfile  User (patient)
    ├─ specialisation
    ├─ slotDurationMinutes
    ├─ workingHours [{day, start, end}]
    ├─ leaveDays []
    └─ bio
        │
        │ 1:M
        ▼
       Slot
       ├─ startTime, endTime
       ├─ status (open/held/booked/blocked)
       ├─ heldBy, holdExpiresAt
       ├─ appointment
       └─ blockedReason
            │
            │ 1:1
            ▼
        Appointment
        ├─ patient, doctor, slot
        ├─ status (pending_symptoms/confirmed/completed/cancelled)
        ├─ symptomForm
        ├─ visitNote
        ├─ cancellation {cancelledBy, reason, cancelledAt}
        ├─ calendarEvents {patientEventId, doctorEventId}
        └─ reminders {appointmentReminderSent, medicationReminderJobsCreated}
            ├─ 1:1
            ├─ 1:1
            │
            ├──────────────────┬──────────────────┐
            │                  │                  │
            ▼                  ▼                  ▼
        SymptomForm        VisitNote       MedicationReminder
        ├─ rawSymptoms     ├─ clinicalNotes    ├─ medicine, dosage
        ├─ severity        ├─ diagnosis        ├─ instructions
        └─ aiSummary {     ├─ prescription []  ├─ scheduledFor
           urgencyLevel,   │  ├─ medicine      └─ status
           chiefComplaint, │  ├─ dosage
           suggested...}   │  ├─ frequencyPerDay
                           │  └─ durationDays
                           └─ aiPatientSummary {
                              summaryText,
                              medicationSchedule,
                              followUpSteps}

EmailLog (for all notifications)
├─ to, subject, template
├─ relatedAppointment (optional)
├─ status (pending/sent/failed/abandoned)
├─ attempts, lastError
└─ sentAt
```

### Cardinalities

| Relationship | Type | Notes |
|---|---|---|
| User ↔ DoctorProfile | 1:1 | One user per doctor; one doctor per user |
| DoctorProfile → Slot | 1:M | One doctor has many slots |
| Slot ↔ Appointment | 1:1 | Each slot confirms ≤1 appointment (unique index) |
| Appointment ↔ SymptomForm | 1:1 | Optional; unique when exists |
| Appointment ↔ VisitNote | 1:1 | Optional; unique when exists |
| VisitNote → MedicationReminder | 1:M | One visit note → many reminder tasks |
| Appointment → EmailLog | 1:M | Booking conf, reminder, cancellation emails |

---

## 4. Indexes & Performance

| Collection | Index | Purpose |
|---|---|---|
| **User** | `email` (unique) | Auth lookups |
| **DoctorProfile** | `{ specialisation: 1 }` | Search by specialty |
| **Slot** | `{ doctor: 1, startTime: 1 }` (unique) | Prevent double-booking |
| **Slot** | `{ doctor: 1, status: 1, startTime: 1 }` | Find available/held slots |
| **Appointment** | `{ patient: 1, createdAt: -1 }` | Patient's appointments |
| **Appointment** | `{ doctor: 1, createdAt: -1 }` | Doctor's appointments |
| **EmailLog** | `{ status: 1, createdAt: 1 }` | Retry queue |
| **MedicationReminder** | `{ status: 1, scheduledFor: 1 }` | Scheduled reminders |

---

## 5. Validation Rules

### User
- Email must be unique and lowercase
- Password ≥ 6 characters (hashed pre-save)
- Role must be one of: `patient`, `doctor`, `admin`

### DoctorProfile
- User reference must exist and be unique
- `slotDurationMinutes` typically 15, 30, or 60
- `workingHours.day` must be 0–6
- `workingHours.start` and `end` must be valid "HH:mm" times

### Slot
- `startTime` must be before `endTime`
- `doctor` must reference valid DoctorProfile
- Status must be one of: `open`, `held`, `booked`, `blocked`
- Unique constraint on `(doctor, startTime)`

### Appointment
- `patient`, `doctor`, `slot` must reference valid documents
- Status must be one of: `pending_symptoms`, `confirmed`, `cancelled`, `completed`, `no_show`

### SymptomForm & VisitNote
- Unique on `appointment` field

### EmailLog & MedicationReminder
- Status enums strictly enforced

---

## 6. Concurrency & Atomicity

### Slot State Machine (Double-Booking Prevention)

The slot model uses MongoDB's atomic `findOneAndUpdate` to prevent race conditions:

```javascript
// Patient A and B both try to book the same slot simultaneously:
// Only one succeeds; the other gets a "slot not available" error.

db.slots.findOneAndUpdate(
  { _id: slotId, status: "open" },  // condition: must be "open"
  { $set: { status: "held", heldBy: patientId, holdExpiresAt: now + 10min } },
  { new: true }  // return updated document
);
```

This ensures **atomicity** and **isolation** at the database level.

### Hold Expiration

- When a patient holds a slot for 5–10 minutes, the `slotService.js` periodically checks `holdExpiresAt`
- If expired without booking, slot reverts to "open"
- Configurable via background jobs

---

## 7. Background Jobs

### Reminder Job (`jobs/reminderJob.js`)

Runs every 15 minutes (configurable: `REMINDER_CRON=*/15 * * * *`):
1. Finds appointments 24 hours away → creates email reminder
2. Finds VisitNotes with pending prescriptions → creates MedicationReminder tasks
3. Sends scheduled medication reminders via email

### Email Retry Job (`jobs/emailRetryJob.js`)

Runs every 10 minutes (configurable: `EMAIL_RETRY_CRON=*/10 * * * *`):
1. Finds EmailLog entries with `status: "pending"` or `"failed"`
2. Retries up to `MAX_EMAIL_RETRIES` times
3. Marks as `sent` on success, `abandoned` after max retries

---

## 8. Security Considerations

✅ **Password Hashing:** bcryptjs (10 salt rounds)
✅ **JWT Tokens:** Signed with `JWT_SECRET`, expire after `JWT_EXPIRES_IN`
✅ **Role-Based Access:** Middleware validates user role before API access
✅ **Unique Email:** Enforces single account per address
✅ **Google OAuth:** Tokens stored per-user; refresh tokens kept secure
✅ **Sensitive Fields:** `password` and `googleTokens` excluded from API responses via `toSafeObject()`

---

## 9. Example Workflows

### Booking an Appointment

1. **Patient views available slots**
   - Frontend fetches: GET `/api/doctor/:doctorId/available-slots`
   - Returns slots with `status: "open"`

2. **Patient holds a slot**
   - POST `/api/appointments/hold-slot` → creates slot with `status: "held"`, `heldBy: patientId`, `holdExpiresAt: now+10min`
   - Frontend shows 10-minute countdown

3. **Patient confirms (creates appointment)**
   - POST `/api/appointments/book` → finds held slot, creates Appointment with `status: "pending_symptoms"`
   - Changes slot status to `booked`
   - Sends booking confirmation email

4. **Patient fills symptom form**
   - POST `/api/appointments/:appointmentId/symptom-form` → creates SymptomForm
   - Triggers async LLM call → generates `aiSummary`

5. **Doctor reviews & confirms**
   - Doctor views appointment + symptom summary
   - PATCH `/api/appointments/:appointmentId/confirm` → updates `status: "confirmed"`
   - Sends confirmation to patient

6. **Appointment occurs**
   - After visit, doctor creates VisitNote
   - POST `/api/appointments/:appointmentId/visit-note` → creates VisitNote with prescriptions
   - Triggers async LLM call → generates patient summary
   - Creates MedicationReminder tasks for each prescription

7. **Background jobs**
   - Reminder job sends medication reminders every 8 hours (example)
   - Email retry job ensures all emails eventually deliver

---

## 10. Database Seeding

The `utils/seed.js` script creates:
- 1 Admin user
- 2 Doctor users with DoctorProfiles & working hours
- 2 Patient users
- 30+ Slot records for each doctor (1 week ahead)
- 1 Sample Appointment + SymptomForm for testing

Run: `npm run seed` (backend)

---

## 11. Summary

This schema design provides:
- ✅ **RBAC** with clear role separation
- ✅ **Concurrency-safe** slot booking (unique index + atomic updates)
- ✅ **Full appointment lifecycle** from booking → completion
- ✅ **Medical data** separation (pre-visit symptoms, post-visit notes, prescriptions)
- ✅ **LLM integration** for pre-visit urgency & post-visit summaries
- ✅ **Email & SMS notifications** with retry logic
- ✅ **Google Calendar sync** per user
- ✅ **Flexible SMTP** integration (SendGrid, Mailgun, Gmail, etc.)
- ✅ **Background job scheduling** via node-cron

This structure scales well and maintains data integrity through indexing, atomic operations, and careful relationship design.

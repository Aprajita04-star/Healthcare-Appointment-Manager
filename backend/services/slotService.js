const Slot = require("../models/Slot");

const HOLD_TTL_MS = 5 * 60 * 1000; // 5 minutes to complete symptom form + confirm

/**
 * Generates open Slot documents for a doctor between two dates based on their
 * working hours and slot duration. Skips dates that fall on the doctor's
 * leaveDays. Uses insertMany with ordered:false so pre-existing slots
 * (unique index violation) are silently skipped rather than throwing.
 */
async function generateSlotsForDoctor(doctorProfile, fromDate, toDate) {
  const { workingHours, slotDurationMinutes, leaveDays = [], _id: doctorId } = doctorProfile;
  const leaveSet = new Set(leaveDays.map((d) => new Date(d).toDateString()));

  const slotsToInsert = [];
  const cursor = new Date(fromDate);
  cursor.setHours(0, 0, 0, 0);
  const end = new Date(toDate);

  while (cursor <= end) {
    if (!leaveSet.has(cursor.toDateString())) {
      const dayOfWeek = cursor.getDay();
      const hoursForDay = workingHours.filter((wh) => wh.day === dayOfWeek);

      for (const wh of hoursForDay) {
        const [startH, startM] = wh.start.split(":").map(Number);
        const [endH, endM] = wh.end.split(":").map(Number);

        let slotStart = new Date(cursor);
        slotStart.setHours(startH, startM, 0, 0);
        const dayEnd = new Date(cursor);
        dayEnd.setHours(endH, endM, 0, 0);

        while (slotStart < dayEnd) {
          const slotEnd = new Date(slotStart.getTime() + slotDurationMinutes * 60000);
          if (slotEnd > dayEnd) break;
          slotsToInsert.push({
            doctor: doctorId,
            startTime: new Date(slotStart),
            endTime: slotEnd,
            status: "open",
          });
          slotStart = slotEnd;
        }
      }
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  if (slotsToInsert.length === 0) return { inserted: 0 };

  try {
    const result = await Slot.insertMany(slotsToInsert, { ordered: false });
    return { inserted: result.length };
  } catch (err) {
    // Duplicate key errors for slots that already exist are expected/safe.
    const inserted = err.result?.result?.nInserted ?? 0;
    return { inserted };
  }
}

/**
 * Atomically transitions a slot open -> held for a given patient.
 * Returns null if the slot is not open (already held/booked by someone else)
 * -- this is the core double-booking guard for the "hold" step.
 */
async function holdSlot(slotId, patientId) {
  const holdExpiresAt = new Date(Date.now() + HOLD_TTL_MS);
  const slot = await Slot.findOneAndUpdate(
    { _id: slotId, status: "open" },
    { status: "held", heldBy: patientId, holdExpiresAt },
    { new: true }
  );
  return slot; // null => race lost, someone else has it
}

/**
 * Atomically confirms a held slot into "booked" state, only succeeding if
 * the same patient still holds it and the hold has not expired.
 */
async function confirmSlot(slotId, patientId, appointmentId) {
  const slot = await Slot.findOneAndUpdate(
    { _id: slotId, status: "held", heldBy: patientId, holdExpiresAt: { $gt: new Date() } },
    { status: "booked", appointment: appointmentId, holdExpiresAt: null },
    { new: true }
  );
  return slot; // null => hold expired or was never held by this patient
}

/** Releases a hold back to open (used on symptom-form abandon or explicit cancel). */
async function releaseSlot(slotId, patientId) {
  return Slot.findOneAndUpdate(
    { _id: slotId, status: "held", heldBy: patientId },
    { status: "open", heldBy: null, holdExpiresAt: null }
  );
}

/** Frees a booked slot, e.g. on appointment cancellation. */
async function freeBookedSlot(slotId) {
  return Slot.findOneAndUpdate(
    { _id: slotId, status: "booked" },
    { status: "open", heldBy: null, holdExpiresAt: null, appointment: null }
  );
}

/** Cron-friendly cleanup: releases any holds whose TTL has passed. */
async function releaseExpiredHolds() {
  const result = await Slot.updateMany(
    { status: "held", holdExpiresAt: { $lte: new Date() } },
    { status: "open", heldBy: null, holdExpiresAt: null }
  );
  return result.modifiedCount;
}

/** Marks all future slots on a leave date as blocked, returning affected booked slots. */
async function blockSlotsForLeave(doctorId, leaveDate) {
  const dayStart = new Date(leaveDate);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(leaveDate);
  dayEnd.setHours(23, 59, 59, 999);

  const affected = await Slot.find({
    doctor: doctorId,
    startTime: { $gte: dayStart, $lte: dayEnd },
    status: "booked",
  }).populate("appointment");

  await Slot.updateMany(
    { doctor: doctorId, startTime: { $gte: dayStart, $lte: dayEnd }, status: { $in: ["open", "held"] } },
    { status: "blocked", blockedReason: "doctor_leave", heldBy: null, holdExpiresAt: null }
  );

  return affected; // still "booked" - caller must cancel these appointments explicitly
}

module.exports = {
  generateSlotsForDoctor,
  holdSlot,
  confirmSlot,
  releaseSlot,
  freeBookedSlot,
  releaseExpiredHolds,
  blockSlotsForLeave,
};

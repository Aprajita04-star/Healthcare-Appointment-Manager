const cron = require("node-cron");
const Appointment = require("../models/Appointment");
const MedicationReminder = require("../models/MedicationReminder");
const emailService = require("../services/emailService");
const slotService = require("../services/slotService");

/** Sends a reminder email ~24h before an upcoming confirmed appointment. */
async function sendAppointmentReminders() {
  const windowStart = new Date(Date.now() + 23 * 3600 * 1000);
  const windowEnd = new Date(Date.now() + 25 * 3600 * 1000);

  const appointments = await Appointment.find({ status: "confirmed", "reminders.appointmentReminderSent": false })
    .populate("patient", "name email")
    .populate({ path: "doctor", populate: { path: "user", select: "name email" } })
    .populate("slot");

  for (const appt of appointments) {
    if (!appt.slot || appt.slot.startTime < windowStart || appt.slot.startTime > windowEnd) continue;
    try {
      await emailService.sendEmail(
        appt.patient.email,
        "appointment_reminder",
        {
          name: appt.patient.name,
          doctorName: appt.doctor.user.name,
          startTime: appt.slot.startTime.toLocaleString(),
        },
        appt._id
      );
      appt.reminders.appointmentReminderSent = true;
      await appt.save();
    } catch (err) {
      console.error("[reminderJob] failed to send appointment reminder:", err.message);
    }
  }
}

/** Sends any medication reminders whose scheduled time has arrived. */
async function sendMedicationReminders() {
  const due = await MedicationReminder.find({ status: "scheduled", scheduledFor: { $lte: new Date() } }).populate(
    "patient",
    "name email"
  );

  for (const reminder of due) {
    try {
      await emailService.sendEmail(
        reminder.patient.email,
        "medication_reminder",
        {
          name: reminder.patient.name,
          medicine: reminder.medicine,
          dosage: reminder.dosage,
          instructions: reminder.instructions,
        },
        reminder.appointment
      );
      reminder.status = "sent";
    } catch (err) {
      reminder.status = "failed";
      console.error("[reminderJob] failed to send medication reminder:", err.message);
    }
    await reminder.save();
  }
}

function start() {
  const schedule = process.env.REMINDER_CRON || "*/15 * * * *";
  cron.schedule(schedule, async () => {
    await slotService.releaseExpiredHolds();
    await sendAppointmentReminders();
    await sendMedicationReminders();
  });
  console.log(`[reminderJob] scheduled with cron "${schedule}"`);
}

module.exports = { start, sendAppointmentReminders, sendMedicationReminders };

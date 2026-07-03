const express = require("express");
const DoctorProfile = require("../models/DoctorProfile");
const Appointment = require("../models/Appointment");
const VisitNote = require("../models/VisitNote");
const MedicationReminder = require("../models/MedicationReminder");
const { protect, requireRole } = require("../middleware/auth");
const llmService = require("../services/llmService");
const emailService = require("../services/emailService");

const router = express.Router();
router.use(protect, requireRole("doctor"));

async function getOwnProfile(userId) {
  return DoctorProfile.findOne({ user: userId });
}

router.get("/profile", async (req, res) => {
  const profile = await getOwnProfile(req.user._id);
  if (!profile) return res.status(404).json({ message: "Doctor profile not found" });
  res.json({ profile });
});

router.get("/appointments", async (req, res) => {
  const profile = await getOwnProfile(req.user._id);
  if (!profile) return res.status(404).json({ message: "Doctor profile not found" });

  const appointments = await Appointment.find({ doctor: profile._id })
    .populate("patient", "name email")
    .populate("slot")
    .populate("symptomForm")
    .populate("visitNote")
    .sort({ createdAt: -1 });
  res.json({ appointments });
});

// Doctor submits clinical notes + prescription after a visit
router.post("/appointments/:id/notes", async (req, res) => {
  const { clinicalNotes, diagnosis, prescription, followUpDate } = req.body;
  if (!clinicalNotes) return res.status(400).json({ message: "clinicalNotes is required" });

  const profile = await getOwnProfile(req.user._id);
  const appointment = await Appointment.findOne({ _id: req.params.id, doctor: profile._id }).populate(
    "patient",
    "name email"
  );
  if (!appointment) return res.status(404).json({ message: "Appointment not found" });

  const visitNote = await VisitNote.create({
    appointment: appointment._id,
    doctor: profile._id,
    clinicalNotes,
    diagnosis,
    prescription: prescription || [],
    followUpDate,
  });

  const summary = await llmService.generatePostVisitSummary(clinicalNotes, prescription || []);
  visitNote.aiPatientSummary = {
    summaryText: summary.summaryText,
    medicationSchedule: summary.medicationSchedule,
    followUpSteps: summary.followUpSteps,
    generatedAt: summary.status === "success" ? new Date() : null,
    status: summary.status,
    error: summary.error,
  };
  await visitNote.save();

  appointment.visitNote = visitNote._id;
  appointment.status = "completed";
  await appointment.save();

  // Schedule medication reminders based on prescription frequency
  const reminderDocs = [];
  for (const item of prescription || []) {
    const intervalHours = Math.max(1, Math.floor(24 / (item.frequencyPerDay || 1)));
    for (let day = 0; day < item.durationDays; day++) {
      for (let dose = 0; dose < item.frequencyPerDay; dose++) {
        const scheduledFor = new Date();
        scheduledFor.setDate(scheduledFor.getDate() + day);
        scheduledFor.setHours(8 + dose * intervalHours, 0, 0, 0); // starting 8am, spaced by interval
        reminderDocs.push({
          appointment: appointment._id,
          patient: appointment.patient._id,
          medicine: item.medicine,
          dosage: item.dosage,
          instructions: item.instructions,
          scheduledFor,
        });
      }
    }
  }
  if (reminderDocs.length) {
    await MedicationReminder.insertMany(reminderDocs);
    appointment.reminders.medicationReminderJobsCreated = true;
    await appointment.save();
  }

  // Email the patient-friendly summary right away (also visible in-app)
  if (visitNote.aiPatientSummary.status === "success") {
    await emailService.sendEmail(
      appointment.patient.email,
      "post_visit_summary",
      {
        name: appointment.patient.name,
        summaryText: visitNote.aiPatientSummary.summaryText,
        medicationSchedule: visitNote.aiPatientSummary.medicationSchedule,
        followUpSteps: visitNote.aiPatientSummary.followUpSteps,
      },
      appointment._id
    );
  }

  res.status(201).json({ visitNote, appointment });
});

module.exports = router;

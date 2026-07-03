const express = require("express");
const Appointment = require("../models/Appointment");
const SymptomForm = require("../models/SymptomForm");
const DoctorProfile = require("../models/DoctorProfile");
const Slot = require("../models/Slot");
const { protect, requireRole } = require("../middleware/auth");
const slotService = require("../services/slotService");
const llmService = require("../services/llmService");
const emailService = require("../services/emailService");
const calendarService = require("../services/calendarService");

const router = express.Router();
router.use(protect);

/**
 * Book an appointment.
 * Concurrency safety: holdSlot() and confirmSlot() are both atomic
 * findOneAndUpdate calls filtered by current status, so if two patients hit
 * this route for the same slot at the same instant, only one holdSlot()
 * call can succeed (the unique index + status filter guarantees this at the
 * DB layer, not in application memory).
 */
router.post("/", requireRole("patient"), async (req, res) => {
  const { slotId, rawSymptoms, durationDays, severity } = req.body;
  if (!slotId || !rawSymptoms) {
    return res.status(400).json({ message: "slotId and rawSymptoms are required" });
  }

  const slotDoc = await Slot.findById(slotId);
  if (!slotDoc) return res.status(404).json({ message: "Slot not found" });

  const held = await slotService.holdSlot(slotId, req.user._id);
  if (!held) return res.status(409).json({ message: "Slot is no longer available. Please pick another." });

  const appointment = await Appointment.create({
    patient: req.user._id,
    doctor: held.doctor,
    slot: held._id,
    status: "pending_symptoms",
  });

  const confirmed = await slotService.confirmSlot(slotId, req.user._id, appointment._id);
  if (!confirmed) {
    await Appointment.findByIdAndDelete(appointment._id);
    return res.status(409).json({ message: "Slot hold expired, please try again." });
  }

  const symptomForm = await SymptomForm.create({
    appointment: appointment._id,
    patient: req.user._id,
    rawSymptoms,
    durationDays,
    severity,
  });

  appointment.symptomForm = symptomForm._id;
  appointment.status = "confirmed";
  await appointment.save();

  const summary = await llmService.generatePreVisitSummary(rawSymptoms);
  symptomForm.aiSummary = {
    urgencyLevel: summary.urgencyLevel,
    chiefComplaint: summary.chiefComplaint,
    suggestedQuestions: summary.suggestedQuestions,
    generatedAt: summary.status === "success" ? new Date() : null,
    status: summary.status,
    error: summary.error,
  };
  await symptomForm.save();

  const doctorProfile = await DoctorProfile.findById(held.doctor).populate("user", "name email");
  const patientUser = req.user;

  // Email confirmations (each attempt logged; failures retried by cron job)
  await emailService.sendEmail(
    patientUser.email,
    "booking_confirmation",
    { name: patientUser.name, doctorName: doctorProfile.user.name, startTime: slotDoc.startTime.toLocaleString() },
    appointment._id
  );
  await emailService.sendEmail(
    doctorProfile.user.email,
    "booking_confirmation",
    { name: doctorProfile.user.name, doctorName: doctorProfile.user.name, startTime: slotDoc.startTime.toLocaleString() },
    appointment._id
  );

  // Google Calendar events (gracefully skipped if either party hasn't linked Google)
  try {
    const patientEventId = await calendarService.createEvent(patientUser._id, {
      summary: `Appointment with Dr. ${doctorProfile.user.name}`,
      description: `Symptoms: ${rawSymptoms}`,
      startTime: slotDoc.startTime.toISOString(),
      endTime: slotDoc.endTime.toISOString(),
      attendees: [{ email: doctorProfile.user.email }],
    });
    const doctorEventId = await calendarService.createEvent(doctorProfile.user._id, {
      summary: `Appointment with ${patientUser.name}`,
      description: `Symptoms: ${rawSymptoms}`,
      startTime: slotDoc.startTime.toISOString(),
      endTime: slotDoc.endTime.toISOString(),
      attendees: [{ email: patientUser.email }],
    });
    appointment.calendarEvents = { patientEventId, doctorEventId };
    await appointment.save();
  } catch (err) {
    console.warn("[calendar] event creation failed:", err.message);
  }

  res.status(201).json({ appointment, symptomForm });
});

router.post("/:id/reschedule", async (req, res) => {
  const { newSlotId } = req.body;
  if (!newSlotId) return res.status(400).json({ message: "newSlotId is required" });

  const appointment = await Appointment.findById(req.params.id)
    .populate("slot")
    .populate("patient", "name email")
    .populate({ path: "doctor", populate: { path: "user", select: "name email" } });
  if (!appointment) return res.status(404).json({ message: "Appointment not found" });
  if (!["confirmed", "pending_symptoms"].includes(appointment.status)) {
    return res.status(409).json({ message: "Only active appointments can be rescheduled" });
  }

  const isOwnerPatient = req.user.role === "patient" && String(appointment.patient._id) === String(req.user._id);
  const isAssignedDoctor =
    req.user.role === "doctor" && String(appointment.doctor.user._id) === String(req.user._id);
  const isAdmin = req.user.role === "admin";
  if (!isOwnerPatient && !isAssignedDoctor && !isAdmin) return res.status(403).json({ message: "Forbidden" });

  const targetSlot = await Slot.findById(newSlotId);
  if (!targetSlot) return res.status(404).json({ message: "New slot not found" });
  if (String(targetSlot.doctor) !== String(appointment.doctor._id)) {
    return res.status(400).json({ message: "New slot must belong to the same doctor" });
  }

  const held = await slotService.holdSlot(newSlotId, appointment.patient._id);
  if (!held) return res.status(409).json({ message: "New slot is no longer available. Please pick another." });

  const confirmed = await slotService.confirmSlot(newSlotId, appointment.patient._id, appointment._id);
  if (!confirmed) {
    return res.status(409).json({ message: "New slot hold expired, please try again." });
  }

  const oldSlot = appointment.slot;
  appointment.slot = confirmed._id;
  appointment.reminders.appointmentReminderSent = false;
  await appointment.save();
  await slotService.freeBookedSlot(oldSlot._id);

  try {
    if (appointment.calendarEvents?.patientEventId) {
      await calendarService.updateEvent(appointment.patient._id, appointment.calendarEvents.patientEventId, {
        summary: `Appointment with Dr. ${appointment.doctor.user.name}`,
        description: "Rescheduled appointment",
        startTime: confirmed.startTime.toISOString(),
        endTime: confirmed.endTime.toISOString(),
      });
    }
    if (appointment.calendarEvents?.doctorEventId) {
      await calendarService.updateEvent(appointment.doctor.user._id, appointment.calendarEvents.doctorEventId, {
        summary: `Appointment with ${appointment.patient.name}`,
        description: "Rescheduled appointment",
        startTime: confirmed.startTime.toISOString(),
        endTime: confirmed.endTime.toISOString(),
      });
    }
  } catch (err) {
    console.warn("[calendar] event update failed:", err.message);
  }

  await emailService.sendEmail(
    appointment.patient.email,
    "appointment_rescheduled",
    {
      name: appointment.patient.name,
      doctorName: appointment.doctor.user.name,
      oldStartTime: oldSlot.startTime.toLocaleString(),
      newStartTime: confirmed.startTime.toLocaleString(),
    },
    appointment._id
  );
  await emailService.sendEmail(
    appointment.doctor.user.email,
    "appointment_rescheduled",
    {
      name: appointment.doctor.user.name,
      withName: appointment.patient.name,
      oldStartTime: oldSlot.startTime.toLocaleString(),
      newStartTime: confirmed.startTime.toLocaleString(),
    },
    appointment._id
  );

  res.json({ appointment });
});

router.post("/:id/cancel", async (req, res) => {
  const appointment = await Appointment.findById(req.params.id)
    .populate("slot")
    .populate("patient", "name email")
    .populate({ path: "doctor", populate: { path: "user", select: "name email" } });
  if (!appointment) return res.status(404).json({ message: "Appointment not found" });

  const isOwnerPatient = req.user.role === "patient" && String(appointment.patient._id) === String(req.user._id);
  const isAssignedDoctor =
    req.user.role === "doctor" && String(appointment.doctor.user._id) === String(req.user._id);
  const isAdmin = req.user.role === "admin";
  if (!isOwnerPatient && !isAssignedDoctor && !isAdmin) return res.status(403).json({ message: "Forbidden" });

  appointment.status = "cancelled";
  appointment.cancellation = {
    cancelledBy: req.user.role,
    reason: req.body.reason || "Not specified",
    cancelledAt: new Date(),
  };
  await appointment.save();
  await slotService.freeBookedSlot(appointment.slot._id);

  if (appointment.calendarEvents?.patientEventId) {
    await calendarService.deleteEvent(appointment.patient._id, appointment.calendarEvents.patientEventId);
  }
  if (appointment.calendarEvents?.doctorEventId) {
    await calendarService.deleteEvent(appointment.doctor.user._id, appointment.calendarEvents.doctorEventId);
  }

  await emailService.sendEmail(
    appointment.patient.email,
    "appointment_cancelled",
    {
      name: appointment.patient.name,
      doctorName: appointment.doctor.user.name,
      startTime: appointment.slot.startTime.toLocaleString(),
      reason: appointment.cancellation.reason,
    },
    appointment._id
  );
  await emailService.sendEmail(
    appointment.doctor.user.email,
    "appointment_cancelled",
    {
      name: appointment.doctor.user.name,
      withName: appointment.patient.name,
      startTime: appointment.slot.startTime.toLocaleString(),
      reason: appointment.cancellation.reason,
    },
    appointment._id
  );

  res.json({ appointment });
});

router.get("/:id", async (req, res) => {
  const appointment = await Appointment.findById(req.params.id)
    .populate("patient", "name email")
    .populate({ path: "doctor", populate: { path: "user", select: "name email" } })
    .populate("slot")
    .populate("symptomForm")
    .populate("visitNote");
  if (!appointment) return res.status(404).json({ message: "Appointment not found" });
  res.json({ appointment });
});

module.exports = router;

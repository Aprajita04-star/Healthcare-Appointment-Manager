const express = require("express");
const User = require("../models/User");
const DoctorProfile = require("../models/DoctorProfile");
const Appointment = require("../models/Appointment");
const { protect, requireRole } = require("../middleware/auth");
const slotService = require("../services/slotService");
const emailService = require("../services/emailService");
const calendarService = require("../services/calendarService");

const router = express.Router();
router.use(protect, requireRole("admin"));

// Create a doctor (user account + profile) in one step
router.post("/doctors", async (req, res) => {
  const { name, email, password, phone, specialisation, slotDurationMinutes, workingHours } = req.body;
  if (!name || !email || !password || !specialisation) {
    return res.status(400).json({ message: "name, email, password, specialisation are required" });
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) return res.status(409).json({ message: "Email already registered" });

  const user = await User.create({ name, email, password, phone, role: "doctor" });
  const profile = await DoctorProfile.create({
    user: user._id,
    specialisation,
    slotDurationMinutes: slotDurationMinutes || 30,
    workingHours: workingHours || [],
    createdBy: req.user._id,
  });

  res.status(201).json({ user: user.toSafeObject(), profile });
});

router.get("/doctors", async (req, res) => {
  const profiles = await DoctorProfile.find().populate("user", "name email phone isActive");
  res.json({ doctors: profiles });
});

router.put("/doctors/:id", async (req, res) => {
  const { specialisation, slotDurationMinutes, workingHours, bio } = req.body;
  const profile = await DoctorProfile.findByIdAndUpdate(
    req.params.id,
    { specialisation, slotDurationMinutes, workingHours, bio },
    { new: true, runValidators: true }
  );
  if (!profile) return res.status(404).json({ message: "Doctor profile not found" });
  res.json({ profile });
});

// Generate bookable slots for a doctor for a date range (based on working hours)
router.post("/doctors/:id/generate-slots", async (req, res) => {
  const { fromDate, toDate } = req.body;
  const profile = await DoctorProfile.findById(req.params.id);
  if (!profile) return res.status(404).json({ message: "Doctor profile not found" });

  const result = await slotService.generateSlotsForDoctor(
    profile,
    fromDate ? new Date(fromDate) : new Date(),
    toDate ? new Date(toDate) : new Date(Date.now() + 14 * 24 * 3600 * 1000)
  );
  res.json(result);
});

// Mark a doctor on leave for a date; notify + cancel affected patients
router.post("/doctors/:id/leave", async (req, res) => {
  const { date } = req.body;
  if (!date) return res.status(400).json({ message: "date is required" });

  const profile = await DoctorProfile.findById(req.params.id).populate("user", "name email");
  if (!profile) return res.status(404).json({ message: "Doctor profile not found" });

  profile.leaveDays.push(new Date(date));
  await profile.save();

  const affectedSlots = await slotService.blockSlotsForLeave(profile._id, new Date(date));

  const notified = [];
  for (const slot of affectedSlots) {
    const appointment = await Appointment.findById(slot.appointment).populate("patient", "name email");
    if (!appointment || appointment.status === "cancelled") continue;

    appointment.status = "cancelled";
    appointment.cancellation = {
      cancelledBy: "system",
      reason: "Doctor on leave",
      cancelledAt: new Date(),
    };
    await appointment.save();

    if (appointment.calendarEvents?.patientEventId) {
      await calendarService.deleteEvent(appointment.patient._id, appointment.calendarEvents.patientEventId);
    }
    if (appointment.calendarEvents?.doctorEventId) {
      await calendarService.deleteEvent(profile.user._id, appointment.calendarEvents.doctorEventId);
    }

    await emailService.sendEmail(
      appointment.patient.email,
      "doctor_leave_notice",
      { name: appointment.patient.name, doctorName: profile.user.name, startTime: slot.startTime.toLocaleString() },
      appointment._id
    );
    notified.push(appointment._id);
  }

  res.json({ leaveDate: date, affectedAppointments: notified });
});

router.get("/appointments", async (req, res) => {
  const appointments = await Appointment.find()
    .populate("patient", "name email")
    .populate({ path: "doctor", populate: { path: "user", select: "name email" } })
    .populate("slot")
    .sort({ createdAt: -1 });
  res.json({ appointments });
});

module.exports = router;

const express = require("express");
const DoctorProfile = require("../models/DoctorProfile");
const Slot = require("../models/Slot");
const Appointment = require("../models/Appointment");
const { protect, requireRole } = require("../middleware/auth");

const router = express.Router();
router.use(protect, requireRole("patient"));

// Search doctors by specialisation (partial, case-insensitive)
router.get("/doctors", async (req, res) => {
  const { specialisation } = req.query;
  const filter = specialisation ? { specialisation: new RegExp(specialisation, "i") } : {};
  const doctors = await DoctorProfile.find(filter).populate("user", "name email");
  res.json({ doctors });
});

// Open slots for a doctor, optionally within a date range
router.get("/doctors/:id/slots", async (req, res) => {
  const { from, to } = req.query;
  const filter = {
    doctor: req.params.id,
    status: "open",
    startTime: {
      $gte: from ? new Date(from) : new Date(),
      $lte: to ? new Date(to) : new Date(Date.now() + 14 * 24 * 3600 * 1000),
    },
  };
  const slots = await Slot.find(filter).sort({ startTime: 1 });
  res.json({ slots });
});

router.get("/appointments", async (req, res) => {
  const appointments = await Appointment.find({ patient: req.user._id })
    .populate({ path: "doctor", populate: { path: "user", select: "name email" } })
    .populate("slot")
    .populate("symptomForm")
    .populate("visitNote")
    .sort({ createdAt: -1 });
  res.json({ appointments });
});

module.exports = router;

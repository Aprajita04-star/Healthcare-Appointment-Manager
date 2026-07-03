require("dotenv").config();
const connectDB = require("../config/db");
const User = require("../models/User");
const DoctorProfile = require("../models/DoctorProfile");
const slotService = require("../services/slotService");

async function run() {
  await connectDB();

  const adminEmail = "admin@clinic.com";
  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({ name: "Clinic Admin", email: adminEmail, password: "Admin@123", role: "admin" });
    console.log("Created admin:", adminEmail, "password: Admin@123");
  }

  const doctorEmail = "dr.smith@clinic.com";
  let doctorUser = await User.findOne({ email: doctorEmail });
  if (!doctorUser) {
    doctorUser = await User.create({
      name: "Dr. Jane Smith",
      email: doctorEmail,
      password: "Doctor@123",
      role: "doctor",
    });
    console.log("Created doctor:", doctorEmail, "password: Doctor@123");
  }

  let profile = await DoctorProfile.findOne({ user: doctorUser._id });
  if (!profile) {
    profile = await DoctorProfile.create({
      user: doctorUser._id,
      specialisation: "General Physician",
      slotDurationMinutes: 30,
      workingHours: [
        { day: 1, start: "09:00", end: "13:00" },
        { day: 2, start: "09:00", end: "13:00" },
        { day: 3, start: "09:00", end: "13:00" },
        { day: 4, start: "09:00", end: "13:00" },
        { day: 5, start: "09:00", end: "13:00" },
      ],
      createdBy: admin._id,
    });
    console.log("Created doctor profile for", doctorEmail);
  }

  const result = await slotService.generateSlotsForDoctor(
    profile,
    new Date(),
    new Date(Date.now() + 14 * 24 * 3600 * 1000)
  );
  console.log("Generated slots:", result);

  const patientEmail = "patient@example.com";
  let patient = await User.findOne({ email: patientEmail });
  if (!patient) {
    patient = await User.create({
      name: "Sam Patient",
      email: patientEmail,
      password: "Patient@123",
      role: "patient",
    });
    console.log("Created patient:", patientEmail, "password: Patient@123");
  }

  console.log("Seed complete.");
  process.exit(0);
}

run().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

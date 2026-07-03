const mongoose = require("mongoose");

// Working hours per weekday, e.g. { day: 1 (Mon), start: "09:00", end: "17:00" }
const workingHourSchema = new mongoose.Schema(
  {
    day: { type: Number, min: 0, max: 6, required: true }, // 0 = Sunday ... 6 = Saturday
    start: { type: String, required: true }, // "HH:mm"
    end: { type: String, required: true },
  },
  { _id: false }
);

const doctorProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    specialisation: { type: String, required: true, trim: true },
    slotDurationMinutes: { type: Number, required: true, default: 30 },
    workingHours: { type: [workingHourSchema], default: [] },
    leaveDays: [{ type: Date }], // whole calendar dates the doctor is unavailable
    bio: { type: String, default: "" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // admin who created it
  },
  { timestamps: true }
);

doctorProfileSchema.index({ specialisation: 1 });

module.exports = mongoose.model("DoctorProfile", doctorProfileSchema);

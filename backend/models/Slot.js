const mongoose = require("mongoose");

/**
 * A Slot represents one bookable time unit for a doctor.
 * Concurrency safety relies on the UNIQUE index (doctor, startTime) plus
 * atomic findOneAndUpdate transitions (open -> held -> booked). See
 * services/slotService.js for the state machine.
 */
const slotSchema = new mongoose.Schema(
  {
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "DoctorProfile", required: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    status: {
      type: String,
      enum: ["open", "held", "booked", "blocked"],
      default: "open",
    },
    heldBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    holdExpiresAt: { type: Date, default: null },
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", default: null },
    blockedReason: { type: String, default: null }, // e.g. "doctor_leave"
  },
  { timestamps: true }
);

slotSchema.index({ doctor: 1, startTime: 1 }, { unique: true });
slotSchema.index({ doctor: 1, status: 1, startTime: 1 });

module.exports = mongoose.model("Slot", slotSchema);

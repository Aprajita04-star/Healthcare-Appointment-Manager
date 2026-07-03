const mongoose = require("mongoose");

const medicationReminderSchema = new mongoose.Schema(
  {
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    medicine: { type: String, required: true },
    dosage: { type: String, required: true },
    instructions: { type: String, default: "" },
    scheduledFor: { type: Date, required: true },
    status: { type: String, enum: ["scheduled", "sent", "failed", "cancelled"], default: "scheduled" },
  },
  { timestamps: true }
);

medicationReminderSchema.index({ status: 1, scheduledFor: 1 });

module.exports = mongoose.model("MedicationReminder", medicationReminderSchema);

const mongoose = require("mongoose");

const emailLogSchema = new mongoose.Schema(
  {
    to: { type: String, required: true },
    subject: { type: String, required: true },
    template: { type: String, required: true }, // e.g. "booking_confirmation"
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    relatedAppointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", default: null },

    status: { type: String, enum: ["pending", "sent", "failed", "abandoned"], default: "pending" },
    attempts: { type: Number, default: 0 },
    lastError: { type: String, default: null },
    lastAttemptAt: { type: Date, default: null },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

emailLogSchema.index({ status: 1, createdAt: 1 });

module.exports = mongoose.model("EmailLog", emailLogSchema);

const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "DoctorProfile", required: true },
    slot: { type: mongoose.Schema.Types.ObjectId, ref: "Slot", required: true, unique: true },

    status: {
      type: String,
      enum: ["pending_symptoms", "confirmed", "cancelled", "completed", "no_show"],
      default: "pending_symptoms",
    },

    symptomForm: { type: mongoose.Schema.Types.ObjectId, ref: "SymptomForm", default: null },
    visitNote: { type: mongoose.Schema.Types.ObjectId, ref: "VisitNote", default: null },

    cancellation: {
      cancelledBy: { type: String, enum: ["patient", "doctor", "admin", "system"], default: null },
      reason: { type: String, default: null },
      cancelledAt: { type: Date, default: null },
    },

    calendarEvents: {
      patientEventId: { type: String, default: null },
      doctorEventId: { type: String, default: null },
    },

    reminders: {
      appointmentReminderSent: { type: Boolean, default: false },
      medicationReminderJobsCreated: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

appointmentSchema.index({ patient: 1, createdAt: -1 });
appointmentSchema.index({ doctor: 1, createdAt: -1 });

module.exports = mongoose.model("Appointment", appointmentSchema);

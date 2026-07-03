const mongoose = require("mongoose");

const prescriptionItemSchema = new mongoose.Schema(
  {
    medicine: { type: String, required: true },
    dosage: { type: String, required: true }, // e.g. "500mg"
    frequencyPerDay: { type: Number, required: true }, // e.g. 3 -> every 8h
    durationDays: { type: Number, required: true },
    instructions: { type: String, default: "" }, // e.g. "after food"
  },
  { _id: false }
);

const visitNoteSchema = new mongoose.Schema(
  {
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", required: true, unique: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "DoctorProfile", required: true },

    clinicalNotes: { type: String, required: true },
    diagnosis: { type: String, default: "" },
    prescription: { type: [prescriptionItemSchema], default: [] },
    followUpDate: { type: Date, default: null },

    // LLM-generated patient-friendly summary
    aiPatientSummary: {
      summaryText: { type: String, default: null },
      medicationSchedule: { type: String, default: null },
      followUpSteps: { type: String, default: null },
      generatedAt: { type: Date, default: null },
      status: { type: String, enum: ["pending", "success", "failed"], default: "pending" },
      error: { type: String, default: null },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("VisitNote", visitNoteSchema);

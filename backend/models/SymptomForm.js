const mongoose = require("mongoose");

const symptomFormSchema = new mongoose.Schema(
  {
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", required: true, unique: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    rawSymptoms: { type: String, required: true },
    durationDays: { type: Number },
    severity: { type: String, enum: ["mild", "moderate", "severe"] },

    // LLM-generated pre-visit summary
    aiSummary: {
      urgencyLevel: { type: String, enum: ["Low", "Medium", "High"], default: null },
      chiefComplaint: { type: String, default: null },
      suggestedQuestions: { type: [String], default: [] },
      generatedAt: { type: Date, default: null },
      status: { type: String, enum: ["pending", "success", "failed"], default: "pending" },
      error: { type: String, default: null },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("SymptomForm", symptomFormSchema);

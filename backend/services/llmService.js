const OpenAI = require("openai");

let client = null;
function getClient() {
  if (!process.env.LLM_API_KEY) return null;
  if (!client) {
    client = new OpenAI({
      apiKey: process.env.LLM_API_KEY,
      baseURL: process.env.LLM_BASE_URL || undefined,
    });
  }
  return client;
}

async function callJSON(prompt) {
  const c = getClient();
  if (!c) throw new Error("LLM not configured (LLM_API_KEY missing)");

  const completion = await c.chat.completions.create({
    model: process.env.LLM_MODEL || "gpt-4o-mini",
    temperature: 0.2,
    messages: [
      {
        role: "system",
        content:
          "You are a clinical assistant. Always respond with ONLY valid JSON, no markdown fences, no preamble.",
      },
      { role: "user", content: prompt },
    ],
  });

  const text = completion.choices?.[0]?.message?.content?.trim() || "";
  const cleaned = text.replace(/^```json/i, "").replace(/^```/, "").replace(/```$/, "").trim();
  return JSON.parse(cleaned);
}

async function safeCallJSON(prompt) {
  try {
    return { ok: true, data: await callJSON(prompt) };
  } catch (err) {
    console.warn("[llm] request failed:", err.message);
    return { ok: false, error: err.message };
  }
}

/**
 * Prompt (as specified in the assignment):
 * "Analyse these symptoms and return: urgency level (Low / Medium / High),
 *  chief complaint, and three suggested questions for the doctor. Symptoms: <symptoms>"
 */
async function generatePreVisitSummary(symptomsText) {
  const prompt =
    `Analyse these symptoms and return: urgency level (Low / Medium / High), chief complaint, and three suggested questions for the doctor. Symptoms: ${symptomsText}\n\n` +
    `Return ONLY JSON with keys: urgencyLevel, chiefComplaint, suggestedQuestions.`;

  const result = await safeCallJSON(prompt);
  if (!result.ok) {
    return {
      urgencyLevel: null,
      chiefComplaint: null,
      suggestedQuestions: [],
      status: "failed",
      error: result.error,
    };
  }

  const json = result.data;
  if (!json.urgencyLevel || !json.chiefComplaint || !Array.isArray(json.suggestedQuestions)) {
    return {
      urgencyLevel: null,
      chiefComplaint: null,
      suggestedQuestions: [],
      status: "failed",
      error: "LLM response missing required fields",
    };
  }

  return {
    urgencyLevel: json.urgencyLevel,
    chiefComplaint: json.chiefComplaint,
    suggestedQuestions: json.suggestedQuestions.slice(0, 3),
    status: "success",
    error: null,
  };
}

/**
 * Prompt (as specified in the assignment):
 * "Convert these clinical notes into a patient-friendly summary with medication
 *  schedule and follow-up steps: <notes>"
 */
async function generatePostVisitSummary(clinicalNotes, prescription = []) {
  const prescriptionText = prescription
    .map((p) => `${p.medicine} ${p.dosage}, ${p.frequencyPerDay}x/day for ${p.durationDays} days (${p.instructions || "no extra instructions"})`)
    .join("; ");

  const prompt =
    `Convert these clinical notes into a patient-friendly summary with medication schedule and follow-up steps: ${clinicalNotes}\n\n` +
    `Prescription: ${prescriptionText || "none"}\n` +
    `Return ONLY JSON with keys: summaryText, medicationSchedule, followUpSteps.`;

  const result = await safeCallJSON(prompt);
  if (!result.ok) {
    return {
      summaryText: null,
      medicationSchedule: null,
      followUpSteps: null,
      status: "failed",
      error: result.error,
    };
  }

  const json = result.data;
  if (!json.summaryText || !json.medicationSchedule || !json.followUpSteps) {
    return {
      summaryText: null,
      medicationSchedule: null,
      followUpSteps: null,
      status: "failed",
      error: "LLM response missing required fields",
    };
  }

  return {
    summaryText: json.summaryText,
    medicationSchedule: json.medicationSchedule,
    followUpSteps: json.followUpSteps,
    status: "success",
    error: null,
  };
}

module.exports = { generatePreVisitSummary, generatePostVisitSummary };

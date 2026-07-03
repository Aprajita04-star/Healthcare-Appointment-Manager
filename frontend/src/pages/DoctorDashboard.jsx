import { useEffect, useMemo, useState } from "react";
import api from "../api/axios";
import StatusBadge from "../components/StatusBadge";

const emptyItem = () => ({ medicine: "", dosage: "", frequencyPerDay: 1, durationDays: 3, instructions: "" });

function todayInput() {
  return new Date().toISOString().slice(0, 10);
}

function sameDate(date, inputDate) {
  if (!date || !inputDate) return false;
  return new Date(date).toISOString().slice(0, 10) === inputDate;
}

export default function DoctorDashboard() {
  const [appointments, setAppointments] = useState([]);
  const [selectedDate, setSelectedDate] = useState(todayInput());
  const [activeId, setActiveId] = useState(null);
  const [notes, setNotes] = useState({ clinicalNotes: "", diagnosis: "", followUpDate: "" });
  const [prescription, setPrescription] = useState([emptyItem()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    const { data } = await api.get("/doctor/appointments");
    setAppointments(data.appointments);
    setActiveId((current) => current || data.appointments[0]?._id || null);
  }

  useEffect(() => {
    load();
  }, []);

  const dailyAppointments = useMemo(
    () => appointments.filter((appt) => sameDate(appt.slot?.startTime, selectedDate)),
    [appointments, selectedDate]
  );

  const activeAppointment = useMemo(
    () => appointments.find((appt) => appt._id === activeId) || dailyAppointments[0] || appointments[0],
    [appointments, activeId, dailyAppointments]
  );

  const highUrgency = appointments.filter((appt) => appt.symptomForm?.aiSummary?.urgencyLevel === "High").length;

  function openAppointment(id) {
    setActiveId(id);
    setNotes({ clinicalNotes: "", diagnosis: "", followUpDate: "" });
    setPrescription([emptyItem()]);
    setError("");
    setMessage("");
  }

  function updateItem(idx, field, value) {
    const next = [...prescription];
    next[idx] = { ...next[idx], [field]: value };
    setPrescription(next);
  }

  async function submitNotes(appointmentId) {
    setError("");
    setMessage("");
    if (!notes.clinicalNotes.trim()) {
      setError("Clinical notes are required.");
      return;
    }
    setBusy(true);
    try {
      await api.post(`/doctor/appointments/${appointmentId}/notes`, {
        ...notes,
        prescription: prescription
          .filter((item) => item.medicine.trim())
          .map((item) => ({
            ...item,
            frequencyPerDay: Number(item.frequencyPerDay) || 1,
            durationDays: Number(item.durationDays) || 1,
          })),
      });
      setMessage("Visit notes saved and patient summary queued.");
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save notes");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="dashboard">
      <div className="page-header">
        <div>
          <p className="eyebrow">Doctor portal</p>
          <h1>Daily appointments</h1>
          <p className="muted">Review pre-visit LLM summaries, triage urgency, and complete post-visit care notes.</p>
        </div>
        <div>
          <label>Appointment date</label>
          <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
        </div>
      </div>

      <div className="metric-row">
        <div className="metric">
          <span className="metric-value">{dailyAppointments.length}</span>
          <span className="metric-label">Appointments today</span>
        </div>
        <div className="metric">
          <span className="metric-value">{highUrgency}</span>
          <span className="metric-label">High urgency cases</span>
        </div>
        <div className="metric">
          <span className="metric-value">{appointments.filter((appt) => appt.status === "completed").length}</span>
          <span className="metric-label">Completed notes</span>
        </div>
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="section-title">
            <div>
              <h2>Schedule</h2>
              <p className="muted">Click a patient to inspect symptoms and enter visit notes.</p>
            </div>
          </div>
          <div className="appointment-list">
            {dailyAppointments.map((appt) => (
              <button
                className={`list-item ${activeAppointment?._id === appt._id ? "active" : ""}`}
                key={appt._id}
                onClick={() => openAppointment(appt._id)}
              >
                <div className="item-head">
                  <span className="strong">{appt.patient?.name || "Patient"}</span>
                  <StatusBadge value={appt.symptomForm?.aiSummary?.urgencyLevel || appt.status} />
                </div>
                <div className="muted small">{appt.slot ? new Date(appt.slot.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Time unavailable"}</div>
                <div className="muted">{appt.symptomForm?.aiSummary?.chiefComplaint || appt.symptomForm?.rawSymptoms || "No symptoms recorded"}</div>
              </button>
            ))}
            {dailyAppointments.length === 0 && <p className="muted">No appointments for this date.</p>}
          </div>
        </section>

        <section className="stack">
          <div className="panel">
            <div className="section-title">
              <div>
                <h2>{activeAppointment?.patient?.name || "Select a patient"}</h2>
                <p className="muted">
                  {activeAppointment?.slot
                    ? new Date(activeAppointment.slot.startTime).toLocaleString()
                    : "Choose an appointment from the schedule."}
                </p>
              </div>
              {activeAppointment && <StatusBadge value={activeAppointment.status} />}
            </div>

            {activeAppointment?.symptomForm ? (
              <div className="stack">
                <div className="summary-box">
                  <div className="item-head">
                    <span className="strong">Reported symptoms</span>
                    <span className="muted small">
                      {activeAppointment.symptomForm.durationDays
                        ? `${activeAppointment.symptomForm.durationDays} days`
                        : "Duration not set"}
                    </span>
                  </div>
                  <p>{activeAppointment.symptomForm.rawSymptoms}</p>
                </div>

                <div className="summary-box success">
                  <div className="item-head">
                    <span className="strong">LLM pre-visit summary</span>
                    {activeAppointment.symptomForm.aiSummary?.status === "success" && (
                      <StatusBadge value={activeAppointment.symptomForm.aiSummary.urgencyLevel} />
                    )}
                  </div>
                  {activeAppointment.symptomForm.aiSummary?.status === "success" ? (
                    <>
                      <p>
                        <span className="strong">Chief complaint:</span>{" "}
                        {activeAppointment.symptomForm.aiSummary.chiefComplaint}
                      </p>
                      <div>
                        <span className="strong">Suggested questions</span>
                        <ol>
                          {activeAppointment.symptomForm.aiSummary.suggestedQuestions.map((question, index) => (
                            <li key={`${question}-${index}`}>{question}</li>
                          ))}
                        </ol>
                      </div>
                    </>
                  ) : (
                    <p className="muted">
                      AI summary unavailable ({activeAppointment.symptomForm.aiSummary?.error || "pending"}).
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="muted">No symptom form is attached to this appointment.</p>
            )}
          </div>

          {activeAppointment && (
            <div className="panel">
              <div className="section-title">
                <div>
                  <h2>Post-visit notes</h2>
                  <p className="muted">Add diagnosis, clinical notes, prescriptions, and follow-up instructions.</p>
                </div>
              </div>

              {activeAppointment.visitNote && (
                <div className="summary-box success" style={{ marginBottom: 14 }}>
                  <h3>Saved visit note</h3>
                  <p>
                    <span className="strong">Diagnosis:</span> {activeAppointment.visitNote.diagnosis || "Not recorded"}
                  </p>
                  <p>
                    <span className="strong">Notes:</span> {activeAppointment.visitNote.clinicalNotes}
                  </p>
                </div>
              )}

              <div className="stack">
                <div>
                  <label>Clinical notes</label>
                  <textarea
                    value={notes.clinicalNotes}
                    onChange={(e) => setNotes({ ...notes, clinicalNotes: e.target.value })}
                    placeholder="Assessment, exam findings, plan, and advice..."
                  />
                </div>
                <div className="grid grid-2">
                  <div>
                    <label>Diagnosis</label>
                    <input value={notes.diagnosis} onChange={(e) => setNotes({ ...notes, diagnosis: e.target.value })} />
                  </div>
                  <div>
                    <label>Follow-up date</label>
                    <input
                      type="date"
                      value={notes.followUpDate}
                      onChange={(e) => setNotes({ ...notes, followUpDate: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <div className="section-title">
                    <label>Prescription</label>
                    <button className="btn secondary" onClick={() => setPrescription([...prescription, emptyItem()])}>
                      Add medicine
                    </button>
                  </div>
                  {prescription.map((item, idx) => (
                    <div key={idx} className="prescription-grid">
                      <input
                        placeholder="Medicine"
                        value={item.medicine}
                        onChange={(e) => updateItem(idx, "medicine", e.target.value)}
                      />
                      <input
                        placeholder="Dosage"
                        value={item.dosage}
                        onChange={(e) => updateItem(idx, "dosage", e.target.value)}
                      />
                      <input
                        type="number"
                        min="1"
                        placeholder="Per day"
                        value={item.frequencyPerDay}
                        onChange={(e) => updateItem(idx, "frequencyPerDay", e.target.value)}
                      />
                      <input
                        type="number"
                        min="1"
                        placeholder="Days"
                        value={item.durationDays}
                        onChange={(e) => updateItem(idx, "durationDays", e.target.value)}
                      />
                      <input
                        placeholder="Instructions"
                        value={item.instructions}
                        onChange={(e) => updateItem(idx, "instructions", e.target.value)}
                      />
                    </div>
                  ))}
                </div>

                {error && <div className="error-text">{error}</div>}
                {message && <div className="success-text">{message}</div>}
                <button
                  className="btn"
                  disabled={busy || activeAppointment.status !== "confirmed"}
                  onClick={() => submitNotes(activeAppointment._id)}
                >
                  {busy ? "Saving..." : "Save notes and notify patient"}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

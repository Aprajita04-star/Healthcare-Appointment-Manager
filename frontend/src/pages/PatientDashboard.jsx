import { useEffect, useMemo, useState } from "react";
import api from "../api/axios";
import StatusBadge from "../components/StatusBadge";

const severityOptions = [
  { value: "mild", label: "Mild" },
  { value: "moderate", label: "Moderate" },
  { value: "severe", label: "Severe" },
];

function formatSlot(date) {
  return new Date(date).toLocaleString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function PatientDashboard() {
  const [tab, setTab] = useState("book");
  const [specialisation, setSpecialisation] = useState("");
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [symptoms, setSymptoms] = useState({ rawSymptoms: "", durationDays: "", severity: "mild" });
  const [appointments, setAppointments] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const upcomingAppointments = useMemo(
    () => appointments.filter((appt) => ["confirmed", "pending_symptoms"].includes(appt.status)),
    [appointments]
  );

  async function searchDoctors(e) {
    e?.preventDefault();
    const { data } = await api.get("/patient/doctors", { params: { specialisation } });
    setDoctors(data.doctors);
    setSelectedDoctor(null);
    setSelectedSlot(null);
    setSlots([]);
  }

  async function pickDoctor(doc) {
    setSelectedDoctor(doc);
    setSelectedSlot(null);
    const { data } = await api.get(`/patient/doctors/${doc._id}/slots`);
    setSlots(data.slots);
  }

  async function loadAppointments() {
    const { data } = await api.get("/patient/appointments");
    setAppointments(data.appointments);
  }

  useEffect(() => {
    searchDoctors();
    loadAppointments();
  }, []);

  async function bookAppointment(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (!selectedDoctor || !selectedSlot || !symptoms.rawSymptoms.trim()) {
      setError("Choose a doctor, select a slot, and describe your symptoms.");
      return;
    }
    setBusy(true);
    try {
      await api.post("/appointments", {
        slotId: selectedSlot._id,
        rawSymptoms: symptoms.rawSymptoms,
        durationDays: Number(symptoms.durationDays) || undefined,
        severity: symptoms.severity,
      });
      setMessage("Appointment booked. Your doctor will see the pre-visit summary before the visit.");
      setSelectedSlot(null);
      setSymptoms({ rawSymptoms: "", durationDays: "", severity: "mild" });
      await Promise.all([pickDoctor(selectedDoctor), loadAppointments()]);
    } catch (err) {
      setError(err.response?.data?.message || "Booking failed");
    } finally {
      setBusy(false);
    }
  }

  async function cancelAppointment(id) {
    if (!window.confirm("Cancel this appointment?")) return;
    await api.post(`/appointments/${id}/cancel`, { reason: "Patient requested cancellation" });
    await loadAppointments();
  }

  return (
    <main className="dashboard">
      <div className="page-header">
        <div>
          <p className="eyebrow">Patient portal</p>
          <h1>Find care and track visits</h1>
          <p className="muted">Search specialists, book available slots, submit symptoms, and review care plans.</p>
        </div>
        <div className="tabs">
          <button className={`tab ${tab === "book" ? "active" : ""}`} onClick={() => setTab("book")}>
            Book
          </button>
          <button className={`tab ${tab === "visits" ? "active" : ""}`} onClick={() => setTab("visits")}>
            Visits
          </button>
        </div>
      </div>

      <div className="metric-row">
        <div className="metric">
          <span className="metric-value">{upcomingAppointments.length}</span>
          <span className="metric-label">Upcoming</span>
        </div>
        <div className="metric">
          <span className="metric-value">{appointments.filter((appt) => appt.status === "completed").length}</span>
          <span className="metric-label">Completed</span>
        </div>
        <div className="metric">
          <span className="metric-value">{doctors.length}</span>
          <span className="metric-label">Doctors found</span>
        </div>
      </div>

      {tab === "book" && (
        <div className="dashboard-grid reverse">
          <section className="stack">
            <div className="panel">
              <div className="section-title">
                <div>
                  <h2>Search doctors</h2>
                  <p className="muted">Filter by specialty and choose a clinician to view live slots.</p>
                </div>
              </div>
              <form className="grid" onSubmit={searchDoctors}>
                <div>
                  <label>Specialisation</label>
                  <input
                    placeholder="Cardiology, dermatology, general physician"
                    value={specialisation}
                    onChange={(e) => setSpecialisation(e.target.value)}
                  />
                </div>
                <button className="btn" type="submit">
                  Search
                </button>
              </form>
            </div>

            <div className="panel">
              <div className="section-title">
                <h2>Available doctors</h2>
                <span className="muted">{doctors.length} matches</span>
              </div>
              <div className="doctor-list">
                {doctors.map((doc) => (
                  <button
                    className={`list-item ${selectedDoctor?._id === doc._id ? "active" : ""}`}
                    key={doc._id}
                    onClick={() => pickDoctor(doc)}
                  >
                    <div className="item-head">
                      <span className="strong">Dr. {doc.user?.name}</span>
                      <span className="badge scheduled">{doc.slotDurationMinutes} min</span>
                    </div>
                    <div className="muted">{doc.specialisation}</div>
                    <div className="muted small">{doc.user?.email}</div>
                  </button>
                ))}
                {doctors.length === 0 && <p className="muted">No doctors found. Try a broader specialty.</p>}
              </div>
            </div>
          </section>

          <section className="stack">
            <div className="panel">
              <div className="section-title">
                <div>
                  <h2>{selectedDoctor ? `Slots with Dr. ${selectedDoctor.user?.name}` : "Choose a doctor"}</h2>
                  <p className="muted">Pick a time, then submit a detailed symptom note for pre-visit analysis.</p>
                </div>
              </div>

              {selectedDoctor ? (
                <div className="slot-grid">
                  {slots.map((slot) => (
                    <button
                      key={slot._id}
                      className={`slot-chip ${selectedSlot?._id === slot._id ? "selected" : ""}`}
                      onClick={() => setSelectedSlot(slot)}
                    >
                      {formatSlot(slot.startTime)}
                    </button>
                  ))}
                  {slots.length === 0 && <p className="muted">No open slots in the next 14 days.</p>}
                </div>
              ) : (
                <div className="summary-box warning">Select a doctor to load available appointment times.</div>
              )}
            </div>

            <div className="panel">
              <div className="section-title">
                <div>
                  <h2>Symptom form</h2>
                  <p className="muted">The doctor will receive an urgency level, chief complaint, and suggested questions.</p>
                </div>
                {selectedSlot && <span className="badge scheduled">{formatSlot(selectedSlot.startTime)}</span>}
              </div>

              <form className="stack" onSubmit={bookAppointment}>
                <div>
                  <label>Detailed symptoms</label>
                  <textarea
                    required
                    value={symptoms.rawSymptoms}
                    onChange={(e) => setSymptoms({ ...symptoms, rawSymptoms: e.target.value })}
                    placeholder="Example: Fever and sore throat for 3 days, headache at night, no chest pain..."
                  />
                </div>
                <div className="grid grid-2">
                  <div>
                    <label>Duration in days</label>
                    <input
                      type="number"
                      min="0"
                      value={symptoms.durationDays}
                      onChange={(e) => setSymptoms({ ...symptoms, durationDays: e.target.value })}
                    />
                  </div>
                  <div>
                    <label>Current severity</label>
                    <select
                      value={symptoms.severity}
                      onChange={(e) => setSymptoms({ ...symptoms, severity: e.target.value })}
                    >
                      {severityOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {error && <div className="error-text">{error}</div>}
                {message && <div className="success-text">{message}</div>}
                <button className="btn" type="submit" disabled={busy || !selectedSlot}>
                  {busy ? "Booking..." : "Confirm booking"}
                </button>
              </form>
            </div>
          </section>
        </div>
      )}

      {tab === "visits" && (
        <section className="panel">
          <div className="section-title">
            <div>
              <h2>My appointments</h2>
              <p className="muted">Review booking status, pre-visit analysis, summaries, and medication schedules.</p>
            </div>
          </div>

          <div className="appointment-list">
            {appointments.map((appt) => (
              <article className="list-item" key={appt._id}>
                <div className="item-head">
                  <div>
                    <div className="strong">Dr. {appt.doctor?.user?.name}</div>
                    <div className="muted small">{appt.doctor?.specialisation || "Specialist"}</div>
                  </div>
                  <StatusBadge value={appt.status} />
                </div>
                <p className="muted">{appt.slot ? new Date(appt.slot.startTime).toLocaleString() : "Time unavailable"}</p>

                {appt.symptomForm && (
                  <div className="summary-box">
                    <div className="item-head">
                      <span className="strong">Pre-visit symptoms</span>
                      {appt.symptomForm.aiSummary?.status === "success" && (
                        <StatusBadge value={appt.symptomForm.aiSummary.urgencyLevel} />
                      )}
                    </div>
                    <p className="muted">{appt.symptomForm.rawSymptoms}</p>
                    {appt.symptomForm.aiSummary?.status === "success" && (
                      <p>
                        <span className="strong">Chief complaint:</span> {appt.symptomForm.aiSummary.chiefComplaint}
                      </p>
                    )}
                  </div>
                )}

                {appt.visitNote?.aiPatientSummary?.status === "success" && (
                  <div className="schedule-box" style={{ marginTop: 10 }}>
                    <h3>Patient-friendly summary</h3>
                    <p>{appt.visitNote.aiPatientSummary.summaryText}</p>
                    <p>
                      <span className="strong">Medication schedule:</span>{" "}
                      {appt.visitNote.aiPatientSummary.medicationSchedule}
                    </p>
                    <p>
                      <span className="strong">Follow-up:</span> {appt.visitNote.aiPatientSummary.followUpSteps}
                    </p>
                  </div>
                )}

                {["confirmed", "pending_symptoms"].includes(appt.status) && (
                  <button className="btn danger" onClick={() => cancelAppointment(appt._id)}>
                    Cancel appointment
                  </button>
                )}
              </article>
            ))}
            {appointments.length === 0 && <p className="muted">No appointments yet.</p>}
          </div>
        </section>
      )}
    </main>
  );
}

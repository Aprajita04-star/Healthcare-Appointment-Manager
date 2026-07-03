import { useEffect, useMemo, useState } from "react";
import api from "../api/axios";
import AccountSettings from "../components/AccountSettings";
import StatusBadge from "../components/StatusBadge";

const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const monthLabel = new Intl.DateTimeFormat([], { month: "long", year: "numeric" });

const emptyDoctor = () => ({
  name: "",
  email: "",
  password: "",
  phone: "",
  specialisation: "",
  slotDurationMinutes: 30,
  workingHours: [{ day: 1, start: "09:00", end: "17:00" }],
});

function toDateInput(date) {
  return date.toISOString().slice(0, 10);
}

function buildMonth(date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const cells = Array.from({ length: first.getDay() }, () => null);
  for (let day = 1; day <= last.getDate(); day += 1) {
    cells.push(new Date(year, month, day));
  }
  return cells;
}

export default function AdminDashboard() {
  const [tab, setTab] = useState("doctors");
  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [form, setForm] = useState(emptyDoctor());
  const [selectedId, setSelectedId] = useState(null);
  const [selectedLeave, setSelectedLeave] = useState("");
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const selectedDoctor = useMemo(
    () => doctors.find((doctor) => doctor._id === selectedId) || doctors[0],
    [doctors, selectedId]
  );

  const editForm = useMemo(() => {
    if (!selectedDoctor) return null;
    return {
      specialisation: selectedDoctor.specialisation || "",
      slotDurationMinutes: selectedDoctor.slotDurationMinutes || 30,
      workingHours: selectedDoctor.workingHours?.length
        ? selectedDoctor.workingHours
        : [{ day: 1, start: "09:00", end: "17:00" }],
      bio: selectedDoctor.bio || "",
    };
  }, [selectedDoctor]);

  const [profileDraft, setProfileDraft] = useState(null);

  async function loadDoctors() {
    const { data } = await api.get("/admin/doctors");
    setDoctors(data.doctors);
    setSelectedId((current) => current || data.doctors[0]?._id || null);
  }

  async function loadAppointments() {
    const { data } = await api.get("/admin/appointments");
    setAppointments(data.appointments);
  }

  useEffect(() => {
    loadDoctors();
    loadAppointments();
  }, []);

  useEffect(() => {
    setProfileDraft(editForm);
  }, [editForm]);

  function updateCreateHour(idx, field, value) {
    const next = [...form.workingHours];
    next[idx] = { ...next[idx], [field]: value };
    setForm({ ...form, workingHours: next });
  }

  function updateProfileHour(idx, field, value) {
    const next = [...profileDraft.workingHours];
    next[idx] = { ...next[idx], [field]: value };
    setProfileDraft({ ...profileDraft, workingHours: next });
  }

  async function createDoctor(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api.post("/admin/doctors", form);
      setMessage(`Doctor ${form.name} created.`);
      setForm(emptyDoctor());
      await loadDoctors();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create doctor");
    }
  }

  async function saveProfile() {
    if (!selectedDoctor || !profileDraft) return;
    await api.put(`/admin/doctors/${selectedDoctor._id}`, profileDraft);
    setMessage("Doctor profile updated.");
    await loadDoctors();
  }

  async function generateSlots(doctorId) {
    const { data } = await api.post(`/admin/doctors/${doctorId}/generate-slots`, {
      fromDate: new Date().toISOString(),
      toDate: new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString(),
    });
    setMessage(`${data.inserted || 0} slots generated for the next 14 days.`);
  }

  async function markLeave() {
    if (!selectedDoctor || !selectedLeave) return;
    const { data } = await api.post(`/admin/doctors/${selectedDoctor._id}/leave`, { date: selectedLeave });
    setMessage(`Leave recorded. ${data.affectedAppointments.length} patient(s) notified.`);
    setSelectedLeave("");
    await Promise.all([loadDoctors(), loadAppointments()]);
  }

  const leaveDates = new Set((selectedDoctor?.leaveDays || []).map((date) => toDateInput(new Date(date))));
  const calendarCells = buildMonth(calendarDate);
  const activeAppointments = appointments.filter((appt) => ["confirmed", "pending_symptoms"].includes(appt.status));

  return (
    <main className="dashboard">
      <div className="page-header">
        <div>
          <p className="eyebrow">Admin portal</p>
          <h1>Clinical operations</h1>
          <p className="muted">Manage doctor profiles, availability, leave days, generated slots, and bookings.</p>
        </div>
        <div className="tabs">
          <button className={`tab ${tab === "doctors" ? "active" : ""}`} onClick={() => setTab("doctors")}>
            Doctors
          </button>
          <button className={`tab ${tab === "appointments" ? "active" : ""}`} onClick={() => setTab("appointments")}>
            Appointments
          </button>
          <button className={`tab ${tab === "account" ? "active" : ""}`} onClick={() => setTab("account")}>
            Account
          </button>
        </div>
      </div>

      {tab !== "account" && <div className="metric-row">
        <div className="metric">
          <span className="metric-value">{doctors.length}</span>
          <span className="metric-label">Doctors</span>
        </div>
        <div className="metric">
          <span className="metric-value">{activeAppointments.length}</span>
          <span className="metric-label">Active appointments</span>
        </div>
        <div className="metric">
          <span className="metric-value">{appointments.filter((a) => a.status === "completed").length}</span>
          <span className="metric-label">Completed visits</span>
        </div>
      </div>}

      {message && <p className="success-text">{message}</p>}

      {tab === "doctors" && (
        <div className="dashboard-grid">
          <section className="stack">
            <div className="panel">
              <div className="section-title">
                <div>
                  <h2>Add doctor</h2>
                  <p className="muted">Create the login and first schedule in one step.</p>
                </div>
              </div>
              <form className="stack" onSubmit={createDoctor}>
                <div className="grid grid-2">
                  <div>
                    <label>Name</label>
                    <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  </div>
                  <div>
                    <label>Email</label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </div>
                  <div>
                    <label>Password</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                    />
                  </div>
                  <div>
                    <label>Phone</label>
                    <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  </div>
                  <div>
                    <label>Specialisation</label>
                    <input
                      required
                      value={form.specialisation}
                      onChange={(e) => setForm({ ...form, specialisation: e.target.value })}
                    />
                  </div>
                  <div>
                    <label>Slot duration</label>
                    <input
                      type="number"
                      min="5"
                      value={form.slotDurationMinutes}
                      onChange={(e) => setForm({ ...form, slotDurationMinutes: Number(e.target.value) })}
                    />
                  </div>
                </div>

                <div>
                  <label>Working hours</label>
                  {form.workingHours.map((wh, idx) => (
                    <div key={idx} className="field-row">
                      <select value={wh.day} onChange={(e) => updateCreateHour(idx, "day", Number(e.target.value))}>
                        {days.map((day, i) => (
                          <option key={day} value={i}>
                            {day}
                          </option>
                        ))}
                      </select>
                      <input type="time" value={wh.start} onChange={(e) => updateCreateHour(idx, "start", e.target.value)} />
                      <input type="time" value={wh.end} onChange={(e) => updateCreateHour(idx, "end", e.target.value)} />
                    </div>
                  ))}
                  <button
                    type="button"
                    className="btn secondary"
                    onClick={() =>
                      setForm({
                        ...form,
                        workingHours: [...form.workingHours, { day: 1, start: "09:00", end: "17:00" }],
                      })
                    }
                  >
                    Add hours
                  </button>
                </div>

                {error && <div className="error-text">{error}</div>}
                <button className="btn" type="submit">
                  Create doctor
                </button>
              </form>
            </div>

            <div className="panel">
              <div className="section-title">
                <h2>Doctor directory</h2>
                <span className="badge scheduled">{doctors.length} total</span>
              </div>
              <div className="doctor-list">
                {doctors.map((doctor) => (
                  <button
                    className={`list-item ${selectedDoctor?._id === doctor._id ? "active" : ""}`}
                    key={doctor._id}
                    onClick={() => setSelectedId(doctor._id)}
                  >
                    <div className="item-head">
                      <span className="strong">Dr. {doctor.user?.name}</span>
                      <span className="muted small">{doctor.slotDurationMinutes} min</span>
                    </div>
                    <div className="muted">{doctor.specialisation}</div>
                    <div className="muted small">{doctor.user?.email}</div>
                  </button>
                ))}
                {doctors.length === 0 && <p className="muted">No doctors have been added yet.</p>}
              </div>
            </div>
          </section>

          <section className="stack">
            <div className="panel">
              <div className="section-title">
                <div>
                  <h2>{selectedDoctor ? `Dr. ${selectedDoctor.user?.name}` : "Select a doctor"}</h2>
                  <p className="muted">Edit schedule rules, generate bookable slots, and record leave.</p>
                </div>
                {selectedDoctor && (
                  <button className="btn secondary" onClick={() => generateSlots(selectedDoctor._id)}>
                    Generate slots
                  </button>
                )}
              </div>

              {selectedDoctor && profileDraft ? (
                <div className="stack">
                  <div className="grid grid-2">
                    <div>
                      <label>Specialisation</label>
                      <input
                        value={profileDraft.specialisation}
                        onChange={(e) => setProfileDraft({ ...profileDraft, specialisation: e.target.value })}
                      />
                    </div>
                    <div>
                      <label>Slot duration</label>
                      <input
                        type="number"
                        min="5"
                        value={profileDraft.slotDurationMinutes}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, slotDurationMinutes: Number(e.target.value) })
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <label>Working hours</label>
                    {profileDraft.workingHours.map((wh, idx) => (
                      <div key={idx} className="field-row">
                        <select value={wh.day} onChange={(e) => updateProfileHour(idx, "day", Number(e.target.value))}>
                          {days.map((day, i) => (
                            <option key={day} value={i}>
                              {day}
                            </option>
                          ))}
                        </select>
                        <input
                          type="time"
                          value={wh.start}
                          onChange={(e) => updateProfileHour(idx, "start", e.target.value)}
                        />
                        <input
                          type="time"
                          value={wh.end}
                          onChange={(e) => updateProfileHour(idx, "end", e.target.value)}
                        />
                      </div>
                    ))}
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="btn secondary"
                        onClick={() =>
                          setProfileDraft({
                            ...profileDraft,
                            workingHours: [
                              ...profileDraft.workingHours,
                              { day: 1, start: "09:00", end: "17:00" },
                            ],
                          })
                        }
                      >
                        Add block
                      </button>
                      <button className="btn" onClick={saveProfile}>
                        Save profile
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="muted">Choose a doctor from the directory.</p>
              )}
            </div>

            <div className="panel">
              <div className="section-title">
                <div>
                  <h2>Leave calendar</h2>
                  <p className="muted">Select a day to cancel affected bookings and notify patients.</p>
                </div>
                <div className="segmented">
                  <button onClick={() => setCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1))}>
                    Prev
                  </button>
                  <button onClick={() => setCalendarDate(new Date())}>Today</button>
                  <button onClick={() => setCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1))}>
                    Next
                  </button>
                </div>
              </div>

              <h3>{monthLabel.format(calendarDate)}</h3>
              <div className="calendar">
                <div className="calendar-head">
                  {days.map((day) => (
                    <span key={day}>{day}</span>
                  ))}
                </div>
                <div className="calendar-grid">
                  {calendarCells.map((date, idx) =>
                    date ? (
                      <button
                        key={toDateInput(date)}
                        className={`calendar-day ${selectedLeave === toDateInput(date) ? "selected" : ""} ${
                          leaveDates.has(toDateInput(date)) ? "has-leave" : ""
                        }`}
                        onClick={() => setSelectedLeave(toDateInput(date))}
                      >
                        {date.getDate()}
                      </button>
                    ) : (
                      <button key={`blank-${idx}`} className="calendar-day blank" disabled />
                    )
                  )}
                </div>
              </div>

              <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 14, flexWrap: "wrap" }}>
                <span className="muted">Selected: {selectedLeave || "none"}</span>
                <button className="btn danger" disabled={!selectedDoctor || !selectedLeave} onClick={markLeave}>
                  Mark leave
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {tab === "appointments" && (
        <section className="panel">
          <div className="section-title">
            <h2>All appointments</h2>
            <span className="muted">{appointments.length} records</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Time</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appt) => (
                  <tr key={appt._id}>
                    <td>{appt.patient?.name || "-"}</td>
                    <td>Dr. {appt.doctor?.user?.name || "-"}</td>
                    <td>{appt.slot ? new Date(appt.slot.startTime).toLocaleString() : "-"}</td>
                    <td>
                      <StatusBadge value={appt.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "account" && <AccountSettings />}
    </main>
  );
}

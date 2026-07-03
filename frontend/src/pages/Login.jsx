import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/axios";
import LoginVisual from "../components/LoginVisual";
import RoleSelector from "../components/RoleSelector";
import { useAuth } from "../context/AuthContext";

const ROLE_CONTENT = {
  patient: {
    title: "Welcome to better care",
    helper: "Access appointments, visit notes, and follow-up reminders.",
  },
  doctor: {
    title: "Welcome back, doctor",
    helper: "Your schedule and patient visit workspace are ready.",
  },
  admin: {
    title: "Clinic administration",
    helper: "Sign in to coordinate doctors, schedules, and appointments.",
  },
};

function titleCase(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function Login() {
  const [role, setRole] = useState("patient");
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const content = ROLE_CONTENT[role];

  function selectRole(nextRole) {
    setRole(nextRole);
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", form);
      if (data.user.role !== role) {
        setError(`This account is registered as ${titleCase(data.user.role)}. Select that role to continue.`);
        return;
      }
      login(data.token, data.user);
      const home = data.user.role === "admin" ? "/admin" : data.user.role === "doctor" ? "/doctor" : "/patient";
      navigate(home);
    } catch (err) {
      setError(err.response?.data?.message || "Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <LoginVisual />
      <section className="login-panel">
        <div className="login-form-wrap">
          <div className="mobile-brand"><span aria-hidden="true">+</span> Clinic Care</div>
          <header className="login-heading">
            <p className="login-step">Choose your account</p>
            <h2>{content.title}</h2>
            <p>{content.helper}</p>
          </header>

          <RoleSelector value={role} onChange={selectRole} />

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="floating-field">
              <span className="field-icon email" aria-hidden="true" />
              <input
                id="login-email"
                type="email"
                placeholder=" "
                autoComplete="email"
                required
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
              />
              <label htmlFor="login-email">Email address</label>
            </div>

            <div className="floating-field has-action">
              <span className="field-icon password" aria-hidden="true" />
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                placeholder=" "
                autoComplete="current-password"
                required
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
              />
              <label htmlFor="login-password">Password</label>
              <button type="button" className="password-toggle" onClick={() => setShowPassword((shown) => !shown)}>
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            <div className={`login-error${error ? " visible" : ""}`} role="alert" aria-live="polite">
              {error}
            </div>

            <button className="login-submit" type="submit" disabled={loading}>
              <span>{loading ? "Signing in..." : `Sign in as ${titleCase(role)}`}</span>
              {!loading && <span aria-hidden="true">-&gt;</span>}
            </button>
          </form>

          {role === "patient" ? (
            <p className="login-register">New to Clinic Care? <Link to="/register">Create a patient account</Link></p>
          ) : (
            <p className="login-support">Need account access? Contact your clinic administrator.</p>
          )}

          <p className="login-security"><span aria-hidden="true" /> Your information is encrypted and securely managed.</p>
        </div>
      </section>
    </main>
  );
}

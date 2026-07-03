import { Link } from "react-router-dom";

export default function Landing() {
  return (
    <div className="container">
      <div className="card" style={{ textAlign: "center", padding: 48 }}>
        <h1>Clinic Care</h1>
        <p className="muted">Book appointments, share symptoms in advance, and get AI-assisted visit summaries.</p>
        <div>
          <Link className="btn" to="/login" style={{ textDecoration: "none", display: "inline-block" }}>
            Log in
          </Link>
          <Link
            className="btn secondary"
            to="/register"
            style={{ textDecoration: "none", display: "inline-block", marginLeft: 10 }}
          >
            Register as Patient
          </Link>
        </div>
      </div>
    </div>
  );
}

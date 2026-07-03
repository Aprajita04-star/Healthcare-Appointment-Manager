export default function LoginVisual() {
  return (
    <section className="login-visual" aria-label="Clinic Care introduction">
      <img src="/clinic-consultation.jpg" alt="A doctor speaking with a patient during a consultation" />
      <div className="login-visual-shade" />
      <div className="login-brand">
        <span className="brand-pulse" aria-hidden="true">+</span>
        <span>Clinic Care</span>
      </div>
      <div className="login-hero-copy">
        <p className="login-kicker">Care that keeps up</p>
        <h1>Your Health,<br />Simplified.</h1>
        <p>Smart scheduling, thoughtful follow-ups, and your care journey in one calm place.</p>
      </div>
      <div className="appointment-preview" aria-label="Upcoming appointment preview">
        <span className="appointment-date"><strong>18</strong> JUL</span>
        <span>
          <small>Next appointment</small>
          <strong>General consultation</strong>
        </span>
        <span className="appointment-time">10:30 AM</span>
      </div>
    </section>
  );
}

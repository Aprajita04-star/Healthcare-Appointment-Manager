import { useEffect, useState } from "react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const emptyPasswords = { currentPassword: "", newPassword: "", confirmPassword: "" };

export default function AccountSettings() {
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = useState({ name: user?.name || "", email: user?.email || "" });
  const [passwords, setPasswords] = useState(emptyPasswords);
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    setProfile({ name: user?.name || "", email: user?.email || "" });
  }, [user]);

  async function saveAccount(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (passwords.newPassword !== passwords.confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...profile,
        currentPassword: passwords.currentPassword,
        ...(passwords.newPassword ? { newPassword: passwords.newPassword } : {}),
      };
      const { data } = await api.put("/auth/me", payload);
      updateUser(data.user);
      setPasswords(emptyPasswords);
      setMessage("Account settings updated successfully.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update account settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="account-settings-layout">
      <div>
        <p className="eyebrow">Account security</p>
        <h2>Personal details and sign-in</h2>
        <p className="muted">Your login email identifies your account. Confirm your current password before saving changes.</p>
      </div>

      <form className="panel account-settings-form" onSubmit={saveAccount}>
        <div className="section-title">
          <div>
            <h2>Admin account</h2>
            <p className="muted">Update the information used to identify and access this account.</p>
          </div>
          <span className="badge confirmed">Admin</span>
        </div>

        <div className="grid grid-2">
          <div>
            <label htmlFor="account-name">Display name</label>
            <input
              id="account-name"
              required
              autoComplete="name"
              value={profile.name}
              onChange={(event) => setProfile({ ...profile, name: event.target.value })}
            />
          </div>
          <div>
            <label htmlFor="account-email">Login email</label>
            <input
              id="account-email"
              type="email"
              required
              autoComplete="email"
              value={profile.email}
              onChange={(event) => setProfile({ ...profile, email: event.target.value })}
            />
          </div>
        </div>

        <div className="account-password-section">
          <div className="section-title">
            <div>
              <h3>Change password</h3>
              <p className="muted">Leave the new password blank to keep your existing password.</p>
            </div>
            <button type="button" className="btn ghost password-visibility" onClick={() => setShowPasswords((shown) => !shown)}>
              {showPasswords ? "Hide passwords" : "Show passwords"}
            </button>
          </div>

          <div className="grid grid-2">
            <div>
              <label htmlFor="current-password">Current password</label>
              <input
                id="current-password"
                type={showPasswords ? "text" : "password"}
                required
                autoComplete="current-password"
                value={passwords.currentPassword}
                onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })}
              />
            </div>
            <div />
            <div>
              <label htmlFor="new-password">New password</label>
              <input
                id="new-password"
                type={showPasswords ? "text" : "password"}
                minLength={6}
                autoComplete="new-password"
                value={passwords.newPassword}
                onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })}
              />
            </div>
            <div>
              <label htmlFor="confirm-password">Confirm new password</label>
              <input
                id="confirm-password"
                type={showPasswords ? "text" : "password"}
                minLength={6}
                autoComplete="new-password"
                value={passwords.confirmPassword}
                onChange={(event) => setPasswords({ ...passwords, confirmPassword: event.target.value })}
              />
            </div>
          </div>
        </div>

        {error && <div className="error-text account-feedback" role="alert">{error}</div>}
        {message && <div className="success-text account-feedback" role="status">{message}</div>}

        <div className="account-actions">
          <button className="btn" type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save account changes"}
          </button>
        </div>
      </form>
    </section>
  );
}

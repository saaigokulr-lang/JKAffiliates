"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase-client";

/**
 * Dropped into the D/A dashboard "settings" area. Two paths:
 *   1) Update password in place — requires the user to already be signed in
 *      (which they are, by definition of being on the dashboard).
 *   2) Send themselves a reset-link email — useful if they want to confirm
 *      they own the inbox or do it later from another device.
 */
export default function AccountSecurityPanel({ email }: { email: string | null }) {
  const supabase = useMemo(() => createClient(), []);
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const minOk = next.length >= 6;
  const matches = next.length > 0 && next === confirm;

  const updatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(""); setError("");
    if (!minOk) return setError("Use at least 6 characters.");
    if (!matches) return setError("Passwords don't match.");
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password: next });
    setBusy(false);
    if (err) return setError(err.message);
    setNext(""); setConfirm("");
    setToast("Password updated.");
  };

  const sendResetLink = async () => {
    if (!email) return setError("No email on file.");
    setBusy(true); setToast(""); setError("");
    const redirectTo =
      typeof window !== "undefined" ? `${window.location.origin}/auth/callback?next=/login` : undefined;
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    setBusy(false);
    if (err) return setError(err.message);
    setToast(`Reset link sent to ${email}.`);
  };

  return (
    <div className="jk-card" style={{ background: "var(--cream)" }}>
      <div className="jk-eyebrow">Account & security</div>
      <h3 className="jk-display jk-h3" style={{ marginTop: 8, fontStyle: "italic" }}>Reset your password.</h3>
      <p className="jk-copy" style={{ marginTop: 10 }}>
        Set a new password in place, or email yourself a reset link from {email || "your account"}.
      </p>

      <form onSubmit={updatePassword} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 16 }}>
        <label className="jk-field">
          <span className="jk-label">New password</span>
          <input
            type="password" className="jk-input"
            value={next} onChange={(e) => setNext(e.target.value)}
            placeholder="at least 6 characters"
            autoComplete="new-password"
          />
        </label>
        <label className="jk-field">
          <span className="jk-label">Confirm password</span>
          <input
            type="password" className="jk-input"
            value={confirm} onChange={(e) => setConfirm(e.target.value)}
            placeholder="repeat new password"
            autoComplete="new-password"
          />
        </label>

        {error && <p className="jk-error-msg" style={{ gridColumn: "1 / -1" }}>{error}</p>}
        {toast && <div className="jk-success-msg" style={{ gridColumn: "1 / -1" }}>{toast}</div>}

        <div style={{ gridColumn: "1 / -1", display: "flex", gap: 12, flexWrap: "wrap", marginTop: 4 }}>
          <button type="submit" className="jk-btn" disabled={busy || !minOk || !matches}>
            {busy ? "Saving..." : "Update password →"}
          </button>
          <button type="button" className="jk-btn-ghost" onClick={sendResetLink} disabled={busy || !email}>
            Email me a reset link
          </button>
        </div>
      </form>
    </div>
  );
}

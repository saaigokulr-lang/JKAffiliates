"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase-client";

/**
 * Verifies the signed-in user's mobile number via Supabase's native
 * phone-change OTP flow:
 *   1. auth.updateUser({ phone }) — sends an SMS code to that number
 *   2. auth.verifyOtp({ phone, token, type: "phone_change" }) — confirms it
 *
 * Requires the Phone provider + an SMS provider (Twilio, etc.) enabled in
 * the Supabase project — see supabase/config.toml and .env.local.example.
 *
 * `verified_phone` on profiles records which exact number last passed
 * verification, so editing the number re-flags it as unverified until the
 * new one is confirmed too.
 */
export default function MobileVerification({
  userId,
  phone,
  verifiedPhone,
  onVerified,
}: {
  userId: string;
  phone: string;
  verifiedPhone: string | null;
  onVerified: (phone: string) => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [step, setStep] = useState<"idle" | "code">("idle");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [cooldown, setCooldown] = useState(0);

  // Supabase's phone auth requires strict E.164 (+<country code><number>,
  // digits only). Existing profiles were saved before that was enforced —
  // e.g. a bare "9042339804" with no country code — so normalize on the way
  // out instead of rejecting anything without a leading "+". Defaults to
  // India (+91) since that's this app's userbase; a number that's already
  // 11-13 digits is assumed to include a country code already.
  const toE164 = (raw: string): string | null => {
    const digits = raw.replace(/[^\d+]/g, "");
    if (digits.startsWith("+")) return /^\+\d{8,15}$/.test(digits) ? digits : null;
    if (/^\d{10}$/.test(digits)) return `+91${digits}`;
    if (/^91\d{10}$/.test(digits)) return `+${digits}`;
    return /^\d{8,15}$/.test(digits) ? `+${digits}` : null;
  };

  const normalized = toE164(phone);
  const isVerified = !!normalized && normalized === verifiedPhone;

  const startCooldown = (seconds: number) => {
    setCooldown(seconds);
    const id = setInterval(() => {
      setCooldown((s) => {
        if (s <= 1) { clearInterval(id); return 0; }
        return s - 1;
      });
    }, 1000);
  };

  const sendCode = async () => {
    setError(""); setToast("");
    if (!normalized) {
      setError(phone.trim() ? "That doesn't look like a valid phone number." : "Add a phone number above first.");
      return;
    }
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ phone: normalized });
    setBusy(false);
    if (err) { setError(err.message); return; }
    setStep("code");
    setCode("");
    startCooldown(10);
    setToast(`Code sent to ${normalized}.`);
  };

  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setToast("");
    const token = code.trim();
    if (!normalized) { setError("Phone number changed — resend the code."); return; }
    if (token.length < 4) { setError("Enter the code you received."); return; }
    setBusy(true);
    const { error: otpErr } = await supabase.auth.verifyOtp({ phone: normalized, token, type: "phone_change" });
    if (otpErr) { setBusy(false); setError(otpErr.message); return; }

    // Verifying also saves the number to `phone`, in case it wasn't saved
    // yet — confirming a code you never explicitly "saved" first should
    // still leave phone and verified_phone in sync.
    const { error: profErr } = await supabase.from("profiles").update({
      phone: normalized,
      verified_phone: normalized,
      phone_verified_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq("id", userId);
    setBusy(false);
    if (profErr) { setError(profErr.message); return; }

    onVerified(normalized);
    setStep("idle");
    setCode("");
    setToast("Mobile number verified ✓");
  };

  if (isVerified) {
    return (
      <p className="jk-copy" style={{ marginTop: 10, fontSize: 11, color: "#2f6b3a" }}>
        ✓ Verified
      </p>
    );
  }

  return (
    <div style={{ marginTop: 14 }}>
      <p className="jk-copy" style={{ fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", color: "#a3401f", marginBottom: 10 }}>
        ● Not verified
      </p>

      {toast && <div className="jk-success-msg" style={{ marginBottom: 10 }}>{toast}</div>}
      {error && <p className="jk-error-msg" style={{ marginBottom: 10 }}>{error}</p>}

      {step === "idle" ? (
        <button type="button" className="jk-btn-ghost" onClick={sendCode} disabled={busy || !normalized}>
          {busy ? "Sending…" : "Verify mobile number"}
        </button>
      ) : (
        <form onSubmit={verifyCode} style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
          <label className="jk-field" style={{ maxWidth: 160 }}>
            <span className="jk-label">Enter code</span>
            <input
              type="text"
              inputMode="numeric"
              className="jk-input"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123456"
              maxLength={8}
              autoFocus
            />
          </label>
          <button type="submit" className="jk-btn" disabled={busy || code.trim().length < 4}>
            {busy ? "Verifying…" : "Confirm code"}
          </button>
          <button type="button" className="jk-back" onClick={sendCode} disabled={busy || cooldown > 0}>
            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
          </button>
          <button type="button" className="jk-back" onClick={() => { setStep("idle"); setCode(""); setError(""); }}>
            Cancel
          </button>
        </form>
      )}
    </div>
  );
}

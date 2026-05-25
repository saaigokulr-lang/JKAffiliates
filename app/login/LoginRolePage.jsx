"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase-client";

const ROLES = [
  {
    id: "shopper",
    num: "01",
    title: "Explore curated fashion edits.",
    desc: "Shop complete looks from brands, creators and stylists.",
    cta: "Enter Store",
    pill: "Entering as Shopper",
    note: "No approval required",
    redirectTo: "/",
  },
  {
    id: "designer",
    num: "02",
    title: "Want your designs discovered?",
    desc: "Submit collections from your existing online store.",
    cta: "Apply as Designer",
    pill: "Applying as Designer",
    note: "Subject to admin review",
    redirectTo: "/designer",
  },
  {
    id: "affiliate",
    num: "03",
    title: "Turn your styling taste into income.",
    desc: "Curate, recommend and earn through affiliate styling.",
    cta: "Become a Stylist",
    pill: "Joining as Stylist",
    note: "Subject to admin review",
    redirectTo: "/affiliate",
  },
];

const GoogleIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);

export default function LoginRolePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Memoize so the browser client is created exactly once per mount.
  // Re-creating it on every render races with the internal auth listener
  // and can drop the session that was just established.
  const supabase = useMemo(() => createClient(), []);
  const [selectedRole, setSelectedRole] = useState(null);
  const [mode, setMode] = useState("login");
  const [phase, setPhase] = useState("roles");
  const [authMethod, setAuthMethod] = useState("email");
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [form, setForm] = useState({ email: "", password: "", confirm: "", phone: "", otp: "" });
  const [errors, setErrors] = useState({});
  const [infoMessage, setInfoMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);

  // Surface errors that came back from the /auth/callback handler
  // (e.g. expired email-confirmation link, OAuth provider rejection).
  useEffect(() => {
    const authError = searchParams?.get("auth_error");
    if (authError) {
      setErrors({ submit: authError });
    }
  }, [searchParams]);

  const goToLogin = (role) => {
    setIsTransitioning(true);
    setTimeout(() => {
      setSelectedRole(role);
      setPhase("login");
      setMode("login");
      setStep(2);
      setIsTransitioning(false);
    }, 240);
  };

  const goBack = () => {
    setIsTransitioning(true);
    setTimeout(() => {
      setPhase("roles");
      setSelectedRole(null);
      setErrors({});
      setInfoMessage("");
      setSuccessMessage("");
      setOtpSent(false);
      setStep(1);
      setIsTransitioning(false);
    }, 240);
  };

  const finishLogin = (message) => {
    const target = selectedRole?.redirectTo || "/";
    setSuccessMessage(message || `Signed in. Taking you to ${target === "/" ? "the store" : "your dashboard"}...`);
    setStep(3);
    // Give the user a beat to read the success message before we navigate.
    setTimeout(() => {
      router.push(target);
      router.refresh();
    }, 900);
  };

  const handleForgotPassword = async () => {
    setErrors({});
    setInfoMessage("");
    setSuccessMessage("");

    if (!form.email || !/\S+@\S+\.\S+/.test(form.email)) {
      setErrors({ email: "Enter your email above first, then click 'Forgot password?' again." });
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(form.email, {
        redirectTo: getRedirectUrl("/auth/callback?next=/login"),
      });
      if (error) throw error;
      setInfoMessage(`Password reset link sent to ${form.email}. Check your inbox.`);
    } catch (error) {
      setErrors({ submit: error?.message || "Could not send reset email. Try again." });
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setErrors({});
    setInfoMessage("");
    setSuccessMessage("");
    if (!form.email) {
      setErrors({ email: "Enter your email to resend the verification link." });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: form.email,
        options: { emailRedirectTo: getRedirectUrl("/auth/callback?next=/") },
      });
      if (error) throw error;
      setInfoMessage(`Verification email resent to ${form.email}.`);
    } catch (error) {
      setErrors({ submit: error?.message || "Could not resend verification email." });
    } finally {
      setLoading(false);
    }
  };

  const getRedirectUrl = (path) => {
    if (typeof window === "undefined") return path;
    return new URL(path, window.location.origin).toString();
  };

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const validate = () => {
    const errs = {};

    if (authMethod === "phone") {
      if (!form.phone) errs.phone = "Phone number is required";
      else if (!/^\+?[0-9]{8,15}$/.test(form.phone)) errs.phone = "Use country code, e.g. +919876543210";
      if (otpSent && (!form.otp || form.otp.length < 6)) errs.otp = "Enter the 6-digit OTP";
      return errs;
    }

    if (!form.email) errs.email = "Email is required";
    else if (!/\S+@\S+\.\S+/.test(form.email)) errs.email = "Enter a valid email";
    if (!form.password) errs.password = "Password is required";
    // Match the Supabase project's minimum (6). Bumping it client-side
    // only blocks valid passwords from ever reaching the server.
    else if (form.password.length < 6) errs.password = "Minimum 6 characters";
    if (mode === "register" && form.password !== form.confirm) errs.confirm = "Passwords do not match";
    return errs;
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }

    setErrors({});
    setInfoMessage("");
    setSuccessMessage("");
    setLoading(true);
    setStep(authMethod === "phone" && !otpSent ? 2 : 3);

    try {
      if (authMethod === "phone") {
        if (!otpSent) {
          const { error } = await supabase.auth.signInWithOtp({
            phone: form.phone,
            options: { shouldCreateUser: mode === "register" },
          });
          if (error) throw error;
          setOtpSent(true);
          setInfoMessage("OTP sent to your phone. Enter the code to verify.");
          return;
        }

        const { data, error } = await supabase.auth.verifyOtp({
          phone: form.phone,
          token: form.otp,
          type: "sms",
        });
        if (error) throw error;
        if (!data?.session) throw new Error("Unable to verify OTP session.");

        finishLogin("Phone verified. Signing you in...");
        return;
      }

      if (mode === "register") {
        const { data, error } = await supabase.auth.signUp({
          email: form.email,
          password: form.password,
          options: {
            // Stored in auth.users.raw_user_meta_data. The handle_new_user()
            // trigger reads `role` and writes the matching row to public.profiles
            // (shopper -> auto-approved; designer/affiliate -> approved=false).
            data: {
              role: selectedRole?.id || "shopper",
            },
            emailRedirectTo: getRedirectUrl(`/auth/callback?next=${selectedRole?.redirectTo || "/"}`),
          },
        });
        if (error) throw error;

        // If the project has email confirmation OFF, Supabase returns a session immediately.
        // In that case skip the "check your inbox" message and just sign the user in.
        if (data?.session) {
          finishLogin("Account created. Welcome in!");
          return;
        }

        // Anti-enumeration response: if the email already has an account,
        // Supabase silently returns success with an empty `identities` array
        // and no session, and DOES NOT send an email. Detect that and tell
        // the user the truth instead of making them wait for an email that
        // will never arrive.
        if (Array.isArray(data?.user?.identities) && data.user.identities.length === 0) {
          setErrors({
            submit: `An account with ${form.email} already exists. Switch to the Sign In tab, or use "Forgot password?" to reset it.`,
          });
          setMode("login");
          return;
        }

        setInfoMessage(`Verification email sent to ${form.email}. Click the link, then come back to sign in.`);
        setMode("login");
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: form.email,
        password: form.password,
      });

      if (error) {
        // Supabase returns this exact error message when confirmation is required
        // and the user hasn't clicked the link yet. Surface a friendlier message
        // and offer to resend instead of just dumping the raw error.
        const msg = String(error.message || "").toLowerCase();
        if (msg.includes("email not confirmed") || msg.includes("not confirmed")) {
          setErrors({
            submit: "Your email isn't verified yet. Check your inbox, or use 'Resend verification email' below.",
            needsVerification: true,
          });
          return;
        }
        if (msg.includes("invalid login credentials")) {
          setErrors({ submit: "That email and password don't match. If you forgot your password, use the link above." });
          return;
        }
        throw error;
      }

      if (!data?.session) {
        // Some edge cases (e.g. confirmation required, no session minted) — be explicit.
        setErrors({ submit: "Sign-in succeeded but no session was returned. Please try again." });
        return;
      }

      finishLogin(`Welcome back, ${data.user?.email || "friend"}!`);
    } catch (error) {
      setErrors({ submit: error?.message || "Something went wrong. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setErrors({});
    setInfoMessage("");
    setSuccessMessage("");
    // Google OAuth must land on /auth/callback so the PKCE code can be
    // exchanged for a session cookie. Pointing it directly at "/" skips
    // that step and the user lands on the storefront unauthenticated.
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: getRedirectUrl(`/auth/callback?next=${selectedRole?.redirectTo || "/"}`),
      },
    });
    if (error) {
      setErrors({ submit: error.message });
    }
  };

  const roleLabel =
    selectedRole?.id === "shopper"
      ? "as a shopper"
      : selectedRole?.id === "designer"
        ? "as a designer"
        : "as a stylist";

  const formHeading = mode === "login" ? "Welcome back." : "Create account.";
  const formSub =
    authMethod === "phone"
      ? "Verify your phone with OTP to continue."
      : mode === "login"
        ? "Sign in to continue to your dashboard."
        : `Join the platform ${roleLabel}.`;

  return (
    <>
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;1,300;1,400;1,500&family=Jost:wght@200;300;400&display=swap');

        :root {
          --cream: #f8f6f2;
          --parchment: #f2efe9;
          --ink: #0d0d0b;
          --stone: #7a7771;
          --mist: #ddd9d2;
          --hover-bg: #f0ede7;
          --serif: 'Cormorant Garamond', Georgia, serif;
          --sans: 'Jost', system-ui, sans-serif;
        }

        * { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { height: 100%; background: var(--cream); }

        @keyframes jk-fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes jk-fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes jk-slideLeft {
          from { opacity: 0; transform: translateX(24px); }
          to { opacity: 1; transform: translateX(0); }
        }

        .jk-animate-up { animation: jk-fadeUp 0.7s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .jk-animate-in { animation: jk-fadeIn 0.8s ease both; }
        .jk-animate-left { animation: jk-slideLeft 0.5s cubic-bezier(0.16, 1, 0.3, 1) both; }

        .jk-page {
          display: flex;
          min-height: 100vh;
          font-family: var(--sans);
          background: var(--cream);
          transition: opacity 0.24s ease;
        }

        .jk-left {
          width: 56%;
          padding: 52px 64px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          border-right: 1px solid var(--mist);
          position: relative;
          overflow: hidden;
        }

        .jk-left::after {
          content: '';
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          height: 260px;
          background: linear-gradient(to top, var(--parchment), transparent);
          pointer-events: none;
          opacity: 0.5;
        }

        .jk-brand {
          font-family: var(--sans);
          font-size: 10px;
          font-weight: 400;
          letter-spacing: 0.24em;
          text-transform: uppercase;
          color: var(--stone);
        }

        .jk-hero {
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 0 0 40px;
        }

        .jk-greeting {
          font-family: var(--serif);
          font-size: clamp(64px, 7vw, 100px);
          font-weight: 300;
          font-style: italic;
          color: var(--ink);
          line-height: 0.95;
          letter-spacing: -0.03em;
          margin-bottom: 28px;
        }

        .jk-tagline {
          font-family: var(--serif);
          font-size: clamp(24px, 2.8vw, 40px);
          font-weight: 300;
          color: var(--ink);
          line-height: 1.25;
          letter-spacing: -0.01em;
          margin-bottom: 36px;
        }

        .jk-tagline em { font-style: italic; font-weight: 400; }

        .jk-rule {
          width: 40px;
          height: 1px;
          background: var(--ink);
          opacity: 0.2;
          margin-bottom: 24px;
        }

        .jk-subtext {
          font-size: 13px;
          font-weight: 300;
          color: var(--stone);
          line-height: 1.8;
          max-width: 340px;
          letter-spacing: 0.01em;
        }

        .jk-deco {
          position: absolute;
          bottom: 52px;
          left: 64px;
          font-family: var(--serif);
          font-size: clamp(80px, 10vw, 140px);
          font-weight: 300;
          font-style: italic;
          color: var(--ink);
          opacity: 0.04;
          line-height: 1;
          letter-spacing: -0.04em;
          pointer-events: none;
          user-select: none;
        }

        .jk-left-foot {
          font-size: 10px;
          font-weight: 300;
          color: var(--stone);
          letter-spacing: 0.16em;
          text-transform: uppercase;
          opacity: 0.5;
          position: relative;
          z-index: 2;
        }

        .jk-right {
          width: 44%;
          padding: 52px 56px;
          display: flex;
          flex-direction: column;
        }

        .jk-right-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 52px;
        }

        .jk-step-label {
          font-size: 10px;
          font-weight: 300;
          letter-spacing: 0.2em;
          text-transform: uppercase;
          color: var(--stone);
        }

        .jk-dots { display: flex; gap: 6px; align-items: center; }

        .jk-dot {
          width: 4px;
          height: 4px;
          border-radius: 50%;
          background: var(--mist);
          transition: background 0.3s;
        }

        .jk-dot.active { background: var(--ink); }

        .jk-roles {
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: center;
        }

        .jk-card {
          padding: 28px 0;
          border-bottom: 1px solid var(--mist);
          cursor: pointer;
          position: relative;
          transition: background 0.25s, padding 0.25s, margin 0.25s;
        }

        .jk-card:first-child { border-top: 1px solid var(--mist); }

        .jk-card:hover {
          background: var(--hover-bg);
          margin: 0 -24px;
          padding-left: 24px;
          padding-right: 24px;
        }

        .jk-card-num {
          font-size: 9px;
          font-weight: 300;
          color: var(--stone);
          letter-spacing: 0.2em;
          text-transform: uppercase;
          margin-bottom: 10px;
          opacity: 0.6;
        }

        .jk-card-title {
          font-family: var(--serif);
          font-size: clamp(19px, 2.2vw, 28px);
          font-weight: 400;
          color: var(--ink);
          line-height: 1.2;
          letter-spacing: -0.01em;
          margin-bottom: 8px;
          transition: font-style 0.15s;
        }

        .jk-card:hover .jk-card-title { font-style: italic; }

        .jk-card-desc {
          font-size: 12px;
          font-weight: 300;
          color: var(--stone);
          line-height: 1.7;
          margin-bottom: 18px;
          letter-spacing: 0.01em;
        }

        .jk-cta {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          font-size: 10px;
          font-weight: 400;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--ink);
          position: relative;
        }

        .jk-cta::after {
          content: '';
          position: absolute;
          bottom: -3px;
          left: 0;
          width: 0;
          height: 1px;
          background: var(--ink);
          transition: width 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .jk-card:hover .jk-cta::after { width: calc(100% - 22px); }

        .jk-cta-arrow {
          transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s;
          opacity: 0.4;
        }

        .jk-card:hover .jk-cta-arrow {
          transform: translateX(5px);
          opacity: 1;
        }

        .jk-login { flex: 1; display: flex; flex-direction: column; justify-content: center; }

        .jk-back-btn {
          background: none;
          border: none;
          font-family: var(--sans);
          font-size: 10px;
          font-weight: 300;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--stone);
          cursor: pointer;
          padding: 0;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 44px;
          transition: color 0.2s;
        }

        .jk-back-btn:hover { color: var(--ink); }

        .jk-pill {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 5px 14px;
          border: 1px solid var(--mist);
          font-size: 9px;
          font-weight: 300;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--stone);
          margin-bottom: 22px;
        }

        .jk-pill-dot {
          width: 4px;
          height: 4px;
          border-radius: 50%;
          background: var(--ink);
          opacity: 0.4;
        }

        .jk-form-title {
          font-family: var(--serif);
          font-size: clamp(32px, 4vw, 50px);
          font-weight: 300;
          font-style: italic;
          color: var(--ink);
          line-height: 1.05;
          letter-spacing: -0.02em;
          margin-bottom: 6px;
        }

        .jk-form-sub {
          font-size: 12px;
          font-weight: 300;
          color: var(--stone);
          margin-bottom: 30px;
          letter-spacing: 0.02em;
        }

        .jk-tabs {
          display: flex;
          border-bottom: 1px solid var(--mist);
          margin-bottom: 28px;
        }

        .jk-tab {
          background: none;
          border: none;
          font-family: var(--sans);
          font-size: 10px;
          font-weight: 300;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--stone);
          cursor: pointer;
          padding: 0 0 12px;
          margin-right: 24px;
          position: relative;
          transition: color 0.2s;
        }

        .jk-tab.active { color: var(--ink); }

        .jk-tab.active::after {
          content: '';
          position: absolute;
          bottom: -1px;
          left: 0;
          right: 0;
          height: 1px;
          background: var(--ink);
        }

        .jk-google-btn {
          width: 100%;
          padding: 13px 20px;
          background: transparent;
          border: 1px solid var(--mist);
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          font-family: var(--sans);
          font-size: 12px;
          font-weight: 300;
          color: var(--ink);
          letter-spacing: 0.04em;
          cursor: pointer;
          transition: border-color 0.2s, background 0.2s;
          margin-bottom: 22px;
        }

        .jk-google-btn:hover { border-color: var(--ink); background: var(--parchment); }

        .jk-or-row { display: flex; align-items: center; gap: 14px; margin-bottom: 22px; }
        .jk-or-line { flex: 1; height: 1px; background: var(--mist); }

        .jk-or-text {
          font-size: 9px;
          font-weight: 300;
          color: var(--stone);
          letter-spacing: 0.16em;
          text-transform: uppercase;
        }

        .jk-field { margin-bottom: 18px; }

        .jk-label {
          display: block;
          font-size: 9px;
          font-weight: 300;
          letter-spacing: 0.2em;
          text-transform: uppercase;
          color: var(--stone);
          margin-bottom: 9px;
        }

        .jk-input {
          width: 100%;
          padding: 10px 0;
          border: none;
          border-bottom: 1px solid var(--mist);
          background: transparent;
          font-family: var(--sans);
          font-size: 14px;
          font-weight: 300;
          color: var(--ink);
          outline: none;
          transition: border-color 0.25s;
          letter-spacing: 0.01em;
        }

        .jk-input:focus { border-bottom-color: var(--ink); }
        .jk-input.error { border-bottom-color: #c0392b; }
        .jk-input::placeholder { color: var(--stone); opacity: 0.45; }

        .jk-error-msg {
          font-size: 10px;
          color: #c0392b;
          margin-top: 5px;
          letter-spacing: 0.03em;
        }

        .jk-forgot-row { text-align: right; margin: -8px 0 18px; }

        .jk-forgot-btn {
          background: none;
          border: none;
          font-family: var(--sans);
          font-size: 10px;
          font-weight: 300;
          color: var(--stone);
          cursor: pointer;
          text-decoration: underline;
          text-underline-offset: 3px;
          transition: color 0.2s;
        }

        .jk-forgot-btn:hover { color: var(--ink); }

        .jk-submit {
          width: 100%;
          padding: 14px 24px;
          background: var(--ink);
          border: 1px solid var(--ink);
          color: var(--cream);
          font-family: var(--sans);
          font-size: 10px;
          font-weight: 300;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          cursor: pointer;
          margin-top: 6px;
          transition: background 0.25s, color 0.25s;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }

        .jk-submit:hover:not(:disabled) { background: transparent; color: var(--ink); }
        .jk-submit:disabled { opacity: 0.55; cursor: not-allowed; }

        .jk-switch {
          text-align: center;
          margin-top: 18px;
          font-size: 11px;
          font-weight: 300;
          color: var(--stone);
        }

        .jk-switch-btn {
          background: none;
          border: none;
          font-family: var(--sans);
          font-size: 11px;
          font-weight: 300;
          color: var(--ink);
          cursor: pointer;
          text-decoration: underline;
          text-underline-offset: 3px;
        }

        .jk-submit-err {
          font-size: 11px;
          color: #c0392b;
          text-align: center;
          margin-top: 12px;
          letter-spacing: 0.03em;
        }

        .jk-info-msg {
          margin: 0 0 22px;
          padding: 12px 14px;
          border: 1px solid rgba(45, 106, 79, 0.18);
          background: rgba(45, 106, 79, 0.08);
          color: #2d6a4f;
          font-size: 12px;
          line-height: 1.5;
          letter-spacing: 0.01em;
        }

        .jk-success-msg {
          margin: 0 0 22px;
          padding: 14px 16px;
          border: 1px solid rgba(13, 13, 11, 0.85);
          background: var(--ink);
          color: var(--cream);
          font-size: 12px;
          font-weight: 300;
          line-height: 1.5;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          display: flex;
          align-items: center;
          gap: 10px;
          animation: jk-fadeIn 0.4s ease;
        }

        .jk-success-msg::before {
          content: '';
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--cream);
          opacity: 0.85;
        }

        .jk-resend-row { margin: 8px 0 0; text-align: center; }

        .jk-resend-btn {
          background: none;
          border: none;
          font-family: var(--sans);
          font-size: 11px;
          font-weight: 300;
          color: var(--ink);
          cursor: pointer;
          text-decoration: underline;
          text-underline-offset: 3px;
          padding: 4px 0;
        }
        .jk-resend-btn:disabled { opacity: 0.5; cursor: not-allowed; }

        @media (max-width: 768px) {
          .jk-page { flex-direction: column; }
          .jk-left {
            width: 100%;
            padding: 36px 28px 32px;
            border-right: none;
            border-bottom: 1px solid var(--mist);
          }

          .jk-left::after { display: none; }
          .jk-right { width: 100%; padding: 36px 28px; }
          .jk-greeting { font-size: 52px; }
          .jk-tagline { font-size: 24px; }
          .jk-deco { display: none; }
        }
      `}</style>

      <div className="jk-page" style={{ opacity: isTransitioning ? 0 : 1 }}>
        <div className="jk-left">
          <div className="jk-brand jk-animate-in">JK - Affiliate Store</div>

          <div className="jk-hero">
            <h1 className="jk-greeting jk-animate-up" style={{ animationDelay: "0.1s" }}>
              Hey there.
            </h1>
            <p className="jk-tagline jk-animate-up" style={{ animationDelay: "0.2s" }}>
              One platform.<br />
              <em>Every aesthetic.</em><br />
              Every curated look.
            </p>
            <div className="jk-rule jk-animate-up" style={{ animationDelay: "0.3s" }} />
            <p className="jk-subtext jk-animate-up" style={{ animationDelay: "0.4s" }}>
              Discover fashion, publish your styling, or earn through curated recommendations.
            </p>
          </div>

          <div className="jk-deco" aria-hidden="true">JK.</div>
          <div className="jk-left-foot jk-animate-in" style={{ animationDelay: "0.6s" }}>
            Copyright 2026 JK Affiliates - Curated Commerce
          </div>
        </div>

        <div className="jk-right">
          <div className="jk-right-top jk-animate-in" style={{ animationDelay: "0.3s" }}>
            <span className="jk-step-label">{phase === "roles" ? "Choose your role" : selectedRole?.pill}</span>
            <div className="jk-dots" aria-hidden="true">
              {[1, 2, 3].map((n) => (
                <div key={n} className={`jk-dot${step >= n ? " active" : ""}`} />
              ))}
            </div>
          </div>

          {phase === "roles" && (
            <div className="jk-roles jk-animate-left">
              {ROLES.map((role, i) => (
                <div
                  key={role.id}
                  className="jk-card jk-animate-up"
                  style={{ animationDelay: `${0.35 + i * 0.1}s` }}
                  onClick={() => goToLogin(role)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && goToLogin(role)}
                  aria-label={`Select role: ${role.cta}`}
                >
                  <div className="jk-card-num">{role.num}</div>
                  <div className="jk-card-title">{role.title}</div>
                  <div className="jk-card-desc">{role.desc}</div>
                  <span className="jk-cta">
                    {role.cta}
                    <span className="jk-cta-arrow" aria-hidden="true">-&gt;</span>
                  </span>
                </div>
              ))}
            </div>
          )}

          {phase === "login" && selectedRole && (
            <div className="jk-login jk-animate-left">
              <button className="jk-back-btn" onClick={goBack} aria-label="Back to role selection">
                &larr; All roles
              </button>

              <div className="jk-pill">
                <span className="jk-pill-dot" />
                {selectedRole.note}
              </div>

              <h2 className="jk-form-title">{formHeading}</h2>
              <p className="jk-form-sub">{formSub}</p>

              {successMessage && <div className="jk-success-msg" role="status">{successMessage}</div>}
              {infoMessage && <div className="jk-info-msg">{infoMessage}</div>}

              <div className="jk-tabs" role="tablist">
                {["login", "register"].map((m) => (
                  <button
                    key={m}
                    role="tab"
                    aria-selected={mode === m}
                    className={`jk-tab${mode === m ? " active" : ""}`}
                    onClick={() => {
                      setMode(m);
                      setErrors({});
                      setInfoMessage("");
                      setOtpSent(false);
                      setForm((prev) => ({ ...prev, otp: "" }));
                    }}
                  >
                    {m === "login" ? "Sign In" : "Register"}
                  </button>
                ))}
              </div>

              <div className="jk-tabs" role="tablist" aria-label="Authentication method">
                {["email", "phone"].map((method) => (
                  <button
                    key={method}
                    type="button"
                    role="tab"
                    aria-selected={authMethod === method}
                    className={`jk-tab${authMethod === method ? " active" : ""}`}
                    onClick={() => {
                      setAuthMethod(method);
                      setErrors({});
                      setInfoMessage("");
                      setOtpSent(false);
                      setForm((prev) => ({ ...prev, otp: "" }));
                    }}
                  >
                    {method === "email" ? "Email" : "Phone OTP"}
                  </button>
                ))}
              </div>

              <button className="jk-google-btn" onClick={handleGoogle} type="button">
                <GoogleIcon />
                Continue with Google
              </button>

              <div className="jk-or-row" aria-hidden="true">
                <div className="jk-or-line" />
                <span className="jk-or-text">or</span>
                <div className="jk-or-line" />
              </div>

              <form onSubmit={handleSubmit} noValidate>
                {authMethod === "email" && (
                  <>
                    <div className="jk-field">
                      <label className="jk-label" htmlFor="jk-email">Email Address</label>
                      <input
                        id="jk-email"
                        name="email"
                        type="email"
                        className={`jk-input${errors.email ? " error" : ""}`}
                        placeholder="your@email.com"
                        value={form.email}
                        onChange={handleChange}
                        autoComplete="email"
                      />
                      {errors.email && <p className="jk-error-msg">{errors.email}</p>}
                    </div>

                    <div className="jk-field">
                      <label className="jk-label" htmlFor="jk-password">Password</label>
                      <input
                        id="jk-password"
                        name="password"
                        type="password"
                        className={`jk-input${errors.password ? " error" : ""}`}
                        placeholder="........"
                        value={form.password}
                        onChange={handleChange}
                        autoComplete={mode === "login" ? "current-password" : "new-password"}
                      />
                      {errors.password && <p className="jk-error-msg">{errors.password}</p>}
                    </div>
                  </>
                )}

                {authMethod === "phone" && (
                  <>
                    <div className="jk-field">
                      <label className="jk-label" htmlFor="jk-phone">Phone Number</label>
                      <input
                        id="jk-phone"
                        name="phone"
                        type="tel"
                        className={`jk-input${errors.phone ? " error" : ""}`}
                        placeholder="+919876543210"
                        value={form.phone}
                        onChange={handleChange}
                        autoComplete="tel"
                      />
                      {errors.phone && <p className="jk-error-msg">{errors.phone}</p>}
                    </div>

                    {otpSent && (
                      <div className="jk-field">
                        <label className="jk-label" htmlFor="jk-otp">OTP Code</label>
                        <input
                          id="jk-otp"
                          name="otp"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          className={`jk-input${errors.otp ? " error" : ""}`}
                          placeholder="6-digit code"
                          value={form.otp}
                          onChange={handleChange}
                        />
                        {errors.otp && <p className="jk-error-msg">{errors.otp}</p>}
                      </div>
                    )}
                  </>
                )}

                {mode === "login" && authMethod === "email" && (
                  <div className="jk-forgot-row">
                    <button
                      className="jk-forgot-btn"
                      type="button"
                      onClick={handleForgotPassword}
                      disabled={loading}
                    >
                      Forgot password?
                    </button>
                  </div>
                )}

                {mode === "register" && authMethod === "email" && (
                  <div className="jk-field">
                    <label className="jk-label" htmlFor="jk-confirm">Confirm Password</label>
                    <input
                      id="jk-confirm"
                      name="confirm"
                      type="password"
                      className={`jk-input${errors.confirm ? " error" : ""}`}
                      placeholder="........"
                      value={form.confirm}
                      onChange={handleChange}
                      autoComplete="new-password"
                    />
                    {errors.confirm && <p className="jk-error-msg">{errors.confirm}</p>}
                  </div>
                )}

                <button className="jk-submit" type="submit" disabled={loading}>
                  {loading
                    ? "Please wait..."
                    : authMethod === "phone"
                      ? otpSent
                        ? "Verify OTP ->"
                        : "Send OTP ->"
                      : mode === "login"
                        ? "Continue ->"
                        : "Create Account ->"}
                </button>

                {errors.submit && <p className="jk-submit-err">{errors.submit}</p>}

                {errors.needsVerification && authMethod === "email" && (
                  <div className="jk-resend-row">
                    <button
                      type="button"
                      className="jk-resend-btn"
                      onClick={handleResendVerification}
                      disabled={loading}
                    >
                      Resend verification email
                    </button>
                  </div>
                )}
              </form>

              <p className="jk-switch">
                {mode === "login" ? (
                  <>
                    New here?{" "}
                    <button className="jk-switch-btn" onClick={() => setMode("register")} type="button">
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    Already a member?{" "}
                    <button className="jk-switch-btn" onClick={() => setMode("login")} type="button">
                      Sign in
                    </button>
                  </>
                )}
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

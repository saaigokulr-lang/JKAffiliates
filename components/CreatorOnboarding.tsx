"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase-client";
import JKStyles from "./JKStyles";

type Role = "designer" | "affiliate";

type CreatorOnboardingProps = {
  role: Role;
};

const COPY: Record<Role, {
  eyebrow: string;
  greeting: string;
  tagline: string;
  sub: string;
  formTitle: string;
  formSub: string;
  cta: string;
  dashboardPath: string;
  brandLabel: string;
  brandPlaceholder: string;
}> = {
  designer: {
    eyebrow: "Onboarding \u00b7 Designer",
    greeting: "Welcome,",
    tagline: "designer.",
    sub: "A few essentials and your private dashboard is ready. You don\u2019t need to share your store URLs \u2014 your bundles live here.",
    formTitle: "Tell us about you.",
    formSub: "Mandatory fields create your dashboard. Everything else can be edited later.",
    cta: "Create dashboard",
    dashboardPath: "/designer/dashboard",
    brandLabel: "Studio / Brand name",
    brandPlaceholder: "Your label",
  },
  affiliate: {
    eyebrow: "Onboarding \u00b7 Stylist",
    greeting: "Welcome,",
    tagline: "stylist.",
    sub: "Tell us who you are. Your stylist dashboard goes live the moment you save \u2014 no approval gate to enter.",
    formTitle: "A bit about you.",
    formSub: "Just the essentials. Use the dashboard to add product bundles after.",
    cta: "Create dashboard",
    dashboardPath: "/affiliate/dashboard",
    brandLabel: "Display name",
    brandPlaceholder: "How shoppers will see you",
  },
};

export default function CreatorOnboarding({ role }: CreatorOnboardingProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const copy = COPY[role];

  const [form, setForm] = useState({
    full_name: "",
    brand_name: "",
    phone: "",
    country: "",
    city: "",
    about: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitState, setSubmitState] = useState<"idle" | "saving" | "done">("idle");
  const [successMessage, setSuccessMessage] = useState("");
  const [needsAuth, setNeedsAuth] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (cancelled) return;
      if (!auth.user) {
        setNeedsAuth(true);
        return;
      }
      setUserEmail(auth.user.email ?? null);
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, brand_name, phone, country, city, about")
        .eq("id", auth.user.id)
        .maybeSingle();
      if (profile && !cancelled) {
        setForm((current) => ({
          full_name: profile.full_name ?? current.full_name,
          brand_name: profile.brand_name ?? current.brand_name,
          phone: profile.phone ?? current.phone,
          country: profile.country ?? current.country,
          city: profile.city ?? current.city,
          about: profile.about ?? current.about,
        }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (!form.full_name.trim()) next.full_name = "Required";
    if (!form.brand_name.trim()) next.brand_name = "Required";
    if (!form.phone.trim()) next.phone = "Required";
    else if (!/^\+?[0-9\s\-]{7,18}$/.test(form.phone)) next.phone = "Use digits, optional + prefix";
    if (!form.country.trim()) next.country = "Required";
    if (!form.city.trim()) next.city = "Required";
    return next;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    setErrors({});
    setSubmitState("saving");

    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setNeedsAuth(true);
      setSubmitState("idle");
      return;
    }

    // Don\u2019t clobber an existing admin role when re-onboarding. We only flip
    // role from \u2018shopper\u2019 (or null) to the chosen creator role.
    const { data: existing } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", auth.user.id)
      .maybeSingle();
    const existingRole = (existing?.role as "shopper" | "designer" | "affiliate" | "admin" | null) || "shopper";
    const nextRole: Role | "admin" = existingRole === "admin" ? "admin" : role;

    const payload = {
      id: auth.user.id,
      email: auth.user.email,
      role: nextRole,
      full_name: form.full_name.trim(),
      brand_name: form.brand_name.trim(),
      phone: form.phone.trim(),
      country: form.country.trim(),
      city: form.city.trim(),
      about: form.about.trim() || null,
      onboarded_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from("profiles").upsert(payload, { onConflict: "id" });
    if (error) {
      setErrors({ submit: error.message });
      setSubmitState("idle");
      return;
    }

    setSuccessMessage("Saved. Opening your dashboard...");
    setSubmitState("done");
    setTimeout(() => {
      router.push(copy.dashboardPath);
      router.refresh();
    }, 900);
  };

  if (needsAuth) {
    return (
      <main className="jk-root">
        <JKStyles />
        <div className="jk-page" style={{ alignItems: "center", justifyContent: "center" }}>
          <div className="jk-card" style={{ maxWidth: 460, textAlign: "center" }}>
            <div className="jk-eyebrow">Sign in required</div>
            <h2 className="jk-display jk-h2" style={{ marginTop: 14 }}>One step back.</h2>
            <p className="jk-copy" style={{ margin: "16px auto 22px" }}>
              You need to be signed in to set up your {role} dashboard. We&apos;ll bring you straight back here after.
            </p>
            <button
              className="jk-btn"
              onClick={() => router.push(`/login?redirect=/onboarding/${role}`)}
            >
              Go to sign in
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="jk-root">
      <JKStyles />
      <div className="jk-split">
        <section className="jk-split-left">
          <div className="jk-brand jk-anim-in">JK \u00b7 Affiliate Store</div>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", paddingBottom: 40 }}>
            <h1 className="jk-display jk-h1 jk-anim-up" style={{ marginBottom: 24 }}>
              {copy.greeting}
            </h1>
            <p className="jk-display jk-h2 jk-anim-up" style={{ animationDelay: "0.1s", marginBottom: 28 }}>
              <em>{copy.tagline}</em>
            </p>
            <div className="jk-rule jk-anim-up" style={{ animationDelay: "0.2s", marginBottom: 22 }} />
            <p className="jk-copy jk-anim-up" style={{ animationDelay: "0.3s" }}>
              {copy.sub}
            </p>
            {userEmail && (
              <p className="jk-eyebrow jk-anim-in" style={{ marginTop: 36, animationDelay: "0.4s" }}>
                Signed in as {userEmail}
              </p>
            )}
          </div>
          <div className="jk-deco" aria-hidden>JK.</div>
        </section>

        <section className="jk-split-right">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span className="jk-eyebrow">{copy.eyebrow}</span>
            <button className="jk-back" onClick={() => router.push("/login")}>&larr; Back</button>
          </div>

          <h2 className="jk-display jk-h2" style={{ fontStyle: "italic" }}>{copy.formTitle}</h2>
          <p className="jk-copy" style={{ marginTop: -8 }}>{copy.formSub}</p>

          {successMessage && <div className="jk-success-msg" role="status">{successMessage}</div>}

          <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div className="jk-grid-2">
              <label className="jk-field">
                <span className="jk-label">Full name *</span>
                <input className={`jk-input${errors.full_name ? " error" : ""}`} name="full_name" value={form.full_name} onChange={handleChange} placeholder="Neha Sharma" />
                {errors.full_name && <span className="jk-error-msg">{errors.full_name}</span>}
              </label>

              <label className="jk-field">
                <span className="jk-label">{copy.brandLabel} *</span>
                <input className={`jk-input${errors.brand_name ? " error" : ""}`} name="brand_name" value={form.brand_name} onChange={handleChange} placeholder={copy.brandPlaceholder} />
                {errors.brand_name && <span className="jk-error-msg">{errors.brand_name}</span>}
              </label>

              <label className="jk-field">
                <span className="jk-label">Phone *</span>
                <input className={`jk-input${errors.phone ? " error" : ""}`} name="phone" value={form.phone} onChange={handleChange} placeholder="+91 98765 43210" />
                {errors.phone && <span className="jk-error-msg">{errors.phone}</span>}
              </label>

              <label className="jk-field">
                <span className="jk-label">Country *</span>
                <input className={`jk-input${errors.country ? " error" : ""}`} name="country" value={form.country} onChange={handleChange} placeholder="India" />
                {errors.country && <span className="jk-error-msg">{errors.country}</span>}
              </label>

              <label className="jk-field" style={{ gridColumn: "1 / -1" }}>
                <span className="jk-label">City *</span>
                <input className={`jk-input${errors.city ? " error" : ""}`} name="city" value={form.city} onChange={handleChange} placeholder="Bengaluru" />
                {errors.city && <span className="jk-error-msg">{errors.city}</span>}
              </label>

              <label className="jk-field" style={{ gridColumn: "1 / -1" }}>
                <span className="jk-label">About (optional)</span>
                <textarea className="jk-textarea" name="about" value={form.about} onChange={handleChange} rows={3} placeholder="A line or two about your taste, your store, your style \u2014 for your dashboard header only." />
              </label>
            </div>

            {errors.submit && <p className="jk-error-msg" style={{ marginTop: 4 }}>{errors.submit}</p>}

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 12 }}>
              <button type="submit" className="jk-btn" disabled={submitState !== "idle"}>
                {submitState === "saving" ? "Saving..." : submitState === "done" ? "Done" : `${copy.cta} \u2192`}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}

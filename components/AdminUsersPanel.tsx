"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase-client";
import JKStyles from "./JKStyles";

type Role = "shopper" | "designer" | "affiliate" | "admin";

type CreatorStatus = "pending" | "approved" | "rejected";

type UserRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  brand_name: string | null;
  role: Role;
  creator_status: CreatorStatus;
  created_at: string | null;
  onboarded_at: string | null;
};

const ROLES: Role[] = ["shopper", "designer", "affiliate", "admin"];

export default function AdminUsersPanel() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [authState, setAuthState] = useState<"checking" | "guest" | "non_admin" | "admin" | "no_admins">("checking");
  const [users, setUsers] = useState<UserRow[]>([]);
  const [me, setMe] = useState<{ id: string; email: string | null } | null>(null);
  const [filter, setFilter] = useState<string>("");
  const [roleFilter, setRoleFilter] = useState<"all" | Role>("all");
  const [busyFor, setBusyFor] = useState<string>("");
  const [toast, setToast] = useState<string>("");

  const refresh = useCallback(async () => {
    const { data } = await supabase
      .from("profiles")
      .select("id, email, full_name, brand_name, role, creator_status, created_at, onboarded_at")
      .order("created_at", { ascending: false });
    setUsers((data || []) as UserRow[]);
  }, [supabase]);

  const setCreatorStatus = async (u: UserRow, status: CreatorStatus) => {
    if (u.creator_status === status) return;
    setBusyFor(u.id);
    const { data, error } = await supabase.rpc("admin_set_creator_status", {
      target_id: u.id,
      new_status: status,
    });
    setBusyFor("");
    if (error) return setToast(error.message);
    setToast(`${u.email || u.id.slice(0, 8)} creator status set to ${data ?? status}.`);
    setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, creator_status: (data as CreatorStatus) ?? status } : x)));
  };

  // Boot: check auth + role. If no admin exists in the system at all and the
  // viewer is signed in, surface the bootstrap path so they can claim the slot.
  useEffect(() => {
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return setAuthState("guest");
      setMe({ id: auth.user.id, email: auth.user.email ?? null });

      const { data: prof } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", auth.user.id)
        .maybeSingle();

      if (prof?.role === "admin") {
        setAuthState("admin");
        return;
      }

      // Not admin themselves — check whether ANY admin exists. If none, the
      // first-claim path is open.
      const { count } = await supabase
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .eq("role", "admin");
      setAuthState((count ?? 0) === 0 ? "no_admins" : "non_admin");
    })();
  }, [supabase]);

  useEffect(() => {
    if (authState === "admin") refresh();
  }, [authState, refresh]);

  const visible = useMemo(() => {
    const term = filter.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (!term) return true;
      return (
        (u.email || "").toLowerCase().includes(term) ||
        (u.full_name || "").toLowerCase().includes(term) ||
        (u.brand_name || "").toLowerCase().includes(term)
      );
    });
  }, [users, filter, roleFilter]);

  const counts = useMemo(() => {
    const out: Record<"total" | Role, number> = { total: users.length, shopper: 0, designer: 0, affiliate: 0, admin: 0 };
    for (const u of users) out[u.role]++;
    return out;
  }, [users]);

  const setRole = async (u: UserRow, newRole: Role) => {
    if (u.role === newRole) return;
    if (newRole === "shopper" && u.role === "admin" && me?.id === u.id) {
      if (!window.confirm("Demoting yourself will lock you out of /admin. Continue?")) return;
    }
    setBusyFor(u.id);
    const { error } = await supabase
      .from("profiles")
      .update({ role: newRole, updated_at: new Date().toISOString() })
      .eq("id", u.id);
    setBusyFor("");
    if (error) return setToast(error.message);
    setToast(`${u.email || u.full_name || u.id.slice(0, 8)} is now ${newRole}.`);
    setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, role: newRole } : x)));
    // If they demoted themselves, kick them out.
    if (newRole !== "admin" && me?.id === u.id) {
      setTimeout(() => router.push("/"), 600);
    }
  };

  const claimFirstAdmin = async () => {
    setBusyFor("bootstrap");
    const { data, error } = await supabase.rpc("claim_first_admin");
    setBusyFor("");
    if (error) return setToast(error.message);
    if (data === true) {
      setToast("You're now the first admin. Reloading...");
      setTimeout(() => router.refresh(), 800);
    } else {
      setToast("An admin already exists. Ask them to promote you.");
      setAuthState("non_admin");
    }
  };

  if (authState === "checking") {
    return <main className="jk-root"><JKStyles /><div className="jk-page"><p className="jk-copy">Checking access...</p></div></main>;
  }

  if (authState === "guest") {
    return (
      <main className="jk-root"><JKStyles />
        <div className="jk-page" style={{ alignItems: "center", justifyContent: "center" }}>
          <div className="jk-card" style={{ maxWidth: 460, textAlign: "center" }}>
            <h2 className="jk-display jk-h2" style={{ fontStyle: "italic" }}>Sign in first.</h2>
            <p className="jk-copy" style={{ margin: "16px auto 22px" }}>You need an account to manage admins.</p>
            <button className="jk-btn" onClick={() => router.push("/admin/login")}>Go to admin sign in</button>
          </div>
        </div>
      </main>
    );
  }

  if (authState === "no_admins") {
    return (
      <main className="jk-root"><JKStyles />
        <div className="jk-page" style={{ alignItems: "center", justifyContent: "center" }}>
          <div className="jk-card" style={{ maxWidth: 520, textAlign: "center" }}>
            <div className="jk-eyebrow">First-time setup</div>
            <h2 className="jk-display jk-h2" style={{ marginTop: 12, fontStyle: "italic" }}>Claim admin.</h2>
            <p className="jk-copy" style={{ margin: "16px auto 22px" }}>
              No admin exists in the system yet. As the signed-in account <strong>{me?.email}</strong>, you can claim the first admin slot. After that, only existing admins can promote others.
            </p>
            {toast && <p className="jk-error-msg">{toast}</p>}
            <button className="jk-btn" onClick={claimFirstAdmin} disabled={busyFor === "bootstrap"}>
              {busyFor === "bootstrap" ? "Claiming..." : "Make me admin →"}
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (authState === "non_admin") {
    return (
      <main className="jk-root"><JKStyles />
        <div className="jk-page" style={{ alignItems: "center", justifyContent: "center" }}>
          <div className="jk-card" style={{ maxWidth: 460, textAlign: "center" }}>
            <h2 className="jk-display jk-h2" style={{ fontStyle: "italic" }}>Admins only.</h2>
            <p className="jk-copy" style={{ margin: "16px auto 22px" }}>
              Your account ({me?.email}) isn&apos;t an admin yet. Ask an existing admin to promote you.
            </p>
            <Link href="/" className="jk-btn-ghost">Back to store</Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="jk-root">
      <JKStyles />
      <style jsx global>{`
        .au-row { display: grid; grid-template-columns: 1.4fr 1fr 0.7fr 0.9fr 1.5fr; gap: 14px; align-items: center; padding: 14px 16px; border-bottom: 1px solid var(--mist); }
        .au-row.head { font-size: 9px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--stone); border-bottom: 1px solid var(--ink); }
        .au-name { font-family: var(--serif); font-size: 16px; line-height: 1.18; }
        .au-meta { font-size: 11px; color: var(--stone); margin-top: 2px; }
        .au-chip { display: inline-flex; align-items: center; padding: 4px 10px; border: 1px solid var(--mist); font-size: 9px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--stone); }
        .au-chip.admin { color: var(--cream); background: var(--ink); border-color: var(--ink); }
        .au-chip.designer { color: #2d6a4f; border-color: rgba(45,106,79,0.5); }
        .au-chip.affiliate { color: #6b3aa0; border-color: rgba(107,58,160,0.5); }
        .au-actions { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
        .au-mini { font-family: var(--sans); font-size: 9px; font-weight: 300; letter-spacing: 0.16em; text-transform: uppercase; padding: 6px 10px; border: 1px solid var(--mist); background: transparent; color: var(--ink); cursor: pointer; transition: background 0.15s, color 0.15s; }
        .au-mini:hover:not(:disabled) { background: var(--ink); color: var(--cream); }
        .au-mini:disabled { opacity: 0.45; cursor: not-allowed; }
        .au-mini.current { background: var(--ink); color: var(--cream); cursor: default; }
      `}</style>
      <div className="jk-page">
        <header className="jk-topbar jk-anim-in">
          <div>
            <div className="jk-brand">JK · Admin · Manage admins & users</div>
            <h1 className="jk-display jk-h1" style={{ marginTop: 14 }}>People.</h1>
            <p className="jk-copy" style={{ marginTop: 14 }}>
              Promote anyone to admin in one click. Demote, switch roles, see who&apos;s signed up. You can&apos;t lose access to your own account by accident — confirms before self-demote.
            </p>
          </div>
          <Link href="/admin" className="jk-back">← Admin home</Link>
        </header>

        <section className="jk-grid-3 jk-anim-up">
          <div className="jk-card"><div className="jk-eyebrow">Total users</div><div className="jk-display jk-h2" style={{ marginTop: 10, fontStyle: "italic" }}>{counts.total}</div></div>
          <div className="jk-card"><div className="jk-eyebrow">Admins</div><div className="jk-display jk-h2" style={{ marginTop: 10, fontStyle: "italic" }}>{counts.admin}</div></div>
          <div className="jk-card"><div className="jk-eyebrow">Designers + stylists</div><div className="jk-display jk-h2" style={{ marginTop: 10, fontStyle: "italic" }}>{counts.designer + counts.affiliate}</div></div>
        </section>

        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "flex-end" }}>
          <label className="jk-field" style={{ flex: 1, minWidth: 280 }}>
            <span className="jk-label">Search</span>
            <input className="jk-input" placeholder="Email, name, or brand…" value={filter} onChange={(e) => setFilter(e.target.value)} />
          </label>
          <div className="jk-field" style={{ minWidth: 220 }}>
            <span className="jk-label">Role filter</span>
            <select className="jk-select" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}>
              <option value="all">All ({counts.total})</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>{r} ({counts[r]})</option>
              ))}
            </select>
          </div>
        </div>

        {toast && (
          <div className="jk-success-msg" role="status" onClick={() => setToast("")} style={{ cursor: "pointer" }}>{toast}</div>
        )}

        <div style={{ border: "1px solid var(--mist)" }}>
          <div className="au-row head">
            <div>User</div><div>Brand / display</div><div>Role</div><div>Creator status</div><div style={{ textAlign: "right" }}>Set role</div>
          </div>
          {visible.length === 0 ? (
            <p className="jk-copy" style={{ padding: 24, textAlign: "center" }}>No users match.</p>
          ) : visible.map((u) => (
            <div key={u.id} className="au-row" style={{ background: u.id === me?.id ? "var(--parchment)" : "transparent" }}>
              <div>
                <div className="au-name">{u.full_name || u.email || "Unnamed"}</div>
                <div className="au-meta">{u.email}{u.id === me?.id ? " · (you)" : ""}{u.onboarded_at ? " · onboarded" : ""}</div>
              </div>
              <div>
                <div className="au-name" style={{ fontSize: 14 }}>{u.brand_name || "—"}</div>
                <div className="au-meta">{u.created_at ? new Date(u.created_at).toLocaleDateString() : ""}</div>
              </div>
              <div>
                <span className={`au-chip ${u.role}`}>{u.role}</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span className={`au-chip ${u.creator_status === "approved" ? "admin" : ""}`} style={{ alignSelf: "flex-start" }}>
                  {u.creator_status || "—"}
                </span>
                {u.role !== "shopper" && u.role !== "admin" && (
                  <div style={{ display: "flex", gap: 4 }}>
                    <button
                      type="button"
                      className={`au-mini${u.creator_status === "approved" ? " current" : ""}`}
                      onClick={() => setCreatorStatus(u, "approved")}
                      disabled={busyFor === u.id || u.creator_status === "approved"}
                      title="Approve as creator — they can now submit products"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className={`au-mini${u.creator_status === "rejected" ? " current" : ""}`}
                      onClick={() => setCreatorStatus(u, "rejected")}
                      disabled={busyFor === u.id || u.creator_status === "rejected"}
                      title="Reject — they cannot submit products"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
              <div className="au-actions">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`au-mini${u.role === r ? " current" : ""}`}
                    onClick={() => setRole(u, r)}
                    disabled={busyFor === u.id || u.role === r}
                    title={u.role === r ? "Current role" : `Set role to ${r}`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Badge, Btn, Field, Modal, inputCls } from "@/components/ui";
import { generatePassword, loginDetailsText, isValidEmail } from "@/lib/staffLogin";

type StaffRow = { id: string; full_name: string; active: boolean };
type Login = { id: string; email: string | null; last_sign_in_at: string | null };
type Credentials = { name: string; email: string; password: string };

const fmtLogin = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "never";

async function callApi(path: string, body: any) {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

// Copy button with a short "Copied" confirmation
function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(text); } catch {
      const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch {}
      document.body.removeChild(ta);
    }
    setDone(true); setTimeout(() => setDone(false), 1500);
  }
  return <Btn variant="ghost" onClick={copy}>{done ? "Copied" : label}</Btn>;
}

function CredentialsCard({ c }: { c: Credentials }) {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return (
    <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm space-y-2">
      <div className="text-xs font-medium text-emerald-800">Share these login details with {c.name}</div>
      <div className="grid grid-cols-[auto,1fr] gap-x-3 gap-y-1">
        <span className="text-slate-500">Username</span><span className="font-mono break-all" data-testid="cred-username">{c.email}</span>
        <span className="text-slate-500">Password</span><span className="font-mono break-all" data-testid="cred-password">{c.password}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        <CopyButton text={loginDetailsText(c.email, c.password, origin, c.name)} label="Copy login details" />
        <CopyButton text={c.password} label="Copy password" />
      </div>
      <div className="text-xs text-slate-500">The password can't be shown again later (it is stored encrypted). You can set a new one any time with Edit login.</div>
    </div>
  );
}

export default function StaffManager() {
  const supabase = createClient();
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [logins, setLogins] = useState<Record<string, Login>>({});
  const [loginsOk, setLoginsOk] = useState(true);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // create form
  const [nf, setNf] = useState({ full_name: "", email: "", password: "" });
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<Credentials | null>(null);

  // edit login
  const [edit, setEdit] = useState<{ id: string; name: string; origName: string; origEmail: string; email: string; password: string } | null>(null);
  const [editErr, setEditErr] = useState("");
  const [editBusy, setEditBusy] = useState(false);
  const [editDone, setEditDone] = useState<{ credentials: Credentials | null; text: string } | null>(null);

  // deactivate confirm
  const [confirmOff, setConfirmOff] = useState<StaffRow | null>(null);
  const [toggleBusy, setToggleBusy] = useState(false);

  async function load() {
    const { data } = await supabase.from("profiles").select("*").eq("role", "staff").order("full_name");
    setStaff(data || []);
    try {
      const res = await fetch("/api/admin/staff-logins");
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "failed");
      setLogins(Object.fromEntries((j.logins || []).map((l: Login) => [l.id, l])));
      setLoginsOk(true);
    } catch { setLoginsOk(false); }
  }
  useEffect(() => { load(); }, []);

  async function createStaff(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null); setCreated(null);
    if (nf.password.length < 8) { setMsg({ kind: "err", text: "Password must be at least 8 characters." }); return; }
    setCreating(true);
    const { ok, data } = await callApi("/api/admin/create-staff", nf);
    setCreating(false);
    if (!ok) { setMsg({ kind: "err", text: data.error || "Could not create the account." }); return; }
    setCreated({ name: data.full_name, email: data.email, password: nf.password });
    setNf({ full_name: "", email: "", password: "" });
    load();
  }

  function openEdit(s: StaffRow) {
    const email = logins[s.id]?.email || "";
    setEditErr(""); setEditDone(null);
    setEdit({ id: s.id, name: s.full_name, origName: s.full_name, origEmail: email, email, password: "" });
  }
  async function saveEdit() {
    if (!edit) return;
    setEditErr("");
    const body: any = { id: edit.id };
    if (edit.name.trim() && edit.name.trim() !== edit.origName) body.full_name = edit.name.trim();
    if (edit.email.trim() && edit.email.trim().toLowerCase() !== edit.origEmail.toLowerCase()) {
      if (!isValidEmail(edit.email)) { setEditErr("Please enter a valid email address."); return; }
      body.email = edit.email.trim();
    }
    if (edit.password) {
      if (edit.password.length < 8) { setEditErr("Password must be at least 8 characters."); return; }
      body.password = edit.password;
    }
    if (Object.keys(body).length === 1) { setEditErr("Nothing has been changed yet."); return; }
    setEditBusy(true);
    const { ok, data } = await callApi("/api/admin/update-staff", body);
    setEditBusy(false);
    if (!ok) { setEditErr(data.error || "Could not save."); return; }
    const finalEmail = body.email ? String(body.email).toLowerCase() : edit.origEmail;
    setEditDone({
      credentials: body.password ? { name: body.full_name || edit.origName, email: finalEmail, password: body.password } : null,
      text: [body.password && "password changed", body.email && "username changed", body.full_name && "name changed"].filter(Boolean).join(", "),
    });
    load();
  }

  async function setActive(s: StaffRow, active: boolean) {
    setToggleBusy(true); setMsg(null);
    const { ok, data } = await callApi("/api/admin/set-staff-active", { id: s.id, active });
    setToggleBusy(false); setConfirmOff(null);
    if (!ok) { setMsg({ kind: "err", text: data.error || "Could not change the status." }); return; }
    setMsg({ kind: "ok", text: active ? `${s.full_name} can sign in again.` : `${s.full_name} is deactivated and can no longer sign in.` });
    load();
  }

  return (
    <div>
      <div className="text-sm font-semibold mb-1 text-ink">Staff members</div>
      <div className="text-xs text-slate-500 mb-3">
        Passwords are stored encrypted, so an existing password can't be shown. Use <b>Edit login</b> to set a new one, then share it with the staff member.
      </div>
      {!loginsOk && (
        <div className="text-xs text-amber-700 mb-3">Usernames could not be loaded. Check that the <b>SUPABASE_SERVICE_ROLE_KEY</b> setting exists in Vercel.</div>
      )}

      <div className="rounded-lg border border-slate-200 divide-y mb-3 bg-white">
        {staff.map((s) => {
          const l = logins[s.id];
          return (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <div className="min-w-0">
                <div className="font-medium text-ink flex items-center gap-2">
                  {s.full_name}
                  <Badge tone={s.active ? "green" : "red"}>{s.active ? "Active" : "Inactive"}</Badge>
                </div>
                <div className="text-xs text-slate-500 break-all">Username: {l?.email || "not available"}</div>
                <div className="text-xs text-slate-400">Last sign-in: {l ? fmtLogin(l.last_sign_in_at) : "not available"}</div>
              </div>
              <div className="flex items-center gap-2">
                <Btn variant="ghost" onClick={() => openEdit(s)}>Edit login</Btn>
                {s.active
                  ? <Btn variant="ghost" onClick={() => setConfirmOff(s)}>Deactivate</Btn>
                  : <Btn variant="ghost" disabled={toggleBusy} onClick={() => setActive(s, true)}>Activate</Btn>}
              </div>
            </div>
          );
        })}
        {!staff.length && <div className="px-4 py-3 text-sm text-slate-400">No staff accounts yet. Add one below.</div>}
      </div>

      {msg && <div className={`text-xs mb-3 ${msg.kind === "ok" ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</div>}

      <form onSubmit={createStaff} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <input placeholder="Full name" required className={inputCls} value={nf.full_name} onChange={(e) => setNf({ ...nf, full_name: e.target.value })} />
        <input placeholder="Email (this is the username)" type="email" required className={inputCls} value={nf.email} onChange={(e) => setNf({ ...nf, email: e.target.value })} />
        <div className="flex gap-2">
          <input placeholder="Password" required autoComplete="off" className={inputCls} value={nf.password} onChange={(e) => setNf({ ...nf, password: e.target.value })} />
          <Btn variant="ghost" onClick={() => setNf({ ...nf, password: generatePassword() })}>Generate</Btn>
        </div>
        <Btn type="submit" disabled={creating} className="sm:col-span-3 justify-center">{creating ? "Creating…" : "Create staff account"}</Btn>
      </form>
      {created && <div className="mt-3"><CredentialsCard c={created} /></div>}

      {/* Edit login */}
      {edit && (
        <Modal title={`Edit login: ${edit.origName}`} onClose={() => { if (!editBusy) { setEdit(null); setEditDone(null); } }}>
          {editDone ? (
            <div className="space-y-3">
              <div className="text-sm text-emerald-700">Saved ({editDone.text}).</div>
              {editDone.credentials && <CredentialsCard c={editDone.credentials} />}
              <Btn onClick={() => { setEdit(null); setEditDone(null); }}>Close</Btn>
            </div>
          ) : (
            <div className="space-y-3">
              <Field label="Name"><input className={inputCls} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
              <Field label="Username (email)">
                <input type="email" className={inputCls} value={edit.email} placeholder={logins[edit.id] ? "" : "Not available"} onChange={(e) => setEdit({ ...edit, email: e.target.value })} />
              </Field>
              <Field label="New password (leave empty to keep their current one)">
                <div className="flex gap-2">
                  <input autoComplete="off" className={inputCls} value={edit.password} placeholder="At least 8 characters" onChange={(e) => setEdit({ ...edit, password: e.target.value })} />
                  <Btn variant="ghost" onClick={() => setEdit({ ...edit, password: generatePassword() })}>Generate</Btn>
                </div>
              </Field>
              <div className="text-xs text-slate-500">You will see the new password on the next screen so you can share it. The staff member can change it later in Settings.</div>
              {editErr && <div className="text-xs text-red-600">{editErr}</div>}
              <div className="flex gap-2">
                <Btn onClick={saveEdit} disabled={editBusy}>{editBusy ? "Saving…" : "Save"}</Btn>
                <Btn variant="ghost" onClick={() => setEdit(null)} disabled={editBusy}>Cancel</Btn>
              </div>
            </div>
          )}
        </Modal>
      )}

      {/* Deactivate confirmation */}
      {confirmOff && (
        <Modal title={`Deactivate ${confirmOff.full_name}?`} onClose={() => { if (!toggleBusy) setConfirmOff(null); }}>
          <div className="text-sm text-slate-600 space-y-2 mb-4">
            <p>They will not be able to sign in, and anyone already signed in is sent out on their next page.</p>
            <p>Their leads stay with them, so reassign any leads that still need calling. You can activate them again any time.</p>
          </div>
          <div className="flex gap-2">
            <Btn variant="danger" onClick={() => setActive(confirmOff, false)} disabled={toggleBusy}>{toggleBusy ? "Working…" : "Deactivate"}</Btn>
            <Btn variant="ghost" onClick={() => setConfirmOff(null)} disabled={toggleBusy}>Cancel</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

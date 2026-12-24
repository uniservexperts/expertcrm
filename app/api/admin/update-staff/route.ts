import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/adminApi";

// Admin edits a staff member's login: username (email), password and/or display name.
export async function POST(req: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const body = await req.json().catch(() => null);
  const { id, full_name, email, password } = body || {};
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  const admin = createAdminClient();
  const { data: target } = await admin.from("profiles").select("id, role, full_name").eq("id", id).single();
  if (!target || target.role !== "staff") {
    return NextResponse.json({ error: "Staff member not found" }, { status: 404 });
  }

  const attrs: any = {};
  if (typeof email === "string" && email.trim()) {
    const e = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
    }
    attrs.email = e;
    attrs.email_confirm = true; // no confirmation email needed for staff logins
  }
  if (typeof password === "string" && password.length > 0) {
    if (password.length < 8) return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
    attrs.password = password;
  }
  const name = typeof full_name === "string" ? full_name.trim() : "";
  if (!Object.keys(attrs).length && !name) {
    return NextResponse.json({ error: "Nothing to change" }, { status: 400 });
  }

  if (Object.keys(attrs).length) {
    const { error } = await admin.auth.admin.updateUserById(id, attrs);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (name && name !== target.full_name) {
    const { error } = await admin.from("profiles").update({ full_name: name }).eq("id", id);
    if (error) return NextResponse.json({ error: `Login updated, but the name could not be saved: ${error.message}` }, { status: 400 });
  }
  return NextResponse.json({ ok: true, changed: { email: !!attrs.email, password: !!attrs.password, name: !!name && name !== target.full_name } });
}

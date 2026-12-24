import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/adminApi";

const BAN_FOREVER = "876000h"; // about 100 years

// Activate or deactivate a staff member. Deactivating also BLOCKS their sign-in
// (they cannot log in or refresh an open session); activating lets them sign in again.
export async function POST(req: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const body = await req.json().catch(() => null);
  const { id, active } = body || {};
  if (!id || typeof active !== "boolean") {
    return NextResponse.json({ error: "id and active (true/false) are required" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: target } = await admin.from("profiles").select("id, role").eq("id", id).single();
  if (!target || target.role !== "staff") {
    return NextResponse.json({ error: "Staff member not found" }, { status: 404 });
  }

  const { error: banErr } = await admin.auth.admin.updateUserById(id, { ban_duration: active ? "none" : BAN_FOREVER });
  if (banErr) return NextResponse.json({ error: `Could not change sign-in access: ${banErr.message}` }, { status: 400 });

  const { error: profErr } = await admin.from("profiles").update({ active }).eq("id", id);
  if (profErr) {
    // keep the two in step: undo the sign-in change
    await admin.auth.admin.updateUserById(id, { ban_duration: active ? BAN_FOREVER : "none" });
    return NextResponse.json({ error: profErr.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true, active });
}

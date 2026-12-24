import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/adminApi";

export const dynamic = "force-dynamic";

// Returns each staff member's username (email) and last sign-in time.
// Passwords are never returned: they are stored encrypted and cannot be read back.
export async function GET() {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const admin = createAdminClient();
  const { data: staffRows, error: staffErr } = await admin.from("profiles").select("id").eq("role", "staff");
  if (staffErr) return NextResponse.json({ error: staffErr.message }, { status: 500 });
  const staffIds = new Set((staffRows || []).map((r: any) => r.id));

  const logins: { id: string; email: string | null; last_sign_in_at: string | null }[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    for (const u of data.users) {
      if (staffIds.has(u.id)) logins.push({ id: u.id, email: u.email || null, last_sign_in_at: u.last_sign_in_at || null });
    }
    if (data.users.length < 1000) break;
  }
  return NextResponse.json({ logins });
}

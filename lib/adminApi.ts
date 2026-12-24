import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Shared guard for the Admin-only API routes: the caller must be signed in AND be an Admin.
export async function requireAdmin(): Promise<{ error: NextResponse } | { error: null; userId: string }> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Not signed in" }, { status: 401 }) };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") {
    return { error: NextResponse.json({ error: "Only Admin can do this" }, { status: 403 }) };
  }
  return { error: null, userId: user.id };
}

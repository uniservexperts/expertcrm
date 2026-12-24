"use client";
import { useEffect } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

// Shown to a staff member whose account the Admin has deactivated. Signs them out.
export default function InactivePage() {
  useEffect(() => {
    createClient().auth.signOut();
  }, []);
  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-navy">
      <div className="w-full max-w-sm rounded-lg p-6 bg-white text-center space-y-3">
        <div className="text-lg font-semibold text-ink">Account deactivated</div>
        <p className="text-sm text-slate-600">
          Your access to the CRM has been switched off. Please contact your Admin if you think this is a mistake.
        </p>
        <Link href="/login" className="inline-block text-sm text-navy3 underline">Back to sign in</Link>
      </div>
    </div>
  );
}

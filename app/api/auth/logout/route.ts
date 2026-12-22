import { NextResponse } from "next/server";
import { clearSessionCookies } from "@/lib/security/session";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/database/supabase";

export async function POST() {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    } catch {
      // ignore
    }
  }
  await clearSessionCookies();
  return NextResponse.json({ ok: true });
}

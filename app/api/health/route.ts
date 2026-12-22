import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/database/supabase";
import { readStore } from "@/lib/database/store";
import { getIstClockParts } from "@/lib/utils/ist-clock";

export async function GET() {
  const store = readStore();
  const ist = getIstClockParts();
  return NextResponse.json({
    ok: true,
    service: "padanisa-platform",
    platformMode: store.platformSettings.mode,
    supabaseConfigured: isSupabaseConfigured(),
    istTime: ist.formatted,
    timestamp: new Date().toISOString(),
  });
}

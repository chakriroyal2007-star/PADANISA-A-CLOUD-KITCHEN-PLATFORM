import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/security/session";
import { mutateStore, readStore } from "@/lib/database/store";

const ProfileUpdateSchema = z.object({
  fullName: z.string().min(2).max(100).optional(),
  mobileNumber: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number.").optional(),
  preferredLanguage: z.enum(["en", "te"]).optional(),
  spicePreference: z.enum(["MILD", "MEDIUM", "SPICY"]).optional(),
  isOnboarded: z.boolean().optional(),
});

export async function GET() {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const store = readStore();
  const addresses = store.addresses.filter((a) => a.userId === auth.user.id);
  return NextResponse.json({ profile: auth.user, addresses });
}

export async function PATCH(req: NextRequest) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  const parsed = ProfileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid profile data." },
      { status: 400 }
    );
  }

  const updated = mutateStore((s) => {
    const p = s.profiles.find((item) => item.id === auth.user.id);
    if (!p) return null;
    if (parsed.data.fullName !== undefined) p.fullName = parsed.data.fullName.trim();
    if (parsed.data.mobileNumber !== undefined) {
      if (parsed.data.mobileNumber !== p.mobileNumber) {
        p.mobileNumber = parsed.data.mobileNumber;
        p.mobileVerified = false; // Explicitly unverified unless separately verified
      }
    }
    if (parsed.data.preferredLanguage !== undefined) {
      p.preferredLanguage = parsed.data.preferredLanguage;
    }
    if (parsed.data.spicePreference !== undefined) {
      p.spicePreference = parsed.data.spicePreference;
    }
    if (parsed.data.isOnboarded !== undefined) {
      p.isOnboarded = parsed.data.isOnboarded;
    }
    return p;
  });

  return NextResponse.json({ ok: true, profile: updated });
}

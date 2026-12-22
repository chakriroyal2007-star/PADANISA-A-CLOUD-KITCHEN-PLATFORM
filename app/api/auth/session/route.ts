import { NextResponse } from "next/server";
import { getAuthenticatedUser, isDevAuthEnabled } from "@/lib/security/session";

export async function GET() {
  const auth = await getAuthenticatedUser();
  const devPartners = isDevAuthEnabled()
    ? {
        admin: "founder@padanisa.in",
        kitchen: "kitchen@padanisa.in",
        rider: "rider1@padanisa.in",
      }
    : undefined;

  if (!auth) {
    return NextResponse.json(
      { authenticated: false, user: null, devPartners },
      { status: 200 }
    );
  }
  return NextResponse.json({
    authenticated: true,
    user: auth.user,
    activeRole: auth.activeRole,
    devPartners,
  });
}

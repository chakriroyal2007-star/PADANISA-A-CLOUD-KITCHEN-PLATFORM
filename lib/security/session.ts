import crypto from "crypto";
import { cookies } from "next/headers";
import type { AppRole, Profile } from "@/types/domain";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/database/supabase";
import { getProfileById, getProfileByEmail } from "@/lib/database/store";

const DEV_COOKIE_NAME = "padanisa_dev_session";
const ROLE_COOKIE_NAME = "padanisa_active_role";

function getDevSecret(): string {
  return process.env.DEV_AUTH_SECRET || "padanisa-local-dev-secret-2026";
}

export function isDevAuthEnabled(): boolean {
  if (process.env.NODE_ENV === "production") {
    return false;
  }
  return process.env.ENABLE_DEV_LOCAL_AUTH === "true" || !isSupabaseConfigured();
}

export function signDevSessionToken(userId: string, role: AppRole): string {
  const payload = Buffer.from(
    JSON.stringify({ userId, role, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getDevSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyDevSessionToken(
  token: string
): { userId: string; role: AppRole } | null {
  try {
    const [payload, sig] = token.split(".");
    if (!payload || !sig) return null;
    const expected = crypto
      .createHmac("sha256", getDevSecret())
      .update(payload)
      .digest("base64url");
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed.userId || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return { userId: parsed.userId, role: parsed.role as AppRole };
  } catch {
    return null;
  }
}

export async function setDevSessionCookie(userId: string, role: AppRole): Promise<void> {
  const cookieStore = await cookies();
  const token = signDevSessionToken(userId, role);
  cookieStore.set(DEV_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: false, // Local dev only
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
}

export async function setActiveRoleCookie(role: AppRole): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ROLE_COOKIE_NAME, role, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
}

export async function clearSessionCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(DEV_COOKIE_NAME);
  cookieStore.delete(ROLE_COOKIE_NAME);
}

export interface AuthContext {
  user: Profile;
  activeRole: AppRole;
}

/**
 * Resolves the currently authenticated user and verifies their server-side roles.
 * Never trusts client-supplied headers or role parameters without DB verification.
 */
export async function getAuthenticatedUser(
  requiredRoles?: AppRole[]
): Promise<AuthContext | null> {
  // 1. Check Supabase Auth if configured
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase.auth.getUser();
      if (data?.user?.email) {
        const profile =
          (await getProfileById(data.user.id)) ??
          (await getProfileByEmail(data.user.email));
        if (profile && !profile.isSuspended) {
          const cookieStore = await cookies();
          const preferredRole = cookieStore.get(ROLE_COOKIE_NAME)?.value as AppRole | undefined;
          const activeRole =
            preferredRole && profile.roles.includes(preferredRole)
              ? preferredRole
              : profile.roles[0] ?? "customer";
          if (requiredRoles && !requiredRoles.some((r) => profile.roles.includes(r))) {
            return null;
          }
          return { user: profile, activeRole };
        }
      }
    } catch {
      // Fall through to dev check if enabled
    }
  }

  // 2. Local Dev Auth (strictly disabled in production)
  if (isDevAuthEnabled()) {
    const cookieStore = await cookies();
    const token = cookieStore.get(DEV_COOKIE_NAME)?.value;
    if (!token) return null;
    const verified = verifyDevSessionToken(token);
    if (!verified) return null;
    const profile = await getProfileById(verified.userId);
    if (!profile || profile.isSuspended) return null;
    if (requiredRoles && !requiredRoles.some((r) => profile.roles.includes(r))) {
      return null;
    }
    const activeRole = profile.roles.includes(verified.role)
      ? verified.role
      : profile.roles[0] ?? "customer";
    return { user: profile, activeRole };
  }

  return null;
}

import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { logEvent } from "@/lib/security/logger";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/database/supabase";
import { isDevAuthEnabled, setActiveRoleCookie, setDevSessionCookie } from "@/lib/security/session";
import { addAuditLog, mutateStore, readStore } from "@/lib/database/store";
import type { AppRole, Profile } from "@/types/domain";

const VerifySchema = z.object({
  email: z.string().email(),
  otp: z.string().regex(/^\d{6,8}$/, "OTP must be 6 to 8 digits."),
  role: z.enum(["customer", "kitchen", "rider", "admin"]).default("customer"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = VerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid OTP format." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const otp = parsed.data.otp;
    const requestedRole = parsed.data.role as AppRole;

    const rl = checkRateLimit(`otp-verify:${email}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many failed attempts. Wait ${rl.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token: otp,
        type: "email",
      });
      if (error || !data.user) {
        return NextResponse.json(
          { error: "Invalid or expired verification code." },
          { status: 401 }
        );
      }

      const bootstrapAdmins = (process.env.ADMIN_EMAILS || "")
        .split(",")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);
      const isBootstrapAdmin = bootstrapAdmins.includes(email);

      const res = mutateStore((s) => {
        let existing = s.profiles.find((p) => p.email.toLowerCase() === email);
        if (!existing) {
          if (requestedRole !== "customer" && !isBootstrapAdmin) {
            return { profile: null, hasAddress: false };
          }
          existing = {
            id: data.user!.id,
            email,
            fullName: isBootstrapAdmin ? "PADANISA Founder" : "",
            mobileVerified: false,
            preferredLanguage: "en",
            spicePreference: "MEDIUM",
            isOnboarded: isBootstrapAdmin,
            isSuspended: false,
            roles: isBootstrapAdmin
              ? ["admin", "kitchen", "rider", "customer"]
              : ["customer"],
            createdAt: new Date().toISOString(),
          };
          s.profiles.push(existing);
        } else if (isBootstrapAdmin) {
          for (const r of ["admin", "kitchen", "rider", "customer"] as const) {
            if (!existing.roles.includes(r)) existing.roles.push(r);
          }
          existing.isOnboarded = true;
        }
        if (isBootstrapAdmin && requestedRole === "rider" && !s.riders.some((r) => r.id === existing!.id)) {
          s.riders.push({
            id: existing!.id,
            fullName: existing!.fullName || "PADANISA Founder (Rider Test)",
            email: existing!.email,
            vehicleType: "Two-Wheeler",
            licenseVerified: true,
            insuranceVerified: true,
            approvalStatus: "APPROVED",
            isOnline: true,
          });
        }
        const hasAddress = s.addresses.some((a) => a.userId === existing!.id);
        return { profile: existing, hasAddress };
      });

      if (!res.profile || !res.profile.roles.includes(requestedRole)) {
        return NextResponse.json(
          { error: "Unauthorized for the selected role." },
          { status: 403 }
        );
      }

      await setActiveRoleCookie(requestedRole);

      return NextResponse.json({
        ok: true,
        user: res.profile,
        activeRole: requestedRole,
        needsOnboarding:
          requestedRole === "customer" && !res.profile.isOnboarded && !res.hasAddress,
      });
    }

    if (!isDevAuthEnabled()) {
      return NextResponse.json(
        { error: "Authentication provider is not configured." },
        { status: 503 }
      );
    }

    const store = readStore();
    const otpRecord = store.devOtps[email];
    if (!otpRecord) {
      return NextResponse.json(
        { error: "No pending verification code found. Please request a new OTP." },
        { status: 401 }
      );
    }
    if (Date.now() > otpRecord.expiresAt) {
      return NextResponse.json(
        { error: "Verification code has expired. Please request a new one." },
        { status: 401 }
      );
    }
    if (otpRecord.attempts >= 5) {
      return NextResponse.json(
        { error: "Maximum OTP attempts exceeded. Request a new code." },
        { status: 429 }
      );
    }

    const suppliedHash = crypto.createHash("sha256").update(otp).digest("hex");
    if (suppliedHash !== otpRecord.codeHash) {
      mutateStore((s) => {
        if (s.devOtps[email]) s.devOtps[email].attempts += 1;
      });
      return NextResponse.json({ error: "Incorrect verification code." }, { status: 401 });
    }

    // Valid OTP — consume it and load/create profile
    const result = mutateStore((s): { profile: Profile | null; hasAddress: boolean; error?: string } => {
      delete s.devOtps[email];
      let profile = s.profiles.find((p) => p.email.toLowerCase() === email) ?? null;

      if (!profile) {
        if (requestedRole !== "customer") {
          return {
            profile: null,
            hasAddress: false,
            error: "Staff/partner accounts must be provisioned by an administrator.",
          };
        }
        profile = {
          id: `cust-${crypto.randomUUID()}`,
          email,
          fullName: "",
          mobileVerified: false,
          preferredLanguage: "en",
          spicePreference: "MEDIUM",
          isOnboarded: false,
          isSuspended: false,
          roles: ["customer"],
          createdAt: new Date().toISOString(),
        };
        s.profiles.push(profile);
        addAuditLog(s, {
          actorId: profile.id,
          actorRole: "customer",
          action: "CUSTOMER_REGISTERED",
          entityType: "profile",
          entityId: profile.id,
          details: { email },
        });
      }

      if (!profile.roles.includes(requestedRole)) {
        return {
          profile: null,
          hasAddress: false,
          error: `Account does not hold '${requestedRole}' authorization.`,
        };
      }
      if (profile.isSuspended) {
        return { profile: null, hasAddress: false, error: "Account is suspended." };
      }

      const hasAddress = s.addresses.some((a) => a.userId === profile!.id);
      if (hasAddress && !profile.isOnboarded) {
        profile.isOnboarded = true;
      }

      return { profile, hasAddress };
    });

    if (!result.profile) {
      return NextResponse.json({ error: result.error }, { status: 403 });
    }

    await setDevSessionCookie(result.profile.id, requestedRole);
    logEvent("info", "user_signed_in", { userId: result.profile.id, role: requestedRole });

    return NextResponse.json({
      ok: true,
      user: result.profile,
      activeRole: requestedRole,
      needsOnboarding:
        requestedRole === "customer" && !result.profile.isOnboarded && !result.hasAddress,
    });
  } catch (err) {
    logEvent("error", "otp_verify_exception", { error: String(err) });
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}

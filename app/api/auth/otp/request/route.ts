import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { logEvent } from "@/lib/security/logger";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/database/supabase";
import { isDevAuthEnabled } from "@/lib/security/session";
import { mutateStore, readStore } from "@/lib/database/store";
import type { AppRole } from "@/types/domain";

const RequestSchema = z.object({
  email: z.string().email(),
  role: z.enum(["customer", "kitchen", "rider", "admin"]).default("customer"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = RequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const role = parsed.data.role as AppRole;

    // Rate limit per email & IP
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    const rl = checkRateLimit(`otp-req:${email}:${ip}`, 5, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many OTP requests. Please wait ${rl.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const store = readStore();
    const domain = email.split("@")[1] ?? "";

    const bootstrapAdmins = (process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const isBootstrapAdmin = bootstrapAdmins.includes(email);

    // For customer sign-ups, enforce configurable allowed email domain policy (default: gmail.com)
    // Staff/admin/rider accounts must already be provisioned in DB (or listed in ADMIN_EMAILS).
    if (role !== "customer" && !isBootstrapAdmin) {
      const existing = store.profiles.find((p) => p.email.toLowerCase() === email);
      if (!existing || !existing.roles.includes(role)) {
        return NextResponse.json(
          {
            error:
              "This account is not provisioned for the selected staff/partner role. Contact the PADANISA administrator.",
          },
          { status: 403 }
        );
      }
      if (existing.isSuspended) {
        return NextResponse.json(
          { error: "Account is suspended. Contact administrator." },
          { status: 403 }
        );
      }
    } else {
      const allowedDomains = store.platformSettings.allowedEmailDomains;
      if (allowedDomains.length > 0 && !allowedDomains.includes(domain)) {
        return NextResponse.json(
          {
            error: `Customer registration currently accepts ${allowedDomains.join(", ")} email addresses.`,
          },
          { status: 400 }
        );
      }
    }

    // Production / Supabase Auth path
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: role === "customer" },
      });
      if (error) {
        logEvent("error", "supabase_otp_failed", { email, message: error.message });
        return NextResponse.json(
          { error: "Failed to send verification code. Please try again." },
          { status: 502 }
        );
      }
      return NextResponse.json({
        ok: true,
        message: "A 6-digit verification code has been sent to your email.",
        cooldownSeconds: 45,
      });
    }

    // Local development auth path (strictly blocked in production)
    if (!isDevAuthEnabled()) {
      return NextResponse.json(
        { error: "Authentication provider is not configured." },
        { status: 503 }
      );
    }

    const existingOtp = store.devOtps[email];
    if (existingOtp && Date.now() - existingOtp.requestedAt < 15_000) {
      return NextResponse.json(
        { error: "Please wait 15 seconds before requesting another code." },
        { status: 429 }
      );
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const codeHash = crypto.createHash("sha256").update(otp).digest("hex");

    mutateStore((s) => {
      s.devOtps[email] = {
        email,
        codeHash,
        expiresAt: Date.now() + 10 * 60 * 1000,
        attempts: 0,
        requestedAt: Date.now(),
      };
    });

    // Log ONLY in local development console (never in production logs, never in HTTP response)
    if (process.env.NODE_ENV !== "production") {
      console.info(`[PADANISA DEV AUTH] 6-digit OTP for ${email}: ${otp}`);
    }
    logEvent("info", "dev_otp_issued", { email, role });

    return NextResponse.json({
      ok: true,
      devMode: true,
      message:
        "Verification code generated (Local Dev Mode: check server terminal for the 6-digit code).",
      cooldownSeconds: 15,
    });
  } catch (err) {
    logEvent("error", "otp_request_exception", { error: String(err) });
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}

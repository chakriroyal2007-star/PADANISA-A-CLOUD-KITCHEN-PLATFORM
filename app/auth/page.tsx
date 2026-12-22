"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  Mail,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { PadanisaHeader } from "@/components/brand/PadanisaHeader";
import type { AppRole } from "@/types/domain";

const ROLE_LABELS: Record<AppRole, string> = {
  customer: "Customer",
  kitchen: "Kitchen Partner",
  rider: "Delivery Partner",
  admin: "Administrator",
};

const ROLE_DASHBOARD: Record<AppRole, string> = {
  customer: "/customer",
  kitchen: "/kitchen",
  rider: "/rider",
  admin: "/admin",
};

function AuthFormInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const roleParam = (searchParams.get("role") as AppRole) || "customer";
  const role: AppRole = ["customer", "kitchen", "rider", "admin"].includes(roleParam)
    ? roleParam
    : "customer";

  const [step, setStep] = useState<"email" | "otp" | "success">("email");
  const [email, setEmail] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", "", "", ""]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [devPartnerEmail, setDevPartnerEmail] = useState<string | null>(null);

  useEffect(() => {
    if (role === "customer") return;
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((d) => {
        if (d?.devPartners?.[role]) {
          setDevPartnerEmail(d.devPartners[role]);
        }
      })
      .catch(() => {});
  }, [role]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send verification code.");
      } else {
        setInfo(data.message);
        setCooldown(data.cooldownSeconds || 30);
        setStep("otp");
        setTimeout(() => inputRefs.current[0]?.focus(), 100);
      }
    } catch {
      setError("We lost the connection. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const verifyCode = async (code: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp: code, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Verification failed.");
        setLoading(false);
      } else {
        setStep("success");
        setTimeout(() => {
          if (data.needsOnboarding) {
            router.push("/customer/onboarding");
          } else {
            router.push(ROLE_DASHBOARD[role]);
          }
        }, 900);
      }
    } catch {
      setError("We lost the connection. Please try again.");
      setLoading(false);
    }
  };

  const handleDigitChange = (idx: number, val: string) => {
    const clean = val.replace(/\D/g, "");
    if (!clean) {
      const next = [...otpDigits];
      next[idx] = "";
      setOtpDigits(next);
      return;
    }
    if (clean.length > 1) {
      // Paste support (6 to 8 digits)
      const chars = clean.slice(0, 8).split("");
      const next = ["", "", "", "", "", "", "", ""];
      chars.forEach((c, i) => {
        next[i] = c;
      });
      setOtpDigits(next);
      const focusIdx = Math.min(7, chars.length);
      inputRefs.current[focusIdx]?.focus();
      if (chars.length === 8) verifyCode(next.join(""));
      return;
    }
    const next = [...otpDigits];
    next[idx] = clean;
    setOtpDigits(next);
    if (idx < 7) {
      inputRefs.current[idx + 1]?.focus();
    }
    if (next.every((d) => d.length === 1)) {
      verifyCode(next.join(""));
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otpDigits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  return (
    <div className="mx-auto grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-border bg-card shadow-2xl lg:grid-cols-12">
      {/* Left Food Photography Panel */}
      <div className="relative hidden lg:col-span-5 lg:flex flex-col justify-between bg-[#102D23] p-8 text-[#FFF1D8]">
        <Image
          src="/food/bhojanam.jpg"
          alt="PADANISA Telugu Cuisine"
          fill
          className="object-cover opacity-40"
        />
        <div className="relative z-10">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF68]/50 bg-[#102D23]/80 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#D4AF68]">
            <Sparkles className="h-3 w-3" /> {ROLE_LABELS[role]} Portal
          </span>
        </div>
        <div className="relative z-10 space-y-2">
          <h2 className="font-editorial text-3xl font-bold leading-snug text-[#FFF1D8]">
            Good food begins here.
          </h2>
          <p className="text-sm text-[#FFF1D8]/85">
            Your favourite Telugu flavours are just a few moments away.
          </p>
          <p className="pt-2 font-telugu text-sm text-[#D4AF68]">
            రుచుల రాగం... ప్రతి ముద్దలో తెలుగుతనం!
          </p>
        </div>
      </div>

      {/* Right Interactive Form */}
      <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
        <Link
          href="/"
          className="inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground mb-6"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to role selection
        </Link>

        {step === "success" ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="py-10 text-center space-y-3"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h1 className="font-editorial text-2xl font-bold">
              You&apos;re in! Welcome to the Padanisa family.
            </h1>
            <p className="text-sm text-muted-foreground">
              Preparing your {ROLE_LABELS[role].toLowerCase()} experience...
            </p>
          </motion.div>
        ) : (
          <>
            <div className="mb-6">
              <span className="inline-block rounded-full bg-[#102D23] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#D4AF68]">
                {ROLE_LABELS[role]} Sign-In
              </span>
              <h1 className="mt-3 font-editorial text-3xl font-bold text-card-foreground">
                {step === "email"
                  ? "Welcome back to good food."
                  : "Enter your verification code"}
              </h1>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {step === "email"
                  ? role === "customer"
                    ? "Sign in effortlessly with your Gmail address — no passwords to remember."
                    : "Enter your administrator-provisioned partner email to receive a one-time code."
                  : `We sent a verification code to ${email}.`}
              </p>

              {devPartnerEmail && step === "email" && (
                <div className="mt-4 rounded-xl border border-[#D4AF68]/50 bg-[#D4AF68]/10 p-3 text-xs flex items-center justify-between gap-2">
                  <span>
                    Dev {ROLE_LABELS[role]}: <strong>{devPartnerEmail}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setEmail(devPartnerEmail)}
                    className="shrink-0 rounded-lg bg-[#102D23] px-3 py-1.5 text-[11px] font-bold text-[#D4AF68]"
                  >
                    Use Email
                  </button>
                </div>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-xl border border-[#701F30]/40 bg-[#701F30]/10 p-3 text-xs text-[#701F30] dark:text-red-300"
              >
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {info && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-700/30 bg-emerald-600/10 p-3 text-xs text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{info}</span>
              </div>
            )}

            {step === "email" ? (
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <div>
                  <label
                    htmlFor="email"
                    className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                    <input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={
                        role === "customer" ? "yourname@gmail.com" : "partner@padanisa.in"
                      }
                      className="w-full rounded-xl border border-border bg-background py-3 pl-10 pr-4 text-sm focus:border-[#D4AF68] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-[#102D23] py-3.5 text-sm font-bold text-[#D4AF68] shadow transition hover:bg-[#173D32] disabled:opacity-50"
                >
                  {loading ? "Sending Verification Code..." : "Continue with Email"}
                </button>

                <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground pt-1">
                  <Lock className="h-3 w-3" />
                  Your email is used strictly for secure verification and order updates.
                </p>
              </form>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-8 gap-1.5 sm:gap-2" aria-label="Verification OTP input">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={8}
                      aria-label={`OTP digit ${idx + 1}`}
                      value={digit}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(idx, e)}
                      className="h-12 w-full rounded-xl border-2 border-border bg-background text-center text-lg sm:text-xl font-bold text-foreground transition focus:border-[#D4AF68] focus:outline-none"
                    />
                  ))}
                </div>

                <button
                  type="button"
                  disabled={loading || otpDigits.join("").length < 6}
                  onClick={() => verifyCode(otpDigits.join(""))}
                  className="w-full rounded-xl bg-[#102D23] py-3.5 text-sm font-bold text-[#D4AF68] shadow transition hover:bg-[#173D32] disabled:opacity-50"
                >
                  {loading ? "Verifying..." : "Verify & Continue"}
                </button>

                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <button
                    type="button"
                    onClick={() => {
                      setStep("email");
                      setOtpDigits(["", "", "", "", "", "", "", ""]);
                    }}
                    className="hover:underline"
                  >
                    Use a different email
                  </button>
                  <button
                    type="button"
                    disabled={cooldown > 0 || loading}
                    onClick={() => handleRequestOtp()}
                    className="font-bold text-[#102D23] dark:text-[#D4AF68] disabled:opacity-50"
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend Code"}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0] dark:bg-background">
      <PadanisaHeader portalLabel="Secure Sign-In" />
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <Suspense fallback={<div className="text-sm text-muted-foreground">Loading...</div>}>
          <AuthFormInner />
        </Suspense>
      </main>
    </div>
  );
}

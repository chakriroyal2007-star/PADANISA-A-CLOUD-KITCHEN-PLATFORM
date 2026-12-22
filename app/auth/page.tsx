"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, KeyRound, Mail, ShieldAlert, CheckCircle2 } from "lucide-react";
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

  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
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

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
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
      }
    } catch {
      setError("Network error while requesting verification code.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Verification failed.");
      } else if (data.needsOnboarding) {
        router.push("/customer/onboarding");
      } else {
        router.push(ROLE_DASHBOARD[role]);
      }
    } catch {
      setError("Network error while verifying code.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-lg">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground mb-5"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to role selection
      </Link>

      <div className="mb-6">
        <span className="inline-block rounded-full bg-[#102D23] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#D4AF68]">
          {ROLE_LABELS[role]} Sign-In
        </span>
        <h1 className="mt-3 font-editorial text-2xl font-bold text-card-foreground">
          Passwordless Email Verification
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {role === "customer"
            ? "Enter your Gmail address to receive a 6-digit one-time code."
            : "Enter your administrator-provisioned partner email to receive an OTP."}
        </p>
        {devPartnerEmail && step === "email" && (
          <div className="mt-3 rounded-xl border border-[#D4AF68]/40 bg-[#D4AF68]/10 p-2.5 text-xs flex items-center justify-between gap-2">
            <span>
              Dev {ROLE_LABELS[role]}: <strong>{devPartnerEmail}</strong>
            </span>
            <button
              type="button"
              onClick={() => setEmail(devPartnerEmail)}
              className="shrink-0 rounded-lg bg-[#102D23] px-2.5 py-1 text-[11px] font-semibold text-[#D4AF68]"
            >
              Use Email
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#701F30]/40 bg-[#701F30]/10 p-3 text-xs text-[#701F30] dark:text-red-300">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {info && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#173D32]/40 bg-[#173D32]/10 p-3 text-xs text-[#102D23] dark:text-[#D4AF68]">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{info}</span>
        </div>
      )}

      {step === "email" ? (
        <form onSubmit={handleRequestOtp} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  role === "customer" ? "yourname@gmail.com" : "partner@padanisa.in"
                }
                className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-4 text-sm focus:border-[#D4AF68] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#102D23] py-3 text-sm font-semibold text-[#FFF1D8] transition hover:bg-[#173D32] disabled:opacity-50"
          >
            {loading ? "Sending Code..." : "Send 6-Digit OTP"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div>
            <label
              htmlFor="otp"
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5"
            >
              6-Digit Verification Code
            </label>
            <div className="relative">
              <KeyRound className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <input
                id="otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-4 text-center text-lg font-bold tracking-[0.4em] focus:border-[#D4AF68] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || otp.length !== 6}
            className="w-full rounded-xl bg-[#102D23] py-3 text-sm font-semibold text-[#FFF1D8] transition hover:bg-[#173D32] disabled:opacity-50"
          >
            {loading ? "Verifying..." : "Verify & Continue"}
          </button>

          <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setOtp("");
              }}
              className="hover:underline"
            >
              Change email
            </button>
            <button
              type="button"
              disabled={cooldown > 0 || loading}
              onClick={handleRequestOtp}
              className="font-semibold text-[#102D23] dark:text-[#D4AF68] disabled:opacity-50"
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function AuthPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PadanisaHeader portalLabel="Secure Verification" />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <Suspense fallback={<div className="text-sm text-muted-foreground">Loading...</div>}>
          <AuthFormInner />
        </Suspense>
      </main>
    </div>
  );
}

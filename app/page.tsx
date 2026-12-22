"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ChefHat,
  ShieldCheck,
  ShoppingBag,
  Truck,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { PadanisaHeader } from "@/components/brand/PadanisaHeader";
import { useAppPrefs } from "@/components/providers/AppProviders";
import type { AppRole } from "@/types/domain";

const ROLE_ROUTES: Record<AppRole, string> = {
  customer: "/customer",
  kitchen: "/kitchen",
  rider: "/rider",
  admin: "/admin",
};

export default function WelcomePage() {
  const { t } = useAppPrefs();
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((data) => {
        if (data?.authenticated && data?.activeRole) {
          const target = ROLE_ROUTES[data.activeRole as AppRole] ?? "/customer";
          router.replace(target);
        } else {
          setCheckingSession(false);
        }
      })
      .catch(() => setCheckingSession(false));
  }, [router]);

  const roleCards = [
    {
      role: "customer" as AppRole,
      title: t.roles.customer.title,
      subtitle: t.roles.customer.subtitle,
      icon: ShoppingBag,
      accent: "from-[#173D32] to-[#102D23]",
      badge: "Public Sign-In",
    },
    {
      role: "kitchen" as AppRole,
      title: t.roles.kitchen.title,
      subtitle: t.roles.kitchen.subtitle,
      icon: ChefHat,
      accent: "from-[#701F30] to-[#4A121E]",
      badge: "Authorized Kitchen",
    },
    {
      role: "rider" as AppRole,
      title: t.roles.rider.title,
      subtitle: t.roles.rider.subtitle,
      icon: Truck,
      accent: "from-[#173D32] to-[#0D231B]",
      badge: "Trusted Partners",
    },
    {
      role: "admin" as AppRole,
      title: t.roles.admin.title,
      subtitle: t.roles.admin.subtitle,
      icon: ShieldCheck,
      accent: "from-[#2A2212] to-[#102D23]",
      badge: "Founder Console",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PadanisaHeader portalLabel="The Telugu Kitchen • Tirupati" />

      <main className="flex-1">
        {/* Cinematic Hero Banner */}
        <section className="relative overflow-hidden bg-[#102D23] text-[#FFF1D8]">
          <div className="absolute inset-0 opacity-35">
            <Image
              src="/branding/padanisa-hero-logo.jpg"
              alt="PADANISA – The Telugu Kitchen"
              fill
              priority
              className="object-cover object-center"
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-b from-[#102D23]/80 via-[#102D23]/75 to-[#102D23]" />

          <div className="relative mx-auto max-w-6xl px-4 py-14 sm:py-20 text-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="mx-auto max-w-3xl"
            >
              <div className="mx-auto mb-6 relative h-28 w-28 sm:h-36 sm:w-36 overflow-hidden rounded-full border-2 border-[#D4AF68] shadow-2xl">
                <Image
                  src="/branding/padanisa-hero-logo.jpg"
                  alt="Official PADANISA Logo"
                  fill
                  className="object-cover"
                />
              </div>

              <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF68]/40 bg-[#173D32]/80 px-4 py-1 text-xs font-medium text-[#D4AF68] mb-4">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Own Kitchen • Own Technology • Own Delivery Network</span>
              </div>

              <h1 className="font-editorial text-4xl sm:text-6xl font-bold tracking-tight text-[#D4AF68]">
                {t.brand.name}{" "}
                <span className="font-telugu text-3xl sm:text-5xl text-[#FFF1D8]">
                  | {t.brand.teluguName}
                </span>
              </h1>
              <p className="mt-2 text-sm sm:text-base uppercase tracking-[0.25em] text-[#FFF1D8]/80">
                {t.brand.title}
              </p>

              <p className="mt-5 font-telugu text-lg sm:text-2xl font-medium text-[#FFF1D8]">
                {t.brand.teluguTagline}
              </p>
              <p className="mt-1 font-editorial italic text-base sm:text-lg text-[#D4AF68]/95">
                {t.brand.englishTagline}
              </p>
            </motion.div>
          </div>
        </section>

        {/* Role Selection Section */}
        <section className="mx-auto max-w-6xl px-4 py-12">
          <div className="text-center mb-8">
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-foreground">
              Choose Your Portal
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {checkingSession
                ? "Checking your active session..."
                : "Select how you would like to continue with PADANISA."}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {roleCards.map((card, idx) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={card.role}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.08 * idx, duration: 0.35 }}
                >
                  <Link
                    href={`/auth?role=${card.role}`}
                    className="group flex h-full flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#D4AF68] hover:shadow-lg"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div
                          className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${card.accent} text-[#D4AF68] shadow`}
                        >
                          <Icon className="h-6 w-6" />
                        </div>
                        <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                          {card.badge}
                        </span>
                      </div>
                      <h3 className="font-editorial text-xl font-bold text-card-foreground group-hover:text-[#9B7A3B] dark:group-hover:text-[#D4AF68]">
                        {card.title}
                      </h3>
                      <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                        {card.subtitle}
                      </p>
                    </div>

                    <div className="mt-6 flex items-center gap-2 text-sm font-semibold text-[#102D23] dark:text-[#D4AF68]">
                      <span>Continue</span>
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card py-6 text-center text-xs text-muted-foreground">
        <p>
          PADANISA – The Telugu Kitchen • Annamayya Nagar, Tirupati • Cash on Delivery
        </p>
      </footer>
    </div>
  );
}

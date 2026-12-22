"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ChefHat,
  ShieldCheck,
  Sparkles,
  Truck,
  UtensilsCrossed,
} from "lucide-react";
import { PadanisaHeader } from "@/components/brand/PadanisaHeader";
import { EDITORIAL_EASE } from "@/lib/design-tokens";
import type { AppRole } from "@/types/domain";

const ROLE_ROUTES: Record<AppRole, string> = {
  customer: "/customer",
  kitchen: "/kitchen",
  rider: "/rider",
  admin: "/admin",
};

export default function WelcomePage() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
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

  const partnerRoles = [
    {
      role: "kitchen" as AppRole,
      title: "The Heart of Padanisa",
      roleLabel: "Kitchen Partner",
      subtitle: "Prepare fresh food and manage kitchen operations.",
      cta: "Enter Kitchen",
      icon: ChefHat,
    },
    {
      role: "rider" as AppRole,
      title: "Deliver Happiness",
      roleLabel: "Delivery Partner",
      subtitle: "Connect our kitchen with every customer's doorstep.",
      cta: "Rider Access",
      icon: Truck,
    },
    {
      role: "admin" as AppRole,
      title: "Padanisa Command",
      roleLabel: "Administrator",
      subtitle: "Manage the complete business ecosystem.",
      cta: "Admin Access",
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0] dark:bg-background text-foreground">
      <PadanisaHeader portalLabel="The Telugu Kitchen • Tirupati" />

      <main className="flex-1">
        {/* Split-Screen Editorial Hero */}
        <section className="relative overflow-hidden border-b border-border">
          <div className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-12">
            {/* Left Editorial Column */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
              className="lg:col-span-7 flex flex-col justify-center px-5 py-10 sm:px-10 lg:py-16"
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="relative h-14 w-14 overflow-hidden rounded-full border-2 border-[#D4AF68] shadow-md">
                  <Image
                    src="/branding/padanisa-hero-logo.jpg"
                    alt="Official PADANISA Logo"
                    fill
                    priority
                    className="object-cover"
                  />
                </div>
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-editorial text-xl font-bold tracking-wide text-[#102D23] dark:text-[#D4AF68]">
                      PADANISA
                    </span>
                    <span className="font-telugu text-base font-semibold text-[#701F30] dark:text-[#FFF1D8]">
                      పదనిస
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                    The Telugu Kitchen
                  </p>
                </div>
              </div>

              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#D4AF68]/50 bg-[#102D23]/5 dark:bg-[#173D32]/60 px-3.5 py-1 text-xs font-semibold text-[#102D23] dark:text-[#D4AF68] mb-4">
                <Sparkles className="h-3.5 w-3.5 text-[#D4AF68]" />
                <span>Freshly Prepared • Direct From Our Kitchen</span>
              </div>

              <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.1] tracking-tight text-[#102D23] dark:text-[#FFF1D8]">
                Rooted in Telugu Tradition.{" "}
                <span className="text-[#701F30] dark:text-[#D4AF68]">
                  Crafted for Every Craving.
                </span>
              </h1>

              <p className="mt-4 font-telugu text-lg sm:text-xl font-medium text-[#173D32] dark:text-[#E8C98E]">
                రుచుల రాగం... ప్రతి ముద్దలో తెలుగుతనం!
              </p>

              <p className="mt-3 max-w-xl text-sm sm:text-base leading-relaxed text-muted-foreground">
                From the first bite of morning to the last meal of the night, experience the
                warmth of authentic Telugu cooking — prepared fresh in Tirupati and delivered
                directly by our trusted team.
              </p>

              {/* Dominant Primary Customer CTA Card */}
              <div className="mt-8">
                <Link
                  href="/auth?role=customer"
                  className="group relative flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 overflow-hidden rounded-2xl bg-[#102D23] p-5 sm:p-6 text-[#FFF1D8] shadow-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-2xl border border-[#D4AF68]/40"
                >
                  <div className="flex items-center gap-4">
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[#D4AF68]/50">
                      <Image
                        src="/food/bhojanam.jpg"
                        alt="Authentic Telugu Bhojanam"
                        fill
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-widest text-[#D4AF68]">
                        Customer Experience
                      </span>
                      <h2 className="font-editorial text-2xl font-bold text-[#FFF1D8]">
                        Experience Padanisa
                      </h2>
                      <p className="mt-0.5 text-xs sm:text-sm text-[#FFF1D8]/80">
                        Discover your next favourite Telugu meal.
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4AF68] px-5 py-3 text-sm font-bold text-[#102D23] shadow transition group-hover:bg-[#E8C98E]">
                    <span>Explore &amp; Order</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              </div>

              {checkingSession && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Checking for your active session...
                </p>
              )}
            </motion.div>

            {/* Right Cinematic Food Photography Mosaic */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.55, delay: 0.1, ease: EDITORIAL_EASE }}
              className="lg:col-span-5 bg-[#102D23] padanisa-kolam-pattern p-6 sm:p-8 flex items-center justify-center"
            >
              <div className="grid w-full max-w-lg grid-cols-2 gap-3.5">
                <div className="col-span-2 relative aspect-[16/10] overflow-hidden rounded-2xl border border-[#D4AF68]/40 shadow-2xl">
                  <Image
                    src="/food/chicken-biryani.jpg"
                    alt="PADANISA Chicken Dum Biryani"
                    fill
                    priority
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-[#FFF1D8]">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-[#D4AF68]">
                        Signature Vindu
                      </p>
                      <p className="font-editorial text-lg font-bold">
                        Authentic Dum Biryani
                      </p>
                    </div>
                    <UtensilsCrossed className="h-4 w-4 text-[#D4AF68]" />
                  </div>
                </div>

                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-[#D4AF68]/30 shadow-lg">
                  <Image
                    src="/food/dosa.jpg"
                    alt="Crispy Golden Masala Dosa"
                    fill
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                  <p className="absolute bottom-2.5 left-3 font-editorial text-sm font-bold text-[#FFF1D8]">
                    Morning Tiffins
                  </p>
                </div>

                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-[#D4AF68]/30 shadow-lg">
                  <Image
                    src="/food/idli.jpg"
                    alt="Ghee Karappodi Idli"
                    fill
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                  <p className="absolute bottom-2.5 left-3 font-editorial text-sm font-bold text-[#FFF1D8]">
                    Ghee Podi Idli
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Refined Partner & Operations Access Strip */}
        <section className="mx-auto max-w-7xl px-5 py-10 sm:px-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9B7A3B] dark:text-[#D4AF68]">
                Kitchen &amp; Delivery Network
              </p>
              <h2 className="font-editorial text-2xl font-bold text-foreground">
                Our Operations Team
              </h2>
            </div>
            <p className="text-xs text-muted-foreground">
              Authorized access for provisioned PADANISA kitchen, delivery, and admin partners.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {partnerRoles.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.role}
                  href={`/auth?role=${card.role}`}
                  className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D4AF68] hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#102D23] text-[#D4AF68]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {card.roleLabel}
                      </span>
                    </div>
                    <h3 className="font-editorial text-lg font-bold text-card-foreground group-hover:text-[#701F30] dark:group-hover:text-[#D4AF68]">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                      {card.subtitle}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-1.5 text-xs font-bold text-[#102D23] dark:text-[#D4AF68]">
                    <span>{card.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card py-6 text-center text-xs text-muted-foreground">
        <p>
          PADANISA – The Telugu Kitchen • Annamayya Nagar, Tirupati • A Symphony of Authentic Telugu Flavours
        </p>
      </footer>
    </div>
  );
}

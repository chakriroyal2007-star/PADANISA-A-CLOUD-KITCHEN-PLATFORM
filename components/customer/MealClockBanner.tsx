"use client";

import React from "react";
import { Clock, Moon, Sun, Sunrise, Sunset } from "lucide-react";
import type { ServicePeriod, ServicePeriodCode } from "@/types/domain";

const PERIOD_ICONS: Record<ServicePeriodCode, React.ComponentType<{ className?: string }>> = {
  UDAYAM: Sunrise,
  VINDU: Sun,
  CHIRUTHINDI: Sunset,
  RATRI_VINDU: Moon,
};

interface MealClockBannerProps {
  istTimeFormatted: string;
  activePeriod: ServicePeriod | null;
  nextPeriod: ServicePeriod | null;
  servicePeriods: ServicePeriod[];
  lang: "en" | "te";
  kitchenOpen: boolean;
}

export function MealClockBanner({
  istTimeFormatted,
  activePeriod,
  nextPeriod,
  servicePeriods,
  lang,
  kitchenOpen,
}: MealClockBannerProps) {
  return (
    <section
      aria-label="PADANISA Smart Meal Clock"
      className="rounded-3xl border border-border bg-card p-5 sm:p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9B7A3B] dark:text-[#D4AF68]">
            PADANISA MEAL CLOCK
          </span>
          <h2 className="font-editorial text-xl sm:text-2xl font-bold text-foreground">
            {activePeriod && kitchenOpen
              ? lang === "te"
                ? `${activePeriod.nameTe} • ఇప్పుడు వడ్డిస్తున్నాము`
                : `${activePeriod.nameEn} • Serving Fresh Now`
              : "Our kitchen is preparing something delicious."}
          </h2>
          {(!activePeriod || !kitchenOpen) && nextPeriod && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              Next service ({nextPeriod.nameEn}) begins at {nextPeriod.startTimeIst} IST.
            </p>
          )}
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted px-3.5 py-1.5 text-xs font-semibold text-foreground">
          <Clock className="h-3.5 w-3.5 text-[#D4AF68]" />
          <span>{istTimeFormatted}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {servicePeriods.map((sp) => {
          const Icon = PERIOD_ICONS[sp.code];
          const isCurrent = activePeriod?.code === sp.code;
          return (
            <div
              key={sp.code}
              className={`flex items-center gap-3 rounded-2xl border p-3 transition ${
                isCurrent
                  ? "border-[#D4AF68] bg-[#102D23] text-[#FFF1D8] shadow-md"
                  : "border-border bg-background text-muted-foreground"
              }`}
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  isCurrent ? "bg-[#D4AF68] text-[#102D23]" : "bg-muted text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold">
                  {lang === "te" ? sp.subtitleTe : sp.subtitleEn}
                </p>
                <p
                  className={`text-[10px] ${
                    isCurrent ? "text-[#D4AF68]" : "text-muted-foreground"
                  }`}
                >
                  {sp.startTimeIst} – {sp.endTimeIst}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

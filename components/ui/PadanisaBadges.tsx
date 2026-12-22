"use client";

import React from "react";

export function DietaryBadge({ type }: { type: "VEG" | "EGG" | "NON_VEG" }) {
  const config =
    type === "VEG"
      ? { color: "border-emerald-700 text-emerald-800 dark:text-emerald-300", dot: "bg-emerald-600", label: "Veg" }
      : type === "EGG"
      ? { color: "border-amber-600 text-amber-800 dark:text-amber-300", dot: "bg-amber-500", label: "Egg" }
      : { color: "border-[#701F30] text-[#701F30] dark:text-red-300", dot: "bg-[#701F30] dark:bg-red-400", label: "Non-Veg" };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border bg-background/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${config.color}`}
    >
      <span className={`h-2 w-2 rounded-full ${config.dot}`} aria-hidden="true" />
      {config.label}
    </span>
  );
}

export function MenuSkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="animate-pulse overflow-hidden rounded-2xl border border-border bg-card p-4 space-y-3"
        >
          <div className="aspect-[4/3] w-full rounded-xl bg-muted" />
          <div className="h-4 w-2/3 rounded bg-muted" />
          <div className="h-3 w-full rounded bg-muted" />
          <div className="h-8 w-24 rounded-lg bg-muted" />
        </div>
      ))}
    </div>
  );
}

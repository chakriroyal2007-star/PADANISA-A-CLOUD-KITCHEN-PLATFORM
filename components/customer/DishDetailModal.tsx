"use client";

import React, { useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Clock, Minus, Plus, ShieldAlert, X } from "lucide-react";
import { DietaryBadge } from "@/components/ui/PadanisaBadges";
import { formatPaise } from "@/lib/utils/cn";
import type { EnrichedMenuItem } from "@/components/customer/FoodCard";
import type { SelectedCustomization } from "@/types/domain";

interface DishDetailModalProps {
  item: EnrichedMenuItem;
  lang: "en" | "te";
  onClose: () => void;
  onAddToBasket: (
    item: EnrichedMenuItem,
    quantity: number,
    customizations: SelectedCustomization[],
    notes: string
  ) => Promise<void>;
}

export function DishDetailModal({
  item,
  lang,
  onClose,
  onAddToBasket,
}: DishDetailModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [selectedCustoms, setSelectedCustoms] = useState<SelectedCustomization[]>([]);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const customExtraPaise = selectedCustoms.reduce((s, c) => s + c.priceDeltaPaise, 0);
  const totalPaise = (item.pricePaise + customExtraPaise) * quantity;

  const handleConfirm = async () => {
    setSubmitting(true);
    await onAddToBasket(item, quantity, selectedCustoms, notes);
    setSubmitting(false);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.nameEn}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-xs sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-border bg-card shadow-2xl"
      >
        <div className="relative h-56 sm:h-64 w-full shrink-0 bg-muted">
          <Image
            src={item.imageUrl || "/food/bhojanam.jpg"}
            alt={item.nameEn}
            fill
            className="object-cover"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dish details"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <DietaryBadge type={item.dietaryType} />
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" /> ~{item.prepTimeMinutes} min
                </span>
                <span className="text-xs text-muted-foreground">• {item.portionSize}</span>
              </div>
              <h2 className="font-editorial text-2xl font-bold">
                {lang === "te" ? item.nameTe : item.nameEn}
              </h2>
              <p className="font-telugu text-sm text-muted-foreground">
                {lang === "te" ? item.nameEn : item.nameTe}
              </p>
            </div>
            <span className="font-editorial text-xl font-bold">
              {formatPaise(item.pricePaise)}
            </span>
          </div>

          <p className="text-sm leading-relaxed text-muted-foreground">
            {lang === "te" ? item.descriptionTe : item.descriptionEn}
          </p>

          {item.ingredients.length > 0 && (
            <div className="rounded-xl bg-muted/60 p-3 text-xs">
              <span className="font-bold">Ingredients: </span>
              <span className="text-muted-foreground">{item.ingredients.join(", ")}</span>
            </div>
          )}

          {item.allergens.length > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-600/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Allergen notice: Contains {item.allergens.join(", ")}. Prepared in a single
                home kitchen where cross-contact may occur.
              </span>
            </div>
          )}

          {item.customizationConfig.map((grp) => (
            <div key={grp.id} className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {lang === "te" ? grp.titleTe : grp.titleEn}
              </p>
              <div className="space-y-2">
                {grp.options.map((opt) => {
                  const active = selectedCustoms.some(
                    (c) => c.groupId === grp.id && c.optionId === opt.id
                  );
                  return (
                    <label
                      key={opt.id}
                      className={`flex items-center justify-between rounded-xl border p-3 text-xs cursor-pointer transition ${
                        active
                          ? "border-[#D4AF68] bg-[#D4AF68]/10 font-semibold"
                          : "border-border hover:bg-muted/40"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => {
                            if (active) {
                              setSelectedCustoms((prev) =>
                                prev.filter(
                                  (c) => !(c.groupId === grp.id && c.optionId === opt.id)
                                )
                              );
                            } else {
                              const next =
                                grp.maxSelect === 1
                                  ? selectedCustoms.filter((c) => c.groupId !== grp.id)
                                  : [...selectedCustoms];
                              next.push({
                                groupId: grp.id,
                                groupTitle: grp.titleEn,
                                optionId: opt.id,
                                optionLabel: opt.labelEn,
                                priceDeltaPaise: opt.priceDeltaPaise,
                              });
                              setSelectedCustoms(next);
                            }
                          }}
                        />
                        {lang === "te" ? opt.labelTe : opt.labelEn}
                      </span>
                      <span>
                        {opt.priceDeltaPaise > 0
                          ? `+${formatPaise(opt.priceDeltaPaise)}`
                          : "Included"}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
              Special Cooking Instructions
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Less oil, extra crispy..."
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex items-center justify-between gap-4 border-t border-border bg-card p-4 sm:p-5">
          <div className="flex items-center gap-3 rounded-xl border border-border px-3 py-2">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="min-w-[20px] text-center text-sm font-bold">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              aria-label="Increase quantity"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            disabled={submitting || item.isSoldOut}
            onClick={handleConfirm}
            className="flex-1 rounded-xl bg-[#102D23] py-3 text-sm font-bold text-[#D4AF68] shadow transition hover:bg-[#173D32] disabled:opacity-50"
          >
            {item.isSoldOut
              ? "Sold Out"
              : submitting
              ? "Adding..."
              : `Add to my basket • ${formatPaise(totalPaise)}`}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

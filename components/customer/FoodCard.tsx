"use client";

import React from "react";
import Image from "next/image";
import { Clock, Heart, Minus, Plus, SlidersHorizontal } from "lucide-react";
import { DietaryBadge } from "@/components/ui/PadanisaBadges";
import { formatPaise } from "@/lib/utils/cn";
import type { MenuItem } from "@/types/domain";

export type EnrichedMenuItem = MenuItem & {
  availableInCurrentPeriod: boolean;
  isOrderableNow: boolean;
  freshBatch: {
    id: string;
    batchCode: string;
    remainingPortions: number;
    availableUntil: string;
  } | null;
};

interface FoodCardProps {
  item: EnrichedMenuItem;
  lang: "en" | "te";
  isFavourite: boolean;
  cartQuantity: number;
  onToggleFavourite: (id: string) => void;
  onOpenDetail: (item: EnrichedMenuItem) => void;
  onQuickAdd: (item: EnrichedMenuItem) => void;
  onUpdateQty: (item: EnrichedMenuItem, nextQty: number) => void;
}

export function FoodCard({
  item,
  lang,
  isFavourite,
  cartQuantity,
  onToggleFavourite,
  onOpenDetail,
  onQuickAdd,
  onUpdateQty,
}: FoodCardProps) {
  const hasCustomizations = item.customizationConfig.length > 0;

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D4AF68]/70 hover:shadow-lg">
      {/* Large 4:3 Food Photography */}
      <div>
        <div
          onClick={() => onOpenDetail(item)}
          className="relative aspect-[4/3] w-full cursor-pointer overflow-hidden bg-muted"
        >
          <Image
            src={item.imageUrl || "/food/bhojanam.jpg"}
            alt={item.nameEn}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className={`object-cover transition-transform duration-300 group-hover:scale-105 ${
              item.isSoldOut ? "grayscale opacity-65" : ""
            }`}
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavourite(item.id);
            }}
            aria-label={isFavourite ? `Remove ${item.nameEn} from favourites` : `Add ${item.nameEn} to favourites`}
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition hover:bg-black/70 active:scale-90"
          >
            <Heart
              className={`h-4 w-4 transition ${
                isFavourite ? "fill-red-500 text-red-500 scale-110" : ""
              }`}
            />
          </button>

          {item.freshBatch && !item.isSoldOut && (
            <span className="absolute left-3 top-3 rounded-full bg-[#102D23]/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#D4AF68] shadow">
              Fresh Batch • {item.freshBatch.remainingPortions} left
            </span>
          )}

          {item.isSoldOut && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/45">
              <span className="rounded-full bg-[#701F30] px-4 py-1.5 text-xs font-bold text-white shadow">
                Today&apos;s batch is finished
              </span>
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <DietaryBadge type={item.dietaryType} />
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
              <Clock className="h-3 w-3" />
              {item.prepTimeMinutes} min
            </span>
          </div>

          <div
            onClick={() => onOpenDetail(item)}
            className="cursor-pointer flex items-start justify-between gap-3"
          >
            <div>
              <h3 className="font-editorial text-lg font-bold leading-snug text-card-foreground group-hover:text-[#701F30] dark:group-hover:text-[#D4AF68]">
                {lang === "te" ? item.nameTe : item.nameEn}
              </h3>
              <p className="font-telugu text-xs text-muted-foreground">
                {lang === "te" ? item.nameEn : item.nameTe}
              </p>
            </div>
            <span className="shrink-0 font-editorial text-lg font-bold text-foreground">
              {formatPaise(item.pricePaise)}
            </span>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-muted-foreground line-clamp-2">
            {lang === "te" ? item.descriptionTe : item.descriptionEn}
          </p>
        </div>
      </div>

      {/* Action Footer */}
      <div className="flex items-center justify-between border-t border-border px-4 py-3 sm:px-5">
        <button
          type="button"
          onClick={() => onOpenDetail(item)}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
        >
          {hasCustomizations && <SlidersHorizontal className="h-3 w-3 text-[#D4AF68]" />}
          <span>{hasCustomizations ? "Customizable" : item.portionSize}</span>
        </button>

        {item.isSoldOut ? (
          <span className="rounded-xl bg-muted px-3.5 py-2 text-xs font-semibold text-muted-foreground">
            Sold Out
          </span>
        ) : cartQuantity > 0 ? (
          <div className="flex items-center gap-3 rounded-xl bg-[#102D23] px-3 py-1.5 text-[#FFF1D8] shadow-sm">
            <button
              type="button"
              onClick={() => onUpdateQty(item, cartQuantity - 1)}
              aria-label={`Decrease quantity of ${item.nameEn}`}
              className="p-0.5 hover:text-[#D4AF68] active:scale-90"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[16px] text-center text-xs font-bold">
              {cartQuantity}
            </span>
            <button
              type="button"
              onClick={() => onUpdateQty(item, cartQuantity + 1)}
              aria-label={`Increase quantity of ${item.nameEn}`}
              className="p-0.5 hover:text-[#D4AF68] active:scale-90"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => (hasCustomizations ? onOpenDetail(item) : onQuickAdd(item))}
            className="rounded-xl bg-[#102D23] px-4 py-2 text-xs font-bold text-[#D4AF68] shadow-sm transition hover:bg-[#173D32] active:scale-95"
          >
            Add to my basket
          </button>
        )}
      </div>
    </article>
  );
}

import type { Coupon, PlatformSettings } from "@/types/domain";

export interface PricingResult {
  subtotalPaise: number;
  discountPaise: number;
  packagingPaise: number;
  deliveryFeePaise: number;
  taxPaise: number;
  totalPayablePaise: number;
  isFreeDeliveryUnlocked: boolean;
  amountNeededForFreeDeliveryPaise: number;
  freeDeliveryMessage: string;
}

/**
 * Server-side monetary calculator using integer paise.
 * Default free delivery rule: food subtotal STRICTLY GREATER THAN ₹200 (> 20000 paise).
 */
export function calculateOrderPricing(params: {
  subtotalPaise: number;
  packagingPaise: number;
  settings: PlatformSettings;
  coupon?: Coupon | null;
  extraZoneFeePaise?: number;
}): PricingResult {
  const { subtotalPaise, packagingPaise, settings, coupon, extraZoneFeePaise = 0 } = params;

  let discountPaise = 0;
  let couponFreeDelivery = false;

  if (coupon && coupon.isActive && subtotalPaise >= coupon.minOrderPaise) {
    if (coupon.discountType === "PERCENTAGE") {
      discountPaise = Math.floor((subtotalPaise * coupon.discountValue) / 100);
      if (coupon.maxDiscountPaise !== undefined && discountPaise > coupon.maxDiscountPaise) {
        discountPaise = coupon.maxDiscountPaise;
      }
    } else if (coupon.discountType === "FIXED") {
      discountPaise = Math.min(subtotalPaise, coupon.discountValue);
    } else if (coupon.discountType === "FREE_DELIVERY") {
      couponFreeDelivery = true;
    }
  }

  // Strictly greater than threshold (e.g. > 20000 paise means ₹201 qualifies, ₹200 does not)
  const isThresholdFreeDelivery = subtotalPaise > settings.freeDeliveryThresholdPaise;
  const isFreeDeliveryUnlocked = isThresholdFreeDelivery || couponFreeDelivery;

  const baseDeliveryFee = settings.standardDeliveryFeePaise + extraZoneFeePaise;
  const deliveryFeePaise = subtotalPaise === 0 ? 0 : isFreeDeliveryUnlocked ? 0 : baseDeliveryFee;

  const taxableBase = Math.max(0, subtotalPaise - discountPaise + packagingPaise);
  const taxPaise = Math.round((taxableBase * settings.taxRateBps) / 10000);
  const totalPayablePaise = taxableBase + deliveryFeePaise + taxPaise;

  // Amount needed to be strictly greater than threshold (threshold + 100 paise for whole ₹1 step)
  const amountNeededForFreeDeliveryPaise = isThresholdFreeDelivery
    ? 0
    : settings.freeDeliveryThresholdPaise + 100 - subtotalPaise;

  const freeDeliveryMessage = isFreeDeliveryUnlocked
    ? "Congratulations! You've unlocked free delivery."
    : `Add ₹${Math.ceil(amountNeededForFreeDeliveryPaise / 100)} more to unlock free delivery.`;

  return {
    subtotalPaise,
    discountPaise,
    packagingPaise,
    deliveryFeePaise,
    taxPaise,
    totalPayablePaise,
    isFreeDeliveryUnlocked,
    amountNeededForFreeDeliveryPaise,
    freeDeliveryMessage,
  };
}

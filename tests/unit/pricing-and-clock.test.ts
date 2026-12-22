import { describe, it, expect } from "vitest";
import { calculateOrderPricing } from "@/lib/pricing/calculator";
import { evaluateSmartMealClock } from "@/lib/utils/ist-clock";
import { validateOrderTransition } from "@/lib/orders/state-machine";
import { haversineDistanceKm } from "@/lib/utils/geo";
import { SEED_SERVICE_PERIODS } from "@/lib/database/seed-menu-data";
import type { PlatformSettings } from "@/types/domain";

const defaultSettings: PlatformSettings = {
  mode: "DEVELOPMENT",
  freeDeliveryThresholdPaise: 20000, // ₹200
  standardDeliveryFeePaise: 3000, // ₹30
  minOrderValuePaise: 5000,
  taxRateBps: 0,
  allowedEmailDomains: ["gmail.com"],
  enabledExtraPeriods: [],
};

describe("Free Delivery Threshold (Strictly > ₹200)", () => {
  it("charges ₹30 delivery fee at ₹199 (19900 paise)", () => {
    const res = calculateOrderPricing({
      subtotalPaise: 19900,
      packagingPaise: 0,
      settings: defaultSettings,
    });
    expect(res.isFreeDeliveryUnlocked).toBe(false);
    expect(res.deliveryFeePaise).toBe(3000);
    expect(res.totalPayablePaise).toBe(22900);
  });

  it("charges ₹30 delivery fee at exactly ₹200 (20000 paise)", () => {
    const res = calculateOrderPricing({
      subtotalPaise: 20000,
      packagingPaise: 0,
      settings: defaultSettings,
    });
    expect(res.isFreeDeliveryUnlocked).toBe(false);
    expect(res.deliveryFeePaise).toBe(3000);
    expect(res.freeDeliveryMessage).toContain("₹1 more");
  });

  it("unlocks free delivery at ₹201 (20100 paise)", () => {
    const res = calculateOrderPricing({
      subtotalPaise: 20100,
      packagingPaise: 0,
      settings: defaultSettings,
    });
    expect(res.isFreeDeliveryUnlocked).toBe(true);
    expect(res.deliveryFeePaise).toBe(0);
    expect(res.totalPayablePaise).toBe(20100);
  });
});

describe("Smart Meal Clock (Asia/Kolkata IST)", () => {
  it("identifies UDAYAM at 08:30 IST", () => {
    // 08:30 IST = 03:00 UTC
    const date = new Date("2026-12-22T03:00:00.000Z");
    const status = evaluateSmartMealClock(SEED_SERVICE_PERIODS, { now: date });
    expect(status.activePeriod?.code).toBe("UDAYAM");
    expect(status.isWithinServiceHours).toBe(true);
  });

  it("identifies closed gap at 11:30 IST and points to VINDU", () => {
    // 11:30 IST = 06:00 UTC
    const date = new Date("2026-12-22T06:00:00.000Z");
    const status = evaluateSmartMealClock(SEED_SERVICE_PERIODS, { now: date });
    expect(status.activePeriod).toBeNull();
    expect(status.nextPeriod?.code).toBe("VINDU");
  });
});

describe("Order State Machine & Authorization", () => {
  it("blocks delivering an order that is only PLACED", () => {
    const res = validateOrderTransition("PLACED", "DELIVERED", "rider");
    expect(res.ok).toBe(false);
  });

  it("blocks customer from accepting their own order", () => {
    const res = validateOrderTransition("PLACED", "KITCHEN_ACCEPTED", "customer");
    expect(res.ok).toBe(false);
  });

  it("allows kitchen to accept a PLACED order", () => {
    const res = validateOrderTransition("PLACED", "KITCHEN_ACCEPTED", "kitchen");
    expect(res.ok).toBe(true);
  });
});

describe("Geo Serviceability Distance", () => {
  it("calculates accurate distance within 3km in Tirupati", () => {
    const d = haversineDistanceKm(13.6256, 79.4244, 13.632, 79.431);
    expect(d).toBeGreaterThan(0.5);
    expect(d).toBeLessThan(3.0);
  });
});

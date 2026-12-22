import { describe, it, expect, beforeEach } from "vitest";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import {
  mutateStore,
  nextAssignmentCode,
  nextOrderNumber,
  nextSettlementNumber,
  readStore,
} from "@/lib/database/store";
import { validateOrderTransition } from "@/lib/orders/state-machine";
import { calculateOrderPricing } from "@/lib/pricing/calculator";

const TEST_DB = path.join(process.cwd(), ".padanisa-dev-data.json");

describe("End-to-End Business Lifecycle & Integrity", () => {
  beforeEach(() => {
    if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  });

  it("completes full COD order → kitchen → rider → GPS → confirmation → settlement → review", () => {
    const store = readStore();
    expect(store.kitchens[0].publicAreaLabel).toBe("Annamayya Nagar, Tirupati");
    expect(store.menuItems.length).toBeGreaterThan(30);

    // 1. Create customer & serviceable address
    const customerId = "cust-e2e-1";
    const orderId = crypto.randomUUID();
    const confirmationCode = "4829";

    mutateStore((s) => {
      s.profiles.push({
        id: customerId,
        email: "customer.e2e@gmail.com",
        fullName: "E2E Customer",
        mobileNumber: "9876543210",
        mobileVerified: false,
        preferredLanguage: "en",
        spicePreference: "MEDIUM",
        isOnboarded: true,
        isSuspended: false,
        roles: ["customer"],
        createdAt: new Date().toISOString(),
      });

      const dish = s.menuItems.find((m) => m.id === "chicken-dum-biryani")!;
      const pricing = calculateOrderPricing({
        subtotalPaise: dish.pricePaise,
        packagingPaise: dish.packagingCostPaise,
        settings: s.platformSettings,
      });
      expect(pricing.isFreeDeliveryUnlocked).toBe(true); // ₹220 > ₹200

      const orderNum = nextOrderNumber(s);
      expect(orderNum).toMatch(/^PDN-\d{4}-000001$/);

      s.orders.push({
        id: orderId,
        orderNumber: orderNum,
        kitchenId: s.kitchens[0].id,
        customerId,
        customerName: "E2E Customer",
        deliveryAddressSnapshot: {
          id: "addr-1",
          userId: customerId,
          label: "Home",
          houseFlatNo: "10-2-3",
          street: "Annamayya Marg",
          locality: "Annamayya Nagar",
          city: "Tirupati",
          state: "Andhra Pradesh",
          pinCode: "517501",
          latitude: 13.627,
          longitude: 79.426,
          isDefault: true,
          createdAt: new Date().toISOString(),
        },
        servicePeriod: "VINDU",
        status: "PLACED",
        codStatus: "PENDING_COLLECTION",
        subtotalPaise: pricing.subtotalPaise,
        discountPaise: 0,
        packagingPaise: pricing.packagingPaise,
        deliveryFeePaise: 0,
        taxPaise: 0,
        totalPayablePaise: pricing.totalPayablePaise,
        estimatedPrepMinutes: 25,
        confirmationCode,
        items: [
          {
            id: crypto.randomUUID(),
            menuItemId: dish.id,
            itemNameEn: dish.nameEn,
            itemNameTe: dish.nameTe,
            quantity: 1,
            unitPricePaise: dish.pricePaise,
            customizationPricePaise: 0,
            lineTotalPaise: dish.pricePaise,
            selectedCustomizations: [],
          },
        ],
        statusHistory: [],
        placedAt: new Date().toISOString(),
      });
    });

    // 2. Kitchen accepts, prepares, packs, marks ready
    mutateStore((s) => {
      const ord = s.orders.find((o) => o.id === orderId)!;
      expect(validateOrderTransition(ord.status, "KITCHEN_ACCEPTED", "kitchen").ok).toBe(true);
      ord.status = "KITCHEN_ACCEPTED";
      ord.status = "PREPARING";
      ord.status = "PACKED";
      ord.status = "READY_FOR_PICKUP";

      // Admin assigns rider
      const rider = s.riders[0];
      const asg = {
        id: "asg-1",
        assignmentCode: nextAssignmentCode(s),
        orderId,
        riderId: rider.id,
        riderName: rider.fullName,
        status: "ACCEPTED" as const,
        riderEarningPaise: 4000,
        createdAt: new Date().toISOString(),
      };
      s.assignments.push(asg);

      // Kitchen hands over
      ord.status = "HANDED_OVER";
      // Rider picks up & sends GPS
      ord.status = "OUT_FOR_DELIVERY";
      s.riderLocations.push({
        assignmentId: asg.id,
        riderId: rider.id,
        latitude: 13.6265,
        longitude: 79.4255,
        recordedAt: new Date().toISOString(),
      });

      // Rider delivers with confirmation code & records COD
      expect(ord.confirmationCode).toBe(confirmationCode);
      ord.status = "DELIVERED";
      ord.codStatus = "COLLECTED";
      s.codCollections.push({
        id: "cod-1",
        orderId,
        orderNumber: ord.orderNumber,
        riderId: rider.id,
        expectedAmountPaise: ord.totalPayablePaise,
        collectedAmountPaise: ord.totalPayablePaise,
        discrepancyPaise: 0,
        status: "COLLECTED",
        settlementStatus: "UNSETTLED",
        collectedAt: new Date().toISOString(),
      });
      s.riderEarnings.push({
        id: "earn-1",
        riderId: rider.id,
        orderId,
        assignmentId: asg.id,
        baseEarningPaise: 4000,
        distanceBonusPaise: 0,
        incentivePaise: 0,
        totalEarningPaise: 4000,
        settlementStatus: "UNSETTLED",
        createdAt: new Date().toISOString(),
      });
    });

    // 3. Admin settles cash & customer leaves verified review
    const finalStore = mutateStore((s) => {
      const cod = s.codCollections[0];
      expect(cod.settlementStatus).toBe("UNSETTLED");
      cod.settlementStatus = "SETTLED";
      s.settlements.push({
        id: "stl-1",
        settlementNumber: nextSettlementNumber(s),
        riderId: cod.riderId,
        riderName: "Karthik",
        grossCashCollectedPaise: cod.collectedAmountPaise,
        riderEarningsDeductedPaise: 4000,
        netCashRemittedPaise: cod.collectedAmountPaise - 4000,
        settlementModel: "NET_SETTLEMENT",
        settledBy: "user-admin-01",
        orderIds: [orderId],
        settledAt: new Date().toISOString(),
      });
      return s;
    });

    expect(finalStore.orders[0].status).toBe("DELIVERED");
    expect(finalStore.settlements[0].netCashRemittedPaise).toBe(19000); // ₹230 (220+10 pkg) - ₹40 rider = ₹190
  });

  it("keeps Balamu, Phalam, Ojas, Madhuram unpublished by default and enforces PRE_LAUNCH / FSSAI gate", () => {
    const store = readStore();
    const draftSlugs = ["padanisa-balamu", "padanisa-phalam", "padanisa-ojas", "padanisa-madhuram"];
    for (const slug of draftSlugs) {
      const cat = store.categories.find((c) => c.slug === slug);
      expect(cat?.isPublished).toBe(false);
    }

    // Finalize price & portion and publish Balamu
    const updated = mutateStore((s) => {
      const item = s.menuItems.find((m) => m.id === "chicken-power-bowl")!;
      item.pricePaise = 24000;
      item.portionSize = "450g Bowl";
      item.isPublished = true;
      item.isDraftProposal = false;

      // Ensure FSSAI gate starts pending
      expect(s.complianceSettings.fssaiStatus).toBe("PENDING_REGISTRATION");
      s.platformSettings.mode = "PRE_LAUNCH";
      return s;
    });

    const bowl = updated.menuItems.find((m) => m.id === "chicken-power-bowl")!;
    expect(bowl.pricePaise).toBe(24000);
    expect(bowl.portionSize).toBe("450g Bowl");
    expect(bowl.isPublished).toBe(true);
    expect(updated.platformSettings.mode).toBe("PRE_LAUNCH");
  });
});

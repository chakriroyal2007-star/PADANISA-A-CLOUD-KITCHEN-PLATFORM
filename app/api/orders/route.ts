import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/security/session";
import {
  addAuditLog,
  addNotification,
  mutateStore,
  nextOrderNumber,
  readStore,
} from "@/lib/database/store";
import { evaluateSmartMealClock } from "@/lib/utils/ist-clock";
import { haversineDistanceKm } from "@/lib/utils/geo";
import { calculateOrderPricing } from "@/lib/pricing/calculator";
import type { Order, OrderItem } from "@/types/domain";

const PlaceOrderSchema = z.object({
  addressId: z.string().min(1),
  couponCode: z.string().optional(),
  specialInstructions: z.string().max(400).optional(),
  idempotencyKey: z.string().min(8).max(128).optional(),
  bypassMealClockInDev: z.boolean().optional(),
});

export async function GET() {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const store = readStore();
  const orders = store.orders
    .filter((o) => o.customerId === auth.user.id)
    .sort((a, b) => b.placedAt.localeCompare(a.placedAt));
  return NextResponse.json({ orders });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedUser(["customer", "admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = PlaceOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid checkout payload." },
      { status: 400 }
    );
  }

  const { addressId, couponCode, specialInstructions, idempotencyKey } = parsed.data;

  const outcome = mutateStore((s) => {
    // 1. Idempotency protection against duplicate order submissions
    if (idempotencyKey && s.idempotency[idempotencyKey]) {
      const prev = s.idempotency[idempotencyKey];
      if (prev.userId === auth.user.id) {
        return { status: prev.status, body: prev.body };
      }
    }

    // 2. Enforce Platform Mode (PRE_LAUNCH blocks commercial ordering on backend)
    if (s.platformSettings.mode === "PRE_LAUNCH") {
      return {
        status: 403,
        body: {
          error:
            "Online ordering is currently disabled in Pre-Launch mode until commercial approvals are confirmed.",
        },
      };
    }

    // 3. Validate Kitchen Open Status
    const kitchen = s.kitchens[0];
    if (!kitchen.isOpen || !kitchen.acceptingOrders) {
      return {
        status: 409,
        body: {
          error: kitchen.pauseReason || "Kitchen is currently closed or paused for new orders.",
        },
      };
    }

    // 4. Smart Meal Clock check (backend IST)
    const clock = evaluateSmartMealClock(s.servicePeriods, {
      enabledExtraPeriods: s.platformSettings.enabledExtraPeriods,
    });
    const allowDevOverride =
      s.platformSettings.mode === "DEVELOPMENT" && parsed.data.bypassMealClockInDev === true;

    if (!clock.activePeriod && !allowDevOverride) {
      return {
        status: 409,
        body: {
          error: clock.nextPeriod
            ? `Kitchen is between service periods. Next opening: ${clock.nextPeriod.nameEn} at ${clock.nextPeriod.startTimeIst} IST.`
            : "Kitchen is outside operating hours.",
        },
      };
    }
    const activePeriodCode = clock.activePeriod?.code ?? "VINDU";

    // 5. Revalidate Address & Serviceability
    const address = s.addresses.find(
      (a) => a.id === addressId && a.userId === auth.user.id
    );
    if (!address) {
      return { status: 404, body: { error: "Selected delivery address not found." } };
    }
    const distKm = haversineDistanceKm(
      kitchen.latitude,
      kitchen.longitude,
      address.latitude,
      address.longitude
    );
    if (distKm > kitchen.maxDeliveryRadiusKm) {
      return {
        status: 422,
        body: {
          error: `Address is ${distKm} km away, outside our ${kitchen.maxDeliveryRadiusKm} km delivery radius.`,
        },
      };
    }

    // 6. Validate Cart Items, Service Period & Atomic Stock/Batch Reservation
    const cart = s.carts[auth.user.id] ?? [];
    if (cart.length === 0) {
      return { status: 400, body: { error: "Your cart is empty." } };
    }

    let subtotalPaise = 0;
    let packagingPaise = 0;
    let maxPrepMinutes = 15;
    const orderItems: OrderItem[] = [];

    for (const ci of cart) {
      const menu = s.menuItems.find((m) => m.id === ci.menuItemId);
      if (!menu || !menu.isPublished || !menu.isActive || menu.isSoldOut) {
        return {
          status: 409,
          body: { error: `${menu?.nameEn ?? "A dish"} is currently sold out or unavailable.` },
        };
      }
      if (!allowDevOverride && !menu.servicePeriods.includes(activePeriodCode)) {
        return {
          status: 409,
          body: {
            error: `${menu.nameEn} is not served during the current service period (${activePeriodCode}).`,
          },
        };
      }

      // Check active Fresh Batch if present
      const batch = s.dailyBatches.find(
        (b) => b.menuItemId === menu.id && b.status === "ACTIVE"
      );
      if (batch) {
        const remaining =
          batch.totalPortions -
          batch.reservedPortions -
          batch.soldPortions -
          batch.wastagePortions;
        if (remaining < ci.quantity) {
          return {
            status: 409,
            body: {
              error: `Only ${remaining} Fresh Batch portion(s) left for ${menu.nameEn}.`,
            },
          };
        }
      }

      if (menu.stockQuantity < ci.quantity) {
        return {
          status: 409,
          body: {
            error: `Insufficient stock for ${menu.nameEn} (${menu.stockQuantity} left).`,
          },
        };
      }

      const customPaise = ci.selectedCustomizations.reduce((acc, c) => {
        const grp = menu.customizationConfig.find((g) => g.id === c.groupId);
        const opt = grp?.options.find((o) => o.id === c.optionId);
        return acc + (opt ? opt.priceDeltaPaise : 0);
      }, 0);

      const lineTotal = (menu.pricePaise + customPaise) * ci.quantity;
      subtotalPaise += lineTotal;
      packagingPaise += menu.packagingCostPaise * ci.quantity;
      maxPrepMinutes = Math.max(maxPrepMinutes, menu.prepTimeMinutes);

      orderItems.push({
        id: crypto.randomUUID(),
        menuItemId: menu.id,
        batchId: batch?.id,
        itemNameEn: menu.nameEn,
        itemNameTe: menu.nameTe,
        quantity: ci.quantity,
        unitPricePaise: menu.pricePaise,
        customizationPricePaise: customPaise,
        lineTotalPaise: lineTotal,
        selectedCustomizations: ci.selectedCustomizations,
        specialInstructions: ci.specialInstructions,
      });
    }

    if (subtotalPaise < s.platformSettings.minOrderValuePaise) {
      return {
        status: 400,
        body: {
          error: `Minimum order value is ₹${Math.round(
            s.platformSettings.minOrderValuePaise / 100
          )}.`,
        },
      };
    }

    // Deduct stock & reserve batch portions atomically
    for (const oi of orderItems) {
      const menu = s.menuItems.find((m) => m.id === oi.menuItemId)!;
      menu.stockQuantity -= oi.quantity;
      if (menu.stockQuantity <= 0) {
        menu.isSoldOut = true;
      }
      if (oi.batchId) {
        const batch = s.dailyBatches.find((b) => b.id === oi.batchId);
        if (batch) {
          batch.reservedPortions += oi.quantity;
        }
      }
    }

    const coupon = couponCode
      ? s.coupons.find(
          (c) => c.code.toUpperCase() === couponCode.trim().toUpperCase() && c.isActive
        )
      : null;

    const pricing = calculateOrderPricing({
      subtotalPaise,
      packagingPaise,
      settings: s.platformSettings,
      coupon,
    });

    const now = new Date().toISOString();
    const orderId = crypto.randomUUID();
    const orderNumber = nextOrderNumber(s);
    const confirmationCode = String(crypto.randomInt(1000, 9999));

    const newOrder: Order = {
      id: orderId,
      orderNumber,
      kitchenId: kitchen.id,
      customerId: auth.user.id,
      customerName: auth.user.fullName || auth.user.email,
      customerMobile: auth.user.mobileNumber,
      deliveryAddressSnapshot: address,
      servicePeriod: activePeriodCode,
      status: "PLACED",
      codStatus: "PENDING_COLLECTION",
      subtotalPaise: pricing.subtotalPaise,
      discountPaise: pricing.discountPaise,
      packagingPaise: pricing.packagingPaise,
      deliveryFeePaise: pricing.deliveryFeePaise,
      taxPaise: pricing.taxPaise,
      totalPayablePaise: pricing.totalPayablePaise,
      appliedCouponCode: coupon?.code,
      specialInstructions,
      estimatedPrepMinutes: maxPrepMinutes + 10,
      confirmationCode,
      items: orderItems,
      statusHistory: [
        {
          id: crypto.randomUUID(),
          orderId,
          previousStatus: null,
          newStatus: "PLACED",
          actorId: auth.user.id,
          actorRole: "customer",
          createdAt: now,
        },
      ],
      placedAt: now,
    };

    s.orders.unshift(newOrder);
    s.carts[auth.user.id] = [];

    // Notify Kitchen & Admin
    s.profiles
      .filter((p) => p.roles.includes("kitchen") || p.roles.includes("admin"))
      .forEach((staff) => {
        addNotification(s, {
          userId: staff.id,
          targetRole: staff.roles.includes("kitchen") ? "kitchen" : "admin",
          title: `New COD Order ${orderNumber}`,
          body: `${newOrder.customerName} placed an order worth ₹${Math.round(
            newOrder.totalPayablePaise / 100
          )}.`,
          link: staff.roles.includes("kitchen") ? "/kitchen" : "/admin",
        });
      });

    addAuditLog(s, {
      actorId: auth.user.id,
      actorRole: "customer",
      action: "ORDER_PLACED_COD",
      entityType: "order",
      entityId: orderId,
      details: { orderNumber, totalPayablePaise: newOrder.totalPayablePaise },
    });

    const responseBody = { ok: true, order: newOrder };
    if (idempotencyKey) {
      s.idempotency[idempotencyKey] = {
        userId: auth.user.id,
        status: 201,
        body: responseBody,
      };
    }

    return { status: 201, body: responseBody };
  });

  return NextResponse.json(outcome.body, { status: outcome.status });
}

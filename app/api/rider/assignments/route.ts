import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/security/session";
import {
  addAuditLog,
  addNotification,
  mutateStore,
  readStore,
} from "@/lib/database/store";
import { isValidCoordinate } from "@/lib/utils/geo";
import { validateOrderTransition } from "@/lib/orders/state-machine";
import { checkRateLimit } from "@/lib/security/rate-limit";

const RiderActionSchema = z.object({
  action: z.enum([
    "toggle_online",
    "accept",
    "reject",
    "arrive_kitchen",
    "pickup",
    "location",
    "deliver",
    "fail",
  ]),
  assignmentId: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  accuracyMeters: z.number().optional(),
  heading: z.number().optional(),
  speedMps: z.number().optional(),
  confirmationCode: z.string().optional(),
  collectedAmountPaise: z.number().int().min(0).optional(),
  reason: z.string().optional(),
});

export async function GET() {
  const auth = await getAuthenticatedUser(["rider", "admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const store = readStore();
  const rider = store.riders.find((r) => r.id === auth.user.id);
  if (!rider && !auth.user.roles.includes("admin")) {
    return NextResponse.json({ error: "Rider profile not found." }, { status: 404 });
  }

  const myAssignments = store.assignments
    .filter((a) => a.riderId === auth.user.id)
    .map((a) => {
      const order = store.orders.find((o) => o.id === a.orderId);
      return {
        ...a,
        order: order
          ? {
              id: order.id,
              orderNumber: order.orderNumber,
              status: order.status,
              customerName: order.customerName,
              customerMobile: order.customerMobile,
              deliveryAddressSnapshot: order.deliveryAddressSnapshot,
              totalPayablePaise: order.totalPayablePaise,
              specialInstructions: order.specialInstructions,
              items: order.items,
              // Confirmation code NEVER sent to rider
            }
          : null,
      };
    });

  const kitchen = store.kitchens[0];
  const myCod = store.codCollections.filter((c) => c.riderId === auth.user.id);
  const myEarnings = store.riderEarnings.filter((e) => e.riderId === auth.user.id);
  const mySettlements = store.settlements.filter((s) => s.riderId === auth.user.id);

  return NextResponse.json({
    rider,
    kitchenPickup: {
      name: kitchen.name,
      exactAddress: kitchen.exactAddress, // Authorized riders receive exact pickup location
      latitude: kitchen.latitude,
      longitude: kitchen.longitude,
    },
    assignments: myAssignments,
    codCollections: myCod,
    earnings: myEarnings,
    settlements: mySettlements,
  });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedUser(["rider", "admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = RiderActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid rider request." }, { status: 400 });
  }

  const data = parsed.data;

  if (data.action === "location") {
    const rl = checkRateLimit(`gps:${auth.user.id}`, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "GPS update rate exceeded." }, { status: 429 });
    }
    if (
      data.latitude === undefined ||
      data.longitude === undefined ||
      !isValidCoordinate(data.latitude, data.longitude)
    ) {
      return NextResponse.json({ error: "Invalid GPS coordinates." }, { status: 400 });
    }
  }

  const result = mutateStore((s) => {
    const rider = s.riders.find((r) => r.id === auth.user.id);
    if (!rider) return { status: 404, body: { error: "Rider profile not found." } };
    if (rider.approvalStatus !== "APPROVED") {
      return { status: 403, body: { error: "Rider account is not approved." } };
    }

    if (data.action === "toggle_online") {
      rider.isOnline = !rider.isOnline;
      return { status: 200, body: { ok: true, isOnline: rider.isOnline } };
    }

    if (!data.assignmentId) {
      return { status: 400, body: { error: "assignmentId is required." } };
    }

    const asg = s.assignments.find((a) => a.id === data.assignmentId);
    if (!asg || (asg.riderId !== auth.user.id && !auth.user.roles.includes("admin"))) {
      return { status: 403, body: { error: "Assignment not found or unauthorized." } };
    }

    const order = s.orders.find((o) => o.id === asg.orderId);
    if (!order) return { status: 404, body: { error: "Order not found." } };
    const now = new Date().toISOString();

    if (data.action === "accept") {
      if (asg.status !== "OFFERED") {
        return { status: 409, body: { error: "Assignment is no longer offered." } };
      }
      asg.status = "ACCEPTED";
      asg.acceptedAt = now;
      return { status: 200, body: { ok: true, assignment: asg } };
    }

    if (data.action === "reject") {
      if (asg.status !== "OFFERED") {
        return { status: 409, body: { error: "Cannot reject in current state." } };
      }
      asg.status = "REJECTED";
      asg.failureReason = data.reason || "Rider declined";
      return { status: 200, body: { ok: true, assignment: asg } };
    }

    if (data.action === "arrive_kitchen") {
      if (asg.status !== "ACCEPTED") {
        return { status: 409, body: { error: "Accept assignment first." } };
      }
      asg.status = "ARRIVED_AT_KITCHEN";
      asg.arrivedAtKitchenAt = now;
      return { status: 200, body: { ok: true, assignment: asg } };
    }

    if (data.action === "pickup") {
      // Must be handed over by kitchen first
      if (order.status !== "HANDED_OVER") {
        return {
          status: 409,
          body: { error: "Kitchen must confirm parcel handover before pickup." },
        };
      }
      const check = validateOrderTransition(order.status, "PICKED_UP", "rider");
      if (!check.ok) return { status: 409, body: { error: check.error } };

      asg.status = "OUT_FOR_DELIVERY";
      asg.pickedUpAt = now;

      order.statusHistory.push({
        id: crypto.randomUUID(),
        orderId: order.id,
        previousStatus: order.status,
        newStatus: "PICKED_UP",
        actorId: auth.user.id,
        actorRole: "rider",
        createdAt: now,
      });
      order.status = "OUT_FOR_DELIVERY";
      order.statusHistory.push({
        id: crypto.randomUUID(),
        orderId: order.id,
        previousStatus: "PICKED_UP",
        newStatus: "OUT_FOR_DELIVERY",
        actorId: auth.user.id,
        actorRole: "rider",
        createdAt: now,
      });

      addNotification(s, {
        userId: order.customerId,
        targetRole: "customer",
        title: `Order ${order.orderNumber} is Out for Delivery!`,
        body: `${rider.fullName} has picked up your food and is on the way.`,
        link: `/customer?order=${order.id}`,
      });
      return { status: 200, body: { ok: true, assignment: asg, order } };
    }

    if (data.action === "location") {
      if (!["OUT_FOR_DELIVERY", "PICKED_UP", "ARRIVED_AT_KITCHEN", "ACCEPTED"].includes(asg.status)) {
        return { status: 409, body: { error: "GPS updates only allowed during active assignment." } };
      }
      const pt = {
        assignmentId: asg.id,
        riderId: rider.id,
        latitude: data.latitude!,
        longitude: data.longitude!,
        accuracyMeters: data.accuracyMeters,
        heading: data.heading,
        speedMps: data.speedMps,
        recordedAt: now,
      };
      s.riderLocations.push(pt);
      rider.currentLatitude = data.latitude;
      rider.currentLongitude = data.longitude;
      rider.lastLocationAt = now;
      return { status: 200, body: { ok: true, location: pt } };
    }

    if (data.action === "deliver") {
      const check = validateOrderTransition(order.status, "DELIVERED", "rider");
      if (!check.ok) return { status: 409, body: { error: check.error } };

      if (!data.confirmationCode || data.confirmationCode.trim() !== order.confirmationCode) {
        return {
          status: 400,
          body: { error: "Invalid delivery confirmation code. Ask customer for the 4-digit code." },
        };
      }

      const collected = data.collectedAmountPaise ?? order.totalPayablePaise;
      const prevStatus = order.status;

      asg.status = "DELIVERED";
      asg.deliveredAt = now;

      order.status = "DELIVERED";
      order.deliveredAt = now;
      order.codStatus = "COLLECTED";
      order.statusHistory.push({
        id: crypto.randomUUID(),
        orderId: order.id,
        previousStatus: prevStatus,
        newStatus: "DELIVERED",
        actorId: auth.user.id,
        actorRole: "rider",
        createdAt: now,
      });

      // Mark Fresh Batch portions as sold
      for (const oi of order.items) {
        if (oi.batchId) {
          const batch = s.dailyBatches.find((b) => b.id === oi.batchId);
          if (batch) {
            batch.reservedPortions = Math.max(0, batch.reservedPortions - oi.quantity);
            batch.soldPortions += oi.quantity;
          }
        }
      }

      // Record COD collection & Rider earning
      s.codCollections.push({
        id: crypto.randomUUID(),
        orderId: order.id,
        orderNumber: order.orderNumber,
        riderId: rider.id,
        expectedAmountPaise: order.totalPayablePaise,
        collectedAmountPaise: collected,
        discrepancyPaise: collected - order.totalPayablePaise,
        status: collected === order.totalPayablePaise ? "COLLECTED" : "DISPUTED",
        settlementStatus: "UNSETTLED",
        collectedAt: now,
      });

      s.riderEarnings.push({
        id: crypto.randomUUID(),
        riderId: rider.id,
        orderId: order.id,
        assignmentId: asg.id,
        baseEarningPaise: asg.riderEarningPaise,
        distanceBonusPaise: 0,
        incentivePaise: 0,
        totalEarningPaise: asg.riderEarningPaise,
        settlementStatus: "UNSETTLED",
        createdAt: now,
      });

      addNotification(s, {
        userId: order.customerId,
        targetRole: "customer",
        title: `Order ${order.orderNumber} Delivered!`,
        body: "Enjoy your authentic Telugu meal! Share your verified review.",
        link: `/customer?order=${order.id}`,
      });

      addAuditLog(s, {
        actorId: auth.user.id,
        actorRole: "rider",
        action: "ORDER_DELIVERED_COD_COLLECTED",
        entityType: "order",
        entityId: order.id,
        details: { collectedAmountPaise: collected, expectedPaise: order.totalPayablePaise },
      });

      return { status: 200, body: { ok: true, order, assignment: asg } };
    }

    if (data.action === "fail") {
      if (!data.reason) {
        return { status: 400, body: { error: "Failure reason is required." } };
      }
      const prev = order.status;
      asg.status = "FAILED";
      asg.failureReason = data.reason;
      order.status = "DELIVERY_FAILED";
      order.statusHistory.push({
        id: crypto.randomUUID(),
        orderId: order.id,
        previousStatus: prev,
        newStatus: "DELIVERY_FAILED",
        actorId: auth.user.id,
        actorRole: "rider",
        reason: data.reason,
        createdAt: now,
      });
      return { status: 200, body: { ok: true, order, assignment: asg } };
    }

    return { status: 400, body: { error: "Unsupported action." } };
  });

  return NextResponse.json(result.body, { status: result.status });
}

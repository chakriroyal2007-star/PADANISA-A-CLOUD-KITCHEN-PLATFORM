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
import { validateOrderTransition } from "@/lib/orders/state-machine";
import type { OrderStatus } from "@/types/domain";

const KitchenActionSchema = z.object({
  action: z.enum([
    "accept",
    "reject",
    "prepare",
    "pack",
    "ready",
    "handover",
    "toggle_kitchen",
    "toggle_sold_out",
  ]),
  orderId: z.string().optional(),
  menuItemId: z.string().optional(),
  prepMinutes: z.number().int().min(5).max(120).optional(),
  reason: z.string().optional(),
  isOpen: z.boolean().optional(),
  acceptingOrders: z.boolean().optional(),
  isSoldOut: z.boolean().optional(),
});

export async function GET() {
  const auth = await getAuthenticatedUser(["kitchen", "admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const store = readStore();
  return NextResponse.json({
    kitchen: store.kitchens[0],
    orders: store.orders,
    assignments: store.assignments,
    menuItems: store.menuItems,
    batches: store.dailyBatches,
  });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedUser(["kitchen", "admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = KitchenActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid kitchen action." }, { status: 400 });
  }

  const data = parsed.data;

  const result = mutateStore((s) => {
    if (data.action === "toggle_kitchen") {
      const k = s.kitchens[0];
      if (data.isOpen !== undefined) k.isOpen = data.isOpen;
      if (data.acceptingOrders !== undefined) k.acceptingOrders = data.acceptingOrders;
      if (data.reason !== undefined) k.pauseReason = data.reason;
      addAuditLog(s, {
        actorId: auth.user.id,
        actorRole: auth.activeRole,
        action: "KITCHEN_STATUS_UPDATED",
        entityType: "kitchen",
        entityId: k.id,
        details: { isOpen: k.isOpen, acceptingOrders: k.acceptingOrders },
      });
      return { status: 200, body: { ok: true, kitchen: k } };
    }

    if (data.action === "toggle_sold_out") {
      const item = s.menuItems.find((m) => m.id === data.menuItemId);
      if (!item) return { status: 404, body: { error: "Dish not found." } };
      item.isSoldOut = data.isSoldOut ?? !item.isSoldOut;
      if (!item.isSoldOut && item.stockQuantity === 0) {
        item.stockQuantity = 15;
      }
      return { status: 200, body: { ok: true, menuItem: item } };
    }

    if (!data.orderId) {
      return { status: 400, body: { error: "orderId is required." } };
    }

    const order = s.orders.find((o) => o.id === data.orderId);
    if (!order) {
      return { status: 404, body: { error: "Order not found." } };
    }

    const targetMap: Record<string, OrderStatus> = {
      accept: "KITCHEN_ACCEPTED",
      reject: "KITCHEN_REJECTED",
      prepare: "PREPARING",
      pack: "PACKED",
      ready: "READY_FOR_PICKUP",
      handover: "HANDED_OVER",
    };

    const nextStatus = targetMap[data.action];
    const check = validateOrderTransition(order.status, nextStatus, auth.activeRole);
    if (!check.ok) {
      return { status: 409, body: { error: check.error } };
    }

    if (nextStatus === "KITCHEN_REJECTED" && (!data.reason || data.reason.trim().length < 3)) {
      return { status: 400, body: { error: "Rejection reason is required." } };
    }

    if (nextStatus === "HANDED_OVER") {
      const activeAsg = s.assignments.find(
        (a) =>
          a.orderId === order.id &&
          ["ACCEPTED", "ARRIVED_AT_KITCHEN"].includes(a.status)
      );
      if (!activeAsg) {
        return {
          status: 409,
          body: {
            error:
              "Cannot hand over parcel: an approved rider must accept and arrive at the kitchen first.",
          },
        };
      }
    }

    const prevStatus = order.status;
    const now = new Date().toISOString();
    order.status = nextStatus;

    if (nextStatus === "KITCHEN_ACCEPTED") {
      order.acceptedAt = now;
      if (data.prepMinutes) order.estimatedPrepMinutes = data.prepMinutes;
    } else if (nextStatus === "KITCHEN_REJECTED") {
      order.rejectionReason = data.reason;
      // Restore stock & batch reservations on rejection
      for (const oi of order.items) {
        const menu = s.menuItems.find((m) => m.id === oi.menuItemId);
        if (menu) {
          menu.stockQuantity += oi.quantity;
          menu.isSoldOut = false;
        }
        if (oi.batchId) {
          const batch = s.dailyBatches.find((b) => b.id === oi.batchId);
          if (batch) {
            batch.reservedPortions = Math.max(0, batch.reservedPortions - oi.quantity);
          }
        }
      }
    } else if (nextStatus === "PREPARING") {
      order.preparedAt = now;
    } else if (nextStatus === "PACKED") {
      order.packedAt = now;
    } else if (nextStatus === "HANDED_OVER") {
      order.handedOverAt = now;
    }

    order.statusHistory.push({
      id: crypto.randomUUID(),
      orderId: order.id,
      previousStatus: prevStatus,
      newStatus: nextStatus,
      actorId: auth.user.id,
      actorRole: auth.activeRole,
      reason: data.reason,
      createdAt: now,
    });

    addNotification(s, {
      userId: order.customerId,
      targetRole: "customer",
      title: `Order ${order.orderNumber}: ${nextStatus.replace(/_/g, " ")}`,
      body:
        nextStatus === "KITCHEN_REJECTED"
          ? `Your order was rejected: ${data.reason}`
          : `Your PADANISA order is now ${nextStatus.replace(/_/g, " ").toLowerCase()}.`,
      link: `/customer?order=${order.id}`,
    });

    addAuditLog(s, {
      actorId: auth.user.id,
      actorRole: auth.activeRole,
      action: `KITCHEN_${data.action.toUpperCase()}`,
      entityType: "order",
      entityId: order.id,
      details: { previousStatus: prevStatus, newStatus: nextStatus },
    });

    return { status: 200, body: { ok: true, order } };
  });

  return NextResponse.json(result.body, { status: result.status });
}

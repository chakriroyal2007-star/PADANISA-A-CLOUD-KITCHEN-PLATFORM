import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/security/session";
import { addAuditLog, mutateStore } from "@/lib/database/store";
import { validateOrderTransition } from "@/lib/orders/state-machine";

const CancelSchema = z.object({
  reason: z.string().min(3).max(300),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const body = await req.json();
  const parsed = CancelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Cancellation reason is required." },
      { status: 400 }
    );
  }

  const isAdmin = auth.user.roles.includes("admin");
  const targetStatus = isAdmin ? "ADMIN_CANCELLED" : "CUSTOMER_CANCELLED";

  const result = mutateStore((s) => {
    const order = s.orders.find((o) => o.id === id);
    if (!order) return { status: 404, body: { error: "Order not found." } };
    if (!isAdmin && order.customerId !== auth.user.id) {
      return { status: 403, body: { error: "Forbidden" } };
    }

    const check = validateOrderTransition(
      order.status,
      targetStatus,
      isAdmin ? "admin" : "customer"
    );
    if (!check.ok) {
      return { status: 409, body: { error: check.error } };
    }

    const wasPrepared = ["PREPARING", "PACKED", "READY_FOR_PICKUP", "HANDED_OVER", "PICKED_UP", "OUT_FOR_DELIVERY"].includes(
      order.status
    );

    const prevStatus = order.status;
    order.status = targetStatus;
    order.cancellationReason = parsed.data.reason;
    order.cancelledAt = new Date().toISOString();

    // Restore stock ONLY if food has not already been prepared
    if (!wasPrepared) {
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
    }

    order.statusHistory.push({
      id: crypto.randomUUID(),
      orderId: order.id,
      previousStatus: prevStatus,
      newStatus: targetStatus,
      actorId: auth.user.id,
      actorRole: isAdmin ? "admin" : "customer",
      reason: parsed.data.reason,
      createdAt: new Date().toISOString(),
    });

    addAuditLog(s, {
      actorId: auth.user.id,
      actorRole: isAdmin ? "admin" : "customer",
      action: "ORDER_CANCELLED",
      entityType: "order",
      entityId: order.id,
      details: { reason: parsed.data.reason, stockRestored: !wasPrepared },
    });

    return { status: 200, body: { ok: true, order } };
  });

  return NextResponse.json(result.body, { status: result.status });
}

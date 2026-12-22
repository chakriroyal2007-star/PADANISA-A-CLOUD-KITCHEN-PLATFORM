import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/security/session";
import { readStore } from "@/lib/database/store";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const shareToken = new URL(req.url).searchParams.get("token");
  const store = readStore();

  let order = store.orders.find((o) => o.id === id);
  let isSharedView = false;

  if (shareToken) {
    const tokenRec = store.shareTokens.find(
      (t) => t.token === shareToken && t.orderId === id
    );
    if (!tokenRec || tokenRec.revokedAt || new Date(tokenRec.expiresAt) < new Date()) {
      return NextResponse.json(
        { error: "Tracking link is invalid, revoked, or expired." },
        { status: 403 }
      );
    }
    isSharedView = true;
  } else {
    const auth = await getAuthenticatedUser();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    const isAllowed =
      order.customerId === auth.user.id ||
      auth.user.roles.includes("admin") ||
      auth.user.roles.includes("kitchen");
    if (!isAllowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  // Stop customer-visible live tracking after delivery completion
  const isCompleted = ["DELIVERED", "KITCHEN_REJECTED", "CUSTOMER_CANCELLED", "ADMIN_CANCELLED", "RETURNED"].includes(
    order.status
  );

  const kitchen = store.kitchens[0];
  const assignment = store.assignments.find(
    (a) =>
      a.orderId === order.id &&
      !["REJECTED", "EXPIRED", "CANCELLED"].includes(a.status)
  );

  const latestLocation =
    !isCompleted && assignment
      ? store.riderLocations
          .filter((l) => l.assignmentId === assignment.id)
          .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0] ?? null
      : null;

  const isGpsStale = latestLocation
    ? Date.now() - new Date(latestLocation.recordedAt).getTime() > 90_000
    : true;

  return NextResponse.json({
    orderNumber: order.orderNumber,
    status: order.status,
    statusHistory: order.statusHistory,
    totalPayablePaise: isSharedView ? undefined : order.totalPayablePaise,
    confirmationCode: isSharedView ? undefined : order.confirmationCode,
    kitchenMarker: {
      label: kitchen.publicAreaLabel, // Never expose exact residential address to customer
      latitude: kitchen.latitude,
      longitude: kitchen.longitude,
    },
    customerMarker: isSharedView
      ? {
          label: order.deliveryAddressSnapshot.locality,
          latitude: order.deliveryAddressSnapshot.latitude,
          longitude: order.deliveryAddressSnapshot.longitude,
        }
      : {
          label: `${order.deliveryAddressSnapshot.label} (${order.deliveryAddressSnapshot.locality})`,
          latitude: order.deliveryAddressSnapshot.latitude,
          longitude: order.deliveryAddressSnapshot.longitude,
        },
    rider: assignment
      ? {
          name: assignment.riderName,
          mobile: isSharedView ? undefined : assignment.riderMobile,
          status: assignment.status,
          latestLocation,
          trackingState: isCompleted
            ? "DELIVERY_COMPLETED"
            : !latestLocation
            ? "AWAITING_GPS"
            : isGpsStale
            ? "STALE_GPS"
            : "LIVE",
        }
      : null,
  });
}

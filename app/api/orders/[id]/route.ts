import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/security/session";
import { readStore } from "@/lib/database/store";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const store = readStore();
  const order = store.orders.find((o) => o.id === id);
  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const isOwner = order.customerId === auth.user.id;
  const isStaff = auth.user.roles.includes("admin") || auth.user.roles.includes("kitchen");
  const assignment = store.assignments.find(
    (a) =>
      a.orderId === order.id &&
      !["REJECTED", "EXPIRED", "CANCELLED"].includes(a.status)
  );
  const isAssignedRider = assignment?.riderId === auth.user.id;

  if (!isOwner && !isStaff && !isAssignedRider) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Never expose confirmation code to riders!
  const sanitizedOrder = isAssignedRider && !isOwner && !isStaff
    ? { ...order, confirmationCode: undefined }
    : order;

  return NextResponse.json({
    order: sanitizedOrder,
    assignment: assignment ?? null,
    kitchenPublicArea: store.kitchens[0].publicAreaLabel,
  });
}

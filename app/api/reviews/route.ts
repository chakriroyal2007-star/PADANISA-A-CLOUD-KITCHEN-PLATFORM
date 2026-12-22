import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/security/session";
import { mutateStore, readStore } from "@/lib/database/store";

const ReviewSchema = z.object({
  orderId: z.string().min(1),
  foodRating: z.number().int().min(1).max(5),
  deliveryRating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});

export async function GET() {
  const store = readStore();
  return NextResponse.json({ reviews: store.reviews });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedUser(["customer", "admin"]);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = ReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review rating." }, { status: 400 });
  }

  const result = mutateStore((s) => {
    const order = s.orders.find((o) => o.id === parsed.data.orderId);
    if (!order || order.customerId !== auth.user.id) {
      return { status: 403, body: { error: "Order not found or unauthorized." } };
    }
    if (order.status !== "DELIVERED") {
      return {
        status: 409,
        body: { error: "Only delivered orders can be reviewed." },
      };
    }
    if (s.reviews.some((r) => r.orderId === order.id)) {
      return { status: 409, body: { error: "You have already reviewed this order." } };
    }
    const review = {
      id: crypto.randomUUID(),
      orderId: order.id,
      customerId: auth.user.id,
      customerName: auth.user.fullName || "Verified Customer",
      foodRating: parsed.data.foodRating,
      deliveryRating: parsed.data.deliveryRating,
      comment: parsed.data.comment,
      isVerifiedOrder: true,
      createdAt: new Date().toISOString(),
    };
    s.reviews.unshift(review);
    return { status: 201, body: { ok: true, review } };
  });

  return NextResponse.json(result.body, { status: result.status });
}

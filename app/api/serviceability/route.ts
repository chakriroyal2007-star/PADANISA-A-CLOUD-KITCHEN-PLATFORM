import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { mutateStore, readStore } from "@/lib/database/store";
import { fetchOsrmRoute, haversineDistanceKm, isValidCoordinate } from "@/lib/utils/geo";

const CheckSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
});

const WaitlistSchema = z.object({
  email: z.string().email(),
  locality: z.string().min(2),
  pinCode: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

export async function POST(req: NextRequest) {
  const body = await req.json();

  if (body.action === "waitlist") {
    const parsed = WaitlistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid waitlist details." }, { status: 400 });
    }
    const entry = mutateStore((s) => {
      const item = {
        id: crypto.randomUUID(),
        ...parsed.data,
        createdAt: new Date().toISOString(),
      };
      s.waitlist.push(item);
      return item;
    });
    return NextResponse.json({
      ok: true,
      entry,
      message: "You have been added to the PADANISA expansion waitlist!",
    });
  }

  const parsed = CheckSchema.safeParse(body);
  if (!parsed.success || !isValidCoordinate(parsed.data.latitude, parsed.data.longitude)) {
    return NextResponse.json(
      { error: "Valid latitude and longitude are required." },
      { status: 400 }
    );
  }

  const store = readStore();
  const kitchen = store.kitchens[0];
  const straightDistanceKm = haversineDistanceKm(
    kitchen.latitude,
    kitchen.longitude,
    parsed.data.latitude,
    parsed.data.longitude
  );

  // Check road distance via OSRM (never invent if unavailable)
  const route = await fetchOsrmRoute(
    kitchen.latitude,
    kitchen.longitude,
    parsed.data.latitude,
    parsed.data.longitude
  );

  const withinRadius = straightDistanceKm <= kitchen.maxDeliveryRadiusKm;
  const withinRoad =
    !route.available ||
    route.distanceKm === null ||
    route.distanceKm <= kitchen.maxRoadDistanceKm;

  const activeOrdersCount = store.orders.filter(
    (o) =>
      !["DELIVERED", "KITCHEN_REJECTED", "CUSTOMER_CANCELLED", "ADMIN_CANCELLED", "RETURNED"].includes(
        o.status
      )
  ).length;
  const capacityOk = activeOrdersCount < kitchen.maxSimultaneousOrders;
  const approvedOnlineRiders = store.riders.filter(
    (r) => r.approvalStatus === "APPROVED" && r.isOnline
  ).length;

  const serviceable = withinRadius && withinRoad;

  return NextResponse.json({
    serviceable,
    message: serviceable
      ? "Great news! PADANISA delivers to your location."
      : "We haven't reached your area yet. Join our waitlist and we'll notify you when we arrive.",
    straightDistanceKm,
    roadDistanceKm: route.distanceKm,
    roadDistanceAvailable: route.available,
    estimatedTravelMinutes: route.durationMinutes,
    maxDeliveryRadiusKm: kitchen.maxDeliveryRadiusKm,
    kitchenPublicArea: kitchen.publicAreaLabel,
    kitchenOpen: kitchen.isOpen && kitchen.acceptingOrders,
    capacityOk,
    onlineRidersCount: approvedOnlineRiders,
  });
}

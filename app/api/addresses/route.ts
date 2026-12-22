import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/security/session";
import { mutateStore, readStore } from "@/lib/database/store";
import { isValidCoordinate } from "@/lib/utils/geo";

const AddressSchema = z.object({
  label: z.enum(["Home", "Work", "Other"]).default("Home"),
  houseFlatNo: z.string().min(1, "House/Flat number is required."),
  buildingName: z.string().optional(),
  street: z.string().min(2, "Street is required."),
  locality: z.string().min(2, "Locality is required."),
  city: z.string().min(2).default("Tirupati"),
  state: z.string().min(2).default("Andhra Pradesh"),
  pinCode: z.string().regex(/^\d{6}$/, "PIN code must be 6 digits."),
  landmark: z.string().optional(),
  deliveryInstructions: z.string().optional(),
  latitude: z.number(),
  longitude: z.number(),
  isDefault: z.boolean().default(true),
});

export async function GET() {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const store = readStore();
  const addresses = store.addresses.filter((a) => a.userId === auth.user.id);
  return NextResponse.json({ addresses });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  const parsed = AddressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid address fields." },
      { status: 400 }
    );
  }
  if (!isValidCoordinate(parsed.data.latitude, parsed.data.longitude)) {
    return NextResponse.json(
      { error: "Please select a valid location pin on the map." },
      { status: 400 }
    );
  }

  const created = mutateStore((s) => {
    if (parsed.data.isDefault) {
      s.addresses
        .filter((a) => a.userId === auth.user.id)
        .forEach((a) => {
          a.isDefault = false;
        });
    }
    const addr = {
      id: `addr-${crypto.randomUUID()}`,
      userId: auth.user.id,
      ...parsed.data,
      createdAt: new Date().toISOString(),
    };
    s.addresses.push(addr);

    // Mark profile onboarded if name is present
    const prof = s.profiles.find((p) => p.id === auth.user.id);
    if (prof && prof.fullName.trim().length >= 2) {
      prof.isOnboarded = true;
    }
    return addr;
  });

  return NextResponse.json({ ok: true, address: created }, { status: 201 });
}

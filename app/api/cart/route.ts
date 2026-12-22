import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/security/session";
import { mutateStore, readStore } from "@/lib/database/store";
import { calculateOrderPricing } from "@/lib/pricing/calculator";

const CartMutationSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.number().int().min(0).max(50),
  selectedCustomizations: z
    .array(
      z.object({
        groupId: z.string(),
        groupTitle: z.string(),
        optionId: z.string(),
        optionLabel: z.string(),
        priceDeltaPaise: z.number().int().min(0),
      })
    )
    .default([]),
  specialInstructions: z.string().max(250).optional(),
  couponCode: z.string().optional(),
});

function buildCartResponse(userId: string, couponCode?: string) {
  const store = readStore();
  const rawItems = store.carts[userId] ?? [];
  let subtotalPaise = 0;
  let packagingPaise = 0;

  const enrichedItems = rawItems
    .map((ci) => {
      const menu = store.menuItems.find((m) => m.id === ci.menuItemId);
      if (!menu) return null;
      const customPaise = ci.selectedCustomizations.reduce((acc, c) => {
        // Re-verify customization price from menu config on backend
        const grp = menu.customizationConfig.find((g) => g.id === c.groupId);
        const opt = grp?.options.find((o) => o.id === c.optionId);
        return acc + (opt ? opt.priceDeltaPaise : 0);
      }, 0);
      const unitTotal = menu.pricePaise + customPaise;
      const lineTotal = unitTotal * ci.quantity;
      subtotalPaise += lineTotal;
      packagingPaise += menu.packagingCostPaise * ci.quantity;

      return {
        ...ci,
        menuItem: {
          id: menu.id,
          nameEn: menu.nameEn,
          nameTe: menu.nameTe,
          pricePaise: menu.pricePaise,
          dietaryType: menu.dietaryType,
          isSoldOut: menu.isSoldOut,
          stockQuantity: menu.stockQuantity,
          imageUrl: menu.imageUrl,
        },
        unitPricePaise: menu.pricePaise,
        customizationPricePaise: customPaise,
        lineTotalPaise: lineTotal,
      };
    })
    .filter(Boolean);

  const coupon = couponCode
    ? store.coupons.find(
        (c) => c.code.toUpperCase() === couponCode.trim().toUpperCase() && c.isActive
      )
    : null;

  const pricing = calculateOrderPricing({
    subtotalPaise,
    packagingPaise,
    settings: store.platformSettings,
    coupon,
  });

  return { items: enrichedItems, pricing, appliedCoupon: coupon?.code ?? null };
}

export async function GET(req: NextRequest) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const couponCode = new URL(req.url).searchParams.get("coupon") ?? undefined;
  return NextResponse.json(buildCartResponse(auth.user.id, couponCode));
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();

  if (body.action === "clear") {
    mutateStore((s) => {
      s.carts[auth.user.id] = [];
    });
    return NextResponse.json(buildCartResponse(auth.user.id));
  }

  const parsed = CartMutationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid cart item." },
      { status: 400 }
    );
  }

  const res = mutateStore((s) => {
    const menu = s.menuItems.find((m) => m.id === parsed.data.menuItemId);
    if (!menu || !menu.isPublished || !menu.isActive) {
      return { error: "Dish is not available.", status: 404 as const };
    }
    if (menu.isSoldOut || menu.stockQuantity < parsed.data.quantity) {
      return {
        error: `Only ${menu.stockQuantity} portion(s) of ${menu.nameEn} available.`,
        status: 409 as const,
      };
    }

    const cart = s.carts[auth.user.id] ?? [];
    const customKey = JSON.stringify(
      parsed.data.selectedCustomizations.map((c) => `${c.groupId}:${c.optionId}`).sort()
    );

    const idx = cart.findIndex(
      (ci) =>
        ci.menuItemId === parsed.data.menuItemId &&
        JSON.stringify(
          ci.selectedCustomizations.map((c) => `${c.groupId}:${c.optionId}`).sort()
        ) === customKey
    );

    if (parsed.data.quantity === 0) {
      if (idx >= 0) cart.splice(idx, 1);
    } else if (idx >= 0) {
      cart[idx].quantity = parsed.data.quantity;
      cart[idx].specialInstructions = parsed.data.specialInstructions;
    } else {
      cart.push({
        id: crypto.randomUUID(),
        menuItemId: parsed.data.menuItemId,
        quantity: parsed.data.quantity,
        selectedCustomizations: parsed.data.selectedCustomizations,
        specialInstructions: parsed.data.specialInstructions,
      });
    }

    s.carts[auth.user.id] = cart;
    return { ok: true as const };
  });

  if ("error" in res) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return NextResponse.json(
    buildCartResponse(auth.user.id, parsed.data.couponCode)
  );
}

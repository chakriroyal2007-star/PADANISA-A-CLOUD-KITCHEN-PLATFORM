import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/security/session";
import { addAuditLog, mutateStore, readStore } from "@/lib/database/store";
import { SEED_KITCHEN_ID } from "@/lib/database/seed-menu-data";

const CreateBatchSchema = z.object({
  menuItemId: z.string().min(1),
  totalPortions: z.number().int().min(1).max(500),
  hoursValid: z.number().min(1).max(24).default(4),
});

const WastageSchema = z.object({
  batchId: z.string().min(1),
  wastagePortions: z.number().int().min(1),
});

export async function GET() {
  const store = readStore();
  return NextResponse.json({ batches: store.dailyBatches });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedUser(["kitchen", "admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();

  if (body.action === "wastage") {
    const parsed = WastageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid wastage data." }, { status: 400 });
    }
    const result = mutateStore((s) => {
      const batch = s.dailyBatches.find((b) => b.id === parsed.data.batchId);
      if (!batch) return { error: "Batch not found." };
      const remaining =
        batch.totalPortions -
        batch.reservedPortions -
        batch.soldPortions -
        batch.wastagePortions;
      if (parsed.data.wastagePortions > remaining) {
        return { error: "Wastage exceeds remaining batch portions." };
      }
      batch.wastagePortions += parsed.data.wastagePortions;
      if (batch.wastagePortions + batch.soldPortions + batch.reservedPortions >= batch.totalPortions) {
        batch.status = "EXHAUSTED";
      }
      addAuditLog(s, {
        actorId: auth.user.id,
        actorRole: auth.activeRole,
        action: "BATCH_WASTAGE_RECORDED",
        entityType: "daily_batch",
        entityId: batch.id,
        details: { wastagePortions: parsed.data.wastagePortions },
      });
      return { batch };
    });
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true, batch: result.batch });
  }

  const parsed = CreateBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid batch parameters." }, { status: 400 });
  }

  const batch = mutateStore((s) => {
    const menuItem = s.menuItems.find((m) => m.id === parsed.data.menuItemId);
    if (!menuItem) return null;
    const newBatch = {
      id: `batch-${crypto.randomUUID()}`,
      kitchenId: SEED_KITCHEN_ID,
      menuItemId: menuItem.id,
      batchCode: `FB-${Date.now().toString().slice(-6)}`,
      preparedAt: new Date().toISOString(),
      availableUntil: new Date(
        Date.now() + parsed.data.hoursValid * 3600 * 1000
      ).toISOString(),
      totalPortions: parsed.data.totalPortions,
      reservedPortions: 0,
      soldPortions: 0,
      wastagePortions: 0,
      status: "ACTIVE" as const,
    };
    s.dailyBatches.unshift(newBatch);
    menuItem.stockQuantity = Math.max(menuItem.stockQuantity, parsed.data.totalPortions);
    menuItem.isSoldOut = false;
    return newBatch;
  });

  if (!batch) {
    return NextResponse.json({ error: "Menu item not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, batch }, { status: 201 });
}

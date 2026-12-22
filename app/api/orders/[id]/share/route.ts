import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getAuthenticatedUser } from "@/lib/security/session";
import { mutateStore, readStore } from "@/lib/database/store";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const store = readStore();
  const order = store.orders.find((o) => o.id === id);
  if (!order || order.customerId !== auth.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const tokens = store.shareTokens.filter((t) => t.orderId === id && !t.revokedAt);
  return NextResponse.json({ tokens });
}

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;

  const result = mutateStore((s) => {
    const order = s.orders.find((o) => o.id === id);
    if (!order || order.customerId !== auth.user.id) {
      return { status: 403, body: { error: "Forbidden" } };
    }
    const token = crypto.randomBytes(24).toString("base64url");
    const rec = {
      id: crypto.randomUUID(),
      orderId: order.id,
      token,
      createdBy: auth.user.id,
      expiresAt: new Date(Date.now() + 4 * 3600 * 1000).toISOString(),
      createdAt: new Date().toISOString(),
    };
    s.shareTokens.push(rec);
    return { status: 201, body: { ok: true, shareToken: rec } };
  });

  return NextResponse.json(result.body, { status: result.status });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const tokenParam = new URL(req.url).searchParams.get("token");

  const result = mutateStore((s) => {
    const order = s.orders.find((o) => o.id === id);
    if (!order || order.customerId !== auth.user.id) {
      return { status: 403, body: { error: "Forbidden" } };
    }
    s.shareTokens
      .filter((t) => t.orderId === id && (!tokenParam || t.token === tokenParam))
      .forEach((t) => {
        t.revokedAt = new Date().toISOString();
      });
    return { status: 200, body: { ok: true } };
  });

  return NextResponse.json(result.body, { status: result.status });
}

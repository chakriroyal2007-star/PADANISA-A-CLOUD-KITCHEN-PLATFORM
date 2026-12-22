import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/security/session";
import { mutateStore, readStore } from "@/lib/database/store";

export async function GET() {
  const auth = await getAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const store = readStore();
  const notifications = store.notifications.filter((n) => n.userId === auth.user.id);
  return NextResponse.json({
    notifications,
    unreadCount: notifications.filter((n) => !n.isRead).length,
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await getAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  mutateStore((s) => {
    s.notifications
      .filter((n) => n.userId === auth.user.id && (!body.id || n.id === body.id))
      .forEach((n) => {
        n.isRead = true;
      });
  });
  return NextResponse.json({ ok: true });
}

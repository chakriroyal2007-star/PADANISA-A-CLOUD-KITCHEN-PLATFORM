import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/security/session";
import { mutateStore, readStore } from "@/lib/database/store";

export async function GET() {
  const auth = await getAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const store = readStore();
  return NextResponse.json({ favourites: store.favourites[auth.user.id] ?? [] });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedUser();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { menuItemId } = await req.json();
  if (!menuItemId) return NextResponse.json({ error: "menuItemId required." }, { status: 400 });

  const favourites = mutateStore((s) => {
    const list = s.favourites[auth.user.id] ?? [];
    const idx = list.indexOf(menuItemId);
    if (idx >= 0) list.splice(idx, 1);
    else list.push(menuItemId);
    s.favourites[auth.user.id] = list;
    return list;
  });

  return NextResponse.json({ ok: true, favourites });
}

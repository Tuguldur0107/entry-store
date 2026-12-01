// GET /api/platform/orders?status=paid — Entry Console / нягтлан бодогчид: захиалга + хуваарилалт (QR, нууцгүй).
import { NextResponse } from "next/server";
import { ORDER_STATUSES } from "@/lib/orders/math";
import { listOrdersForPlatform } from "@/lib/orders/store";
import { platformAuthorized } from "@/lib/platform-auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!platformAuthorized(request)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const status = new URL(request.url).searchParams.get("status") ?? undefined;
  if (status && !(ORDER_STATUSES as readonly string[]).includes(status)) return NextResponse.json({ ok: false, error: "bad_status" }, { status: 400 });
  return NextResponse.json({ ok: true, orders: await listOrdersForPlatform(status) });
}

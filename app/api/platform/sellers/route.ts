// GET /api/platform/sellers?status=pending — Entry Console-д: seller-ийн хүсэлтүүд.
import { NextResponse } from "next/server";
import { platformAuthorized } from "@/lib/platform-auth";
import { listSellers } from "@/lib/seller/store";
import { SELLER_STATUSES } from "@/lib/catalog/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!platformAuthorized(request)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const status = new URL(request.url).searchParams.get("status") ?? undefined;
  if (status && !(SELLER_STATUSES as readonly string[]).includes(status))
    return NextResponse.json({ ok: false, error: "bad_status" }, { status: 400 });
  const rows = await listSellers(status);
  return NextResponse.json({ ok: true, sellers: rows.filter((s) => s.kind !== "entry") });
}

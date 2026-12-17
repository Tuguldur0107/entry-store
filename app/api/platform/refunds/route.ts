// GET /api/platform/refunds — Entry Console: буцаалтын хүсэлтүүд (худалдан авагчийн данс — дотоод хэрэгцээнд).
import { NextResponse } from "next/server";
import { platformAuthorized } from "@/lib/platform-auth";
import { listRefundsForPlatform } from "@/lib/refunds/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!platformAuthorized(request)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ ok: true, refunds: await listRefundsForPlatform() });
}

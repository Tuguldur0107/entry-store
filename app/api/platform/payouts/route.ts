// GET /api/platform/payouts — Entry Console: seller-ийн тооцоонууд (банкны данс, ТТД — дотоод хэрэгцээнд).
import { NextResponse } from "next/server";
import { platformAuthorized } from "@/lib/platform-auth";
import { listPayouts } from "@/lib/payouts/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!platformAuthorized(request)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ ok: true, payouts: await listPayouts() });
}

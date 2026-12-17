// GET/POST /api/platform/settings { entryTin } — Entry Console: store-ийн тохиргоо (Entry-ийн ТТД — seller нэхэмжлэхэд).
// ТТД кодод бичигдэхгүй — ЗӨВХӨН энд Console-оос.
import { NextResponse } from "next/server";
import { platformAuthorized } from "@/lib/platform-auth";
import { parseTin } from "@/lib/payouts/plan";
import { ENTRY_TIN_KEY, getStoreSetting, setStoreSetting } from "@/lib/payouts/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!platformAuthorized(request)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ ok: true, settings: { entryTin: await getStoreSetting(ENTRY_TIN_KEY) } });
}

export async function POST(request: Request) {
  if (!platformAuthorized(request)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { entryTin?: unknown } | null;
  const tin = parseTin(body?.entryTin);
  if (!tin) return NextResponse.json({ ok: false, error: "invalid_tin" }, { status: 400 });
  await setStoreSetting(ENTRY_TIN_KEY, tin);
  return NextResponse.json({ ok: true, settings: { entryTin: tin } });
}

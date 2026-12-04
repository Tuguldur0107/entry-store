// POST /api/platform/payouts/run { period?: "YYYY-MM" } — сарын тооцоо үүсгэх (анхдагч: өмнөх сар, УБ). Идемпотент.
import { NextResponse } from "next/server";
import { platformAuthorized } from "@/lib/platform-auth";
import { previousPeriod } from "@/lib/payouts/plan";
import { runPayouts } from "@/lib/payouts/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!platformAuthorized(request)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { period?: unknown };
  const now = new Date();
  const period = typeof body.period === "string" && body.period ? body.period : previousPeriod(now);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period) || period > previousPeriod(now))
    return NextResponse.json({ ok: false, error: "bad_period" }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, result: await runPayouts(period, now) });
  } catch (error) {
    console.error("[payouts] run:", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, error: "internal" }, { status: 500 });
  }
}

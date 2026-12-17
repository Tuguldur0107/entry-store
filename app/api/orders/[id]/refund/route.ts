// POST /api/orders/<id>/refund (form: reason, bank, account, holder, next) — худалдан авагч өөрийн захиалгад буцаалт хүснэ.
import { NextResponse } from "next/server";
import { currentSession } from "@/lib/auth/current";
import { safeNextPath } from "@/lib/auth/session";
import { validateRefundRequest } from "@/lib/refunds/policy";
import { requestRefund } from "@/lib/refunds/store";
import { baseUrl } from "@/lib/site";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== baseUrl(request)) return NextResponse.json({ ok: false }, { status: 403 });
  const session = await currentSession();
  const form = await request.formData().catch(() => null);
  const { id } = await params;
  if (!session || !form || !UUID.test(id) || !process.env.DATABASE_URL) return NextResponse.json({ ok: false }, { status: 403 });
  const next = safeNextPath(String(form.get("next") ?? ""), "/");
  const input = validateRefundRequest({ reason: form.get("reason"), bank: form.get("bank"), account: form.get("account"), holder: form.get("holder") });
  if (!input) {
    const back = new URL(next, baseUrl(request));
    back.searchParams.set("refund", "invalid");
    return NextResponse.redirect(back, 303);
  }
  const result = await requestRefund(session.sub, id, input);
  // Амжилттай бол «Миний худалдан авалт» руу, эс бөгөөс формд шалтгаантай буцна.
  const target = new URL(result.ok ? next.replace(/\/orders\/[^/]+\/refund$/, "/library") : next, baseUrl(request));
  target.searchParams.set("refund", result.ok ? "sent" : result.code);
  return NextResponse.redirect(target, 303);
}

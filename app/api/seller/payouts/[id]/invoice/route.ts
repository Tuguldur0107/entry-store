// POST /api/seller/payouts/<id>/invoice (form: ebarimtNo, next) — НӨАТ төлөгч seller Entry-д бичсэн eBarimt нэхэмжлэхийн
// ДДТД-г өөрийн тооцоонд оруулна. Нэхэмжлэхгүй тооцоог Entry шилжүүлэхгүй.
import { NextResponse } from "next/server";
import { safeNextPath } from "@/lib/auth/session";
import { parseEbarimtNo } from "@/lib/payouts/plan";
import { setPayoutInvoice } from "@/lib/payouts/store";
import { currentApprovedSeller } from "@/lib/seller/current";
import { baseUrl } from "@/lib/site";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== baseUrl(request)) return NextResponse.json({ ok: false }, { status: 403 });
  const me = await currentApprovedSeller();
  const form = await request.formData().catch(() => null);
  const { id } = await params;
  if (!me || !form || !UUID.test(id)) return NextResponse.json({ ok: false }, { status: 403 });
  const target = new URL(safeNextPath(String(form.get("next") ?? ""), "/"), baseUrl(request));
  const ebarimtNo = parseEbarimtNo(form.get("ebarimtNo"));
  if (!ebarimtNo) target.searchParams.set("invoice", "invalid");
  else target.searchParams.set("invoice", (await setPayoutInvoice(me.seller.id, id, ebarimtNo)) ? "saved" : "locked");
  return NextResponse.redirect(target, 303);
}

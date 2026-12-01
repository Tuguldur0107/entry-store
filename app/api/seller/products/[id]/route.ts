// POST /api/seller/products/<id> (form: action=hide|publish) — өөрийн бүтээгдэхүүнээ нуух / дахин нийтлэх.
import { NextResponse } from "next/server";
import { setSellerProductStatus } from "@/lib/products/store";
import { currentApprovedSeller } from "@/lib/seller/current";
import { safeNextPath } from "@/lib/auth/session";
import { baseUrl } from "@/lib/site";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== baseUrl(request)) return NextResponse.json({ ok: false }, { status: 403 });
  const me = await currentApprovedSeller();
  const { id } = await params;
  const form = await request.formData().catch(() => null);
  const action = String(form?.get("action") ?? "");
  if (!me || !UUID.test(id) || (action !== "hide" && action !== "publish")) return NextResponse.json({ ok: false }, { status: 400 });
  await setSellerProductStatus(me.seller.id, id, action === "hide" ? "hidden" : "published");
  return NextResponse.redirect(new URL(safeNextPath(String(form?.get("next") ?? ""), "/"), baseUrl(request)), 303);
}

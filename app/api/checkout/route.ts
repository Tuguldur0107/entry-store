// POST /api/checkout (form: slug, locale) — захиалга + QPay нэхэмжлэх үүсгээд төлбөрийн хуудас руу.
import { NextResponse } from "next/server";
import { currentSession } from "@/lib/auth/current";
import { LOCALES } from "@/lib/catalog/types";
import { createOrder } from "@/lib/orders/store";
import { qpayConfig } from "@/lib/qpay/client";
import { baseUrl, STORE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const base = baseUrl(request);
  if (request.headers.get("origin") !== base) return NextResponse.json({ ok: false }, { status: 403 });
  const form = await request.formData().catch(() => null);
  const slug = String(form?.get("slug") ?? "");
  const localeRaw = String(form?.get("locale") ?? "mn");
  const locale = (LOCALES as readonly string[]).includes(localeRaw) ? localeRaw : "mn";
  const productPath = `/${locale}/products/${encodeURIComponent(slug)}`;
  const back = (code?: string) => NextResponse.redirect(new URL(code ? `${productPath}?checkout=${code}` : productPath, base), 303);
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return back("not_found");

  const session = await currentSession();
  if (!session) return NextResponse.redirect(new URL(`/api/auth/login?next=${encodeURIComponent(productPath)}`, base), 303);
  const config = qpayConfig();
  if (!config || !process.env.DATABASE_URL) return back("unavailable");

  // Webhook-ийн хаяг нийтэд хүрэх ёстой тул production-д ТОГТМОЛ STORE_URL.
  const result = await createOrder(session, slug, config, process.env.NODE_ENV === "production" ? STORE_URL : base);
  if (!result.ok) return back(result.code);
  return NextResponse.redirect(new URL(`/${locale}/orders/${result.order.id}`, base), 303);
}

// POST /api/qpay/webhook?order=<id> — qpay-dashboard-ын payment.paid. Гарын үсэг = hex HMAC-SHA256(rawBody,
// STORE_QPAY_WEBHOOK_SECRET). Нэвтрэлтгүй: эрх нь гарын үсгээс. 4xx → дахин оролдохгүй; 5xx → дахин оролдоно. Идемпотент.
import { NextResponse } from "next/server";
import { findOrder, markOrderPaid } from "@/lib/orders/store";
import { qpayConfig } from "@/lib/qpay/client";
import { parseWebhookPayload, verifyWebhookSignature } from "@/lib/qpay/webhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const orderId = new URL(request.url).searchParams.get("order")?.trim() ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return NextResponse.json({ error: "order required" }, { status: 400 });
  const rawBody = await request.text();
  try {
    const config = qpayConfig();
    if (!config) return NextResponse.json({ error: "qpay not configured" }, { status: 403 });
    const order = await findOrder(orderId);
    if (!order) return NextResponse.json({ error: "unknown order" }, { status: 404 });
    if (!verifyWebhookSignature(rawBody, request.headers.get("x-webhook-signature"), config.webhookSecret)) {
      console.error(`[qpay webhook] гарын үсэг таарсангүй order=${orderId}`);
      return NextResponse.json({ error: "bad signature" }, { status: 401 });
    }
    let body: unknown = null;
    try {
      body = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      body = null;
    }
    const payload = parseWebhookPayload(body);
    if (!payload) return NextResponse.json({ error: "unsupported payload" }, { status: 422 });
    if (order.qpayInvoiceId && payload.invoiceId !== order.qpayInvoiceId) return NextResponse.json({ error: "invoice mismatch" }, { status: 409 });

    const paidAt = payload.paidAt ? new Date(payload.paidAt) : null;
    const result = await markOrderPaid(order.id, {
      paidAmount: payload.amount,
      paymentId: payload.paymentId,
      paidAt: paidAt && !Number.isNaN(paidAt.getTime()) ? paidAt : null,
      source: "webhook",
    });
    // Дүн зөрсөн нь гарцын алдаа биш — 200 (дахин илгээх нь юу ч засахгүй).
    return NextResponse.json({ ok: true, status: result.status, changed: result.changed });
  } catch (error) {
    console.error("[qpay webhook]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "internal" }, { status: 500 });
  }
}

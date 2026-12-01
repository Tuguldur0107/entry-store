// QPay webhook — гарын үсэг ба payload. ЦЭВЭР (тесттэй). core `lib/qpay/webhook-signature.ts`, `intent.ts`-тэй ИЖИЛ гэрээ.
import { createHmac, timingSafeEqual } from "node:crypto";

/** hex HMAC-SHA256(rawBody, secret), timing-safe — ТҮҮХИЙ body дээр. */
export function verifyWebhookSignature(rawBody: string, signature: string | null | undefined, secret: string): boolean {
  if (!signature || !secret) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const got = signature.trim().toLowerCase();
  if (got.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

export interface WebhookPayload {
  invoiceId: string;
  amount: number | null;
  paymentId: string | null;
  paidAt: string | null;
}

export function parseWebhookPayload(body: unknown): WebhookPayload | null {
  if (!body || typeof body !== "object") return null;
  const raw = body as Record<string, unknown>;
  if (raw.event !== "payment.paid") return null;
  const invoiceId = typeof raw.invoice_id === "string" ? raw.invoice_id.trim() : "";
  if (!invoiceId) return null;
  const amount = Number(raw.amount);
  return {
    invoiceId,
    amount: Number.isFinite(amount) ? amount : null,
    paymentId: typeof raw.payment_id === "string" ? raw.payment_id : null,
    paidAt: typeof raw.paid_at === "string" ? raw.paid_at : null,
  };
}

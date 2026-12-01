// qpay-dashboard REST v1 клиент — core `lib/qpay/client.ts`-тэй ИЖИЛ гэрээ (Entry-ийн ӨӨРИЙН мерчант).
// Store QPay-тэй шууд ярихгүй. Нууц (API key) лог / алдаанд ХЭЗЭЭ Ч гарахгүй.
import "server-only";

export const QPAY_DEFAULT_API_URL = "https://qpay-dashboard-production.up.railway.app";
const TIMEOUT_MS = 8_000;

export class QpayError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(`[QPAY_DASHBOARD] ${message}`);
    this.name = "QpayError";
  }
}

export interface QpayConfig {
  apiUrl: string;
  apiKey: string;
  webhookSecret: string;
}

/** Тохиргоо дутуу бол null — худалдан авах товч «Удахгүй» хэвээр (хуурамч төлбөр ҮГҮЙ). */
export function qpayConfig(): QpayConfig | null {
  const apiKey = process.env.STORE_QPAY_API_KEY?.trim() ?? "";
  const webhookSecret = process.env.STORE_QPAY_WEBHOOK_SECRET?.trim() ?? "";
  if (!apiKey || !webhookSecret) return null;
  return { apiKey, webhookSecret, apiUrl: (process.env.STORE_QPAY_API_URL?.trim() || QPAY_DEFAULT_API_URL).replace(/\/$/, "") };
}

async function call(config: QpayConfig, method: "GET" | "POST", path: string, body?: unknown): Promise<Record<string, unknown>> {
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}${path}`, {
      method,
      headers: { "x-api-key": config.apiKey, "Content-Type": "application/json", Accept: "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    throw new QpayError(`QPay dashboard-д хүрсэнгүй (${error instanceof Error ? error.name : "network"})`);
  }
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }
  if (!res.ok) throw new QpayError(`HTTP ${res.status}: ${typeof data.error === "string" ? data.error : res.statusText}`, res.status);
  return data;
}

export interface QpayInvoice {
  invoiceId: string;
  qrText: string;
  qrImage: string | null;
  urls: { name: string; logo: string; link: string }[];
}

export async function createInvoice(config: QpayConfig, input: { senderInvoiceNo: string; amount: number; description: string; callbackUrl: string }): Promise<QpayInvoice> {
  const data = await call(config, "POST", "/api/v1/invoices", {
    sender_invoice_no: input.senderInvoiceNo,
    amount: input.amount,
    invoice_description: input.description,
    callback_url: input.callbackUrl,
  });
  const invoiceId = String(data.invoice_id ?? data.id ?? "").trim();
  if (!invoiceId) throw new QpayError("Нэхэмжлэхийн id ирсэнгүй");
  const urls = Array.isArray(data.urls)
    ? (data.urls as Record<string, unknown>[])
        .filter((u) => u && typeof u === "object")
        .map((u) => ({ name: String(u.name ?? ""), logo: String(u.logo ?? ""), link: String(u.link ?? "") }))
        .filter((u) => u.link)
    : [];
  return {
    invoiceId,
    qrText: String(data.qr_text ?? data.qr_code ?? ""),
    qrImage: typeof data.qr_image === "string" && data.qr_image ? data.qr_image : null,
    urls,
  };
}

export async function checkPayment(config: QpayConfig, invoiceId: string): Promise<{ paid: boolean; paidAmount: number | null }> {
  const data = await call(config, "GET", `/api/v1/payments/check?invoice_id=${encodeURIComponent(invoiceId)}`);
  const status = String(data.invoice_status ?? "").toUpperCase();
  const paidAmount = Number(data.paid_amount ?? data.payment_amount);
  return { paid: data.paid === true || status === "PAID", paidAmount: Number.isFinite(paidAmount) ? paidAmount : null };
}

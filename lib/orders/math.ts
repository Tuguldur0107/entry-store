// Захиалгын цэвэр дүрэм — ЦЭВЭР (тесттэй). Мөнгө ХЭЗЭЭ Ч алдагдахгүй: хугацаа дууссан / цуцалсан
// захиалгад ирсэн төлбөр ч `paid` болно; дүн зөрвөл `failed` + шалтгаан (эрх ОЛГОХГҮЙ, төлбөр ЗОХИОХГҮЙ).

export const ORDER_STATUSES = ["pending", "paid", "failed", "expired", "cancelled", "refunded"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_TTL_MINUTES = 30;
export const CHECK_MIN_INTERVAL_MS = 10_000;

/** Төлбөр хүлээн авч болох төлөв (paid = давтан мэдэгдэл, өөрчлөлтгүй). */
export function acceptsPayment(status: string): boolean {
  return status === "pending" || status === "expired" || status === "cancelled";
}

/** Шинээр төлбөр хүлээх боломжтой (нэхэмжлэх амьд) эсэх. */
export function isOpen(order: { status: string; expiresAt: Date | null }, now: Date): boolean {
  return order.status === "pending" && !!order.expiresAt && order.expiresAt.getTime() > now.getTime();
}

/** ₮ бүхэл — 1₮ дотор таарвал ижил. */
export function amountMatches(expectedMnt: bigint, paidAmount: number | null | undefined): boolean {
  if (paidAmount == null || !Number.isFinite(paidAmount)) return false;
  return Math.abs(Number(expectedMnt) - Math.round(paidAmount)) < 1;
}

export function checkAllowed(lastCheckAt: Date | null, now: Date): boolean {
  return !lastCheckAt || now.getTime() - lastCheckAt.getTime() >= CHECK_MIN_INTERVAL_MS;
}

export type PaymentDecision = { kind: "paid" } | { kind: "noop" } | { kind: "mismatch"; reason: string } | { kind: "rejected"; reason: string };

/** Төлбөрийн мэдэгдэл ирэхэд юу хийх вэ. paidAmount null = гарцаас дүн ирээгүй (шалгалтын хариу) — дүнг ТААХГҮЙ. */
export function decidePayment(order: { status: string; totalMnt: bigint }, paidAmount: number | null): PaymentDecision {
  if (order.status === "paid") return { kind: "noop" };
  if (!acceptsPayment(order.status)) return { kind: "rejected", reason: `Төлөв ${order.status} — төлбөр хүлээн авахгүй` };
  if (paidAmount == null) return { kind: "mismatch", reason: "Төлсөн дүн ирээгүй" };
  if (!amountMatches(order.totalMnt, paidAmount)) return { kind: "mismatch", reason: `Дүн зөрсөн: хүлээсэн ${order.totalMnt}₮, ирсэн ${Math.round(paidAmount)}₮` };
  return { kind: "paid" };
}

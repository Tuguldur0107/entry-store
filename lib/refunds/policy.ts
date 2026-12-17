// Буцаалт — ЦЭВЭР логик, тесттэй (tests/refunds.test.ts). DB / сүлжээгүй.
//
// Бодлого (product owner 2026-12-17, OQ2):
//  - Худалдан авагч төлбөр орсноос хойш REFUND_POLICY.windowDays хоногийн дотор хүсэлт гаргана
//  - Файл татсан ч хүсэлт гаргаж болно — татсан эсэх нь хүсэлт дээр харагдаж Entry шийднэ
//  - Батлах / татгалзах ЗӨВХӨН Entry Console (platform API) — seller биш
//  - Мөнгийг Entry банкаар гараар буцаана (QPay-д буцаалтын API байхгүй) — банкны лавлах ЗААВАЛ
//  - Seller-т шилжүүлээгүй мөр → тооцооноос хасагдана; шилжүүлсэн мөр → дараагийн тооцооноос суутгана
import { validatePayoutAccount } from "../seller/validate.ts";

export const REFUND_POLICY = {
  windowDays: 7,
  /** Шийдвэрийн огноо — бодлого өөрчлөгдвөл энд, docs/00-proposal.md §5-тай ХАМТ. */
  decidedAt: "2026-12-17",
} as const;

const DAY_MS = 86_400_000;

export const REFUND_STATUSES = ["requested", "approved", "rejected", "refunded"] as const;
export type RefundStatus = (typeof REFUND_STATUSES)[number];

/** Төлвийн шилжилт — бичилт нь уншсан төлөвтөө нөхцөлтэй (store.ts). */
export const REFUND_TRANSITIONS = {
  /** Батлах — эрх цуцлагдаж, seller-ийн тооцоо засагдана; тэмдэглэл сонголтоор */
  approve: { from: ["requested"], to: "approved" },
  /** Татгалзах — шалтгаан ЗААВАЛ (худалдан авагчид харагдана) */
  reject: { from: ["requested"], to: "rejected" },
  /** Мөнгийг буцааж шилжүүлсэн — банкны лавлах ЗААВАЛ */
  mark_refunded: { from: ["approved"], to: "refunded" },
} as const;
export type RefundAction = keyof typeof REFUND_TRANSITIONS;
export const isRefundAction = (v: unknown): v is RefundAction => typeof v === "string" && v in REFUND_TRANSITIONS;

/** Хүсэлт гаргах эцсийн мөч. */
export function refundDeadline(paidAt: Date): Date {
  return new Date(paidAt.getTime() + REFUND_POLICY.windowDays * DAY_MS);
}

export type RefundBlocker = "not_paid" | "window_closed" | "exists";

/** Хүсэлт гаргах боломжгүй шалтгаан (null = болно). Захиалга худалдан авагчийнх эсэхийг дуудагч шалгана. */
export function refundRequestBlocker(input: { orderStatus: string; paidAt: Date | null; hasRefund: boolean; now: Date }): RefundBlocker | null {
  if (input.hasRefund) return "exists";
  if (input.orderStatus !== "paid" || !input.paidAt) return "not_paid";
  if (input.now.getTime() > refundDeadline(input.paidAt).getTime()) return "window_closed";
  return null;
}

export interface RefundRequestInput {
  reason: string;
  bankName: string;
  accountNo: string;
  accountHolder: string;
}

/** Хүсэлтийн форм — шалтгаан 10–1000, данс seller-ийн дансны ижил дүрмээр, эзэмшигч 2–120. Буруу бол null. */
export function validateRefundRequest(input: { reason: unknown; bank: unknown; account: unknown; holder: unknown }): RefundRequestInput | null {
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  const holder = typeof input.holder === "string" ? input.holder.trim().replace(/\s+/g, " ") : "";
  const account = validatePayoutAccount({ bank: input.bank, account: input.account });
  if (reason.length < 10 || reason.length > 1000) return null;
  if (holder.length < 2 || holder.length > 120) return null;
  if (!account) return null;
  return { reason, bankName: account.bank, accountNo: account.account, accountHolder: holder };
}

/**
 * Батлахад захиалгын мөр бүрийн seller-ийн тооцоонд үзүүлэх нөлөө:
 *  - none: тооцоонд ороогүй (эсвэл цуцлагдсан тооцоо) — захиалга `refunded` болсноор дахин орохгүй
 *  - detach: шилжүүлээгүй (held | draft) тооцоонд байгаа — тооцооноос хасна
 *  - clawback: шилжүүлсэн (paid) тооцоонд байгаа — дараагийн тооцооноос суутгана
 */
export function payoutEffectFor(payoutStatus: string | null): "none" | "detach" | "clawback" {
  if (payoutStatus === "paid") return "clawback";
  if (payoutStatus === "held" || payoutStatus === "draft") return "detach";
  return "none";
}

// Seller-ийн сарын тооцоо (payout) — ЦЭВЭР логик, тесттэй (tests/payouts.test.ts). DB / сүлжээгүй.
//
// Бодлого (product owner 2026-12-04):
//  - Сар бүр: тайлант сар (УБ цагаар) дуустал ТӨЛӨГДСӨН захиалгын мөрийг дараагийн сард олгоно
//  - Төлбөр орсноос хойш PAYOUT_POLICY.holdDays хоног өнгөрсөн мөр л (буцаалтын эрсдэл)
//  - Нийт < PAYOUT_POLICY.minMnt бол олгохгүй — дараагийн үе рүү үлдэнэ (мөр холбогдохгүй)
//  - Банкны шимтгэлийг Entry даана → олгох дүн = seller-т өгөх дүнгийн нийлбэр (хасалтгүй)
//  - Хувь хүн seller: ХХОАТ суутгах эсэх нягтлангаар тодорхой болох хүртэл `held` (дүнг ТААХГҮЙ, суутгал ЗОХИОХГҮЙ)

export const PAYOUT_POLICY = {
  holdDays: 7,
  minMnt: 10_000n,
  /** Шийдвэрийн огноо — бодлого өөрчлөгдвөл энд, docs/00-proposal.md §5-тай ХАМТ. */
  decidedAt: "2026-12-04",
} as const;

export const PAYOUT_STATUSES = ["held", "draft", "paid", "cancelled"] as const;
export type PayoutStatus = (typeof PAYOUT_STATUSES)[number];

export const INDIVIDUAL_HOLD_REASON = "Хувь хүн seller — ХХОАТ суутгах эсэх нягтлангаар тодорхой болох хүртэл хүлээнэ";

const UB_OFFSET_MS = 8 * 3_600_000;
const DAY_MS = 86_400_000;

/** "YYYY-MM" → тэр сарын эхлэл ба дараагийн сарын эхлэл (УБ цагаар, UTC Date). Буруу бол ШИДНЭ. */
export function periodBounds(period: string): { start: Date; end: Date; from: string; to: string } {
  const m = /^(\d{4})-(\d{2})$/.exec(period);
  const month = m ? Number(m[2]) : 0;
  if (!m || month < 1 || month > 12) throw new Error(`Тайлант үе буруу: ${period}`);
  const year = Number(m[1]);
  const start = new Date(Date.UTC(year, month - 1, 1) - UB_OFFSET_MS);
  const end = new Date(Date.UTC(year, month, 1) - UB_OFFSET_MS);
  const last = new Date(Date.UTC(year, month, 0));
  return { start, end, from: `${period}-01`, to: last.toISOString().slice(0, 10) };
}

/** Өнөөдрөөс (УБ) өмнөх сар — «сар бүр» ажиллуулах анхдагч үе. */
export function previousPeriod(now: Date): string {
  const ub = new Date(now.getTime() + UB_OFFSET_MS);
  const d = new Date(Date.UTC(ub.getUTCFullYear(), ub.getUTCMonth() - 1, 1));
  return d.toISOString().slice(0, 7);
}

export interface PayableItem {
  itemId: string;
  sellerId: string;
  /** company | individual | entry */
  sellerKind: string;
  payoutMnt: bigint;
  /** Seller-ийн цэвэр (НӨАТ-гүй) ба НӨАТ — захиалгын мөрийн snapshot (splitSale). */
  netMnt: bigint;
  vatMnt: bigint;
  /** Seller НӨАТ төлөгч эсэх (тооцоо үүсэх мөчид) — тэгвэл Entry-д eBarimt нэхэмжлэх ЗААВАЛ. */
  sellerVatPayer: boolean;
  paidAt: Date;
}

/** Өмнө шилжүүлсэн борлуулалтын буцаалт — дараагийн тооцооноос суутгана (lib/refunds/, product owner 2026-12-17). */
export interface PendingDeduction {
  id: string;
  sellerId: string;
  amountMnt: bigint;
  netMnt: bigint;
  vatMnt: bigint;
}

export interface PlannedPayout {
  sellerId: string;
  itemIds: string[];
  /** Энэ тооцоонд суутгагдсан буцаалтууд (payout_adjustments). */
  deductionIds: string[];
  deductedMnt: bigint;
  /** Олгох дүн = мөрүүдийн нийлбэр − суутгал. */
  amountMnt: bigint;
  netMnt: bigint;
  vatMnt: bigint;
  /** НӨАТ төлөгч seller — ДДТД-гүйгээр шилжүүлэхгүй (product owner 2026-12-17). */
  requiresInvoice: boolean;
  status: "draft" | "held";
  holdReason: string | null;
}

export interface PayoutPlan {
  payouts: PlannedPayout[];
  /** Доод дүнд хүрээгүй — дараагийн үе рүү үлдсэн seller ба дүн. */
  carried: { sellerId: string; amountMnt: bigint; itemCount: number }[];
  /** Хүлээлтийн хугацаа дуусаагүй мөрийн тоо (дараагийн удаа орно). */
  notYetDue: number;
}

/**
 * Тухайн үеийн тооцоог төлөвлөнө. `items` = payout-д холбогдоогүй, ТӨЛӨГДСӨН захиалгын мөрүүд.
 * Entry-ийн өөрийн бүтээгдэхүүн (kind "entry") тооцоонд орохгүй.
 */
export function planPayouts(input: { items: PayableItem[]; period: string; now: Date; deductions?: PendingDeduction[] }): PayoutPlan {
  const { end } = periodBounds(input.period);
  const dueBefore = input.now.getTime() - PAYOUT_POLICY.holdDays * DAY_MS;
  const bySeller = new Map<string, { kind: string; vatPayer: boolean; ids: string[]; amount: bigint; net: bigint; vat: bigint }>();
  let notYetDue = 0;
  for (const item of input.items) {
    if (item.sellerKind === "entry") continue;
    const paid = item.paidAt.getTime();
    if (paid >= end.getTime()) continue;
    if (paid > dueBefore) {
      notYetDue += 1;
      continue;
    }
    const entry = bySeller.get(item.sellerId) ?? { kind: item.sellerKind, vatPayer: item.sellerVatPayer, ids: [], amount: 0n, net: 0n, vat: 0n };
    entry.ids.push(item.itemId);
    entry.amount += item.payoutMnt;
    entry.net += item.netMnt;
    entry.vat += item.vatMnt;
    bySeller.set(item.sellerId, entry);
  }
  const payouts: PlannedPayout[] = [];
  const carried: PayoutPlan["carried"] = [];
  for (const [sellerId, e] of bySeller) {
    // Суутгалыг БҮТНЭЭР нь хасна (хэсэгчлэхгүй); үлдэгдэл доод дүнд хүрэхгүй бол бүгд дараагийн үе рүү.
    const mine = (input.deductions ?? []).filter((d) => d.sellerId === sellerId);
    const deducted = mine.reduce((sum, d) => sum + d.amountMnt, 0n);
    e.amount -= deducted;
    e.net -= mine.reduce((sum, d) => sum + d.netMnt, 0n);
    e.vat -= mine.reduce((sum, d) => sum + d.vatMnt, 0n);
    if (e.amount < PAYOUT_POLICY.minMnt) {
      carried.push({ sellerId, amountMnt: e.amount, itemCount: e.ids.length });
      continue;
    }
    const held = e.kind === "individual";
    payouts.push({
      sellerId,
      itemIds: e.ids,
      deductionIds: mine.map((d) => d.id),
      deductedMnt: deducted,
      amountMnt: e.amount,
      netMnt: e.net,
      vatMnt: e.vat,
      requiresInvoice: e.vatPayer && e.vat > 0n,
      status: held ? "held" : "draft",
      holdReason: held ? INDIVIDUAL_HOLD_REASON : null,
    });
  }
  return { payouts, carried, notYetDue };
}

/** Төлвийн шилжилт — бичилт нь уншсан төлөвтөө нөхцөлтэй (store.ts). */
export const PAYOUT_TRANSITIONS = {
  /** Банкаар шилжүүлсэн — банкны гүйлгээний лавлах ЗААВАЛ */
  mark_paid: { from: ["draft"], to: "paid" },
  /** Хүлээлтээс гаргах (ХХОАТ шийдэгдсэн г.м.) — шалтгаан ЗААВАЛ */
  release: { from: ["held"], to: "draft" },
  /** Цуцлах — мөрүүд дахин олгох боломжтой болж буцна; шалтгаан ЗААВАЛ */
  cancel: { from: ["draft", "held"], to: "cancelled" },
} as const;
export type PayoutAction = keyof typeof PAYOUT_TRANSITIONS;
export const isPayoutAction = (v: unknown): v is PayoutAction => typeof v === "string" && v in PAYOUT_TRANSITIONS;

/** Банкны гүйлгээний лавлах — 3–64 тэмдэгт, мөр шилжилтгүй. */
export function parseBankRef(value: unknown): string | null {
  const v = typeof value === "string" ? value.trim() : "";
  return v.length >= 3 && v.length <= 64 && !/[\r\n]/.test(v) ? v : null;
}

// ─────────────── НӨАТ төлөгч seller-ийн нэхэмжлэх (product owner 2026-12-17) ───────────────

/** Seller ДДТД-ээ оруулж болох төлөв — шилжүүлэхээс өмнө. */
export const INVOICE_EDITABLE_STATUSES = ["held", "draft"] as const;

/** «Шилжүүлсэн» хийх боломжгүй шалтгаан (null = болно). Store-ийн platform API ба Console хоёул энэ дүрмээр. */
export function markPaidBlocker(p: { requiresInvoice: boolean; sellerEbarimtNo: string | null }): "invoice_required" | null {
  return p.requiresInvoice && !p.sellerEbarimtNo ? "invoice_required" : null;
}

/** eBarimt-ийн ДДТД — 33 оронтой тоо (зай, зураас хасна). Буруу бол null. */
export function parseEbarimtNo(value: unknown): string | null {
  const v = typeof value === "string" ? value.replace(/[\s-]/g, "") : "";
  return /^\d{33}$/.test(v) ? v : null;
}

/** Байгууллагын регистр / ТТД — 7–14 оронтой тоо. Буруу бол null (утга ТААХГҮЙ). */
export function parseTin(value: unknown): string | null {
  const v = typeof value === "string" ? value.replace(/\s/g, "") : "";
  return /^\d{7,14}$/.test(v) ? v : null;
}

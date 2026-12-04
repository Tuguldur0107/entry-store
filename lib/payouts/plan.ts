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
  paidAt: Date;
}

export interface PlannedPayout {
  sellerId: string;
  itemIds: string[];
  amountMnt: bigint;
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
export function planPayouts(input: { items: PayableItem[]; period: string; now: Date }): PayoutPlan {
  const { end } = periodBounds(input.period);
  const dueBefore = input.now.getTime() - PAYOUT_POLICY.holdDays * DAY_MS;
  const bySeller = new Map<string, { kind: string; ids: string[]; amount: bigint }>();
  let notYetDue = 0;
  for (const item of input.items) {
    if (item.sellerKind === "entry") continue;
    const paid = item.paidAt.getTime();
    if (paid >= end.getTime()) continue;
    if (paid > dueBefore) {
      notYetDue += 1;
      continue;
    }
    const entry = bySeller.get(item.sellerId) ?? { kind: item.sellerKind, ids: [], amount: 0n };
    entry.ids.push(item.itemId);
    entry.amount += item.payoutMnt;
    bySeller.set(item.sellerId, entry);
  }
  const payouts: PlannedPayout[] = [];
  const carried: PayoutPlan["carried"] = [];
  for (const [sellerId, e] of bySeller) {
    if (e.amount < PAYOUT_POLICY.minMnt) {
      carried.push({ sellerId, amountMnt: e.amount, itemCount: e.ids.length });
      continue;
    }
    const held = e.kind === "individual";
    payouts.push({
      sellerId,
      itemIds: e.ids,
      amountMnt: e.amount,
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

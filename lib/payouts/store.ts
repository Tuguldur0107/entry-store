// Payout-ийн DB давхарга (server-only) — Console-ийн platform API ба seller-ийн хуудас эндээс.
// Тооцоо үүсгэх НЭГ транзакц + advisory lock (давхар ажиллуулахаас); төлөв уншсан төлөвтөө НӨХЦӨЛТЭЙ.
import "server-only";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { orderItems, orders, payouts, sellers } from "@/lib/db/schema";
import { notifyTeam } from "@/lib/notify";
import { PAYOUT_TRANSITIONS, periodBounds, planPayouts, type PayoutAction } from "./plan";

const RUN_LOCK_KEY = 7_204_001; // pg_advisory_xact_lock — тооцоо үүсгэх НЭГ л зэрэг

export interface PayoutRunResult {
  period: string;
  created: number;
  held: number;
  totalMnt: string;
  carried: { sellerId: string; amountMnt: string; itemCount: number }[];
  notYetDue: number;
  /** Тэр үед аль хэдийн тооцоотой seller — шинэ мөр нь дараагийн үед орно. */
  skippedExisting: number;
}

/** Тайлант сарын тооцоо үүсгэнэ (идемпотент: давтан ажиллуулбал зөвхөн шинэ мөрийг авна). */
export async function runPayouts(period: string, now = new Date()): Promise<PayoutRunResult> {
  const bounds = periodBounds(period);
  const result = await getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${RUN_LOCK_KEY})`);
    const rows = await tx
      .select({ itemId: orderItems.id, sellerId: orderItems.sellerId, sellerKind: sellers.kind, payoutMnt: orderItems.sellerPayoutMnt, paidAt: orders.paidAt })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .innerJoin(sellers, eq(sellers.id, orderItems.sellerId))
      .where(and(eq(orders.status, "paid"), isNull(orderItems.payoutId)))
      .for("update", { of: orderItems });
    const plan = planPayouts({
      period,
      now,
      items: rows.filter((r) => r.paidAt).map((r) => ({ ...r, paidAt: r.paidAt as Date })),
    });
    let created = 0;
    let held = 0;
    let skippedExisting = 0;
    let total = 0n;
    for (const p of plan.payouts) {
      const [existing] = await tx
        .select({ id: payouts.id, status: payouts.status })
        .from(payouts)
        .where(and(eq(payouts.sellerId, p.sellerId), eq(payouts.periodFrom, bounds.from)))
        .for("update")
        .limit(1);
      if (existing && existing.status !== "cancelled") {
        skippedExisting += 1;
        continue;
      }
      const values = {
        periodTo: bounds.to,
        amountMnt: p.amountMnt,
        status: p.status,
        itemCount: p.itemIds.length,
        note: p.holdReason,
        bankRef: null,
        paidAt: null,
        updatedAt: new Date(),
      };
      const [row] = existing
        ? await tx.update(payouts).set(values).where(and(eq(payouts.id, existing.id), eq(payouts.status, "cancelled"))).returning({ id: payouts.id })
        : await tx.insert(payouts).values({ sellerId: p.sellerId, periodFrom: bounds.from, ...values }).returning({ id: payouts.id });
      await tx.update(orderItems).set({ payoutId: row.id }).where(and(inArray(orderItems.id, p.itemIds), isNull(orderItems.payoutId)));
      created += 1;
      if (p.status === "held") held += 1;
      total += p.amountMnt;
    }
    return { created, held, skippedExisting, total, plan };
  });
  const out: PayoutRunResult = {
    period,
    created: result.created,
    held: result.held,
    totalMnt: result.total.toString(),
    carried: result.plan.carried.map((c) => ({ ...c, amountMnt: c.amountMnt.toString() })),
    notYetDue: result.plan.notYetDue,
    skippedExisting: result.skippedExisting,
  };
  if (result.created > 0)
    await notifyTeam(`🧾 ${period}-ийн тооцоо: ${result.created} seller, ${Number(result.total).toLocaleString("en-US")}₮ (хүлээгдэж буй ${result.held}) — Console-оос шилжүүлнэ`);
  return out;
}

export interface PayoutView {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerKind: string;
  legalName: string | null;
  registerNo: string | null;
  payoutBankName: string | null;
  payoutAccountNo: string | null;
  contactEmail: string | null;
  periodFrom: string;
  periodTo: string;
  amountMnt: string;
  itemCount: number;
  status: string;
  note: string | null;
  bankRef: string | null;
  paidAt: Date | null;
  createdAt: Date;
}

export async function listPayouts(limit = 500): Promise<PayoutView[]> {
  const rows = await getDb()
    .select({ p: payouts, s: sellers })
    .from(payouts)
    .innerJoin(sellers, eq(sellers.id, payouts.sellerId))
    .orderBy(desc(payouts.periodFrom), desc(payouts.createdAt))
    .limit(limit);
  return rows.map(({ p, s }) => ({
    id: p.id,
    sellerId: s.id,
    sellerName: s.displayName,
    sellerKind: s.kind,
    legalName: s.legalName,
    registerNo: s.registerNo,
    payoutBankName: s.payoutBankName,
    payoutAccountNo: s.payoutAccountNo,
    contactEmail: s.contactEmail,
    periodFrom: p.periodFrom,
    periodTo: p.periodTo,
    amountMnt: p.amountMnt.toString(),
    itemCount: p.itemCount,
    status: p.status,
    note: p.note,
    bankRef: p.bankRef,
    paidAt: p.paidAt,
    createdAt: p.createdAt,
  }));
}

export type PayoutTransitionResult = { ok: true } | { ok: false; code: "not_found" | "state_changed" };

/** Шилжүүлсэн / хүлээлтээс гаргах / цуцлах — уншсан төлөвтөө нөхцөлтэй; цуцлахад мөрүүд дахин олгогдохоор чөлөөлөгдөнө. */
export async function transitionPayout(id: string, action: PayoutAction, input: { bankRef?: string | null; note?: string | null }): Promise<PayoutTransitionResult> {
  const rule = PAYOUT_TRANSITIONS[action];
  return getDb().transaction(async (tx) => {
    const [current] = await tx.select({ id: payouts.id }).from(payouts).where(eq(payouts.id, id)).limit(1);
    if (!current) return { ok: false, code: "not_found" } as const;
    const now = new Date();
    const [updated] = await tx
      .update(payouts)
      .set({
        status: rule.to,
        updatedAt: now,
        ...(action === "mark_paid" ? { bankRef: input.bankRef ?? null, paidAt: now } : {}),
        ...(input.note ? { note: input.note } : {}),
      })
      .where(and(eq(payouts.id, id), inArray(payouts.status, [...rule.from])))
      .returning({ id: payouts.id });
    if (!updated) return { ok: false, code: "state_changed" } as const;
    if (action === "cancel") await tx.update(orderItems).set({ payoutId: null }).where(eq(orderItems.payoutId, id));
    return { ok: true } as const;
  });
}

/** Seller-ийн хуудсанд — олгогдоогүй үлдэгдэл ба тооцоонууд. */
export async function sellerPayoutSummary(sellerId: string): Promise<{ unpaidMnt: number; payouts: { periodFrom: string; amountMnt: number; status: string; paidAt: Date | null }[] }> {
  const db = getDb();
  const [[open], list] = await Promise.all([
    db
      .select({ sum: sql<string>`coalesce(sum(${orderItems.sellerPayoutMnt}), 0)::text` })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(eq(orderItems.sellerId, sellerId), eq(orders.status, "paid"), isNull(orderItems.payoutId))),
    db.select().from(payouts).where(eq(payouts.sellerId, sellerId)).orderBy(desc(payouts.periodFrom)).limit(24),
  ]);
  return {
    unpaidMnt: Number(open?.sum ?? 0),
    payouts: list.filter((p) => p.status !== "cancelled").map((p) => ({ periodFrom: p.periodFrom, amountMnt: Number(p.amountMnt), status: p.status, paidAt: p.paidAt })),
  };
}

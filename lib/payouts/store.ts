// Payout-ийн DB давхарга (server-only) — Console-ийн platform API ба seller-ийн хуудас эндээс.
// Тооцоо үүсгэх НЭГ транзакц + advisory lock (давхар ажиллуулахаас); төлөв уншсан төлөвтөө НӨХЦӨЛТЭЙ.
import "server-only";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { orderItems, orders, payoutAdjustments, payouts, sellers, storeSettings } from "@/lib/db/schema";
import { notifyTeam } from "@/lib/notify";
import {
  INVOICE_EDITABLE_STATUSES,
  markPaidBlocker,
  PAYOUT_TRANSITIONS,
  periodBounds,
  planPayouts,
  type PayoutAction,
} from "./plan";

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
      .select({
        itemId: orderItems.id,
        sellerId: orderItems.sellerId,
        sellerKind: sellers.kind,
        sellerVatPayer: sellers.isVatPayer,
        payoutMnt: orderItems.sellerPayoutMnt,
        netMnt: orderItems.sellerNetMnt,
        vatMnt: orderItems.sellerVatMnt,
        paidAt: orders.paidAt,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .innerJoin(sellers, eq(sellers.id, orderItems.sellerId))
      .where(and(eq(orders.status, "paid"), isNull(orderItems.payoutId)))
      .for("update", { of: orderItems });
    const deductions = await tx
      .select({
        id: payoutAdjustments.id,
        sellerId: payoutAdjustments.sellerId,
        amountMnt: payoutAdjustments.amountMnt,
        netMnt: payoutAdjustments.netMnt,
        vatMnt: payoutAdjustments.vatMnt,
      })
      .from(payoutAdjustments)
      .where(isNull(payoutAdjustments.appliedPayoutId))
      .for("update");
    const plan = planPayouts({
      period,
      now,
      deductions,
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
        netMnt: p.netMnt,
        vatMnt: p.vatMnt,
        deductedMnt: p.deductedMnt,
        requiresInvoice: p.requiresInvoice,
        sellerEbarimtNo: null,
        sellerInvoicedAt: null,
        note: p.holdReason,
        bankRef: null,
        paidAt: null,
        updatedAt: new Date(),
      };
      const [row] = existing
        ? await tx.update(payouts).set(values).where(and(eq(payouts.id, existing.id), eq(payouts.status, "cancelled"))).returning({ id: payouts.id })
        : await tx.insert(payouts).values({ sellerId: p.sellerId, periodFrom: bounds.from, ...values }).returning({ id: payouts.id });
      await tx.update(orderItems).set({ payoutId: row.id }).where(and(inArray(orderItems.id, p.itemIds), isNull(orderItems.payoutId)));
      if (p.deductionIds.length > 0)
        await tx
          .update(payoutAdjustments)
          .set({ appliedPayoutId: row.id })
          .where(and(inArray(payoutAdjustments.id, p.deductionIds), isNull(payoutAdjustments.appliedPayoutId)));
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
  netMnt: string | null;
  vatMnt: string | null;
  requiresInvoice: boolean;
  sellerEbarimtNo: string | null;
  sellerInvoicedAt: Date | null;
  deductedMnt: string;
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
    netMnt: p.netMnt?.toString() ?? null,
    vatMnt: p.vatMnt?.toString() ?? null,
    requiresInvoice: p.requiresInvoice,
    sellerEbarimtNo: p.sellerEbarimtNo,
    sellerInvoicedAt: p.sellerInvoicedAt,
    deductedMnt: p.deductedMnt.toString(),
    itemCount: p.itemCount,
    status: p.status,
    note: p.note,
    bankRef: p.bankRef,
    paidAt: p.paidAt,
    createdAt: p.createdAt,
  }));
}

export type PayoutTransitionResult = { ok: true } | { ok: false; code: "not_found" | "state_changed" | "invoice_required" };

/** Шилжүүлсэн / хүлээлтээс гаргах / цуцлах — уншсан төлөвтөө нөхцөлтэй; цуцлахад мөрүүд дахин олгогдохоор чөлөөлөгдөнө. */
export async function transitionPayout(id: string, action: PayoutAction, input: { bankRef?: string | null; note?: string | null }): Promise<PayoutTransitionResult> {
  const rule = PAYOUT_TRANSITIONS[action];
  return getDb().transaction(async (tx) => {
    const [current] = await tx
      .select({ id: payouts.id, requiresInvoice: payouts.requiresInvoice, sellerEbarimtNo: payouts.sellerEbarimtNo })
      .from(payouts)
      .where(eq(payouts.id, id))
      .for("update")
      .limit(1);
    if (!current) return { ok: false, code: "not_found" } as const;
    // НӨАТ төлөгч seller Entry-д eBarimt нэхэмжлэхээ (ДДТД) өгөөгүй бол шилжүүлэхгүй (мөр түгжээтэй уншсан).
    if (action === "mark_paid" && markPaidBlocker(current)) return { ok: false, code: "invoice_required" } as const;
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
    if (action === "cancel") {
      await tx.update(orderItems).set({ payoutId: null }).where(eq(orderItems.payoutId, id));
      // Суутгал дахин хүлээгдэнэ — дараагийн тооцоонд орно.
      await tx.update(payoutAdjustments).set({ appliedPayoutId: null }).where(eq(payoutAdjustments.appliedPayoutId, id));
    }
    return { ok: true } as const;
  });
}

/** Seller-ийн хуудсанд — олгогдоогүй үлдэгдэл ба тооцоонууд. */
export interface SellerPayoutRow {
  id: string;
  periodFrom: string;
  amountMnt: number;
  netMnt: number | null;
  vatMnt: number | null;
  requiresInvoice: boolean;
  sellerEbarimtNo: string | null;
  status: string;
  paidAt: Date | null;
}

export async function sellerPayoutSummary(sellerId: string): Promise<{ unpaidMnt: number; payouts: SellerPayoutRow[] }> {
  const db = getDb();
  const [[open], [pending], list] = await Promise.all([
    db
      .select({ sum: sql<string>`coalesce(sum(${orderItems.sellerPayoutMnt}), 0)::text` })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(eq(orderItems.sellerId, sellerId), eq(orders.status, "paid"), isNull(orderItems.payoutId))),
    db
      .select({ sum: sql<string>`coalesce(sum(${payoutAdjustments.amountMnt}), 0)::text` })
      .from(payoutAdjustments)
      .where(and(eq(payoutAdjustments.sellerId, sellerId), isNull(payoutAdjustments.appliedPayoutId))),
    db.select().from(payouts).where(eq(payouts.sellerId, sellerId)).orderBy(desc(payouts.periodFrom)).limit(24),
  ]);
  return {
    /** Олгоогүй мөрүүд − хүлээгдэж буй буцаалтын суутгал (сөрөг байж болно). */
    unpaidMnt: Number(open?.sum ?? 0) - Number(pending?.sum ?? 0),
    payouts: list
      .filter((p) => p.status !== "cancelled")
      .map((p) => ({
        id: p.id,
        periodFrom: p.periodFrom,
        amountMnt: Number(p.amountMnt),
        netMnt: p.netMnt === null ? null : Number(p.netMnt),
        vatMnt: p.vatMnt === null ? null : Number(p.vatMnt),
        requiresInvoice: p.requiresInvoice,
        sellerEbarimtNo: p.sellerEbarimtNo,
        status: p.status,
        paidAt: p.paidAt,
      })),
  };
}

/**
 * Seller өөрийн тооцоонд Entry-д бичсэн eBarimt нэхэмжлэхийн ДДТД-г оруулна — ЗӨВХӨН өөрийн, нэхэмжлэх шаардсан,
 * шилжүүлэхээс өмнөх (held | draft) тооцоонд; уншсан төлөвтөө нөхцөлтэй.
 */
export async function setPayoutInvoice(sellerId: string, payoutId: string, ebarimtNo: string): Promise<boolean> {
  const [row] = await getDb()
    .update(payouts)
    .set({ sellerEbarimtNo: ebarimtNo, sellerInvoicedAt: new Date(), updatedAt: new Date() })
    .where(
      and(
        eq(payouts.id, payoutId),
        eq(payouts.sellerId, sellerId),
        eq(payouts.requiresInvoice, true),
        inArray(payouts.status, [...INVOICE_EDITABLE_STATUSES])
      )
    )
    .returning({ id: payouts.id, amount: payouts.amountMnt });
  if (row) await notifyTeam(`🧾 Seller нэхэмжлэх ирлээ (${Number(row.amount).toLocaleString("en-US")}₮) — Console-оос шилжүүлнэ`);
  return Boolean(row);
}

// ─────────────── Store-ийн тохиргоо (Entry-ийн ТТД) ───────────────

export const ENTRY_TIN_KEY = "entry_tin";

export async function getStoreSetting(key: string): Promise<string | null> {
  const [row] = await getDb().select({ value: storeSettings.value }).from(storeSettings).where(eq(storeSettings.key, key)).limit(1);
  return row?.value ?? null;
}

export async function setStoreSetting(key: string, value: string): Promise<void> {
  await getDb()
    .insert(storeSettings)
    .values({ key, value })
    .onConflictDoUpdate({ target: storeSettings.key, set: { value, updatedAt: new Date() } });
}

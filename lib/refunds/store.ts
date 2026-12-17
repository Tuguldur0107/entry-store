// Буцаалтын DB давхарга (server-only). Хүсэлт — худалдан авагч; батлах / татгалзах / буцаасныг тэмдэглэх — ЗӨВХӨН
// platform API (Entry Console). Батлалт НЭГ транзакц: эрх цуцлах + захиалга `refunded` + seller-ийн тооцоо засах.
import "server-only";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { entitlements, orderItems, orders, payoutAdjustments, payouts, products, productTranslations, refunds, sellers } from "@/lib/db/schema";
import { notifyTeam } from "@/lib/notify";
import { payoutEffectFor, REFUND_TRANSITIONS, refundRequestBlocker, type RefundAction, type RefundBlocker, type RefundRequestInput } from "./policy";

const mnt = (n: bigint | number) => `${Number(n).toLocaleString("en-US")}₮`;

export type RequestRefundResult = { ok: true } | { ok: false; code: "not_found" | RefundBlocker };

/** Худалдан авагч хүсэлт гаргана — ЗӨВХӨН өөрийн захиалгад; захиалгын мөр түгжээтэй (давхар хүсэлтээс). */
export async function requestRefund(buyerEntryUserId: string, orderId: string, input: RefundRequestInput, now = new Date()): Promise<RequestRefundResult> {
  const result = await getDb().transaction(async (tx) => {
    const [order] = await tx
      .select({ id: orders.id, buyer: orders.buyerEntryUserId, status: orders.status, paidAt: orders.paidAt, total: orders.totalMnt, paid: orders.paidAmountMnt })
      .from(orders)
      .where(eq(orders.id, orderId))
      .for("update")
      .limit(1);
    // Бусдын захиалга = байхгүй (задлахгүй).
    if (!order || order.buyer !== buyerEntryUserId) return { ok: false, code: "not_found" } as const;
    const [existing] = await tx.select({ id: refunds.id }).from(refunds).where(eq(refunds.orderId, orderId)).limit(1);
    const blocker = refundRequestBlocker({ orderStatus: order.status, paidAt: order.paidAt, hasRefund: Boolean(existing), now });
    if (blocker) return { ok: false, code: blocker } as const;
    const [downloaded] = await tx
      .select({ at: sql<Date | null>`min(${entitlements.firstDownloadedAt})` })
      .from(entitlements)
      .innerJoin(orderItems, eq(orderItems.id, entitlements.orderItemId))
      .where(eq(orderItems.orderId, orderId));
    const amount = order.paid ?? order.total;
    await tx.insert(refunds).values({ orderId, buyerEntryUserId, amountMnt: amount, downloadedAt: downloaded?.at ?? null, ...input });
    return { ok: true, amount, downloaded: Boolean(downloaded?.at) } as const;
  });
  if (!result.ok) return result;
  await notifyTeam(`↩️ Буцаалтын хүсэлт: ${mnt(result.amount)}${result.downloaded ? " (файл татсан)" : ""} — Console-оос шийднэ`);
  return { ok: true };
}

/** Худалдан авагчийн файл татсныг тэмдэглэнэ (анхны удаа л) — буцаалтын шийдвэрт. Алдаа татахыг зогсоохгүй. */
export async function markFirstDownload(buyerEntryUserId: string, productId: string): Promise<void> {
  await getDb()
    .update(entitlements)
    .set({ firstDownloadedAt: new Date() })
    .where(
      and(
        eq(entitlements.buyerEntryUserId, buyerEntryUserId),
        eq(entitlements.productId, productId),
        isNull(entitlements.revokedAt),
        isNull(entitlements.firstDownloadedAt)
      )
    )
    .catch(() => console.error("[refunds] татсан огноо бичигдсэнгүй"));
}

export interface BuyerOrderView {
  orderId: string;
  productId: string;
  slug: string;
  name: string;
  published: boolean;
  paidAt: Date | null;
  /** Эрх хүчинтэй (буцаагдаагүй). */
  active: boolean;
  refundStatus: string | null;
  refundNote: string | null;
}

/** «Миний худалдан авалт» — төлөгдсөн / буцаагдсан захиалга, буцаалтын төлөвтэй. */
export async function listBuyerOrders(buyerEntryUserId: string, locale: string): Promise<BuyerOrderView[]> {
  const db = getDb();
  const rows = await db
    .select({
      orderId: orders.id,
      productId: orderItems.productId,
      slug: products.slug,
      productStatus: products.status,
      paidAt: orders.paidAt,
      revokedAt: entitlements.revokedAt,
      refundStatus: refunds.status,
      refundNote: refunds.decisionNote,
    })
    .from(orders)
    .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
    .innerJoin(products, eq(products.id, orderItems.productId))
    .leftJoin(entitlements, eq(entitlements.orderItemId, orderItems.id))
    .leftJoin(refunds, eq(refunds.orderId, orders.id))
    .where(and(eq(orders.buyerEntryUserId, buyerEntryUserId), inArray(orders.status, ["paid", "refunded"])))
    .orderBy(desc(orders.paidAt));
  if (rows.length === 0) return [];
  const names = await db.select().from(productTranslations).where(inArray(productTranslations.productId, [...new Set(rows.map((r) => r.productId))]));
  return rows.map((r) => {
    const mine = names.filter((n) => n.productId === r.productId);
    return {
      orderId: r.orderId,
      productId: r.productId,
      slug: r.slug,
      name: mine.find((n) => n.locale === locale)?.name ?? mine.find((n) => n.locale === "mn")?.name ?? r.slug,
      published: r.productStatus === "published",
      paidAt: r.paidAt,
      active: !r.revokedAt,
      refundStatus: r.refundStatus,
      // Татгалзсан шалтгааныг л худалдан авагчид харуулна.
      refundNote: r.refundStatus === "rejected" ? r.refundNote : null,
    };
  });
}

export interface RefundView {
  id: string;
  orderId: string;
  status: string;
  amountMnt: string;
  reason: string;
  bankName: string;
  accountNo: string;
  accountHolder: string;
  downloadedAt: Date | null;
  decisionNote: string | null;
  bankRef: string | null;
  createdAt: Date;
  decidedAt: Date | null;
  refundedAt: Date | null;
  buyerName: string | null;
  buyerEmail: string | null;
  paidAt: Date | null;
  products: string;
  sellers: string;
}

/** Console: буцаалтын хүсэлтүүд (худалдан авагчийн данс — дотоод хэрэгцээнд). */
export async function listRefundsForPlatform(limit = 300): Promise<RefundView[]> {
  const db = getDb();
  const rows = await db
    .select({ r: refunds, buyerName: orders.buyerName, buyerEmail: orders.buyerEmail, paidAt: orders.paidAt })
    .from(refunds)
    .innerJoin(orders, eq(orders.id, refunds.orderId))
    .orderBy(desc(refunds.createdAt))
    .limit(limit);
  if (rows.length === 0) return [];
  const items = await db
    .select({ orderId: orderItems.orderId, slug: products.slug, seller: sellers.displayName })
    .from(orderItems)
    .innerJoin(products, eq(products.id, orderItems.productId))
    .innerJoin(sellers, eq(sellers.id, orderItems.sellerId))
    .where(inArray(orderItems.orderId, rows.map((x) => x.r.orderId)));
  return rows.map(({ r, buyerName, buyerEmail, paidAt }) => {
    const mine = items.filter((i) => i.orderId === r.orderId);
    return {
      id: r.id,
      orderId: r.orderId,
      status: r.status,
      amountMnt: r.amountMnt.toString(),
      reason: r.reason,
      bankName: r.bankName,
      accountNo: r.accountNo,
      accountHolder: r.accountHolder,
      downloadedAt: r.downloadedAt,
      decisionNote: r.decisionNote,
      bankRef: r.bankRef,
      createdAt: r.createdAt,
      decidedAt: r.decidedAt,
      refundedAt: r.refundedAt,
      buyerName,
      buyerEmail,
      paidAt,
      products: [...new Set(mine.map((i) => i.slug))].join(", "),
      sellers: [...new Set(mine.map((i) => i.seller))].join(", "),
    };
  });
}

export type RefundTransitionResult = { ok: true } | { ok: false; code: "not_found" | "state_changed" };

class StateChanged extends Error {}

/**
 * Төлөв солих — уншсан төлөвтөө нөхцөлтэй. approve нь НЭГ транзакцаар: захиалга paid → refunded, эрх цуцлах,
 * мөр бүрийн тооцоо: шилжүүлээгүй бол тооцооноос хасах, шилжүүлсэн бол суутгал (payout_adjustments).
 */
export async function transitionRefund(id: string, action: RefundAction, input: { note?: string | null; bankRef?: string | null }): Promise<RefundTransitionResult> {
  const rule = REFUND_TRANSITIONS[action];
  try {
    const out = await getDb().transaction(async (tx) => {
      const [current] = await tx.select({ id: refunds.id, orderId: refunds.orderId, amount: refunds.amountMnt }).from(refunds).where(eq(refunds.id, id)).for("update").limit(1);
      if (!current) return { ok: false, code: "not_found" } as const;
      const now = new Date();
      const [updated] = await tx
        .update(refunds)
        .set({
          status: rule.to,
          updatedAt: now,
          ...(action === "mark_refunded" ? { bankRef: input.bankRef ?? null, refundedAt: now } : { decidedAt: now }),
          ...(input.note ? { decisionNote: input.note } : {}),
        })
        .where(and(eq(refunds.id, id), inArray(refunds.status, [...rule.from])))
        .returning({ id: refunds.id });
      if (!updated) return { ok: false, code: "state_changed" } as const;
      if (action === "approve") await applyApproval(tx, current.orderId, id, now);
      return { ok: true, amount: current.amount } as const;
    });
    if (out.ok && action === "approve") await notifyTeam(`↩️ Буцаалт батлагдлаа: ${mnt(out.amount)} — худалдан авагчийн данс руу шилжүүлээд Console-д тэмдэглэнэ; eBarimt-ийг гараар буцаана`);
    return out.ok ? { ok: true } : out;
  } catch (error) {
    if (error instanceof StateChanged) return { ok: false, code: "state_changed" };
    throw error;
  }
}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

async function applyApproval(tx: Tx, orderId: string, refundId: string, now: Date): Promise<void> {
  const [order] = await tx
    .update(orders)
    .set({ status: "refunded", updatedAt: now })
    .where(and(eq(orders.id, orderId), eq(orders.status, "paid")))
    .returning({ id: orders.id });
  // Захиалга төлөгдсөн төлөвтөө биш болсон — бүгдийг буцаана.
  if (!order) throw new StateChanged();
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId)).for("update");
  if (items.length === 0) return;
  await tx
    .update(entitlements)
    .set({ revokedAt: now })
    .where(and(inArray(entitlements.orderItemId, items.map((i) => i.id)), isNull(entitlements.revokedAt)));
  for (const item of items) {
    if (!item.payoutId) continue;
    const [payout] = await tx.select().from(payouts).where(eq(payouts.id, item.payoutId)).for("update").limit(1);
    const effect = payoutEffectFor(payout?.status ?? null);
    if (effect === "clawback") {
      await tx
        .insert(payoutAdjustments)
        .values({ sellerId: item.sellerId, orderItemId: item.id, refundId, amountMnt: item.sellerPayoutMnt, netMnt: item.sellerNetMnt, vatMnt: item.sellerVatMnt })
        .onConflictDoNothing();
      continue;
    }
    if (effect !== "detach" || !payout) continue;
    const itemCount = payout.itemCount - 1;
    const vat = payout.vatMnt === null ? null : payout.vatMnt - item.sellerVatMnt;
    const [changed] = await tx
      .update(payouts)
      .set({
        amountMnt: payout.amountMnt - item.sellerPayoutMnt,
        netMnt: payout.netMnt === null ? null : payout.netMnt - item.sellerNetMnt,
        vatMnt: vat,
        itemCount,
        requiresInvoice: payout.requiresInvoice && (vat ?? 0n) > 0n,
        // Дүн өөрчлөгдсөн — seller нэхэмжлэхээ шинэ дүнгээр дахин өгнө.
        sellerEbarimtNo: null,
        sellerInvoicedAt: null,
        ...(itemCount <= 0 ? { status: "cancelled", note: "Буцаалтаар бүх мөр хасагдсан" } : {}),
        updatedAt: now,
      })
      .where(and(eq(payouts.id, payout.id), eq(payouts.status, payout.status)))
      .returning({ id: payouts.id });
    if (!changed) throw new StateChanged();
    await tx.update(orderItems).set({ payoutId: null }).where(eq(orderItems.id, item.id));
    if (itemCount <= 0) await tx.update(payoutAdjustments).set({ appliedPayoutId: null }).where(eq(payoutAdjustments.appliedPayoutId, payout.id));
  }
}

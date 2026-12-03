// Захиалга ба төлбөрийн DB давхарга (server-only). Webhook ба гар шалгалт хоёул markOrderPaid-аар (идемпотент).
import "server-only";
import { randomBytes } from "node:crypto";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { notifyTeam } from "@/lib/notify";
import { entitlements, orderItems, orders, products, productTranslations, sellers } from "@/lib/db/schema";
import type { StoreSession } from "@/lib/auth/session";
import { storeRatesAt } from "@/lib/catalog/load";
import { ulaanbaatarToday } from "@/lib/date";
import { splitSale } from "@/lib/money/split";
import { checkPayment, createInvoice, type QpayConfig } from "@/lib/qpay/client";
import { checkAllowed, decidePayment, isOpen, ORDER_TTL_MINUTES } from "./math";

export type OrderRow = typeof orders.$inferSelect;

export const WEBHOOK_PATH = "/api/qpay/webhook";

export async function findOrder(id: string): Promise<OrderRow | null> {
  const [row] = await getDb().select().from(orders).where(eq(orders.id, id)).limit(1);
  return row ?? null;
}

export type CreateOrderResult = { ok: true; order: OrderRow } | { ok: false; code: "not_found" | "no_price" | "own_product" | "owned" | "gateway" };

/**
 * Нэг бүтээгдэхүүний захиалга + QPay нэхэмжлэх. Хуваарилалтыг (шимтгэл, НӨАТ, seller-ийн хувь) ТЭР мөчийн
 * хувиар мөрд snapshot хийнэ. Худалдан авагч × бүтээгдэхүүнд амьд захиалга байвал түүнийг буцаана (давхар нэхэмжлэхгүй).
 */
export async function createOrder(session: StoreSession, slug: string, config: QpayConfig, storeUrl: string): Promise<CreateOrderResult> {
  const db = getDb();
  const [row] = await db
    .select({ product: products, seller: sellers, name: productTranslations.name })
    .from(products)
    .innerJoin(sellers, eq(products.sellerId, sellers.id))
    .leftJoin(productTranslations, and(eq(productTranslations.productId, products.id), eq(productTranslations.locale, "mn")))
    .where(and(eq(products.slug, slug), eq(products.status, "published"), eq(sellers.status, "approved")))
    .limit(1);
  if (!row || row.product.kind === "entry_plan") return { ok: false, code: "not_found" };
  if (row.product.priceMnt === null) return { ok: false, code: "no_price" };
  if (row.seller.entryUserId === session.sub) return { ok: false, code: "own_product" };

  const [owned] = await db
    .select({ id: entitlements.id })
    .from(entitlements)
    .where(and(eq(entitlements.buyerEntryUserId, session.sub), eq(entitlements.productId, row.product.id), isNull(entitlements.revokedAt)))
    .limit(1);
  if (owned) return { ok: false, code: "owned" };

  const now = new Date();
  const existing = await db
    .select({ order: orders })
    .from(orders)
    .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
    .where(and(eq(orders.buyerEntryUserId, session.sub), eq(orderItems.productId, row.product.id), eq(orders.status, "pending")))
    .orderBy(desc(orders.createdAt))
    .limit(1);
  if (existing[0] && isOpen(existing[0].order, now) && existing[0].order.totalMnt === row.product.priceMnt) return { ok: true, order: existing[0].order };

  const rates = await storeRatesAt(ulaanbaatarToday(now));
  const [entry] = await db.select({ isVatPayer: sellers.isVatPayer }).from(sellers).where(eq(sellers.kind, "entry")).limit(1);
  const split = splitSale({
    grossMnt: row.product.priceMnt,
    vatRateBp: rates.vatBp,
    commissionRateBp: rates.commissionBp,
    entryIsVatPayer: entry?.isVatPayer ?? false,
    sellerIsVatPayer: row.seller.isVatPayer,
  });

  const externalRef = `STORE-${now.getTime().toString(36)}-${randomBytes(5).toString("hex")}`.toUpperCase();
  const order = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(orders)
      .values({
        buyerEntryUserId: session.sub,
        buyerEntryOrgId: session.orgId,
        buyerName: session.name,
        buyerEmail: session.email,
        status: "pending",
        totalMnt: split.grossMnt,
        externalRef,
        expiresAt: new Date(now.getTime() + ORDER_TTL_MINUTES * 60_000),
      })
      .returning();
    await tx.insert(orderItems).values({
      orderId: created.id,
      productId: row.product.id,
      sellerId: row.seller.id,
      grossMnt: split.grossMnt,
      vatMnt: split.vatMnt,
      netMnt: split.netMnt,
      vatRateBp: rates.vatBp,
      commissionRateBp: rates.commissionBp,
      commissionMnt: split.commissionMnt,
      sellerNetMnt: split.sellerNetMnt,
      sellerVatMnt: split.sellerVatMnt,
      sellerPayoutMnt: split.sellerPayoutMnt,
    });
    return created;
  });

  try {
    const invoice = await createInvoice(config, {
      senderInvoiceNo: externalRef,
      amount: Number(split.grossMnt),
      description: `Entry Store: ${(row.name ?? row.product.slug).slice(0, 80)}`,
      callbackUrl: `${storeUrl}${WEBHOOK_PATH}?order=${order.id}`,
    });
    const [saved] = await db
      .update(orders)
      .set({ qpayInvoiceId: invoice.invoiceId, qrText: invoice.qrText, qrImage: invoice.qrImage, urls: invoice.urls, updatedAt: new Date() })
      .where(eq(orders.id, order.id))
      .returning();
    return { ok: true, order: saved };
  } catch (error) {
    // Нэхэмжлэх үүсээгүй → мөнгө орох замгүй; захиалгыг цуцалж шалтгааныг үлдээнэ.
    console.error("[order] нэхэмжлэх үүсгэж чадсангүй:", error instanceof Error ? error.message : error);
    await db
      .update(orders)
      .set({ status: "cancelled", lastError: "Нэхэмжлэх үүсгэж чадсангүй", updatedAt: new Date() })
      .where(and(eq(orders.id, order.id), eq(orders.status, "pending")));
    return { ok: false, code: "gateway" };
  }
}

export interface PaidInput {
  paidAmount: number | null;
  paymentId: string | null;
  paidAt: Date | null;
  source: "webhook" | "check";
}

/**
 * Төлбөрийг бүртгэнэ — НЭГ транзакц, мөр түгжээтэй, идемпотент. Зөв дүн → `paid` + эрх (entitlement);
 * дүн зөрвөл `failed` + шалтгаан (эрх олгохгүй). Хугацаа дууссан захиалгад ирсэн төлбөр ч `paid`.
 */
export async function markOrderPaid(orderId: string, input: PaidInput): Promise<{ status: string; changed: boolean }> {
  const result = await markOrderPaidTx(orderId, input);
  // Commit-ийн ДАРАА, шидэхгүй — мэдэгдэл төлбөрийг хэзээ ч унагахгүй.
  if (result.changed) {
    const amount = input.paidAmount == null ? "—" : `${Math.round(input.paidAmount).toLocaleString("en-US")}₮`;
    await notifyTeam(
      result.status === "paid"
        ? `💳 Захиалга төлөгдлөө ${amount} (${input.source}) — #${orderId.slice(0, 8)}. eBarimt-ийг Console → Орлого, eBarimt-ээс`
        : `⚠️ Захиалгын дүн зөрсөн ${amount} — #${orderId.slice(0, 8)}. Мөнгө орсон, гараар шийднэ`
    );
  }
  return result;
}

async function markOrderPaidTx(orderId: string, input: PaidInput): Promise<{ status: string; changed: boolean }> {
  return getDb().transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update").limit(1);
    if (!order) return { status: "missing", changed: false };
    const decision = decidePayment(order, input.paidAmount);
    if (decision.kind === "noop") return { status: order.status, changed: false };
    if (decision.kind === "rejected") {
      console.error(`[order] ${orderId} төлбөрийн мэдэгдэл татгалзав (${input.source}): ${decision.reason}`);
      await tx.update(orders).set({ lastError: decision.reason, updatedAt: new Date() }).where(eq(orders.id, orderId));
      return { status: order.status, changed: false };
    }
    if (decision.kind === "mismatch") {
      console.error(`[order] ${orderId} ${decision.reason} (${input.source})`);
      await tx
        .update(orders)
        .set({
          status: "failed",
          lastError: decision.reason,
          paidAmountMnt: input.paidAmount == null ? null : BigInt(Math.round(input.paidAmount)),
          qpayPaymentId: input.paymentId,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderId));
      return { status: "failed", changed: true };
    }
    await tx
      .update(orders)
      .set({
        status: "paid",
        paidAt: input.paidAt ?? new Date(),
        paidAmountMnt: BigInt(Math.round(input.paidAmount ?? 0)),
        qpayPaymentId: input.paymentId,
        lastError: order.status === "pending" ? null : `Хугацаа дууссаны дараа төлөгдсөн (${order.status})`,
        qrText: null,
        qrImage: null,
        urls: null,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, orderId));
    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
    for (const item of items) {
      await tx.insert(entitlements).values({ orderItemId: item.id, productId: item.productId, buyerEntryUserId: order.buyerEntryUserId }).onConflictDoNothing();
    }
    console.log(`[order] ${orderId} paid (${input.source})`);
    return { status: "paid", changed: true };
  });
}

/** Хэрэглэгчийн [Шалгах] — гарцаас асууж төлөгдсөн бол бүртгэнэ. 10 сек-д нэгээс олонгүй. */
export async function checkOrder(order: OrderRow, config: QpayConfig): Promise<string> {
  const now = new Date();
  if (order.status !== "pending" || !order.qpayInvoiceId || !checkAllowed(order.lastCheckAt, now)) return order.status;
  await getDb().update(orders).set({ lastCheckAt: now }).where(eq(orders.id, order.id));
  try {
    const result = await checkPayment(config, order.qpayInvoiceId);
    if (result.paid) return (await markOrderPaid(order.id, { paidAmount: result.paidAmount, paymentId: null, paidAt: null, source: "check" })).status;
  } catch (error) {
    console.error("[order] шалгалт амжилтгүй:", error instanceof Error ? error.message : error);
  }
  if (order.expiresAt && order.expiresAt.getTime() <= now.getTime()) {
    await getDb().update(orders).set({ status: "expired", updatedAt: now }).where(and(eq(orders.id, order.id), eq(orders.status, "pending")));
    return "expired";
  }
  return "pending";
}

export interface OrderProductView {
  productId: string;
  slug: string;
  name: string;
}

export async function orderProduct(orderId: string, locale: string): Promise<OrderProductView | null> {
  const db = getDb();
  const [item] = await db
    .select({ productId: orderItems.productId, slug: products.slug })
    .from(orderItems)
    .innerJoin(products, eq(products.id, orderItems.productId))
    .where(eq(orderItems.orderId, orderId))
    .limit(1);
  if (!item) return null;
  const names = await db.select({ locale: productTranslations.locale, name: productTranslations.name }).from(productTranslations).where(eq(productTranslations.productId, item.productId));
  const name = names.find((n) => n.locale === locale)?.name ?? names.find((n) => n.locale === "mn")?.name ?? item.slug;
  return { ...item, name };
}

export interface LibraryItem {
  /** Нийтлэгдсэн эсэх — нуугдсан бүтээгдэхүүний хуудас нээгдэхгүй (татах эрх хэвээр). */
  published: boolean;
  productId: string;
  slug: string;
  name: string;
  grantedAt: Date;
}

export async function listLibrary(entryUserId: string, locale: string): Promise<LibraryItem[]> {
  const db = getDb();
  const rows = await db
    .select({ productId: entitlements.productId, slug: products.slug, grantedAt: entitlements.grantedAt, status: products.status })
    .from(entitlements)
    .innerJoin(products, eq(products.id, entitlements.productId))
    .where(and(eq(entitlements.buyerEntryUserId, entryUserId), isNull(entitlements.revokedAt)))
    .orderBy(desc(entitlements.grantedAt));
  if (rows.length === 0) return [];
  const names = await db.select().from(productTranslations);
  return rows.map((r) => {
    const mine = names.filter((n) => n.productId === r.productId);
    return { productId: r.productId, slug: r.slug, grantedAt: r.grantedAt, published: r.status === "published", name: mine.find((n) => n.locale === locale)?.name ?? mine.find((n) => n.locale === "mn")?.name ?? r.slug };
  });
}

/** Console / нягтлан бодогчид: захиалгууд хуваарилалттайгаа (QR, нууцгүй). */
export async function listOrdersForPlatform(status?: string, limit = 200) {
  const db = getDb();
  const base = db
    .select({
      id: orders.id,
      status: orders.status,
      externalRef: orders.externalRef,
      totalMnt: sql<string>`${orders.totalMnt}::text`,
      paidAmountMnt: sql<string | null>`${orders.paidAmountMnt}::text`,
      paidAt: orders.paidAt,
      createdAt: orders.createdAt,
      lastError: orders.lastError,
      buyerName: orders.buyerName,
      buyerEmail: orders.buyerEmail,
      productId: orderItems.productId,
      sellerId: orderItems.sellerId,
      sellerName: sellers.displayName,
      vatMnt: sql<string>`${orderItems.vatMnt}::text`,
      commissionMnt: sql<string>`${orderItems.commissionMnt}::text`,
      commissionRateBp: orderItems.commissionRateBp,
      sellerPayoutMnt: sql<string>`${orderItems.sellerPayoutMnt}::text`,
    })
    .from(orders)
    .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
    .innerJoin(sellers, eq(sellers.id, orderItems.sellerId));
  const query = status ? base.where(eq(orders.status, status)) : base;
  return query.orderBy(desc(orders.createdAt)).limit(limit);
}

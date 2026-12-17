// Entry Store-ийн DB схем (store-ийн ӨӨРИЙН DB — core-ийнх биш).
// Дүрэм: unique() constraint БИШ uniqueIndex("…_ux"); мөнгө bigint ₮ бүхлээр; хувь bp.
// Төлөвүүд lib/catalog/types.ts-ийн const-оос (нэг эх).

import { sql } from "drizzle-orm";
import {
  customType,
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/** Файлын агуулга — жижиг (≤ 10 MB) багцыг DB-д хадгална (нөөцлөлттэй хамт; тусдаа storage-гүй). */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

/** Seller — Entry account-тай хэрэглэгч, НЭГ удаа батлагдана (D4). */
export const sellers = pgTable(
  "sellers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Core-ийн хэрэглэгч / байгууллага (Sign in with Entry, Ф1). Entry өөрөө бол null. */
    entryUserId: text("entry_user_id"),
    entryOrgId: text("entry_org_id"),
    /** entry | company | individual */
    kind: text("kind").notNull(),
    displayName: text("display_name").notNull(),
    legalName: text("legal_name"),
    /** ТТД / РД — payout, eBarimt-д. Нийтэд ХАРУУЛАХГҮЙ. */
    registerNo: text("register_no"),
    isVatPayer: boolean("is_vat_payer").notNull().default(false),
    /** pending | approved | suspended | rejected */
    status: text("status").notNull().default("pending"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    approvedBy: text("approved_by"),
    /** Хүсэлт өгөх үеийн Entry байгууллагын нэр (snapshot). */
    entryOrgName: text("entry_org_name"),
    /** Entry багийн холбогдох хаяг — нийтэд ХАРУУЛАХГҮЙ. */
    contactEmail: text("contact_email"),
    contactPhone: text("contact_phone"),
    /** Хүсэлтийн тайлбар: юу зарах гэж байгаа. */
    applicationNote: text("application_note"),
    /** Entry багийн шийдвэрийн тэмдэглэл (түр зогсоосон шалтгаан г.м.). */
    reviewNote: text("review_note"),
    payoutBankName: text("payout_bank_name"),
    payoutAccountNo: text("payout_account_no"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("sellers_entry_user_ux").on(t.entryUserId).where(sql`${t.entryUserId} is not null`)]
);

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sellerId: uuid("seller_id")
      .notNull()
      .references(() => sellers.id, { onDelete: "restrict" }),
    slug: text("slug").notNull(),
    /** entry_plan | skill_pack | custom_package | service */
    kind: text("kind").notNull(),
    /** draft | published | hidden */
    status: text("status").notNull().default("draft"),
    /** ₮, НӨАТ орсон. null = үнийн санал (хэлэлцээрээр) — 0₮ БИШ. */
    priceMnt: bigint("price_mnt", { mode: "bigint" }),
    /** one_time | monthly */
    billingPeriod: text("billing_period").notNull().default("one_time"),
    /** entry_plan-д core-ийн багц (skills, academy). */
    entryPlanId: text("entry_plan_id"),
    /** tools/hooks агуулсан багц — худалдан авахаас өмнө анхааруулга ЗААВАЛ. */
    hasCode: boolean("has_code").notNull().default(false),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("products_slug_ux").on(t.slug), index("products_seller_idx").on(t.sellerId)]
);

/** Хэл бүрийн тайлбар — mn ЗААВАЛ, бусад байхгүй бол mn харагдана (D5). */
export const productTranslations = pgTable(
  "product_translations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    locale: text("locale").notNull(),
    name: text("name").notNull(),
    summary: text("summary").notNull(),
    description: text("description").notNull(),
    /** ProductContent (lib/catalog/types.ts): includes / steps / faq. */
    content: jsonb("content"),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("product_translations_locale_ux").on(t.productId, t.locale)]
);

/** Огноотой хувь (шимтгэл, НӨАТ) — lib/money/rates.ts. Хувийг кодод бичихгүй. */
export const storeRates = pgTable(
  "store_rates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** commission | vat */
    kind: text("kind").notNull(),
    rateBp: integer("rate_bp").notNull(),
    effectiveFrom: date("effective_from").notNull(),
    effectiveTo: date("effective_to"),
    /** Эх сурвалж / шийдвэр — ЗААВАЛ. */
    source: text("source").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("store_rates_kind_from_ux").on(t.kind, t.effectiveFrom)]
);

/** Захиалга (Ф2) — Entry = merchant of record (D2). */
export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    buyerEntryUserId: text("buyer_entry_user_id").notNull(),
    buyerEntryOrgId: text("buyer_entry_org_id"),
    /** pending | paid | refunded | cancelled */
    status: text("status").notNull().default("pending"),
    totalMnt: bigint("total_mnt", { mode: "bigint" }).notNull(),
    /** Давхардлаас сэргийлэх (QPay invoice / webhook). */
    externalRef: text("external_ref").notNull(),
    qpayInvoiceId: text("qpay_invoice_id"),
    /** Худалдан авагчийн нэр / и-мэйл (нэвтрэх үеийн snapshot) — баримт, дэмжлэгт. */
    buyerName: text("buyer_name"),
    buyerEmail: text("buyer_email"),
    /** QPay-ийн QR, банкны линк — зөвхөн төлбөр хүлээж байхад хэрэглэнэ. */
    qrText: text("qr_text"),
    qrImage: text("qr_image"),
    urls: jsonb("urls"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    lastCheckAt: timestamp("last_check_at", { withTimezone: true }),
    lastError: text("last_error"),
    paidAmountMnt: bigint("paid_amount_mnt", { mode: "bigint" }),
    qpayPaymentId: text("qpay_payment_id"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("orders_external_ref_ux").on(t.externalRef)]
);

/** Захиалгын мөр — хуваарилалтыг splitSale-ээр ТЭР мөчийн хувиар snapshot (D3). */
export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    sellerId: uuid("seller_id")
      .notNull()
      .references(() => sellers.id, { onDelete: "restrict" }),
    grossMnt: bigint("gross_mnt", { mode: "bigint" }).notNull(),
    vatMnt: bigint("vat_mnt", { mode: "bigint" }).notNull(),
    netMnt: bigint("net_mnt", { mode: "bigint" }).notNull(),
    vatRateBp: integer("vat_rate_bp").notNull(),
    commissionRateBp: integer("commission_rate_bp").notNull(),
    commissionMnt: bigint("commission_mnt", { mode: "bigint" }).notNull(),
    sellerNetMnt: bigint("seller_net_mnt", { mode: "bigint" }).notNull(),
    sellerVatMnt: bigint("seller_vat_mnt", { mode: "bigint" }).notNull(),
    sellerPayoutMnt: bigint("seller_payout_mnt", { mode: "bigint" }).notNull(),
    /** Payout-д орсон бол (Ф3). */
    payoutId: uuid("payout_id"),
    createdAt: createdAt(),
  },
  (t) => [index("order_items_seller_idx").on(t.sellerId), index("order_items_payout_idx").on(t.payoutId)]
);

/** Seller-ийн сарын тооцоо (Ф3, lib/payouts/). Үе = periodFrom..periodTo (УБ-ын хуанлийн сар). */
export const payouts = pgTable(
  "payouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sellerId: uuid("seller_id")
      .notNull()
      .references(() => sellers.id, { onDelete: "restrict" }),
    periodFrom: date("period_from").notNull(),
    periodTo: date("period_to").notNull(),
    amountMnt: bigint("amount_mnt", { mode: "bigint" }).notNull(),
    /** held | draft | paid | cancelled — lib/payouts/plan.ts PAYOUT_TRANSITIONS */
    status: text("status").notNull().default("draft"),
    itemCount: integer("item_count").notNull().default(0),
    /** Seller-ийн цэвэр (НӨАТ-гүй) дүн ба НӨАТ — нэхэмжлэхийн задаргаа (захиалгын мөрийн snapshot-ын нийлбэр). */
    netMnt: bigint("net_mnt", { mode: "bigint" }),
    vatMnt: bigint("vat_mnt", { mode: "bigint" }),
    /** НӨАТ төлөгч seller — Entry-д eBarimt нэхэмжлэх (ДДТД) өгөхөөс өмнө шилжүүлэхгүй. */
    requiresInvoice: boolean("requires_invoice").notNull().default(false),
    sellerEbarimtNo: text("seller_ebarimt_no"),
    sellerInvoicedAt: timestamp("seller_invoiced_at", { withTimezone: true }),
    /** held-ийн шалтгаан / цуцалсан, хүлээлтээс гаргасан тэмдэглэл */
    note: text("note"),
    bankRef: text("bank_ref"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("payouts_seller_period_ux").on(t.sellerId, t.periodFrom)]
);

/** Худалдан авсан эрх — seller түр зогссон ч ХАДГАЛАГДАНА (D4). */
export const entitlements = pgTable(
  "entitlements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderItemId: uuid("order_item_id")
      .notNull()
      .references(() => orderItems.id, { onDelete: "restrict" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    buyerEntryUserId: text("buyer_entry_user_id").notNull(),
    grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("entitlements_order_item_ux").on(t.orderItemId)]
);

/** Store-ийн тохиргоо (key → value) — Entry-ийн ТТД г.м., ЗӨВХӨН platform API (Console)-оор бичнэ. */
export const storeSettings = pgTable("store_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: updatedAt(),
});

/** Бүтээгдэхүүний татах файл — бүтээгдэхүүн бүрд НЭГ (одоогийн хувилбар). Зөвхөн эрхтэй хүнд (lib/products/access). */
export const productFiles = pgTable("product_files", {
  productId: uuid("product_id")
    .primaryKey()
    .references(() => products.id, { onDelete: "cascade" }),
  fileName: text("file_name").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  sha256: text("sha256").notNull(),
  data: bytea("data").notNull(),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
});

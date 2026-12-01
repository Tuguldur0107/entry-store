// Seller-ийн бүтээгдэхүүний DB үйлдлүүд (server-only). Төлөв уншсан төлөвтөө НӨХЦӨЛТЭЙ бичигдэнэ.
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { entitlements, productFiles, products, productTranslations } from "@/lib/db/schema";
import { safeFileName, type ProductDraft } from "./validate";

export type ProductRow = typeof products.$inferSelect;

/** Латин нэрээс slug; байхгүй бол санамсаргүй. Давхцлаас сэргийлж богино дагавартай. */
function slugFor(draft: ProductDraft): string {
  const base = (draft.texts.en?.name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${base || "product"}-${randomBytes(4).toString("hex")}`;
}

/** Бүтээгдэхүүн + тайлбар + файл НЭГ транзакцаар. Seller батлагдсан эсэхийг ДУУДАГЧ шалгана. */
export async function createSellerProduct(sellerId: string, draft: ProductDraft, file: { name: string; data: Buffer }): Promise<ProductRow> {
  return getDb().transaction(async (tx) => {
    const [product] = await tx
      .insert(products)
      .values({
        sellerId,
        slug: slugFor(draft),
        kind: "skill_pack",
        status: "published",
        priceMnt: draft.priceMnt,
        billingPeriod: "one_time",
        hasCode: draft.hasCode,
        publishedAt: new Date(),
      })
      .returning();
    for (const [locale, text] of Object.entries(draft.texts)) {
      await tx.insert(productTranslations).values({ productId: product.id, locale, name: text.name, summary: text.summary, description: text.description });
    }
    await tx.insert(productFiles).values({
      productId: product.id,
      fileName: safeFileName(file.name),
      sizeBytes: file.data.length,
      sha256: createHash("sha256").update(file.data).digest("hex"),
      data: file.data,
    });
    return product;
  });
}

export interface SellerProductView {
  id: string;
  slug: string;
  name: string;
  status: string;
  priceMnt: number | null;
  fileName: string | null;
  sizeBytes: number | null;
}

export async function listSellerProducts(sellerId: string): Promise<SellerProductView[]> {
  const rows = await getDb()
    .select({ product: products, name: productTranslations.name, fileName: productFiles.fileName, sizeBytes: productFiles.sizeBytes })
    .from(products)
    .leftJoin(productTranslations, and(eq(productTranslations.productId, products.id), eq(productTranslations.locale, "mn")))
    .leftJoin(productFiles, eq(productFiles.productId, products.id))
    .where(eq(products.sellerId, sellerId))
    .orderBy(desc(products.createdAt));
  return rows.map((r) => ({
    id: r.product.id,
    slug: r.product.slug,
    name: r.name ?? r.product.slug,
    status: r.product.status,
    priceMnt: r.product.priceMnt === null ? null : Number(r.product.priceMnt),
    fileName: r.fileName,
    sizeBytes: r.sizeBytes,
  }));
}

/** Нийтлэх ↔ нуух — ЗӨВХӨН өөрийн бүтээгдэхүүн, уншсан төлөвтөө нөхцөлтэй. Худалдан авсан эрх хөндөгдөхгүй. */
export async function setSellerProductStatus(sellerId: string, productId: string, to: "published" | "hidden"): Promise<boolean> {
  const from = to === "published" ? "hidden" : "published";
  const updated = await getDb()
    .update(products)
    .set({ status: to, updatedAt: new Date(), ...(to === "published" ? { publishedAt: new Date() } : {}) })
    .where(and(eq(products.id, productId), eq(products.sellerId, sellerId), eq(products.status, from)))
    .returning({ id: products.id });
  return updated.length > 0;
}

/** Хэрэглэгч энэ бүтээгдэхүүнийг худалдан авсан (эрх хүчинтэй) эсэх. */
export async function hasEntitlement(entryUserId: string, productId: string): Promise<boolean> {
  const [row] = await getDb()
    .select({ id: entitlements.id })
    .from(entitlements)
    .where(and(eq(entitlements.buyerEntryUserId, entryUserId), eq(entitlements.productId, productId), isNull(entitlements.revokedAt)))
    .limit(1);
  return Boolean(row);
}

export async function loadProductFile(productId: string): Promise<{ fileName: string; data: Buffer } | null> {
  const [row] = await getDb().select({ fileName: productFiles.fileName, data: productFiles.data }).from(productFiles).where(eq(productFiles.productId, productId)).limit(1);
  return row ?? null;
}

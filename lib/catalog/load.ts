// Нийтийн каталог унших (server-only). DB-гүй local dev-д seed-data-г шууд харуулна.
import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { products, productTranslations, sellers, storeRates } from "@/lib/db/schema";
import { SEED_PRODUCTS, SEED_RATES } from "./seed-data";
import { LOCALES, type CatalogProduct, type Locale, type ProductContent, type ProductKind, type ProductText } from "./types";
import { rateAt, type RatePeriod } from "@/lib/money/rates";

const hasDb = () => Boolean(process.env.DATABASE_URL);

/** Нийтлэгдсэн, батлагдсан seller-ийн бүтээгдэхүүн л (D4: түр зогссон seller далдлагдана). */
export async function listPublishedProducts(): Promise<CatalogProduct[]> {
  if (!hasDb()) return SEED_PRODUCTS;
  const db = getDb();
  const rows = await db
    .select({ product: products, sellerName: sellers.displayName, sellerEntryUserId: sellers.entryUserId })
    .from(products)
    .innerJoin(sellers, eq(products.sellerId, sellers.id))
    .where(and(eq(products.status, "published"), eq(sellers.status, "approved")));
  if (rows.length === 0) return [];
  const translations = await db.select().from(productTranslations);
  return rows.map(({ product, sellerName, sellerEntryUserId }) => {
    const texts: Partial<Record<Locale, ProductText>> = {};
    for (const t of translations) {
      if (t.productId === product.id && (LOCALES as readonly string[]).includes(t.locale))
        texts[t.locale as Locale] = {
          name: t.name,
          summary: t.summary,
          description: t.description,
          content: (t.content as ProductContent | null) ?? undefined,
        };
    }
    if (!texts.mn) throw new Error(`Бүтээгдэхүүн ${product.slug}: монгол тайлбар алга`);
    return {
      id: product.id,
      sellerEntryUserId,
      slug: product.slug,
      kind: product.kind as ProductKind,
      sellerName,
      priceMnt: product.priceMnt === null ? null : Number(product.priceMnt),
      billingPeriod: product.billingPeriod === "monthly" ? "monthly" : "one_time",
      entryPlanId: product.entryPlanId,
      hasCode: product.hasCode,
      texts: texts as CatalogProduct["texts"],
    };
  });
}

export async function findPublishedProduct(slug: string): Promise<CatalogProduct | null> {
  return (await listPublishedProducts()).find((p) => p.slug === slug) ?? null;
}

/** Тухайн өдрийн шимтгэл ба НӨАТ-ын хувь (bp) — хувь ЗОХИОХГҮЙ, үе байхгүй бол шиднэ. */
export async function storeRatesAt(date: string): Promise<{ commissionBp: number; vatBp: number }> {
  let periods: RatePeriod[] = SEED_RATES;
  if (hasDb()) {
    const rows = await getDb().select().from(storeRates);
    periods = rows.map((r) => ({
      kind: r.kind === "vat" ? "vat" : "commission",
      rateBp: r.rateBp,
      effectiveFrom: r.effectiveFrom,
      effectiveTo: r.effectiveTo,
    }));
  }
  return { commissionBp: rateAt(periods, "commission", date), vatBp: rateAt(periods, "vat", date) };
}

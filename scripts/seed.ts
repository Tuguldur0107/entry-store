// Анхны өгөгдөл: Entry seller, AI нягтлан, огноотой хувь. Дахин ажиллуулахад давхардахгүй.
import { eq } from "drizzle-orm";
import { getDb } from "../lib/db";
import { products, productTranslations, sellers, storeRates } from "../lib/db/schema";
import { ENTRY_SELLER, SEED_PRODUCTS, SEED_RATES } from "../lib/catalog/seed-data";

async function main() {
  const db = getDb();
  await db.transaction(async (tx) => {
    let seller = (await tx.select().from(sellers).where(eq(sellers.kind, "entry")).limit(1))[0];
    seller ??= (await tx.insert(sellers).values({ ...ENTRY_SELLER, approvedAt: new Date(), approvedBy: "seed" }).returning())[0];

    for (const p of SEED_PRODUCTS) {
      const [row] = await tx
        .insert(products)
        .values({
          sellerId: seller.id,
          slug: p.slug,
          kind: p.kind,
          status: "published",
          priceMnt: p.priceMnt === null ? null : BigInt(p.priceMnt),
          billingPeriod: p.billingPeriod,
          entryPlanId: p.entryPlanId,
          hasCode: p.hasCode,
          publishedAt: new Date(),
        })
        .onConflictDoNothing({ target: products.slug })
        .returning();
      if (!row) continue; // аль хэдийн байгаа — хэрэглэгчийн засварыг дарахгүй
      for (const [locale, text] of Object.entries(p.texts)) {
        await tx.insert(productTranslations).values({ productId: row.id, locale, ...text }).onConflictDoNothing();
      }
    }

    for (const r of SEED_RATES) await tx.insert(storeRates).values(r).onConflictDoNothing();
  });
  console.log("seed: OK");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

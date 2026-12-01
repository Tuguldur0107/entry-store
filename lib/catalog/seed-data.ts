// Анхны каталог — ЦЭВЭР. scripts/seed.ts DB-д бичнэ (Entry-ийн өөрийн бүтээгдэхүүний тайлбарыг deploy
// бүрд эндээс шинэчилнэ); DATABASE_URL-гүй local dev-д load.ts шууд уншина.
// ЗӨВХӨН бодит бүтээгдэхүүн, бодит боломж — зохиомол тоо, гэрчлэл ХОРИОТОЙ.
// Агуулга (4 хэл): lib/catalog/content/<slug>.json — эх нь entry-accounting CLAUDE.md §9e, §9h.

import type { CatalogProduct } from "./types";
import type { RatePeriod } from "../money/rates";
import aiAccountant from "./content/ai-accountant.json" with { type: "json" };
import entryAcademy from "./content/entry-academy.json" with { type: "json" };

export interface RatePeriodSeed extends RatePeriod {
  /** Эх сурвалж / шийдвэр — ЗААВАЛ. */
  source: string;
}

export const ENTRY_SELLER = {
  kind: "entry" as const,
  displayName: "Entry",
  legalName: "Гарааны Хос Хас Технологи ХХК",
  isVatPayer: true,
  status: "approved" as const,
};

// ⚠️ entry_plan-ийн эх үнэ нь core-ийн billing (plans.ts default / Console). Ф1-д core-ийн
// нийтийн үнийн endpoint-оос уншиж энэ хуулбарыг хасна (docs/00-proposal.md §4).
export const SEED_PRODUCTS: CatalogProduct[] = [
  {
    slug: "ai-accountant",
    kind: "entry_plan",
    sellerName: "Entry",
    priceMnt: 29_000,
    billingPeriod: "monthly",
    entryPlanId: "skills",
    hasCode: false,
    texts: aiAccountant,
  },
  {
    slug: "entry-academy",
    kind: "entry_plan",
    sellerName: "Entry",
    priceMnt: 59_000,
    billingPeriod: "monthly",
    entryPlanId: "academy",
    hasCode: false,
    texts: entryAcademy,
  },
];

export const SEED_RATES: RatePeriodSeed[] = [
  { kind: "commission", rateBp: 500, effectiveFrom: "2026-11-30", effectiveTo: null, source: "product owner 2026-11-30 (D3)" },
  { kind: "vat", rateBp: 1000, effectiveFrom: "2026-11-30", effectiveTo: null, source: "НӨАТ-ын хууль — 10% (store нээгдсэн өдрөөс)" },
];

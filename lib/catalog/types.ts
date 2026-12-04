// Каталогийн төрөл ба төлөв — ЦЭВЭР, client-safe (DB импортгүй). Нэг эх.

export const LOCALES = ["mn", "en", "ru", "zh"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "mn";

export const PRODUCT_KINDS = ["entry_plan", "skill_pack", "custom_package", "service"] as const;
export type ProductKind = (typeof PRODUCT_KINDS)[number];

export const SELLER_STATUSES = ["pending", "approved", "suspended", "rejected"] as const;
export type SellerStatus = (typeof SELLER_STATUSES)[number];

/** Бүтээгдэхүүний хуудасны бүтэцтэй агуулга — бүгд сонголтоор, зохиомол тоо/гэрчлэл ХОРИОТОЙ. */
export interface ProductContent {
  /** «Юу багтсан» */
  includes?: string[];
  /** «Хэрхэн ажилладаг» — дарааллаар */
  steps?: { title: string; body: string }[];
  faq?: { q: string; a: string }[];
}

export interface ProductText {
  name: string;
  summary: string;
  description: string;
  content?: ProductContent;
}

export interface CatalogProduct {
  /** DB-ийн id — seed fallback-д байхгүй. */
  id?: string;
  /** Seller-ийн Entry хэрэглэгч (өөрийн бүтээгдэхүүнийг таних). */
  sellerEntryUserId?: string | null;
  slug: string;
  kind: ProductKind;
  sellerName: string;
  /** ₮, НӨАТ орсон; null = үнийн санал. */
  priceMnt: number | null;
  billingPeriod: "one_time" | "monthly";
  entryPlanId: string | null;
  hasCode: boolean;
  /** Хэлээр — mn ЗААВАЛ. */
  texts: Partial<Record<Locale, ProductText>> & { mn: ProductText };
}

/** Хэлний текст, байхгүй бол mn (D5). */
export function textFor(product: CatalogProduct, locale: string): ProductText {
  return product.texts[locale as Locale] ?? product.texts.mn;
}

import { getTranslations } from "next-intl/server";
import type { CatalogProduct } from "@/lib/catalog/types";

/** Үнийн тоо ба нэгж — null = үнийн санал (0₮ БИШ). */
export async function priceParts(product: CatalogProduct): Promise<{ amount: string | null; unit: string }> {
  const t = await getTranslations("product");
  if (product.priceMnt === null) return { amount: null, unit: t("quote") };
  return {
    amount: product.priceMnt.toLocaleString("en-US"),
    unit: product.billingPeriod === "monthly" ? t("perMonth") : t("oneTime"),
  };
}

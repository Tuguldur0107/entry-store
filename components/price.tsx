import { getTranslations } from "next-intl/server";
import type { CatalogProduct } from "@/lib/catalog/types";

export async function Price({ product }: { product: CatalogProduct }) {
  const t = await getTranslations("product");
  if (product.priceMnt === null) return <span>{t("quote")}</span>;
  const amount = product.priceMnt.toLocaleString("en-US");
  return (
    <span className="font-semibold">
      {amount}
      {product.billingPeriod === "monthly" ? t("perMonth") : t("oneTime")}
    </span>
  );
}

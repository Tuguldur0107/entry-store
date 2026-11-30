// Худалдан авах товчны зам — ЦЭВЭР.
// entry_plan: core-ийн ОДООГИЙН бүртгэл/self-pay (billing-ийг store-д давхардуулахгүй, D7).
// Бусад төрөл: store-ийн checkout Ф2-т — тэр хүртэл null («Удахгүй»).
import type { CatalogProduct } from "./types";

export function checkoutHref(product: CatalogProduct, entryAppUrl: string | undefined): string | null {
  if (product.kind === "entry_plan" && product.entryPlanId && entryAppUrl) {
    const base = entryAppUrl.replace(/\/+$/, "");
    return `${base}/register?plan=${encodeURIComponent(product.entryPlanId)}`;
  }
  return null;
}

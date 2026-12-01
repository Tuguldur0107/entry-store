import type { MetadataRoute } from "next";
import { listPublishedProducts } from "@/lib/catalog/load";
import { LOCALES } from "@/lib/catalog/types";
import { STORE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await listPublishedProducts();
  const paths = ["", "/sell", ...products.map((p) => `/products/${p.slug}`)];
  return paths.map((path) => ({
    url: `${STORE_URL}/mn${path}`,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `${STORE_URL}/${l}${path}`])) },
  }));
}

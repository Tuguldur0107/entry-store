import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { textFor, type CatalogProduct } from "@/lib/catalog/types";
import { Price } from "./price";

export async function ProductCard({ product, locale }: { product: CatalogProduct; locale: string }) {
  const t = await getTranslations("kinds");
  const text = textFor(product, locale);
  return (
    <Link
      href={`/products/${product.slug}`}
      className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5 transition hover:border-accent"
    >
      <span className="text-xs uppercase tracking-wide text-muted">{t(product.kind)} · {product.sellerName}</span>
      <h2 className="text-lg font-semibold">{text.name}</h2>
      <p className="text-sm text-muted">{text.summary}</p>
      <div className="mt-auto pt-2"><Price product={product} /></div>
    </Link>
  );
}

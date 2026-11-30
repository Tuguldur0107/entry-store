import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { findPublishedProduct } from "@/lib/catalog/load";
import { textFor } from "@/lib/catalog/types";
import { checkoutHref } from "@/lib/catalog/checkout";
import { Price } from "@/components/price";

export const dynamic = "force-dynamic";

export default async function ProductPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const product = await findPublishedProduct(slug);
  if (!product) notFound();
  const t = await getTranslations("product");
  const kinds = await getTranslations("kinds");
  const text = textFor(product, locale);
  const href = checkoutHref(product, process.env.ENTRY_APP_URL);

  return (
    <article className="flex max-w-2xl flex-col gap-6">
      <Link href="/" className="text-sm text-muted hover:text-fg">← {t("back")}</Link>
      <header className="flex flex-col gap-2">
        <span className="text-xs uppercase tracking-wide text-muted">{kinds(product.kind)} · {t("by", { seller: product.sellerName })}</span>
        <h1 className="text-3xl font-bold">{text.name}</h1>
        <p className="text-lg text-muted">{text.summary}</p>
      </header>
      <p className="leading-7">{text.description}</p>
      {product.hasCode && <p className="rounded-lg bg-warn-bg px-4 py-3 text-sm text-warn-fg">{t("hasCode")}</p>}
      <div className="flex items-center gap-4">
        <Price product={product} />
        {href ? (
          <a href={href} className="rounded-lg bg-accent px-5 py-2.5 font-medium text-accent-fg">
            {product.kind === "entry_plan" ? t("trial") : t("buy")}
          </a>
        ) : (
          <span className="rounded-lg border border-line px-5 py-2.5 text-muted">{t("soon")}</span>
        )}
      </div>
    </article>
  );
}

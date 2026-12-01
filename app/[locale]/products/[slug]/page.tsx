import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft, Check, ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { findPublishedProduct } from "@/lib/catalog/load";
import { textFor } from "@/lib/catalog/types";
import { checkoutHref } from "@/lib/catalog/checkout";
import { localeAlternates } from "@/lib/seo";
import { ENTRY_APP_URL } from "@/lib/site";
import { currentSession } from "@/lib/auth/current";
import { hasEntitlement } from "@/lib/products/store";
import { qpayConfig } from "@/lib/qpay/client";
import AiLogos from "@/components/site/AiLogos";
import { priceParts } from "@/components/price";
import s from "@/components/site/site.module.css";
import st from "@/components/site/store.module.css";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = await findPublishedProduct(slug);
  if (!product) return {};
  const text = textFor(product, locale);
  return { title: text.name, description: text.summary, alternates: localeAlternates(locale, `/products/${slug}`) };
}

export default async function ProductPage({ params, searchParams }: { params: Params; searchParams: Promise<{ checkout?: string }> }) {
  const { locale, slug } = await params;
  const { checkout } = await searchParams;
  setRequestLocale(locale);
  const product = await findPublishedProduct(slug);
  if (!product) notFound();
  const t = await getTranslations("product");
  const kinds = await getTranslations("kinds");
  const text = textFor(product, locale);
  const content = text.content ?? {};
  const price = await priceParts(product);
  const href = checkoutHref(product, ENTRY_APP_URL);
  const isEntry = product.kind === "entry_plan";
  // Store-ийн өөрийн checkout: файлтай бүтээгдэхүүн (skill_pack / custom_package), үнэтэй, гарц тохируулагдсан үед.
  const session = isEntry ? null : await currentSession();
  const isOwner = Boolean(session && product.sellerEntryUserId === session.sub);
  const owned = Boolean(session && product.id && !isOwner && (await hasEntitlement(session.sub, product.id)));
  const canBuy = !isEntry && product.priceMnt !== null && Boolean(product.id) && Boolean(qpayConfig());
  const checkoutErrors = ["own_product", "owned", "gateway", "unavailable", "not_found", "no_price"];
  const checkoutError = checkout && checkoutErrors.includes(checkout) ? checkout : null;

  return (
    <div className={s.wrap}>
      <header className={st.productHead}>
        <Link href="/" className={st.backLink}><ArrowLeft size={16} aria-hidden="true" />{t("back")}</Link>
        <div className={st.productMeta}>
          <span className={st.tag}>{kinds(product.kind)}</span>
          <span>{product.sellerName}</span>
        </div>
        <h1 className={st.productTitle}>{text.name}</h1>
        <p className={s.lead}>{text.summary}</p>
      </header>

      <div className={st.productLayout}>
        <div className={st.productBody}>
          <section className={`${st.block} ${st.blockFirst}`}>
            <p className={st.prose}>{text.description}</p>
            {product.hasCode && <p className={st.warn}>{t("hasCode")}</p>}
          </section>

          {content.includes?.length ? (
            <section className={st.block}>
              <h2 className={s.h3}>{t("includes")}</h2>
              <ul className={s.checkList}>
                {content.includes.map((item) => (
                  <li key={item}><Check size={14} aria-hidden="true" /><span>{item}</span></li>
                ))}
              </ul>
            </section>
          ) : null}

          {content.steps?.length ? (
            <section className={st.block}>
              <h2 className={s.h3}>{t("how")}</h2>
              <ol className={st.howList}>
                {content.steps.map((step, i) => (
                  <li key={step.title}>
                    <span className={st.howNumber}>{String(i + 1).padStart(2, "0")}</span>
                    <div><strong>{step.title}</strong><p>{step.body}</p></div>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {content.faq?.length ? (
            <section className={st.block}>
              <h2 className={s.h3}>{t("faq")}</h2>
              <div className={s.faqList}>
                {content.faq.map((item) => (
                  <details key={item.q} className={s.faqItem}>
                    <summary>{item.q}</summary>
                    <p>{item.a}</p>
                  </details>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <aside className={st.buyCard}>
          <div className={st.buyPrice}>
            {price.amount ? (<><strong>{price.amount}</strong><span>{price.unit}</span></>) : <strong>{price.unit}</strong>}
          </div>
          {href ? (
            <a href={href} className={`${s.btn} ${st.cta}`}>{isEntry ? t("trial") : t("buy")}</a>
          ) : owned || isOwner ? (
            <a href={`/api/download/${product.slug}`} className={`${s.btn} ${st.cta}`}>{t("download")}</a>
          ) : canBuy ? (
            <form method="post" action="/api/checkout">
              <input type="hidden" name="slug" value={product.slug} />
              <input type="hidden" name="locale" value={locale} />
              <button type="submit" className={`${s.btn} ${st.cta}`}>{t("buy")}</button>
            </form>
          ) : (
            <button type="button" className={`${s.btn} ${st.cta}`} disabled>{t("soon")}</button>
          )}
          {owned ? <p className={s.fine}>{t("ownedNote")}</p> : null}
          {isOwner ? <p className={s.fine}>{t("ownerNote")}</p> : null}
          {checkoutError ? <p className={st.fieldError} role="alert">{t(`checkoutError.${checkoutError}`)}</p> : null}
          {isEntry && <AiLogos label={t("worksWith")} />}
          <ul className={st.trust}>
            <li><ShieldCheck size={16} aria-hidden="true" /><span>{isEntry ? t("official") : t("verified")}</span></li>
            {isEntry && <li><Check size={16} aria-hidden="true" /><span>{t("payQpay")}</span></li>}
            {!isEntry && <li><Check size={16} aria-hidden="true" /><span>{t("payOnce")}</span></li>}
          </ul>
        </aside>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { listPublishedProducts } from "@/lib/catalog/load";
import { textFor } from "@/lib/catalog/types";
import { localeAlternates } from "@/lib/seo";
import AiLogos from "@/components/site/AiLogos";
import { priceParts } from "@/components/price";
import s from "@/components/site/site.module.css";
import st from "@/components/site/store.module.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { alternates: localeAlternates(locale, "/") };
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const kinds = await getTranslations("kinds");
  const products = await listPublishedProducts();
  const rows = await Promise.all(products.map(async (p) => ({ p, text: textFor(p, locale), price: await priceParts(p) })));

  return (
    <>
      <div className={s.heroStage}>
        <section className={`${s.wrap} ${s.hero} ${s.heroWide}`}>
          <div className={s.heroLead}>
            <h1 className={s.h1Long}>{t("title")}</h1>
            <AiLogos label={t("worksWith")} />
          </div>
          <p className={s.lead}>{t("lead")}</p>
          <div className={s.heroSide}>
            <div className={s.actions}>
              <a href="#catalog" className={s.btn}>{t("browse")}</a>
              <Link href="/sell" className={s.btnSecondary}>{t("startSelling")}</Link>
            </div>
          </div>
        </section>
      </div>

      <section id="catalog" className={`${s.wrap} ${s.section}`}>
        <div className={st.catalogHead}>
          <h2 className={s.h2}>{t("catalogTitle")}</h2>
          <p className={s.sub}>{t("catalogSub")}</p>
        </div>
        {rows.length === 0 ? (
          <p className={s.sub}>{t("empty")}</p>
        ) : (
          <>
            <div className={st.catalogCols} aria-hidden="true">
              <span>{t("colProduct")}</span>
              <span>{t("colType")}</span>
              <span>{t("colSeller")}</span>
              <span>{t("colPrice")}</span>
              <span />
            </div>
            <ul className={st.catalog}>
              {rows.map(({ p, text, price }) => (
                <li key={p.slug}>
                  <Link href={`/products/${p.slug}`} className={st.row}>
                    <span className={st.rowMain}>
                      <span className={st.rowName}>{text.name}</span>
                      <span className={st.rowSummary}>{text.summary}</span>
                    </span>
                    <span><span className={st.tag}>{kinds(p.kind)}</span></span>
                    <span className={`${st.rowMeta} ${st.rowSeller}`}>{p.sellerName}</span>
                    <span className={st.rowPrice}>{price.amount ? `${price.amount}${price.unit}` : price.unit}</span>
                    <ArrowRight className={st.rowArrow} size={18} aria-label={t("view")} />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className={`${s.wrap} ${s.section}`}>
        <div className={s.diptych}>
          <div className={s.diptychCopy}>
            <h2 className={s.h2}>{t("sellTitle")}</h2>
            <p>{t("sellBody")}</p>
            <div className={s.actions}>
              <Link href="/sell" className={s.btnSecondary}>{t("sellCta")}</Link>
            </div>
          </div>
          <ul className={s.plain}>
            {(["sell1", "sell2", "sell3"] as const).map((k) => (
              <li key={k}>
                <strong><Check size={16} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 8 }} />{t(k)}</strong>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className={`${s.wrap} ${s.closing}`}>
        <p>{t("closing")}</p>
        <a href="#catalog" className={s.btn}>{t("browse")}</a>
      </div>
    </>
  );
}

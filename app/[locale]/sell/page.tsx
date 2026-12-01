import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { storeRatesAt } from "@/lib/catalog/load";
import { ulaanbaatarToday } from "@/lib/date";
import { ENTRY_SITE_URL } from "@/lib/site";
import { localeAlternates } from "@/lib/seo";
import { SellCalculator } from "@/components/sell-calculator";
import s from "@/components/site/site.module.css";
import st from "@/components/site/store.module.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "sell" });
  return { title: t("title"), description: t("lead"), alternates: localeAlternates(locale, "/sell") };
}

export default async function SellPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("sell");
  const rates = await storeRatesAt(ulaanbaatarToday());
  const contact = `${ENTRY_SITE_URL}/contact`;

  return (
    <>
      <div className={s.heroStage}>
        <section className={`${s.wrap} ${s.hero}`}>
          <div className={s.heroSide}>
            <h1>{t("title")}</h1>
            <p className={s.lead}>{t("lead")}</p>
            <div className={st.commission}>
              <strong>{rates.commissionBp / 100}%</strong>
              <span>{t("commissionLabel")}</span>
            </div>
            <div className={s.actions}>
              <a href={contact} className={s.btn}>{t("cta")}</a>
            </div>
          </div>
          <SellCalculator
            vatRateBp={rates.vatBp}
            commissionRateBp={rates.commissionBp}
            labels={{
              title: t("calcTitle"),
              price: t("calcPrice"),
              vatPayer: t("calcVatPayer"),
              vat: t("calcVat"),
              commission: t("calcCommission"),
              payout: t("calcPayout"),
              note: t("calcNote"),
            }}
          />
        </section>
      </div>

      <section className={`${s.wrap} ${s.section}`}>
        <h2 className={s.h2} style={{ marginBottom: "var(--site-space-xl)" }}>{t("stepsTitle")}</h2>
        <div className={s.steps}>
          {([1, 2, 3] as const).map((n) => (
            <div key={n} className={s.step}>
              <div className={s.stepLabel}>
                <span className={s.stepNumber}>{n}.0</span>
                <h3 className={s.h3}>{t(`step${n}Title`)}</h3>
              </div>
              <div className={s.stepBody}><p>{t(`step${n}`)}</p></div>
            </div>
          ))}
        </div>
      </section>

      <section className={`${s.wrap} ${s.section}`}>
        <div className={s.diptych}>
          <div className={s.diptychCopy}>
            <h2 className={s.h2}>{t("whatTitle")}</h2>
          </div>
          <dl className={`${s.defList} ${s.defListSingle}`}>
            {([1, 2, 3] as const).map((n) => (
              <div key={n}>
                <dt>{t(`what${n}Title`)}</dt>
                <dd>{t(`what${n}`)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className={`${s.wrap} ${s.closing}`}>
        <p>{t("closing")}</p>
        <a href={contact} className={s.btn}>{t("cta")}</a>
      </div>
    </>
  );
}

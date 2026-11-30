import { getTranslations, setRequestLocale } from "next-intl/server";
import { commissionRateBpAt } from "@/lib/catalog/load";
import { ulaanbaatarToday } from "@/lib/date";

export const dynamic = "force-dynamic";

export default async function SellPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("sell");
  const rateBp = await commissionRateBpAt(ulaanbaatarToday());

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="text-lg text-muted">{t("lead")}</p>
      <p className="text-xl font-semibold">{t("commission", { rate: rateBp / 100 })}</p>
      <ol className="flex list-decimal flex-col gap-2 pl-5">
        <li>{t("step1")}</li>
        <li>{t("step2")}</li>
        <li>{t("step3")}</li>
      </ol>
      <span className="w-fit rounded-lg border border-line px-5 py-2.5 text-muted">{t("cta")} · {t("soon")}</span>
    </div>
  );
}

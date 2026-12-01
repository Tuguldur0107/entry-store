import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { COMPANY_LEGAL_NAME, ENTRY_SITE_URL } from "@/lib/site";
import BrandMark from "./BrandMark";
import s from "./site.module.css";

export default async function SiteFooter() {
  const t = await getTranslations("footer");
  const nav = await getTranslations("nav");
  return (
    <footer className={s.footer}>
      <div className={s.wrap}>
        <div className={s.footerMeta}>
          <Link href="/" className={s.wordmark} aria-label={nav("home")}>
            <BrandMark />
            Entry <span>Store</span>
          </Link>
          <a href={ENTRY_SITE_URL}>{t("entry")}</a>
          <Link href="/sell">{nav("sell")}</Link>
          <a href={`${ENTRY_SITE_URL}/privacy`}>{t("privacy")}</a>
          <a href={`${ENTRY_SITE_URL}/terms`}>{t("terms")}</a>
          <a href={`${ENTRY_SITE_URL}/contact`}>{t("contact")}</a>
          <span className={s.footerCopy}>© 2026 {COMPANY_LEGAL_NAME}</span>
        </div>
      </div>
    </footer>
  );
}

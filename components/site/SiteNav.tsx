"use client";

// Header — entry.mn-тэй ижил бүтэн өргөнтэй бар. ≤ 1023px: холбоосууд нуугдаж «Цэс» → sheet.
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Menu, X } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { ENTRY_SITE_URL } from "@/lib/site";
import BrandMark from "./BrandMark";
import LocaleSwitcher from "./LocaleSwitcher";
import ThemeToggle from "./ThemeToggle";
import s from "./site.module.css";
import st from "./store.module.css";

const ITEMS = [{ href: "/", key: "catalog" }] as const;

export default function SiteNav({ userName }: { userName: string | null }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [state, setState] = useState({ open: false, at: pathname });
  const open = state.open && state.at === pathname;

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setState({ open: false, at: pathname });
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, pathname]);

  const current = (href: string) => (pathname === href ? "page" : undefined);
  const locale = useLocale();
  // Нэвтрэлт store-ийн өөрийн урсгалаар (Entry-ийн зөвшөөрлийн хуудас) — буцаж энэ хуудсанд ирнэ.
  const loginHref = `/api/auth/login?next=${encodeURIComponent(`/${locale}${pathname === "/" ? "" : pathname}`)}`;
  const account = userName ? (
    <Link href="/library" className={`${s.navLogin} ${st.navUser}`} title={t("library")}>
      {userName}
    </Link>
  ) : (
    <a href={loginHref} className={s.navLogin}>
      {t("login")}
    </a>
  );

  return (
    <>
      <nav className={s.nav} aria-label={t("aria")}>
        <div className={`${s.wrap} ${s.navInner}`}>
          <Link href="/" className={s.wordmark} aria-label={t("home")}>
            <BrandMark />
            Entry <span>Store</span>
          </Link>
          <ul className={s.navLinks}>
            {ITEMS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} aria-current={current(item.href)}>
                  {t(item.key)}
                </Link>
              </li>
            ))}
            <li>
              <a href={ENTRY_SITE_URL}>{t("entrySite")}</a>
            </li>
          </ul>
          <div className={s.navActions}>
            <LocaleSwitcher label={t("language")} />
            <ThemeToggle label={t("theme")} />
            {account}
            <Link href="/sell" className={`${s.btn} ${s.btnSmall}`}>
              {t("sell")}
            </Link>
            <button
              type="button"
              className={s.menuButton}
              aria-label={open ? t("closeMenu") : t("openMenu")}
              aria-expanded={open}
              aria-controls="site-menu"
              onClick={() => setState({ open: !open, at: pathname })}
            >
              {open ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
      </nav>
      <div id="site-menu" className={`${s.sheet} ${open ? s.sheetOpen : ""}`} hidden={!open}>
        {ITEMS.map((item) => (
          <Link key={item.href} href={item.href} aria-current={current(item.href)}>
            {t(item.key)}
          </Link>
        ))}
        <Link href="/sell" aria-current={current("/sell")}>
          {t("sell")}
        </Link>
        <a href={ENTRY_SITE_URL}>{t("entrySite")}</a>
        <div className={s.sheetRule} aria-hidden="true" />
        {userName ? <Link href="/library">{t("library")}</Link> : <a href={loginHref}>{t("login")}</a>}
        {userName ? <Link href="/seller">{t("seller")}</Link> : null}
        {userName ? (
          <form method="post" action="/api/auth/logout">
            <button type="submit" className={st.linkButton}>{t("logout")}</button>
          </form>
        ) : null}
        <LocaleSwitcher label={t("language")} mobile />
        <ThemeToggle label={t("theme")} labelled className={s.sheetTheme} />
      </div>
    </>
  );
}

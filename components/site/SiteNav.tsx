"use client";

// Header — entry.mn-тэй ижил бүтэн өргөнтэй бар. ≤ 1023px: холбоосууд нуугдаж «Цэс» → sheet.
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Menu, X } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { ENTRY_SITE_URL, LOGIN_URL } from "@/lib/site";
import BrandMark from "./BrandMark";
import LocaleSwitcher from "./LocaleSwitcher";
import ThemeToggle from "./ThemeToggle";
import s from "./site.module.css";

const ITEMS = [{ href: "/", key: "catalog" }] as const;

export default function SiteNav() {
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
            <a href={LOGIN_URL} className={s.navLogin}>
              {t("login")}
            </a>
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
        <a href={LOGIN_URL}>{t("login")}</a>
        <LocaleSwitcher label={t("language")} mobile />
        <ThemeToggle label={t("theme")} labelled className={s.sheetTheme} />
      </div>
    </>
  );
}

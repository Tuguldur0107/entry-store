"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { Check, ChevronDown, Globe2 } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { LOCALES, type Locale } from "@/lib/catalog/types";
import s from "./site.module.css";

const NAMES: Record<Locale, { short: string; label: string }> = {
  mn: { short: "MN", label: "Монгол" },
  en: { short: "EN", label: "English" },
  ru: { short: "RU", label: "Русский" },
  zh: { short: "中文", label: "中文" },
};

export default function LocaleSwitcher({ label, mobile = false }: { label: string; mobile?: boolean }) {
  const pathname = usePathname();
  const current = useLocale() as Locale;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (mobile) {
    return (
      <div className={s.languageGrid} role="group" aria-label={label}>
        {LOCALES.map((l) => (
          <Link key={l} href={pathname} locale={l} aria-current={l === current ? "true" : undefined}>
            {NAMES[l].short}
          </Link>
        ))}
      </div>
    );
  }

  return (
    <div ref={ref} className={`${s.languageMenu} ${open ? s.languageMenuOpen : ""}`}>
      <button
        type="button"
        className={s.languageTrigger}
        aria-label={`${label}: ${NAMES[current].label}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Globe2 size={17} strokeWidth={1.8} aria-hidden="true" />
        <span>{NAMES[current].short}</span>
        <ChevronDown className={s.languageChevron} size={15} strokeWidth={2} aria-hidden="true" />
      </button>
      {open && (
        <div className={s.languagePopover} aria-label={label}>
          {LOCALES.map((l) => (
            <Link
              key={l}
              href={pathname}
              locale={l}
              className={s.languageOption}
              aria-current={l === current ? "true" : undefined}
              onClick={() => setOpen(false)}
            >
              <span className={s.languageCode}>{NAMES[l].short}</span>
              <span className={s.languageName}>{NAMES[l].label}</span>
              <Check className={s.languageCheck} size={15} aria-hidden="true" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

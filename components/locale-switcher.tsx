"use client";

import { useLocale } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { LOCALES } from "@/lib/catalog/types";

const LABELS: Record<(typeof LOCALES)[number], string> = { mn: "MN", en: "EN", ru: "RU", zh: "中文" };

export function LocaleSwitcher({ label }: { label: string }) {
  const pathname = usePathname();
  const current = useLocale();
  return (
    <nav aria-label={label} className="flex gap-1 text-sm">
      {LOCALES.map((l) => (
        <Link
          key={l}
          href={pathname}
          locale={l}
          aria-current={l === current ? "true" : undefined}
          className={`rounded px-2 py-1 ${l === current ? "bg-surface font-semibold" : "text-muted hover:text-fg"}`}
        >
          {LABELS[l]}
        </Link>
      ))}
    </nav>
  );
}

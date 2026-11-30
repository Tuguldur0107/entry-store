import { defineRouting } from "next-intl/routing";
import { DEFAULT_LOCALE, LOCALES } from "@/lib/catalog/types";

// Нийтийн дэлгүүр тул хэл URL-д (/mn, /en, /ru, /zh) — SEO (docs/00-proposal.md D5).
export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: "always",
});

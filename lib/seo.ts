// hreflang — хуудас бүр 4 хэлний хувилбараа зарлана.
import { LOCALES } from "@/lib/catalog/types";

export function localeAlternates(locale: string, path: string) {
  const suffix = path === "/" ? "" : path;
  return {
    canonical: `/${locale}${suffix}`,
    languages: { ...Object.fromEntries(LOCALES.map((l) => [l, `/${l}${suffix}`])), "x-default": `/mn${suffix}` },
  };
}

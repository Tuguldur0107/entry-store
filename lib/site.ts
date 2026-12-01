// Сайтын тогтмол холбоосууд — ЦЭВЭР, client-safe.
const trim = (v: string) => v.trim().replace(/\/+$/, "");

export const STORE_URL = trim(process.env.NEXT_PUBLIC_STORE_URL || "https://store.entry.mn");
export const ENTRY_SITE_URL = "https://entry.mn";
export const ENTRY_APP_URL = trim(process.env.ENTRY_APP_URL || "https://app.entry.mn");
export const LOGIN_URL = `${ENTRY_APP_URL}/login`;
export const COMPANY_LEGAL_NAME = "Гарааны Хос Хас Технологи ХХК";
export const THEME_STORAGE_KEY = "entry-store-theme";

/** Redirect-ийн суурь — production-д ТОГТМОЛ STORE_URL (proxy-ийн ард request.url дотоод хост байж болно). */
export function baseUrl(request: Request): string {
  return process.env.NODE_ENV === "production" ? STORE_URL : new URL(request.url).origin;
}

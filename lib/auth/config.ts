// Нэвтрэлтийн тохиргоо — env-ээс. Дутуу бол null: нэвтрэх товч «удахгүй» төлөвт үлдэнэ (хуурамч нэвтрэлт ҮГҮЙ).
import { ENTRY_APP_URL } from "@/lib/site";

export interface AuthConfig {
  ssoSecret: string;
  sessionSecret: string;
  ssoUrl: string;
  secureCookies: boolean;
}

export function authConfig(): AuthConfig | null {
  const ssoSecret = process.env.ENTRY_STORE_SSO_SECRET ?? "";
  const sessionSecret = process.env.STORE_SESSION_SECRET ?? "";
  if (ssoSecret.length < 32 || sessionSecret.length < 32) return null;
  return { ssoSecret, sessionSecret, ssoUrl: `${ENTRY_APP_URL}/sso/store`, secureCookies: process.env.NODE_ENV === "production" };
}

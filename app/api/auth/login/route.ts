// GET /api/auth/login?next=/mn/seller — state үүсгэж cookie-д хадгалаад Entry-ийн зөвшөөрлийн хуудас руу.
import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth/config";
import { safeNextPath, sealJson, STATE_COOKIE, STATE_TTL_SECONDS } from "@/lib/auth/session";
import { baseUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const config = authConfig();
  const next = safeNextPath(new URL(request.url).searchParams.get("next"), "/");
  if (!config) return NextResponse.redirect(new URL(next, baseUrl(request)));

  const state = randomBytes(32).toString("base64url");
  const target = new URL(config.ssoUrl);
  target.searchParams.set("state", state);
  const response = NextResponse.redirect(target);
  response.cookies.set(STATE_COOKIE, sealJson({ state, next }, config.sessionSecret), {
    httpOnly: true,
    secure: config.secureCookies,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: STATE_TTL_SECONDS,
  });
  return response;
}

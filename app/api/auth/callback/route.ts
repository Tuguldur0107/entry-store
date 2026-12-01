// GET /api/auth/callback?token=…&state=… — Entry-ийн мэдэгдлийг тайлж (нууц, хугацаа, state = cookie)
// store-ийн сесс үүсгэнэ. Аль ч шалгалт унавал сесс ҮҮСЭХГҮЙ.
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth/config";
import { openJson, safeNextPath, sealJson, SESSION_COOKIE, SESSION_TTL_SECONDS, STATE_COOKIE, type StoreSession } from "@/lib/auth/session";
import { openStoreIdentity } from "@/lib/auth/sso-token";
import { baseUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const config = authConfig();
  const home = new URL("/", baseUrl(request));
  if (!config) return NextResponse.redirect(home);

  const params = new URL(request.url).searchParams;
  const jar = await cookies();
  const pending = openJson<{ state: string; next: string }>(jar.get(STATE_COOKIE)?.value, config.sessionSecret);
  const done = (url: URL) => {
    const response = NextResponse.redirect(url);
    response.cookies.set(STATE_COOKIE, "", { path: "/api/auth", maxAge: 0 });
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("Cache-Control", "no-store");
    return response;
  };
  if (!pending || params.get("state") !== pending.state || params.get("error")) return done(home);

  const now = Math.floor(Date.now() / 1000);
  const opened = openStoreIdentity(params.get("token") ?? "", config.ssoSecret, { state: pending.state, nowSeconds: now });
  if (!opened.ok) return done(home);

  const { sub, name, email, orgId, orgName, role } = opened.claims;
  const session: StoreSession = { sub, name, email, orgId, orgName, role, exp: now + SESSION_TTL_SECONDS };
  const response = done(new URL(safeNextPath(pending.next, "/"), baseUrl(request)));
  response.cookies.set(SESSION_COOKIE, sealJson(session, config.sessionSecret), {
    httpOnly: true,
    secure: config.secureCookies,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  return response;
}

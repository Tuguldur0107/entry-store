// POST /api/auth/logout — store-ийн сессийг арилгана (Entry апп-ын сесс хөндөгдөхгүй).
import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { baseUrl } from "@/lib/site";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== baseUrl(request)) return NextResponse.json({ ok: false }, { status: 403 });
  const response = NextResponse.redirect(new URL("/", baseUrl(request)), 303);
  response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}

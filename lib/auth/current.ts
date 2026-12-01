import "server-only";
import { cookies } from "next/headers";
import { authConfig } from "./config";
import { openSession, SESSION_COOKIE, type StoreSession } from "./session";

/** Одоогийн хэрэглэгч, эсвэл null. */
export async function currentSession(): Promise<StoreSession | null> {
  const config = authConfig();
  if (!config) return null;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return openSession(token, config.sessionSecret, Math.floor(Date.now() / 1000));
}

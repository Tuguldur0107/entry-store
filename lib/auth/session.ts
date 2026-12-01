// Store-ийн сесс — шифрлэсэн httpOnly cookie (DB-гүй). ЦЭВЭР хэсэг: seal/open; cookie унших нь current.ts.
// Сесс зөвхөн «хэн бэ»-г агуулна (Entry-ийн мэдэгдлээс) — core-ийн өгөгдөлд хандах эрх БИШ.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export const SESSION_COOKIE = "es_session";
export const STATE_COOKIE = "es_sso_state";
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
export const STATE_TTL_SECONDS = 10 * 60;

export interface StoreSession {
  /** Entry-ийн хэрэглэгчийн id. */
  sub: string;
  name: string;
  email: string;
  orgId: string;
  orgName: string;
  role: string;
  /** Unix секунд. */
  exp: number;
}

const IV = 12;
const TAG = 16;
const keyOf = (secret: string) => {
  if (secret.length < 32) throw new Error("Сессийн нууц 32-оос доошгүй тэмдэгт байна");
  return createHash("sha256").update(`session:${secret}`, "utf8").digest();
};

export function sealJson(value: unknown, secret: string): string {
  const iv = randomBytes(IV);
  const cipher = createCipheriv("aes-256-gcm", keyOf(secret), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return Buffer.concat([iv, body, cipher.getAuthTag()]).toString("base64url");
}

/** Тайлж чадахгүй / өөрчлөгдсөн бол null — ШИДЭХГҮЙ. */
export function openJson<T>(token: string | undefined, secret: string): T | null {
  if (!token) return null;
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length <= IV + TAG) return null;
    const decipher = createDecipheriv("aes-256-gcm", keyOf(secret), raw.subarray(0, IV));
    decipher.setAuthTag(raw.subarray(raw.length - TAG));
    const body = Buffer.concat([decipher.update(raw.subarray(IV, raw.length - TAG)), decipher.final()]);
    return JSON.parse(body.toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function openSession(token: string | undefined, secret: string, nowSeconds: number): StoreSession | null {
  const session = openJson<StoreSession>(token, secret);
  if (!session || typeof session.sub !== "string" || !session.sub) return null;
  if (typeof session.exp !== "number" || session.exp < nowSeconds) return null;
  return session;
}

/** Нэвтэрсний дараа буцах зам — ЗӨВХӨН дотоод ("/…"), open redirect хаалттай. */
export function safeNextPath(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\") || next.startsWith("/api/")) return fallback;
  return next;
}

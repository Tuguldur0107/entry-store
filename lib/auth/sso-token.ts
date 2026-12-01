// Entry Store-ийн «Entry-ээр нэвтрэх» — хэн болохыг батлах НЭГ удаагийн, богино хугацааны
// ШИФРЛЭСЭН мэдэгдэл (AES-256-GCM). ЦЭВЭР (DB-гүй, тесттэй). entry-accounting docs/dev/store-sso.md.
//
// Яагаад OAuth token БИШ: lib/oauth-ийн token бүр MCP-ээр нягтлан бодох өгөгдөлд БҮРЭН
// хүрдэг. Дэлгүүрт зөвхөн «энэ хэн бэ» хэрэгтэй тул ямар ч token ОЛГОХГҮЙ — хэрэглэгчийн
// нэр, и-мэйл, сонгосон байгууллагыг л шифрлээд store-ийн callback руу дамжуулна.
// entry-accounting `lib/store-sso/token.ts`-ийн ИЖИЛ хуулбар — нэгийг өөрчилбөл НӨГӨӨГ ХАМТ.

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export const STORE_SSO_VERSION = 1;
/** Мэдэгдлийн хүчинтэй хугацаа — redirect-ийн хооронд л. */
export const STORE_SSO_TTL_SECONDS = 120;
/** Store-ийн үүсгэсэн state (cookie-той нь тулгана) — санамсаргүй, URL-safe. */
export const STORE_SSO_STATE_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

export interface StoreIdentityClaims {
  v: number;
  /** Entry-ийн хэрэглэгчийн id. */
  sub: string;
  name: string;
  email: string;
  orgId: string;
  orgName: string;
  role: string;
  state: string;
  /** Unix секунд. */
  iat: number;
  exp: number;
}

const IV_BYTES = 12;
const TAG_BYTES = 16;

function keyOf(secret: string): Buffer {
  if (secret.length < 32) throw new Error("Store SSO-ийн нууц 32-оос доошгүй тэмдэгт байна");
  return createHash("sha256").update(secret, "utf8").digest();
}

export function sealStoreIdentity(claims: StoreIdentityClaims, secret: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", keyOf(secret), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(claims), "utf8"), cipher.final()]);
  return Buffer.concat([iv, body, cipher.getAuthTag()]).toString("base64url");
}

export type OpenStoreIdentityResult =
  | { ok: true; claims: StoreIdentityClaims }
  | { ok: false; reason: "malformed" | "expired" | "state" | "version" };

/** Тайлж шалгана: бүрэн бүтэн байдал (GCM tag), хувилбар, хугацаа, state. Алдааг ШИДЭХГҮЙ. */
export function openStoreIdentity(
  token: string,
  secret: string,
  expected: { state: string; nowSeconds: number }
): OpenStoreIdentityResult {
  let claims: StoreIdentityClaims;
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length <= IV_BYTES + TAG_BYTES) return { ok: false, reason: "malformed" };
    const decipher = createDecipheriv("aes-256-gcm", keyOf(secret), raw.subarray(0, IV_BYTES));
    decipher.setAuthTag(raw.subarray(raw.length - TAG_BYTES));
    const body = Buffer.concat([decipher.update(raw.subarray(IV_BYTES, raw.length - TAG_BYTES)), decipher.final()]);
    claims = JSON.parse(body.toString("utf8")) as StoreIdentityClaims;
  } catch {
    return { ok: false, reason: "malformed" };
  }
  if (claims.v !== STORE_SSO_VERSION) return { ok: false, reason: "version" };
  if (typeof claims.sub !== "string" || !claims.sub || typeof claims.orgId !== "string" || !claims.orgId)
    return { ok: false, reason: "malformed" };
  if (typeof claims.exp !== "number" || claims.exp < expected.nowSeconds) return { ok: false, reason: "expired" };
  if (!expected.state || claims.state !== expected.state) return { ok: false, reason: "state" };
  return { ok: true, claims };
}

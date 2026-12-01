// Platform API-ийн хаалга — Bearer STORE_PLATFORM_API_KEY (Entry Console). Timing-safe; түлхүүргүй бол хаалттай.
import { createHash, timingSafeEqual } from "node:crypto";

export function platformAuthorized(request: Request, key = process.env.STORE_PLATFORM_API_KEY ?? ""): boolean {
  if (key.length < 32) return false;
  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(key).digest();
  return timingSafeEqual(a, b);
}

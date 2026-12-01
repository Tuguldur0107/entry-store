import "server-only";
import { currentSession } from "@/lib/auth/current";
import { findSellerByUser, type SellerRow } from "./store";
import type { StoreSession } from "@/lib/auth/session";

/** Нэвтэрсэн, БАТЛАГДСАН seller — эс бөгөөс null. Бүтээгдэхүүний бичилт бүр эндээс эхэлнэ. */
export async function currentApprovedSeller(): Promise<{ session: StoreSession; seller: SellerRow } | null> {
  const session = await currentSession();
  if (!session || !process.env.DATABASE_URL) return null;
  const seller = await findSellerByUser(session.sub);
  if (!seller || seller.status !== "approved") return null;
  return { session, seller };
}

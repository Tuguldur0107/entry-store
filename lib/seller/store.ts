// Seller-ийн DB үйлдлүүд (server-only). Төлөвийн бичилт уншсан төлөвтөө НӨХЦӨЛТЭЙ + RETURNING.
import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { notifyTeam } from "@/lib/notify";
import { sellers } from "@/lib/db/schema";
import type { StoreSession } from "@/lib/auth/session";
import { SELLER_TRANSITIONS, type SellerAction, type SellerApplication } from "./validate";

export type SellerRow = typeof sellers.$inferSelect;

export async function findSellerByUser(entryUserId: string): Promise<SellerRow | null> {
  const [row] = await getDb().select().from(sellers).where(eq(sellers.entryUserId, entryUserId)).limit(1);
  return row ?? null;
}

/** Хүсэлт үүсгэнэ. Хэрэглэгч бүрд НЭГ seller (unique index) — давхар илгээвэл байгаа мөрийг буцаана. */
export async function createSellerApplication(session: StoreSession, app: SellerApplication): Promise<SellerRow> {
  const [created] = await getDb()
    .insert(sellers)
    .values({
      entryUserId: session.sub,
      entryOrgId: session.orgId,
      entryOrgName: session.orgName,
      kind: app.kind,
      displayName: app.displayName,
      legalName: app.legalName,
      registerNo: app.registerNo,
      isVatPayer: app.isVatPayer,
      contactEmail: app.contactEmail,
      contactPhone: app.contactPhone,
      applicationNote: app.applicationNote,
      status: "pending",
    })
    .onConflictDoNothing()
    .returning();
  if (created) {
    await notifyTeam(`🆕 Seller-ийн хүсэлт: ${created.displayName} (${created.kind}) — Console → Store-оос батална`);
    return created;
  }
  const existing = await findSellerByUser(session.sub);
  if (!existing) throw new Error("Seller-ийн хүсэлт хадгалагдсангүй");
  return existing;
}

export async function listSellers(status?: string): Promise<SellerRow[]> {
  const db = getDb();
  const query = db.select().from(sellers);
  return status ? query.where(eq(sellers.status, status)).orderBy(desc(sellers.createdAt)) : query.orderBy(desc(sellers.createdAt));
}

export type TransitionResult = { ok: true; seller: SellerRow } | { ok: false; code: "not_found" | "state_changed" | "entry_seller" };

export async function transitionSeller(id: string, action: SellerAction, actor: string, note: string | null): Promise<TransitionResult> {
  const rule = SELLER_TRANSITIONS[action];
  const db = getDb();
  const [current] = await db.select().from(sellers).where(eq(sellers.id, id)).limit(1);
  if (!current) return { ok: false, code: "not_found" };
  if (current.kind === "entry") return { ok: false, code: "entry_seller" };
  const [updated] = await db
    .update(sellers)
    .set({
      status: rule.to,
      reviewNote: note,
      updatedAt: new Date(),
      ...(action === "approve" ? { approvedAt: new Date(), approvedBy: actor } : {}),
    })
    .where(and(eq(sellers.id, id), inArray(sellers.status, [...rule.from])))
    .returning();
  if (!updated) return { ok: false, code: "state_changed" };
  console.log(`[seller] ${action} id=${id} actor=${actor}`);
  return { ok: true, seller: updated };
}

/** Шилжүүлэх данс — ЗӨВХӨН өөрийн seller мөр (дуудагч батлагдсан эсэхийг шалгана). */
export async function setPayoutAccount(sellerId: string, account: { bank: string; account: string }): Promise<void> {
  await getDb()
    .update(sellers)
    .set({ payoutBankName: account.bank, payoutAccountNo: account.account, updatedAt: new Date() })
    .where(eq(sellers.id, sellerId));
}

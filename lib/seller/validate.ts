// Seller-ийн хүсэлтийн шалгалт — ЦЭВЭР, тесттэй. Алдаа нь КОД (UI орчуулна).
// Хувь хүний РД-г энд АВАХГҮЙ — төлбөр шилжүүлэх үед л (docs/00-proposal.md OQ1).

export const SELLER_KINDS = ["company", "individual"] as const;
export type SellerKind = (typeof SELLER_KINDS)[number];

export interface SellerApplication {
  kind: SellerKind;
  displayName: string;
  legalName: string;
  /** Байгууллагын регистр (7 орон) — company-д ЗААВАЛ, individual-д null. */
  registerNo: string | null;
  isVatPayer: boolean;
  contactEmail: string;
  contactPhone: string | null;
  applicationNote: string;
}

export type ApplicationField = "kind" | "displayName" | "legalName" | "registerNo" | "contactEmail" | "contactPhone" | "applicationNote";
export type ApplicationErrors = Partial<Record<ApplicationField, "required" | "invalid" | "tooLong">>;

const text = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

export function validateApplication(input: Record<string, unknown>): { ok: true; value: SellerApplication } | { ok: false; errors: ApplicationErrors } {
  const errors: ApplicationErrors = {};
  const kind = text(input.kind);
  if (!(SELLER_KINDS as readonly string[]).includes(kind)) errors.kind = "required";

  const displayName = text(input.displayName);
  if (displayName.length < 2) errors.displayName = "required";
  else if (displayName.length > 60) errors.displayName = "tooLong";

  const legalName = text(input.legalName);
  if (legalName.length < 2) errors.legalName = "required";
  else if (legalName.length > 120) errors.legalName = "tooLong";

  const registerRaw = text(input.registerNo);
  let registerNo: string | null = null;
  if (kind === "company") {
    if (!registerRaw) errors.registerNo = "required";
    else if (!/^\d{7}$/.test(registerRaw)) errors.registerNo = "invalid";
    else registerNo = registerRaw;
  }

  const contactEmail = text(input.contactEmail).toLowerCase();
  if (!contactEmail) errors.contactEmail = "required";
  else if (contactEmail.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) errors.contactEmail = "invalid";

  const phoneRaw = text(input.contactPhone).replace(/[\s-]/g, "");
  if (phoneRaw && !/^\+?\d{8,15}$/.test(phoneRaw)) errors.contactPhone = "invalid";

  const applicationNote = typeof input.applicationNote === "string" ? input.applicationNote.trim() : "";
  if (applicationNote.length < 10) errors.applicationNote = "required";
  else if (applicationNote.length > 1000) errors.applicationNote = "tooLong";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      kind: kind as SellerKind,
      displayName,
      legalName,
      registerNo,
      // Хувь хүн НӨАТ төлөгч байж болох ч анхдагчаар үгүй; утгыг ИЛ сонголтоос л авна.
      isVatPayer: input.isVatPayer === true || input.isVatPayer === "on" || input.isVatPayer === "true",
      contactEmail,
      contactPhone: phoneRaw || null,
      applicationNote,
    },
  };
}

/** Төлөвийн шилжилт — Entry баг (platform API). Бүртгэлгүй шилжилт ХОРИОТОЙ. */
export const SELLER_TRANSITIONS = {
  // Татгалзсан хүсэлтийг дараа нь дахин авч үзэж батлах боломжтой (хэрэглэгч бүрд нэг seller мөр).
  approve: { from: ["pending", "rejected"], to: "approved" },
  reject: { from: ["pending"], to: "rejected" },
  suspend: { from: ["approved"], to: "suspended" },
  reinstate: { from: ["suspended"], to: "approved" },
} as const;
export type SellerAction = keyof typeof SELLER_TRANSITIONS;
export const isSellerAction = (v: unknown): v is SellerAction => typeof v === "string" && v in SELLER_TRANSITIONS;

/** Шилжүүлэх данс — банкны нэр 2–60, дансны дугаар (зай хасаж) 6–34 үсэг/тоо (IBAN MN… ч болно). Буруу бол null. */
export function validatePayoutAccount(input: { bank: unknown; account: unknown }): { bank: string; account: string } | null {
  const bank = typeof input.bank === "string" ? input.bank.trim().replace(/\s+/g, " ") : "";
  const account = typeof input.account === "string" ? input.account.replace(/[\s-]/g, "").toUpperCase() : "";
  if (bank.length < 2 || bank.length > 60) return null;
  if (!/^[A-Z0-9]{6,34}$/.test(account)) return null;
  return { bank, account };
}

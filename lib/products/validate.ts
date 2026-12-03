// Seller-ийн бүтээгдэхүүний шалгалт — ЦЭВЭР, тесттэй. Алдаа нь КОД (UI орчуулна).
import { LOCALES, type Locale, type ProductText } from "@/lib/catalog/types";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ALLOWED_EXTENSIONS = ["zip", "skill", "md", "txt", "pdf", "json"] as const;
export const MIN_PRICE_MNT = 1_000;
export const MAX_PRICE_MNT = 50_000_000;

export type ProductField = "name" | "summary" | "description" | "priceMnt" | "file";
export type ProductErrors = Partial<Record<ProductField, "required" | "invalid" | "tooLong" | "tooLarge" | "fileType">>;

export interface ProductDraft {
  priceMnt: bigint;
  hasCode: boolean;
  texts: Partial<Record<Locale, ProductText>> & { mn: ProductText };
}

const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const oneLine = (v: unknown) => clean(v).replace(/\s+/g, " ");

export function fileExtension(name: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(name.trim());
  return m ? m[1].toLowerCase() : "";
}

/** Татах файлын нэр — зам, хяналтын тэмдэгтгүй. */
export function safeFileName(name: string): string {
  const base = name.replace(/^.*[\\/]/, "").replace(/[\u0000-\u001f"\\/:*?<>|]+/g, "_").trim();
  return base.slice(0, 120) || "file";
}

export function validateFile(file: { name: string; size: number } | null): ProductErrors["file"] | null {
  if (!file || !file.name || file.size <= 0) return "required";
  if (file.size > MAX_FILE_BYTES) return "tooLarge";
  if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(fileExtension(file.name))) return "fileType";
  return null;
}

/** `fileRequired: false` — засварт: файл сонгоогүй бол одоогийнх хэвээр, сонгосон бол ижил шалгалт. */
export function validateProduct(
  input: Record<string, unknown>,
  file: { name: string; size: number } | null,
  options: { fileRequired?: boolean } = {}
): { ok: true; value: ProductDraft } | { ok: false; errors: ProductErrors } {
  const errors: ProductErrors = {};
  const name = oneLine(input.name_mn);
  const summary = oneLine(input.summary_mn);
  const description = clean(input.description_mn);
  if (name.length < 2) errors.name = "required";
  else if (name.length > 80) errors.name = "tooLong";
  if (summary.length < 10) errors.summary = "required";
  else if (summary.length > 200) errors.summary = "tooLong";
  if (description.length < 20) errors.description = "required";
  else if (description.length > 4000) errors.description = "tooLong";

  const priceRaw = clean(input.priceMnt).replace(/[,\s₮]/g, "");
  let priceMnt = 0n;
  if (!priceRaw) errors.priceMnt = "required";
  else if (!/^\d{1,12}$/.test(priceRaw)) errors.priceMnt = "invalid";
  else {
    priceMnt = BigInt(priceRaw);
    if (priceMnt < BigInt(MIN_PRICE_MNT) || priceMnt > BigInt(MAX_PRICE_MNT)) errors.priceMnt = "invalid";
  }

  const fileError = options.fileRequired === false && (!file || file.size === 0) ? null : validateFile(file);
  if (fileError) errors.file = fileError;

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const texts: ProductDraft["texts"] = { mn: { name, summary, description } };
  // Бусад хэл — гурван талбар БҮГД бөглөгдсөн бол л (хагас орчуулга хадгалахгүй; байхгүй бол mn харагдана).
  for (const locale of LOCALES) {
    if (locale === "mn") continue;
    const n = oneLine(input[`name_${locale}`]).slice(0, 80);
    const sm = oneLine(input[`summary_${locale}`]).slice(0, 200);
    const d = clean(input[`description_${locale}`]).slice(0, 4000);
    if (n && sm && d) texts[locale] = { name: n, summary: sm, description: d };
  }
  return { ok: true, value: { priceMnt, hasCode: input.hasCode === "on" || input.hasCode === true, texts } };
}

// Огноотой хувь (шимтгэл, НӨАТ) — ЦЭВЭР. Үе бүр [effectiveFrom, effectiveTo] ХАМРУУЛСАН,
// effectiveTo null = хугацаагүй. Тухайн өдрийг хамрах үе БАЙХГҮЙ бол ШИДНЭ — хувь ЗОХИОХГҮЙ.

export type RateKind = "commission" | "vat";

export interface RatePeriod {
  kind: RateKind;
  rateBp: number;
  /** YYYY-MM-DD */
  effectiveFrom: string;
  /** YYYY-MM-DD эсвэл null */
  effectiveTo: string | null;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function rateAt(periods: readonly RatePeriod[], kind: RateKind, date: string): number {
  if (!ISO_DATE.test(date)) throw new Error(`Огноо буруу: ${date}`);
  const hits = periods.filter(
    (p) => p.kind === kind && p.effectiveFrom <= date && (p.effectiveTo === null || date <= p.effectiveTo)
  );
  if (hits.length === 0) throw new Error(`[RATE_MISSING] ${kind} хувь ${date}-нд тохируулаагүй`);
  if (hits.length > 1) throw new Error(`[RATE_OVERLAP] ${kind} хувь ${date}-нд давхцсан`);
  return hits[0].rateBp;
}

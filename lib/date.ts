// «Өнөөдөр» ЗӨВХӨН Улаанбаатарын цагаар (UTC-ээр 00–08 цагт өчигдөр болохоос сэргийлнэ).
export function ulaanbaatarToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ulaanbaatar" }).format(now);
}

// Анхны каталог — ЦЭВЭР. scripts/seed.ts DB-д бичнэ; DATABASE_URL-гүй local dev-д
// load.ts шууд уншина. ЗӨВХӨН бодит бүтээгдэхүүн (зохиомол жишээ ХОРИОТОЙ).

import type { CatalogProduct } from "./types";
import type { RatePeriod } from "../money/rates";

export interface RatePeriodSeed extends RatePeriod {
  /** Эх сурвалж / шийдвэр — ЗААВАЛ. */
  source: string;
}

export const ENTRY_SELLER = {
  kind: "entry" as const,
  displayName: "Entry",
  legalName: "Entry",
  isVatPayer: true,
  status: "approved" as const,
};

export const SEED_PRODUCTS: CatalogProduct[] = [
  {
    slug: "ai-accountant",
    kind: "entry_plan",
    sellerName: "Entry",
    // ⚠️ Эх үнэ нь core-ийн billing (plans.ts default 29,000₮ / Console). Ф1-д core-ийн
    // нийтийн үнийн endpoint-оос уншиж энэ хуулбарыг хасна (docs/00-proposal.md §4).
    priceMnt: 29_000,
    billingPeriod: "monthly",
    entryPlanId: "skills",
    hasCode: false,
    texts: {
      mn: {
        name: "AI нягтлан",
        summary: "Өөрийн ChatGPT эсвэл Claude-оо Монголын нягтлан бодох бүртгэл, татварын мэдлэгтэй болго.",
        description:
          "IFRS, Монголын татвар (НӨАТ, ААНОАТ, ХХОАТ), цалин, НДШ, сар хаалтын урсгалын мэдлэгийн санг өөрийн AI-д MCP-ээр холбоно. Хариулт бүр эх сурвалжийн ишлэлтэй. Entry систем ашиглах шаардлагагүй. 24 цаг үнэгүй туршина.",
      },
      en: {
        name: "AI Accountant",
        summary: "Give your own ChatGPT or Claude expert knowledge of Mongolian accounting and tax.",
        description:
          "Connect a knowledge base on IFRS, Mongolian taxes (VAT, CIT, PIT), payroll, social insurance and month-end close to your own AI via MCP. Every answer cites its source. No Entry accounting subscription required. 24-hour free trial.",
      },
      ru: {
        name: "AI-бухгалтер",
        summary: "Научите свой ChatGPT или Claude монгольскому бухучёту и налогам.",
        description:
          "Подключите к своему AI через MCP базу знаний по МСФО, налогам Монголии (НДС, налог на прибыль, НДФЛ), зарплате, соцстрахованию и закрытию месяца. Каждый ответ со ссылкой на источник. Подписка на систему Entry не нужна. 24 часа бесплатно.",
      },
      zh: {
        name: "AI 会计师",
        summary: "让您自己的 ChatGPT 或 Claude 掌握蒙古国会计与税务知识。",
        description:
          "通过 MCP 将涵盖 IFRS、蒙古国税务（增值税、企业所得税、个人所得税）、工资、社会保险和月末结账的知识库连接到您自己的 AI。每个回答均注明出处。无需订阅 Entry 会计系统。免费试用 24 小时。",
      },
    },
  },
];

export const SEED_RATES: RatePeriodSeed[] = [
  { kind: "commission", rateBp: 500, effectiveFrom: "2026-11-30", effectiveTo: null, source: "product owner 2026-11-30 (D3)" },
  { kind: "vat", rateBp: 1000, effectiveFrom: "2026-11-30", effectiveTo: null, source: "НӨАТ-ын хууль — 10% (store нээгдсэн өдрөөс)" },
];

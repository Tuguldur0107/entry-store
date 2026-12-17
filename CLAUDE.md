# Entry Store — CLAUDE.md

Entry-ийн хэрэглэгчид AI skill, өргөтгөл, захиалгат хөгжүүлэлтээ борлуулах дэлгүүр. Шийдвэр
D1–D6, үе шат, нээлттэй асуулт: `docs/00-proposal.md` — код хөндөхийн ӨМНӨ уншина.
Core: `Tuguldur0107/entry-accounting` (түүний CLAUDE.md-ийн нягтлан бодох, татварын дүрэм энд ч хамаарна).

## Технологи
Next.js 16 App Router · TypeScript · next-intl (хэл URL-д) · Drizzle + PostgreSQL (store-ийн ӨӨРИЙН DB) ·
CSS Modules + `--site-*` токен (entry.mn-ийн дизайны систем) · тест `node:test` + tsx.

## Хатуу дүрэм
- **Core-ийн DB-д ХЭЗЭЭ Ч шууд хандахгүй** — зөвхөн HTTP (platform API Bearer, OAuth). Core-ийн billing
  (`entry_plan`-ийн төлбөр) store-д ДАВХАРДУУЛАХГҮЙ — checkout core руу
- **Entry = merchant of record** (D2): бүх мөнгө Entry-ийн QPay мерчантаар, eBarimt Entry бүтэн дүнгээр
- **Мөнгө ЗӨВХӨН `lib/money/split.ts`** (BigInt ₮, half-up, суурь = НӨАТ-гүй дүн); Entry-ийн цэвэр байр
  суурь = шимтгэл гэдгийг тест сахиулна. Хуваарийг өөр газар бодохгүй
- **Хувь (шимтгэл, НӨАТ) кодод бичихгүй** — `store_rates` огноотой, `rateAt`; үе байхгүй бол ШИДНЭ
  (хувь ЗОХИОХГҮЙ). Захиалгын мөрд тэр мөчийн хувь, дүн snapshot — хойно өөрчлөгдөхгүй
- **IFRS 15 ≠ татвар**: Entry нь агент → орлого = шимтгэл; seller-ийн хувь = өглөг
- Seller НЭГ удаа батлагдана (D4); түр зогсоосон seller-ийн бүтээгдэхүүн далдлагдаж, худалдан авсан эрх
  ХАДГАЛАГДАНА. Seller-ийн ТТД/РД, дансыг нийтэд ХАРУУЛАХГҮЙ
- **Нэвтрэлт = «Entry-ээр нэвтрэх»** (`lib/auth/`, core `docs/dev/store-sso.md`): нууц үг, тусдаа бүртгэл ҮГҮЙ; core-оос
  ЗӨВХӨН хэн болохыг батлах шифрлэсэн мэдэгдэл авна (token БИШ — store core-ийн өгөгдөлд хүрэхгүй); callback нь
  нууц + хугацаа + state (httpOnly cookie)-ийг шалгаж унавал сесс ҮҮСЭХГҮЙ; `next` зөвхөн дотоод зам (`safeNextPath`);
  сесс = шифрлэсэн httpOnly cookie; `lib/auth/sso-token.ts` = core `lib/store-sso/token.ts`-ийн ИЖИЛ хуулбар
- **Seller-ийн хүсэлт** (`lib/seller/`): шалгалт ЗӨВХӨН `validateApplication` (ЦЭВЭР); хэрэглэгч бүрд НЭГ seller;
  хувь хүний РД-г хүсэлтэд АВАХГҮЙ; төлөв ЗӨВХӨН `SELLER_TRANSITIONS`-ээр, бичилт уншсан төлөвтөө нөхцөлтэй;
  батлах / зогсоох ЗӨВХӨН platform API (`/api/platform/sellers`, Bearer `STORE_PLATFORM_API_KEY`, Entry Console) —
  store дотор админ эрх ҮҮСГЭХГҮЙ; зогсооход шалтгаан ЗААВАЛ
- **Бүтээгдэхүүн оруулах** (`lib/products/`): ЗӨВХӨН батлагдсан seller (`currentApprovedSeller`), шалгалт `validateProduct`
  (ЦЭВЭР); файл DB-д (`product_files`, ≤ 10 MB, зөвшөөрөгдсөн өргөтгөл); нуух ↔ нийтлэх нөхцөлтэй бичилт — худалдан
  авсан эрх ХӨНДӨГДӨХГҮЙ; файлыг ЗӨВХӨН `/api/download/<slug>` (эрх эсвэл seller өөрөө, бусдад 404) өгнө — нийтийн линк ҮГҮЙ
- **Захиалга + QPay** (`lib/orders/`, `lib/qpay/`): core-ийн billing-тэй ИЖИЛ qpay-dashboard гэрээ, Entry-ийн мерчант
  (`STORE_QPAY_*`); хуваарилалтыг захиалга үүсэх мөчид `splitSale`-ээр мөрд snapshot; төлбөр ЗӨВХӨН `markOrderPaid`
  (нэг транзакц, мөр түгжээтэй, идемпотент — webhook ба [Шалгах] хоёул), шийдвэр `decidePayment` (ЦЭВЭР): зөв дүн →
  `paid` + эрх; дүн зөрвөл `failed` (эрх ОЛГОХГҮЙ, дүн ТААХГҮЙ); хугацаа дууссан захиалгад ирсэн төлбөр ч `paid`;
  webhook гарын үсэг түүхий body дээр; QR / нууц platform API, логт гарахгүй; бусдын захиалга = 404
- **Payout** (`lib/payouts/`): бодлого ЗӨВХӨН `planPayouts` + `PAYOUT_POLICY` (ЦЭВЭР); тооцоо үүсгэх НЭГ транзакц + advisory
  lock, идемпотент; хувь хүн seller ХХОАТ шийдэгдэх хүртэл `held` — суутгал ЗОХИОХГҮЙ; төлөв ЗӨВХӨН `PAYOUT_TRANSITIONS`-ээр,
  уншсан төлөвтөө нөхцөлтэй; шилжүүлсэнд банкны лавлах ЗААВАЛ; удирдлага ЗӨВХӨН platform API (Console); НӨАТ төлөгч seller-ийн тооцоо (`requiresInvoice`) seller-ийн eBarimt нэхэмжлэхийн ДДТД-гүй бол
  ШИЛЖҮҮЛЭГДЭХГҮЙ (`markPaidBlocker`); Entry-ийн ТТД кодод бичихгүй — `store_settings` (Console-оос)
- **Буцаалт** (`lib/refunds/`): бодлого ЗӨВХӨН `REFUND_POLICY` + `refundRequestBlocker` (ЦЭВЭР); захиалга бүрд НЭГ хүсэлт;
  батлах / татгалзах / буцаасныг тэмдэглэх ЗӨВХӨН platform API (Console), төлөв `REFUND_TRANSITIONS`-ээр нөхцөлтэй; батлалт НЭГ
  транзакц (эрх цуцлах + захиалга `refunded` + тооцоо: шилжүүлээгүй → хасах, шилжүүлсэн → `payout_adjustments` суутгал); мөнгө
  гараар — буцаасанд банкны лавлах ЗААВАЛ; худалдан авагчийн данс нийтэд ХАРУУЛАХГҮЙ; eBarimt-ийн буцаалт гараар
- `hasCode` багцад худалдан авахаас өмнө анхааруулга ЗААВАЛ
- Үнэ `null` = үнийн санал (0₮ БИШ)
- **Дизайн = entry.mn-тэй НЭГ систем** (`docs/design.md`): өнгө/фонт/зай ЗӨВХӨН `styles/site-tokens.css`-ийн
  `--site-*` токен (component дотор hex/oklch/font-family бичихгүй); суурь класс `components/site/site.module.css`
  (entry-landing-ээс хуулсан — тэнд өөрчлөгдвөл энд ХАМТ), store-ийн нэмэлт `store.module.css`; гэрэл + харанхуй
  хоёр горимд шалгана; 3 тэнцүү багана + икон-дээр-гарчиг карт, emoji, зохиомол тоо/гэрчлэл ХОРИОТОЙ
- Entry-ийн өөрийн бүтээгдэхүүний агуулгын эх `lib/catalog/content/<slug>.json` (seed deploy бүрд шинэчилнэ)
- **4 хэл** mn (нөөц) / en / ru / zh: UI текст кодод бичихгүй — `messages/<хэл>.json`, 4 хэлэнд ИЖИЛ
  түлхүүр (`tests/i18n.test.ts`). Бүтээгдэхүүний тайлбар mn ЗААВАЛ, бусад байхгүй бол mn
- Төлбөр / webhook `externalRef`-ээр idempotent; төлсөн мөнгө ХЭЗЭЭ Ч чимээгүй алдагдахгүй
- «Өнөөдөр» ЗӨВХӨН `ulaanbaatarToday()` (`lib/date.ts`)
- Схем: `unique()` БИШ `uniqueIndex("…_ux")`; migration `npm run db:generate -- --name <нэр>` PR-д хамт;
  `DROP TABLE/COLUMN` ХОРИОТОЙ
- `"use client"` файл `@/lib/db` татдаг модулийг import хийхгүй — цэвэр логик DB импортгүй файлд
- Нууц (QPay key, platform token) лог/алдаа/client-д ХЭЗЭЭ Ч гарахгүй
- Нээлттэй асуултыг (`docs/00-proposal.md` §5) кодод ТААХГҮЙ — product owner-оос асууна

# Design — store.entry.mn

Entry Store нь **entry.mn-ийн дизайны системийг өвлөнө** — шинэ өнгө, фонт, хэв маяг ЗОХИОХГҮЙ.
Эх дүрэм: `entry-landing/design.md` (genre modern-minimal, Geist, хөх accent, pill товч, dark = нил ягаан).

| Юу | Хаана | Эх |
|----|-------|----|
| Токен (`--site-*`) | `styles/site-tokens.css` | entry-landing `src/styles/site-tokens.css` — ХУУЛБАР, тэнд өөрчлөгдвөл энд ХАМТ |
| Суурь класс (nav, hero, btn, table, steps, faq, footer) | `components/site/site.module.css` | entry-landing `site.module.css` — ХУУЛБАР (хэл сонгогч `<a aria-current>` болгосон; утсанд wordmark-ийн «Store» нуугдахгүй) |
| Store-ийн нэмэлт (каталогийн мөр, худалдан авах карт, тооцоолуур) | `components/site/store.module.css` | энд |
| Hero зураг | `public/landing/hero-{light,dark}.webp` | entry-landing |

## Хуудас бүрийн бүтэц
- `/` — hero (гарчиг → AI лого → лид ↔ үйлдэл) → **каталог: дэвтрийн мөр** (нэр+тайлбар · төрөл · борлуулагч · үнэ) →
  seller-т зориулсан диптих → хаалтын мөр. Карт-тор БИШ: цөөн бүтээгдэхүүнтэй ч хоосон харагдахгүй.
- `/products/<slug>` — толгой → зүүнд тайлбар / юу багтсан / хэрхэн ажилладаг (дугаартай) / асуулт; баруунд sticky
  худалдан авах карт (үнэ Geist Mono, НЭГ primary товч, итгэлийн мөр). Утсанд карт ДЭЭР гарна.
- `/sell` — hero + орлогын тооцоолуур (`lib/money/split.ts`-ийн ИЖИЛ томьёо) → 3 шат → юу зарж болох → хаалт.

## Дүрэм
- Хуудсанд НЭГ primary товч (бэхэн pill); бусад нь secondary.
- Geist Mono ЗӨВХӨН үнэ/дүн ба шатны дугаарт.
- Итгэлийн мөр, агуулгад ЗӨВХӨН бодит зүйл — зохиомол тоо, үнэлгээ, гэрчлэл ХОРИОТОЙ.
- Өөрчлөлт бүрийг компьютер + утас (390px), гэрэл + харанхуй горимд дэлгэцийн зургаар шалгана; хэвтээ гүйлгээ гарахгүй.

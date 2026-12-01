# Entry Store

Entry-ийн хэрэглэгчид өөрсдийн AI skill, өргөтгөл, захиалгат хөгжүүлэлтээ борлуулах онлайн дэлгүүр.
mn / en / ru / zh. Эхний бүтээгдэхүүн — **AI нягтлан**.

Шийдвэр, мөнгөний хуваарилалт, үе шат: [`docs/00-proposal.md`](docs/00-proposal.md).

## Local

```bash
npm install
cp .env.example .env.local   # DATABASE_URL-гүй бол seed каталогоор ажиллана
npm run dev                  # http://localhost:3000/mn
```

DB-тэй:

```bash
npm run db:migrate   # lib/db/migrations-ыг хэрэглэнэ
npm run db:seed      # Entry seller, AI нягтлан, хувь — дахин ажиллуулахад давхардахгүй
```

Схем өөрчилбөл: `npm run db:generate -- --name <нэр>` → migration файлыг PR-д хамт.

## Railway

Project «Entry Accounting» → сервис `entry-store` (`main`-аас автоматаар deploy) + тусдаа Postgres `entry-store-db`.
preDeploy `npm run predeploy` (migrate + seed). Env: `DATABASE_URL`, `ENTRY_APP_URL`.

## Шалгалт

```bash
npm run typecheck && npm test && npm run build
```

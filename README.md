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
npm run db:generate -- --name init
npm run db:migrate
npm run db:seed
```

## Шалгалт

```bash
npm run typecheck && npm test && npm run build
```

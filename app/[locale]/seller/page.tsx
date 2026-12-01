import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { authConfig } from "@/lib/auth/config";
import { currentSession } from "@/lib/auth/current";
import { findSellerByUser } from "@/lib/seller/store";
import { ENTRY_SITE_URL } from "@/lib/site";
import { SellerForm } from "@/components/seller-form";
import { ProductForm } from "@/components/product-form";
import { Link } from "@/i18n/navigation";
import { listSellerProducts } from "@/lib/products/store";
import s from "@/components/site/site.module.css";
import st from "@/components/site/store.module.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "seller" });
  return { title: t("title"), robots: { index: false } };
}

export default async function SellerPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("seller");
  const session = await currentSession();
  const hasDb = Boolean(process.env.DATABASE_URL);

  // Нэвтрээгүй (эсвэл нэвтрэлт тохируулаагүй) — нэвтрэх урилга.
  if (!session || !hasDb) {
    const ready = Boolean(authConfig()) && hasDb;
    return (
      <div className={`${s.narrow} ${st.sellerPage}`}>
        <header className={s.pageHead}>
          <h1 className={s.h2}>{t("title")}</h1>
          <p className={s.sub}>{t("loginLead")}</p>
          <div className={s.actions}>
            {ready ? (
              <a href={`/api/auth/login?next=${encodeURIComponent(`/${locale}/seller`)}`} className={s.btn}>{t("login")}</a>
            ) : (
              <a href={`${ENTRY_SITE_URL}/contact`} className={s.btn}>{t("contact")}</a>
            )}
          </div>
        </header>
      </div>
    );
  }

  const seller = await findSellerByUser(session.sub);
  const approved = seller?.status === "approved";
  const own = approved ? await listSellerProducts(seller.id) : [];
  const p = await getTranslations("sellerProducts");

  return (
    <div className={`${s.narrow} ${st.sellerPage}`}>
      <header className={s.pageHead}>
        <h1 className={s.h2}>{seller ? t(`status.${seller.status}.title`) : t("title")}</h1>
        <p className={s.sub}>{seller ? t(`status.${seller.status}.body`) : t("applyLead")}</p>
      </header>

      {seller ? (
        <section className={st.statusCard}>
          <span className={`${s.status} ${seller.status === "approved" ? s.statusLive : s.statusSoon}`}>{t(`status.${seller.status}.label`)}</span>
          <dl>
            <div><dt>{t("form.displayName")}</dt><dd>{seller.displayName}</dd></div>
            <div><dt>{t("legalName")}</dt><dd>{seller.legalName}</dd></div>
            <div><dt>{t("form.contactEmail")}</dt><dd>{seller.contactEmail}</dd></div>
            {seller.status === "suspended" && seller.reviewNote ? <div><dt>{t("reason")}</dt><dd>{seller.reviewNote}</dd></div> : null}
          </dl>
        </section>
      ) : (
        <SellerForm
          defaultEmail={session.email}
          labels={{
            kind: t("form.kind"),
            company: t("form.company"),
            individual: t("form.individual"),
            displayName: t("form.displayName"),
            displayNameHint: t("form.displayNameHint"),
            legalNameCompany: t("form.legalNameCompany"),
            legalNameIndividual: t("form.legalNameIndividual"),
            registerNo: t("form.registerNo"),
            vatPayer: t("form.vatPayer"),
            contactEmail: t("form.contactEmail"),
            contactPhone: t("form.contactPhone"),
            note: t("form.note"),
            noteHint: t("form.noteHint"),
            submit: t("form.submit"),
            sending: t("form.sending"),
            errors: { required: t("errors.required"), invalid: t("errors.invalid"), tooLong: t("errors.tooLong"), login: t("errors.login"), server: t("errors.server") },
          }}
        />
      )}

      {approved ? (
        <>
          <section className={st.block}>
            <h2 className={s.h3}>{p("mine")}</h2>
            {own.length === 0 ? (
              <p className={s.sub}>{p("empty")}</p>
            ) : (
              <ul className={st.ownList}>
                {own.map((item) => (
                  <li key={item.id}>
                    <span className={st.ownName}>
                      {item.status === "published" ? <Link href={`/products/${item.slug}`}>{item.name}</Link> : <span>{item.name}</span>}
                      <small>
                        {item.priceMnt === null ? "" : `${item.priceMnt.toLocaleString("en-US")}₮ · `}
                        {item.fileName}
                      </small>
                    </span>
                    <span className={`${s.status} ${item.status === "published" ? s.statusLive : s.statusSoon}`}>{p(item.status === "published" ? "published" : "hidden")}</span>
                    <form method="post" action={`/api/seller/products/${item.id}`}>
                      <input type="hidden" name="action" value={item.status === "published" ? "hide" : "publish"} />
                      <input type="hidden" name="next" value={`/${locale}/seller`} />
                      <button type="submit" className={st.linkButton}>{p(item.status === "published" ? "hide" : "publish")}</button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className={st.block}>
            <h2 className={s.h3}>{p("new")}</h2>
            <ProductForm
              labels={{
                name: p("form.name"),
                summary: p("form.summary"),
                description: p("form.description"),
                price: p("form.price"),
                priceHint: p("form.priceHint"),
                file: p("form.file"),
                fileHint: p("form.fileHint"),
                hasCode: p("form.hasCode"),
                otherLanguages: p("form.otherLanguages"),
                submit: p("form.submit"),
                sending: p("form.sending"),
                done: p("form.done"),
                errors: {
                  required: t("errors.required"),
                  invalid: t("errors.invalid"),
                  tooLong: t("errors.tooLong"),
                  tooLarge: p("errors.tooLarge"),
                  fileType: p("errors.fileType"),
                  seller: p("errors.seller"),
                  server: t("errors.server"),
                },
              }}
            />
          </section>
        </>
      ) : null}

      <form method="post" action="/api/auth/logout" className={s.fine}>
        {t("signedInAs", { name: session.name, org: session.orgName })} · <button type="submit" className={st.linkButton}>{t("logout")}</button>
      </form>
    </div>
  );
}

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
import { productFormLabels } from "@/lib/products/form-labels";
import { ENTRY_TIN_KEY, getStoreSetting, sellerPayoutSummary } from "@/lib/payouts/store";
import { INVOICE_EDITABLE_STATUSES } from "@/lib/payouts/plan";
import { COMPANY_LEGAL_NAME } from "@/lib/site";
import s from "@/components/site/site.module.css";
import st from "@/components/site/store.module.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "seller" });
  return { title: t("title"), robots: { index: false } };
}

export default async function SellerPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ account?: string; invoice?: string }>;
}) {
  const { locale } = await params;
  const { account: accountResult, invoice: invoiceResult } = await searchParams;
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
  const payout = approved ? await sellerPayoutSummary(seller.id) : null;
  const p = await getTranslations("sellerProducts");
  const pay = await getTranslations("sellerPayouts");
  const invoiceRows = (payout?.payouts ?? []).filter(
    (r) => r.requiresInvoice && (INVOICE_EDITABLE_STATUSES as readonly string[]).includes(r.status)
  );
  const entryTin = invoiceRows.length > 0 ? await getStoreSetting(ENTRY_TIN_KEY) : null;
  const mnt = (n: number) => `${n.toLocaleString("en-US")}₮`;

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
            {(seller.status === "suspended" || seller.status === "rejected") && seller.reviewNote ? <div><dt>{t("reason")}</dt><dd>{seller.reviewNote}</dd></div> : null}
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
                    <Link href={`/seller/products/${item.id}`} className={st.linkButton}>{p("edit")}</Link>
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
          {payout ? (
            <section className={st.block}>
              <h2 className={s.h3}>{pay("title")}</h2>
              <p className={s.sub}>{pay("lead", { unpaid: mnt(payout.unpaidMnt) })}</p>
              {payout.payouts.length > 0 ? (
                <ul className={st.ownList}>
                  {payout.payouts.map((row) => (
                    <li key={row.id}>
                      <span className={st.ownName}>
                        <span>{row.periodFrom.slice(0, 7)}</span>
                        <small>
                          {mnt(row.amountMnt)}
                          {row.requiresInvoice ? ` · ${row.sellerEbarimtNo ? pay("invoiced", { no: row.sellerEbarimtNo }) : pay("invoiceNeeded")}` : ""}
                        </small>
                      </span>
                      <span className={`${s.status} ${row.status === "paid" ? s.statusLive : s.statusSoon}`}>{pay(`status.${row.status}`)}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {invoiceRows.length > 0 ? (
                <div className={st.block}>
                  <h3 className={s.h3}>{pay("invoiceTitle")}</h3>
                  <p className={s.sub}>{pay("invoiceLead")}</p>
                  <p className={s.sub}>{pay("invoiceTo", { name: COMPANY_LEGAL_NAME, tin: entryTin ?? pay("tinUnknown") })}</p>
                  {invoiceResult === "saved" ? <p className={`${s.formStatus} ${s.formStatusOk}`} role="status">{pay("invoiceSaved")}</p> : null}
                  {invoiceResult === "invalid" ? <p className={st.fieldError} role="alert">{pay("invoiceInvalid")}</p> : null}
                  {invoiceResult === "locked" ? <p className={st.fieldError} role="alert">{pay("invoiceLocked")}</p> : null}
                  {invoiceRows.map((row) => (
                    <form key={row.id} method="post" action={`/api/seller/payouts/${row.id}/invoice`} className={s.form}>
                      <input type="hidden" name="next" value={`/${locale}/seller`} />
                      <p className={s.sub}>
                        {pay("invoiceAmounts", {
                          period: row.periodFrom.slice(0, 7),
                          net: mnt(row.netMnt ?? 0),
                          vat: mnt(row.vatMnt ?? 0),
                          total: mnt(row.amountMnt),
                        })}
                      </p>
                      <label className={s.field}>
                        {pay("ebarimtNo")}
                        <input className={s.fieldInput} name="ebarimtNo" inputMode="numeric" maxLength={40} defaultValue={row.sellerEbarimtNo ?? ""} required />
                      </label>
                      <div>
                        <button type="submit" className={s.btn}>{pay("sendInvoice")}</button>
                      </div>
                    </form>
                  ))}
                </div>
              ) : null}
              <form method="post" action="/api/seller/payout-account" className={s.form}>
                <input type="hidden" name="next" value={`/${locale}/seller`} />
                <div className={s.formGrid}>
                  <label className={s.field}>
                    {pay("bank")}
                    <input className={s.fieldInput} name="bank" maxLength={60} defaultValue={seller.payoutBankName ?? ""} required />
                  </label>
                  <label className={s.field}>
                    {pay("account")}
                    <input className={s.fieldInput} name="account" maxLength={40} defaultValue={seller.payoutAccountNo ?? ""} required />
                  </label>
                </div>
                {accountResult === "saved" ? <p className={`${s.formStatus} ${s.formStatusOk}`} role="status">{pay("saved")}</p> : null}
                {accountResult === "invalid" ? <p className={st.fieldError} role="alert">{pay("invalid")}</p> : null}
                <div>
                  <button type="submit" className={s.btn}>{pay("saveAccount")}</button>
                </div>
              </form>
            </section>
          ) : null}
          <section className={st.block}>
            <h2 className={s.h3}>{p("new")}</h2>
            <ProductForm labels={await productFormLabels()} />
          </section>
        </>
      ) : null}

      <form method="post" action="/api/auth/logout" className={s.fine}>
        {t("signedInAs", { name: session.name, org: session.orgName })} · <button type="submit" className={st.linkButton}>{t("logout")}</button>
      </form>
    </div>
  );
}

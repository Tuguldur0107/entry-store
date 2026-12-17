import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { currentSession } from "@/lib/auth/current";
import { refundRequestBlocker } from "@/lib/refunds/policy";
import { listBuyerOrders } from "@/lib/refunds/store";
import s from "@/components/site/site.module.css";
import st from "@/components/site/store.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false } };

export default async function LibraryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ refund?: string }>;
}) {
  const { locale } = await params;
  const { refund } = await searchParams;
  setRequestLocale(locale);
  const session = await currentSession();
  if (!session) redirect(`/api/auth/login?next=${encodeURIComponent(`/${locale}/library`)}`);
  const t = await getTranslations("library");
  const r = await getTranslations("refund");
  const items = process.env.DATABASE_URL ? await listBuyerOrders(session.sub, locale) : [];
  const now = new Date();

  return (
    <div className={`${s.narrow} ${st.sellerPage}`}>
      <header className={s.pageHead}>
        <h1 className={s.h2}>{t("title")}</h1>
      </header>
      {refund === "sent" ? <p className={`${s.formStatus} ${s.formStatusOk}`} role="status">{r("sent")}</p> : null}
      {items.length === 0 ? (
        <>
          <p className={s.sub}>{t("empty")}</p>
          <div className={s.actions}><Link href="/" className={s.btn}>{t("browse")}</Link></div>
        </>
      ) : (
        <ul className={st.ownList}>
          {items.map((item) => {
            const canRefund = item.active && !refundRequestBlocker({ orderStatus: "paid", paidAt: item.paidAt, hasRefund: Boolean(item.refundStatus), now });
            return (
              <li key={`${item.orderId}-${item.productId}`}>
                <span className={st.ownName}>
                  {item.published && item.active ? <Link href={`/products/${item.slug}`}>{item.name}</Link> : <span>{item.name}</span>}
                  {item.refundStatus ? <small>{r(`status.${item.refundStatus}`)}{item.refundNote ? ` — ${item.refundNote}` : ""}</small> : null}
                </span>
                {canRefund ? <Link href={`/orders/${item.orderId}/refund`} className={st.linkButton}>{r("request")}</Link> : <span />}
                {item.active ? <a href={`/api/download/${item.slug}`} className={`${s.btnSecondary} ${s.btnSmall}`}>{t("download")}</a> : <span />}
              </li>
            );
          })}
        </ul>
      )}
      <form method="post" action="/api/auth/logout" className={s.fine}>
        {session.name} · <button type="submit" className={st.linkButton}>{t("logout")}</button>
      </form>
    </div>
  );
}

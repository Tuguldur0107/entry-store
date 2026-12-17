import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { currentSession } from "@/lib/auth/current";
import { findOrder, orderProduct } from "@/lib/orders/store";
import { REFUND_POLICY, refundDeadline, refundRequestBlocker } from "@/lib/refunds/policy";
import { listBuyerOrders } from "@/lib/refunds/store";
import s from "@/components/site/site.module.css";
import st from "@/components/site/store.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function RefundPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ refund?: string }>;
}) {
  const { locale, id } = await params;
  const { refund: result } = await searchParams;
  setRequestLocale(locale);
  if (!UUID.test(id) || !process.env.DATABASE_URL) notFound();
  const session = await currentSession();
  if (!session) redirect(`/api/auth/login?next=${encodeURIComponent(`/${locale}/orders/${id}/refund`)}`);
  const order = await findOrder(id);
  // Бусдын захиалгыг байхгүйтэй ялгахгүй.
  if (!order || order.buyerEntryUserId !== session.sub) notFound();
  const t = await getTranslations("refund");
  const product = await orderProduct(order.id, locale);
  const mine = (await listBuyerOrders(session.sub, locale)).find((o) => o.orderId === order.id);
  const blocker = refundRequestBlocker({ orderStatus: order.status, paidAt: order.paidAt, hasRefund: Boolean(mine?.refundStatus), now: new Date() });
  const amount = `${Number(order.paidAmountMnt ?? order.totalMnt).toLocaleString("en-US")}₮`;
  const deadline = order.paidAt ? refundDeadline(order.paidAt).toISOString().slice(0, 10) : null;
  const self = `/${locale}/orders/${order.id}/refund`;
  const errorKey = result && result !== "sent" ? (["invalid", "not_paid", "window_closed", "exists", "not_found"].includes(result) ? result : "invalid") : null;

  return (
    <div className={`${s.narrow} ${st.sellerPage}`}>
      <header className={s.pageHead}>
        <h1 className={s.h2}>{t("title")}</h1>
        <p className={s.sub}>
          {product?.name ?? ""} · {amount}
        </p>
        <p className={s.sub}>{t("lead", { days: REFUND_POLICY.windowDays })}</p>
      </header>
      {blocker ? (
        <>
          <p className={st.fieldError} role="alert">{t(`blocked.${blocker}`)}</p>
          <div className={s.actions}><Link href="/library" className={s.btnSecondary}>{t("back")}</Link></div>
        </>
      ) : (
        <form method="post" action={`/api/orders/${order.id}/refund`} className={s.form}>
          <input type="hidden" name="next" value={self} />
          {deadline ? <p className={s.sub}>{t("deadline", { date: deadline })}</p> : null}
          <label className={s.field}>
            {t("reason")}
            <textarea className={s.fieldInput} name="reason" minLength={10} maxLength={1000} rows={4} required />
          </label>
          <div className={s.formGrid}>
            <label className={s.field}>
              {t("bank")}
              <input className={s.fieldInput} name="bank" maxLength={60} required />
            </label>
            <label className={s.field}>
              {t("account")}
              <input className={s.fieldInput} name="account" maxLength={40} required />
            </label>
          </div>
          <label className={s.field}>
            {t("holder")}
            <input className={s.fieldInput} name="holder" maxLength={120} required />
          </label>
          {errorKey ? <p className={st.fieldError} role="alert">{t(errorKey === "invalid" ? "invalid" : `blocked.${errorKey}`)}</p> : null}
          <div className={s.actions}>
            <button type="submit" className={s.btn}>{t("submit")}</button>
            <Link href="/library" className={s.btnSecondary}>{t("back")}</Link>
          </div>
        </form>
      )}
    </div>
  );
}

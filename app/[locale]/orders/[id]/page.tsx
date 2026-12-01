import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import QRCode from "qrcode";
import { Link } from "@/i18n/navigation";
import { currentSession } from "@/lib/auth/current";
import { isOpen } from "@/lib/orders/math";
import { findOrder, orderProduct } from "@/lib/orders/store";
import { OrderWatch } from "@/components/order-watch";
import s from "@/components/site/site.module.css";
import st from "@/components/site/store.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function OrderPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!UUID.test(id) || !process.env.DATABASE_URL) notFound();
  const session = await currentSession();
  if (!session) redirect(`/api/auth/login?next=${encodeURIComponent(`/${locale}/orders/${id}`)}`);
  const order = await findOrder(id);
  // Бусдын захиалгыг байхгүйтэй ялгахгүй.
  if (!order || order.buyerEntryUserId !== session.sub) notFound();
  const t = await getTranslations("order");
  const product = await orderProduct(order.id, locale);
  const open = isOpen(order, new Date());
  const status = order.status === "pending" && !open ? "expired" : order.status;
  const amount = `${Number(order.totalMnt).toLocaleString("en-US")}₮`;
  const urls = Array.isArray(order.urls) ? (order.urls as { name: string; link: string }[]) : [];
  // Гарцаас зураг ирээгүй бол QR текстээс SVG үүсгэнэ (агуулгыг ӨӨРЧЛӨХГҮЙ).
  const qrSvg = open && !order.qrImage && order.qrText ? await QRCode.toString(order.qrText, { type: "svg", margin: 0 }) : null;
  const qrSrc = open && order.qrImage ? (order.qrImage.startsWith("data:") ? order.qrImage : `data:image/png;base64,${order.qrImage}`) : null;

  return (
    <div className={`${s.narrow} ${st.sellerPage}`}>
      <header className={s.pageHead}>
        <h1 className={s.h2}>{t(`title.${status}`)}</h1>
        <p className={s.sub}>
          {product?.name} · <span className={s.mono}>{amount}</span>
        </p>
      </header>

      {status === "pending" ? (
        <section className={st.pay}>
          <div className={st.qr}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {qrSrc ? <img src={qrSrc} alt={t("qrAlt")} /> : qrSvg ? <div dangerouslySetInnerHTML={{ __html: qrSvg }} /> : null}
          </div>
          <div className={st.payInfo}>
            <p className={s.lead}>{t("scan")}</p>
            {urls.length > 0 ? (
              <ul className={st.bankLinks}>
                {urls.map((u) => (
                  <li key={u.link}><a href={u.link}>{u.name}</a></li>
                ))}
              </ul>
            ) : null}
            <div className={s.actions}>
              <OrderWatch orderId={order.id} checkLabel={t("check")} checkingLabel={t("checking")} />
            </div>
            <p className={s.fine}>{t("auto")}</p>
          </div>
        </section>
      ) : null}

      {status === "paid" && product ? (
        <div className={s.actions}>
          <a href={`/api/download/${product.slug}`} className={s.btn}>{t("download")}</a>
          <Link href="/library" className={s.btnSecondary}>{t("library")}</Link>
        </div>
      ) : null}

      {status !== "pending" && status !== "paid" ? (
        <>
          <p className={s.sub}>{t(`body.${status === "failed" || status === "refunded" ? status : "expired"}`)}</p>
          {product ? (
            <div className={s.actions}>
              <Link href={`/products/${product.slug}`} className={s.btn}>{t("retry")}</Link>
            </div>
          ) : null}
        </>
      ) : null}

      <p className={s.fine}>{t("ref", { ref: order.externalRef })}</p>
    </div>
  );
}

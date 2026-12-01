import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { currentSession } from "@/lib/auth/current";
import { listLibrary } from "@/lib/orders/store";
import s from "@/components/site/site.module.css";
import st from "@/components/site/store.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false } };

export default async function LibraryPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await currentSession();
  if (!session) redirect(`/api/auth/login?next=${encodeURIComponent(`/${locale}/library`)}`);
  const t = await getTranslations("library");
  const items = process.env.DATABASE_URL ? await listLibrary(session.sub, locale) : [];

  return (
    <div className={`${s.narrow} ${st.sellerPage}`}>
      <header className={s.pageHead}>
        <h1 className={s.h2}>{t("title")}</h1>
      </header>
      {items.length === 0 ? (
        <>
          <p className={s.sub}>{t("empty")}</p>
          <div className={s.actions}><Link href="/" className={s.btn}>{t("browse")}</Link></div>
        </>
      ) : (
        <ul className={st.ownList}>
          {items.map((item) => (
            <li key={item.productId}>
              <span className={st.ownName}>{item.published ? <Link href={`/products/${item.slug}`}>{item.name}</Link> : <span>{item.name}</span>}</span>
              <span />
              <a href={`/api/download/${item.slug}`} className={`${s.btnSecondary} ${s.btnSmall}`}>{t("download")}</a>
            </li>
          ))}
        </ul>
      )}
      <form method="post" action="/api/auth/logout" className={s.fine}>
        {session.name} · <button type="submit" className={st.linkButton}>{t("logout")}</button>
      </form>
    </div>
  );
}

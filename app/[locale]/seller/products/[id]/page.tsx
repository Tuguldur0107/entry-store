import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ProductForm } from "@/components/product-form";
import { Link } from "@/i18n/navigation";
import { productFormLabels } from "@/lib/products/form-labels";
import { loadSellerProductForEdit } from "@/lib/products/store";
import { currentApprovedSeller } from "@/lib/seller/current";
import s from "@/components/site/site.module.css";
import st from "@/components/site/store.module.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const p = await getTranslations({ locale, namespace: "sellerProducts" });
  return { title: p("editTitle"), robots: { index: false } };
}

/** Seller өөрийн бүтээгдэхүүнийг засна — бусдынх 404. */
export default async function EditProductPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const me = await currentApprovedSeller();
  if (!me) redirect(`/${locale}/seller`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const product = await loadSellerProductForEdit(me.seller.id, id);
  if (!product) notFound();
  const p = await getTranslations("sellerProducts");

  return (
    <div className={`${s.narrow} ${st.sellerPage}`}>
      <header className={s.pageHead}>
        <h1 className={s.h2}>{p("editTitle")}</h1>
        <p className={s.sub}>{p("editLead")}</p>
      </header>
      <section className={st.block}>
        <ProductForm labels={await productFormLabels()} initial={product} />
      </section>
      <p className={s.fine}>
        <Link href="/seller">{p("back")}</Link>
      </p>
    </div>
  );
}

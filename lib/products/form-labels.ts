// ProductForm-ийн шошго — шинэ ба засах хуудас НЭГ эхээс (давхардуулахгүй).
import { getTranslations } from "next-intl/server";
import type { ProductFormLabels } from "@/components/product-form";

export async function productFormLabels(): Promise<ProductFormLabels> {
  const t = await getTranslations("seller");
  const p = await getTranslations("sellerProducts");
  return {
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
    fileKeep: p("form.fileKeep"),
    save: p("form.save"),
    saved: p("form.saved"),
    errors: {
      required: t("errors.required"),
      invalid: t("errors.invalid"),
      tooLong: t("errors.tooLong"),
      tooLarge: p("errors.tooLarge"),
      fileType: p("errors.fileType"),
      seller: p("errors.seller"),
      server: t("errors.server"),
    },
  };
}

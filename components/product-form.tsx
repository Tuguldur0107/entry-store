"use client";

// Бүтээгдэхүүн оруулах форм — multipart-аар /api/seller/products руу. Шалгалт серверт (lib/products/validate.ts).
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import s from "./site/site.module.css";
import st from "./site/store.module.css";

type Errors = Partial<Record<"name" | "summary" | "description" | "priceMnt" | "file", string>>;

export interface ProductFormLabels {
  name: string;
  summary: string;
  description: string;
  price: string;
  priceHint: string;
  file: string;
  fileHint: string;
  hasCode: string;
  otherLanguages: string;
  submit: string;
  sending: string;
  done: string;
  errors: Record<"required" | "invalid" | "tooLong" | "tooLarge" | "fileType" | "seller" | "server", string>;
}

const OTHER = [
  ["en", "English"],
  ["ru", "Русский"],
  ["zh", "中文"],
] as const;

export function ProductForm({ labels }: { labels: ProductFormLabels }) {
  const router = useRouter();
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setErrors({});
    setFailed(null);
    setDone(false);
    try {
      const res = await fetch("/api/seller/products", { method: "POST", body: new FormData(form) });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; errors?: Errors; failed?: string };
      if (data.ok) {
        form.reset();
        setDone(true);
        router.refresh();
      } else if (data.errors) setErrors(data.errors);
      else setFailed(data.failed === "seller" ? "seller" : "server");
    } catch {
      setFailed("server");
    } finally {
      setPending(false);
    }
  }

  const err = (field: keyof Errors) => {
    const code = errors[field] as keyof ProductFormLabels["errors"] | undefined;
    return code ? <span className={st.fieldError} role="alert">{labels.errors[code] ?? labels.errors.invalid}</span> : null;
  };

  return (
    <form onSubmit={submit} className={s.form} noValidate>
      <div className={s.formGrid}>
        <label className={`${s.field} ${s.formWide}`}>
          {labels.name}
          <input className={s.fieldInput} name="name_mn" maxLength={80} required />
          {err("name")}
        </label>
        <label className={`${s.field} ${s.formWide}`}>
          {labels.summary}
          <input className={s.fieldInput} name="summary_mn" maxLength={200} required />
          {err("summary")}
        </label>
        <label className={`${s.field} ${s.formWide}`}>
          {labels.description}
          <textarea className={s.fieldInput} name="description_mn" maxLength={4000} rows={6} required />
          {err("description")}
        </label>
        <label className={s.field}>
          {labels.price}
          <input className={s.fieldInput} name="priceMnt" inputMode="numeric" required />
          <span className={st.fieldHint}>{labels.priceHint}</span>
          {err("priceMnt")}
        </label>
        <label className={s.field}>
          {labels.file}
          <input className={`${s.fieldInput} ${st.fileInput}`} name="file" type="file" accept=".zip,.skill,.md,.txt,.pdf,.json" required />
          <span className={st.fieldHint}>{labels.fileHint}</span>
          {err("file")}
        </label>
      </div>

      <label className={s.formCheck}>
        <input type="checkbox" name="hasCode" />
        <span>{labels.hasCode}</span>
      </label>

      <details className={st.moreLanguages}>
        <summary>{labels.otherLanguages}</summary>
        {OTHER.map(([code, title]) => (
          <fieldset key={code} className={st.languageSet}>
            <legend>{title}</legend>
            <input className={s.fieldInput} name={`name_${code}`} maxLength={80} placeholder={labels.name} aria-label={`${labels.name} (${title})`} />
            <input className={s.fieldInput} name={`summary_${code}`} maxLength={200} placeholder={labels.summary} aria-label={`${labels.summary} (${title})`} />
            <textarea className={s.fieldInput} name={`description_${code}`} maxLength={4000} rows={3} placeholder={labels.description} aria-label={`${labels.description} (${title})`} />
          </fieldset>
        ))}
      </details>

      {failed && <p className={st.fieldError} role="alert">{labels.errors[failed as "seller" | "server"]}</p>}
      {done && <p className={`${s.formStatus} ${s.formStatusOk}`} role="status">{labels.done}</p>}
      <div>
        <button type="submit" className={s.btn} disabled={pending}>
          {pending ? labels.sending : labels.submit}
        </button>
      </div>
    </form>
  );
}

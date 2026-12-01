"use client";

// Seller болох хүсэлтийн форм — шалгалт серверт (lib/seller/validate.ts), энд зөвхөн харуулна.
import { useActionState, useState } from "react";
import { applySeller, type ApplyState } from "@/lib/actions/seller";
import type { ApplicationField } from "@/lib/seller/validate";
import s from "./site/site.module.css";
import st from "./site/store.module.css";

export interface SellerFormLabels {
  kind: string;
  company: string;
  individual: string;
  displayName: string;
  displayNameHint: string;
  legalNameCompany: string;
  legalNameIndividual: string;
  registerNo: string;
  vatPayer: string;
  contactEmail: string;
  contactPhone: string;
  note: string;
  noteHint: string;
  submit: string;
  sending: string;
  errors: { required: string; invalid: string; tooLong: string; login: string; server: string };
}

export function SellerForm({ labels, defaultEmail }: { labels: SellerFormLabels; defaultEmail: string }) {
  const [state, action, pending] = useActionState<ApplyState, FormData>(applySeller, {});
  const [kind, setKind] = useState<"company" | "individual">("company");
  const v = (name: string, fallback = "") => state.values?.[name] ?? fallback;
  const error = (field: ApplicationField) => {
    const code = state.errors?.[field];
    return code ? <span className={st.fieldError} role="alert">{labels.errors[code]}</span> : null;
  };

  return (
    <form action={action} className={s.form} noValidate>
      <fieldset className={st.kindSet}>
        <legend>{labels.kind}</legend>
        {(["company", "individual"] as const).map((k) => (
          <label key={k} className={st.kindOption}>
            <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} />
            {labels[k]}
          </label>
        ))}
      </fieldset>

      <div className={s.formGrid}>
        <label className={`${s.field} ${s.formWide}`}>
          {labels.displayName}
          <input className={s.fieldInput} name="displayName" defaultValue={v("displayName")} maxLength={60} required autoComplete="organization" />
          <span className={st.fieldHint}>{labels.displayNameHint}</span>
          {error("displayName")}
        </label>
        <label className={`${s.field} ${kind === "company" ? "" : s.formWide}`}>
          {kind === "company" ? labels.legalNameCompany : labels.legalNameIndividual}
          <input className={s.fieldInput} name="legalName" defaultValue={v("legalName")} maxLength={120} required />
          {error("legalName")}
        </label>
        {kind === "company" && (
          <label className={s.field}>
            {labels.registerNo}
            <input className={s.fieldInput} name="registerNo" defaultValue={v("registerNo")} inputMode="numeric" maxLength={7} required />
            {error("registerNo")}
          </label>
        )}
        <label className={s.field}>
          {labels.contactEmail}
          <input className={s.fieldInput} name="contactEmail" type="email" defaultValue={v("contactEmail", defaultEmail)} required autoComplete="email" />
          {error("contactEmail")}
        </label>
        <label className={s.field}>
          {labels.contactPhone}
          <input className={s.fieldInput} name="contactPhone" defaultValue={v("contactPhone")} type="tel" inputMode="tel" autoComplete="tel" />
          {error("contactPhone")}
        </label>
        <label className={`${s.field} ${s.formWide}`}>
          {labels.note}
          <textarea className={s.fieldInput} name="applicationNote" defaultValue={v("applicationNote")} maxLength={1000} required />
          <span className={st.fieldHint}>{labels.noteHint}</span>
          {error("applicationNote")}
        </label>
      </div>

      <label className={s.formCheck}>
        <input type="checkbox" name="isVatPayer" defaultChecked={v("isVatPayer") === "on"} />
        <span>{labels.vatPayer}</span>
      </label>

      {state.failed && <p className={st.fieldError} role="alert">{labels.errors[state.failed]}</p>}
      <div>
        <button type="submit" className={s.btn} disabled={pending}>
          {pending ? labels.sending : labels.submit}
        </button>
      </div>
    </form>
  );
}

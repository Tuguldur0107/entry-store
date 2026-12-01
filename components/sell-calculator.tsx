"use client";

// Орлогын тооцоолуур — хуваарийг ЗӨВХӨН lib/money/split.ts бодно (сервертэй НЭГ томьёо).
import { useState } from "react";
import { splitSale } from "@/lib/money/split";
import site from "./site/site.module.css";
import s from "./site/store.module.css";

export interface CalculatorLabels {
  title: string;
  price: string;
  vatPayer: string;
  vat: string;
  commission: string;
  payout: string;
  note: string;
}

const MAX_DIGITS = 12;
const fmt = (v: bigint) => `${v.toLocaleString("en-US")}₮`;

export function SellCalculator({ labels, vatRateBp, commissionRateBp }: { labels: CalculatorLabels; vatRateBp: number; commissionRateBp: number }) {
  const [price, setPrice] = useState("100000");
  const [vatPayer, setVatPayer] = useState(false);
  const r = splitSale({
    grossMnt: BigInt(price || "0"),
    vatRateBp,
    commissionRateBp,
    entryIsVatPayer: true,
    sellerIsVatPayer: vatPayer,
  });

  return (
    <div className={s.calc}>
      <label className={s.calcField}>
        {labels.price}
        <input
          className={s.calcInput}
          inputMode="numeric"
          value={price ? Number(price).toLocaleString("en-US") : ""}
          onChange={(e) => setPrice(e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, MAX_DIGITS))}
        />
      </label>
      <label className={s.calcCheck}>
        <input type="checkbox" checked={vatPayer} onChange={(e) => setVatPayer(e.target.checked)} />
        {labels.vatPayer}
      </label>
      <dl className={s.calcRows} aria-live="polite">
        <div>
          <dt>{labels.vat}</dt>
          <dd>−{fmt(r.vatMnt - r.sellerVatMnt)}</dd>
        </div>
        <div>
          <dt>{labels.commission}</dt>
          <dd>−{fmt(r.commissionMnt)}</dd>
        </div>
        <div className={s.calcTotal}>
          <dt>{labels.payout}</dt>
          <dd>{fmt(r.sellerPayoutMnt)}</dd>
        </div>
      </dl>
      <p className={site.fine}>{labels.note}</p>
    </div>
  );
}

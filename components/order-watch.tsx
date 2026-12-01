"use client";

// Төлбөр хүлээж буй захиалгыг сервераас асууна (сервер гарц руу 10 сек-д нэгээс олонгүй хандана). Төлөгдмөгц хуудсыг шинэчилнэ.
import { useEffect, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import s from "./site/site.module.css";

const POLL_MS = 5_000;

export function OrderWatch({ orderId, checkLabel, checkingLabel }: { orderId: string; checkLabel: string; checkingLabel: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function check(manual: boolean) {
    if (manual) setBusy(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/check`, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { status?: string };
      if (data.status && data.status !== "pending") router.refresh();
    } catch {
      // сүлжээний алдаа — дараагийн асуулгаар
    } finally {
      if (manual) setBusy(false);
    }
  }

  useEffect(() => {
    const timer = setInterval(() => void check(false), POLL_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  return (
    <button type="button" className={s.btnSecondary} onClick={() => void check(true)} disabled={busy}>
      {busy ? checkingLabel : checkLabel}
    </button>
  );
}

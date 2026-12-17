// Payout-ийн бодлого — ЦЭВЭР логик.
import assert from "node:assert/strict";
import test from "node:test";
import { INDIVIDUAL_HOLD_REASON, markPaidBlocker, parseBankRef, parseEbarimtNo, parseTin, PAYOUT_POLICY, PAYOUT_TRANSITIONS, periodBounds, planPayouts, previousPeriod, type PayableItem } from "../lib/payouts/plan.ts";

const NOW = new Date("2026-12-10T04:00:00Z");
const item = (patch: Partial<PayableItem>): PayableItem => ({
  itemId: "i",
  sellerId: "s1",
  sellerKind: "company",
  payoutMnt: 20_000n,
  netMnt: 20_000n,
  vatMnt: 0n,
  sellerVatPayer: false,
  paidAt: new Date("2026-11-15T04:00:00Z"),
  ...patch,
});

test("үе — Улаанбаатарын цагаар (UTC+8)", () => {
  const b = periodBounds("2026-11");
  assert.equal(b.start.toISOString(), "2026-10-31T16:00:00.000Z");
  assert.equal(b.end.toISOString(), "2026-11-30T16:00:00.000Z");
  assert.equal(b.from, "2026-11-01");
  assert.equal(b.to, "2026-11-30");
  assert.throws(() => periodBounds("2026-13"));
  assert.equal(previousPeriod(new Date("2026-11-30T17:00:00Z")), "2026-11", "УБ-аар 12-р сарын 1 → өмнөх сар 11");
  assert.equal(previousPeriod(new Date("2026-01-05T00:00:00Z")), "2025-12");
});

test("seller-ээр нэгтгэнэ; үеийн дараах, хүлээлт дуусаагүй, Entry-ийн мөр орохгүй", () => {
  const plan = planPayouts({
    period: "2026-11",
    now: new Date("2026-12-05T04:00:00Z"),
    items: [
      item({ itemId: "a" }),
      item({ itemId: "b", payoutMnt: 5_000n }),
      item({ itemId: "c", paidAt: new Date("2026-11-30T16:30:00Z") }), // УБ-аар 12-р сар
      item({ itemId: "d", sellerKind: "entry" }),
      item({ itemId: "e", sellerId: "s2", paidAt: new Date("2026-11-30T15:00:00Z") }),
    ],
  });
  assert.deepEqual(plan.payouts.map((p) => [p.sellerId, p.itemIds, p.amountMnt, p.status]), [["s1", ["a", "b"], 25_000n, "draft"]]);
  assert.equal(plan.notYetDue, 1, "11/30-нд төлсөн мөр 7 хоног хүлээнэ");
});

test("хүлээлт — яг holdDays хоногийн дараа орно", () => {
  const paidAt = new Date(NOW.getTime() - PAYOUT_POLICY.holdDays * 86_400_000);
  assert.equal(planPayouts({ period: "2026-12", now: NOW, items: [item({ paidAt })] }).payouts.length, 1);
  const later = new Date(paidAt.getTime() + 1);
  assert.equal(planPayouts({ period: "2026-12", now: NOW, items: [item({ paidAt: later })] }).notYetDue, 1);
});

test("доод дүн — хүрээгүй бол дараагийн үе рүү, олгохгүй", () => {
  const plan = planPayouts({ period: "2026-11", now: NOW, items: [item({ payoutMnt: 9_999n })] });
  assert.equal(plan.payouts.length, 0);
  assert.deepEqual(plan.carried, [{ sellerId: "s1", amountMnt: 9_999n, itemCount: 1 }]);
  assert.equal(planPayouts({ period: "2026-11", now: NOW, items: [item({ payoutMnt: 10_000n })] }).payouts.length, 1);
});

test("хувь хүн — дүн хасахгүй, ХХОАТ шийдэгдэх хүртэл held", () => {
  const [p] = planPayouts({ period: "2026-11", now: NOW, items: [item({ sellerKind: "individual" })] }).payouts;
  assert.equal(p.status, "held");
  assert.equal(p.amountMnt, 20_000n, "суутгал зохиохгүй");
  assert.equal(p.holdReason, INDIVIDUAL_HOLD_REASON);
});

test("шилжилт ба банкны лавлах", () => {
  assert.deepEqual([...PAYOUT_TRANSITIONS.mark_paid.from], ["draft"]);
  assert.deepEqual([...PAYOUT_TRANSITIONS.cancel.from], ["draft", "held"]);
  assert.equal(parseBankRef(" TXN-123 "), "TXN-123");
  assert.equal(parseBankRef("ab"), null);
  assert.equal(parseBankRef("a\nb c"), null);
});

test("НӨАТ төлөгч seller — нэхэмжлэх шаардана, цэвэр + НӨАТ нийлбэр", () => {
  const { payouts } = planPayouts({
    period: "2026-11",
    now: NOW,
    items: [
      item({ itemId: "a", sellerVatPayer: true, netMnt: 10_000n, vatMnt: 1_000n, payoutMnt: 11_000n }),
      item({ itemId: "b", sellerVatPayer: true, netMnt: 20_000n, vatMnt: 2_000n, payoutMnt: 22_000n }),
    ],
  });
  assert.equal(payouts.length, 1);
  assert.equal(payouts[0].amountMnt, 33_000n);
  assert.equal(payouts[0].netMnt, 30_000n);
  assert.equal(payouts[0].vatMnt, 3_000n);
  assert.equal(payouts[0].requiresInvoice, true);
});

test("НӨАТ төлөгч бус seller — нэхэмжлэх шаардахгүй", () => {
  const [p] = planPayouts({ period: "2026-11", now: NOW, items: [item({})] }).payouts;
  assert.equal(p.requiresInvoice, false);
});

test("нэхэмжлэхгүй бол шилжүүлэхгүй", () => {
  assert.equal(markPaidBlocker({ requiresInvoice: true, sellerEbarimtNo: null }), "invoice_required");
  assert.equal(markPaidBlocker({ requiresInvoice: true, sellerEbarimtNo: "1".repeat(33) }), null);
  assert.equal(markPaidBlocker({ requiresInvoice: false, sellerEbarimtNo: null }), null);
});

test("ДДТД — 33 оронтой, зай/зураас арилна", () => {
  const n = "123456789012345678901234567890123";
  assert.equal(parseEbarimtNo(n), n);
  assert.equal(parseEbarimtNo("1234 5678-9012345678901234567890123"), n);
  assert.equal(parseEbarimtNo("123"), null);
  assert.equal(parseEbarimtNo("12345678901234567890123456789012a"), null);
  assert.equal(parseEbarimtNo(null), null);
});

test("ТТД — 7–14 оронтой тоо", () => {
  assert.equal(parseTin(" 6543210 "), "6543210");
  assert.equal(parseTin("12AB"), null);
  assert.equal(parseTin(""), null);
});

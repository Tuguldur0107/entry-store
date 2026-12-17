// Буцаалтын бодлого — ЦЭВЭР логик (product owner 2026-12-17).
import assert from "node:assert/strict";
import test from "node:test";
import { isRefundAction, payoutEffectFor, REFUND_POLICY, REFUND_TRANSITIONS, refundDeadline, refundRequestBlocker, validateRefundRequest } from "../lib/refunds/policy.ts";
import { planPayouts, type PayableItem } from "../lib/payouts/plan.ts";

const PAID = new Date("2026-12-01T04:00:00Z");
const day = (n: number) => new Date(PAID.getTime() + n * 86_400_000);

test("хугацаа — төлбөрөөс хойш 7 хоног", () => {
  assert.equal(REFUND_POLICY.windowDays, 7);
  assert.equal(refundDeadline(PAID).toISOString(), "2026-12-08T04:00:00.000Z");
  assert.equal(refundRequestBlocker({ orderStatus: "paid", paidAt: PAID, hasRefund: false, now: day(7) }), null);
  assert.equal(refundRequestBlocker({ orderStatus: "paid", paidAt: PAID, hasRefund: false, now: new Date(day(7).getTime() + 1) }), "window_closed");
});

test("хүсэлт — төлөгдсөн, давхаргүй захиалгад л", () => {
  assert.equal(refundRequestBlocker({ orderStatus: "pending", paidAt: null, hasRefund: false, now: day(1) }), "not_paid");
  assert.equal(refundRequestBlocker({ orderStatus: "refunded", paidAt: PAID, hasRefund: false, now: day(1) }), "not_paid");
  assert.equal(refundRequestBlocker({ orderStatus: "paid", paidAt: PAID, hasRefund: true, now: day(1) }), "exists");
});

test("форм — шалтгаан, данс, эзэмшигч заавал", () => {
  const ok = validateRefundRequest({ reason: "  Файл ажиллахгүй байна  ", bank: "Хаан банк", account: "5000 1234-56", holder: "Бат  Болд" });
  assert.deepEqual(ok, { reason: "Файл ажиллахгүй байна", bankName: "Хаан банк", accountNo: "5000123456", accountHolder: "Бат Болд" });
  assert.equal(validateRefundRequest({ reason: "богино", bank: "Хаан банк", account: "5000123456", holder: "Бат" }), null);
  assert.equal(validateRefundRequest({ reason: "Файл ажиллахгүй байна", bank: "Хаан банк", account: "12", holder: "Бат" }), null);
  assert.equal(validateRefundRequest({ reason: "Файл ажиллахгүй байна", bank: "Хаан банк", account: "5000123456", holder: "" }), null);
});

test("шилжилт — батлах/татгалзах хүсэлтээс, буцаасныг батлагдсанаас", () => {
  assert.deepEqual(REFUND_TRANSITIONS.approve.from, ["requested"]);
  assert.deepEqual(REFUND_TRANSITIONS.reject.from, ["requested"]);
  assert.deepEqual(REFUND_TRANSITIONS.mark_refunded.from, ["approved"]);
  assert.ok(isRefundAction("approve") && !isRefundAction("delete"));
});

test("seller-ийн тооцоонд нөлөө — шилжүүлээгүй бол хасах, шилжүүлсэн бол суутгах", () => {
  assert.equal(payoutEffectFor(null), "none");
  assert.equal(payoutEffectFor("cancelled"), "none");
  assert.equal(payoutEffectFor("held"), "detach");
  assert.equal(payoutEffectFor("draft"), "detach");
  assert.equal(payoutEffectFor("paid"), "clawback");
});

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
const deduction = (patch: Partial<{ id: string; sellerId: string; amountMnt: bigint; netMnt: bigint; vatMnt: bigint }>) => ({
  id: "d1",
  sellerId: "s1",
  amountMnt: 5_000n,
  netMnt: 5_000n,
  vatMnt: 0n,
  ...patch,
});

test("суутгал — дараагийн тооцооноос бүтнээр хасагдана", () => {
  const [p] = planPayouts({ period: "2026-11", now: NOW, items: [item({})], deductions: [deduction({})] }).payouts;
  assert.equal(p.amountMnt, 15_000n);
  assert.equal(p.deductedMnt, 5_000n);
  assert.deepEqual(p.deductionIds, ["d1"]);
});

test("суутгал — үлдэгдэл доод дүнгээс бага бол бүгд дараагийн үе рүү", () => {
  const plan = planPayouts({ period: "2026-11", now: NOW, items: [item({})], deductions: [deduction({ amountMnt: 15_000n, netMnt: 15_000n })] });
  assert.equal(plan.payouts.length, 0);
  assert.equal(plan.carried[0].amountMnt, 5_000n);
});

test("суутгал — өөр seller-ийнх хамаарахгүй; мөргүй seller-т тооцоо үүсэхгүй", () => {
  const plan = planPayouts({ period: "2026-11", now: NOW, items: [item({})], deductions: [deduction({ sellerId: "s2" })] });
  assert.equal(plan.payouts.length, 1);
  assert.equal(plan.payouts[0].amountMnt, 20_000n);
  assert.deepEqual(plan.payouts[0].deductionIds, []);
});

test("суутгал — НӨАТ төлөгчийн задаргаа ч хасагдана", () => {
  const [p] = planPayouts({
    period: "2026-11",
    now: NOW,
    items: [item({ sellerVatPayer: true, payoutMnt: 22_000n, netMnt: 20_000n, vatMnt: 2_000n })],
    deductions: [deduction({ amountMnt: 11_000n, netMnt: 10_000n, vatMnt: 1_000n })],
  }).payouts;
  assert.equal(p.amountMnt, 11_000n);
  assert.equal(p.netMnt, 10_000n);
  assert.equal(p.vatMnt, 1_000n);
  assert.equal(p.requiresInvoice, true);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { acceptsPayment, amountMatches, checkAllowed, decidePayment, isOpen } from "../lib/orders/math.ts";
import { parseWebhookPayload, verifyWebhookSignature } from "../lib/qpay/webhook.ts";
import { fileExtension, MAX_FILE_BYTES, safeFileName, validateFile, validateProduct } from "../lib/products/validate.ts";

test("төлбөр: зөв дүн → paid; давтан мэдэгдэл → noop", () => {
  assert.deepEqual(decidePayment({ status: "pending", totalMnt: 50_000n }, 50_000), { kind: "paid" });
  assert.deepEqual(decidePayment({ status: "paid", totalMnt: 50_000n }, 50_000), { kind: "noop" });
});

test("төлбөр: мөнгө алдагдахгүй — хугацаа дууссан / цуцалсан захиалгад ирсэн төлбөр ч paid", () => {
  for (const status of ["expired", "cancelled"]) assert.deepEqual(decidePayment({ status, totalMnt: 1_000n }, 1_000), { kind: "paid" });
});

test("төлбөр: дүн зөрвөл эрх олгохгүй; дүнгүй мэдэгдлийг ТААХГҮЙ", () => {
  assert.equal(decidePayment({ status: "pending", totalMnt: 50_000n }, 49_000).kind, "mismatch");
  assert.equal(decidePayment({ status: "pending", totalMnt: 50_000n }, null).kind, "mismatch");
  assert.equal(decidePayment({ status: "refunded", totalMnt: 50_000n }, 50_000).kind, "rejected");
  assert.equal(decidePayment({ status: "failed", totalMnt: 50_000n }, 50_000).kind, "rejected");
});

test("дүн, төлөв, шалгалтын давтамж", () => {
  assert.equal(amountMatches(1_000n, 1_000.4), true);
  assert.equal(amountMatches(1_000n, 999), false);
  assert.equal(amountMatches(1_000n, NaN), false);
  assert.equal(acceptsPayment("pending"), true);
  assert.equal(acceptsPayment("paid"), false);
  const now = new Date("2026-12-01T00:00:00Z");
  assert.equal(isOpen({ status: "pending", expiresAt: new Date(now.getTime() + 1) }, now), true);
  assert.equal(isOpen({ status: "pending", expiresAt: now }, now), false);
  assert.equal(isOpen({ status: "pending", expiresAt: null }, now), false);
  assert.equal(checkAllowed(null, now), true);
  assert.equal(checkAllowed(new Date(now.getTime() - 9_000), now), false);
  assert.equal(checkAllowed(new Date(now.getTime() - 10_000), now), true);
});

test("webhook: гарын үсэг түүхий body дээр, timing-safe", () => {
  const secret = "whsec";
  const body = JSON.stringify({ event: "payment.paid", invoice_id: "inv1", amount: 5000 });
  const sig = createHmac("sha256", secret).update(body).digest("hex");
  assert.equal(verifyWebhookSignature(body, sig, secret), true);
  assert.equal(verifyWebhookSignature(body, sig.toUpperCase(), secret), true);
  assert.equal(verifyWebhookSignature(body + " ", sig, secret), false);
  assert.equal(verifyWebhookSignature(body, sig, "other"), false);
  assert.equal(verifyWebhookSignature(body, null, secret), false);
  assert.equal(verifyWebhookSignature(body, sig, ""), false);
});

test("webhook payload: зөвхөн payment.paid, invoice_id заавал", () => {
  assert.deepEqual(parseWebhookPayload({ event: "payment.paid", invoice_id: " inv1 ", amount: "5000", payment_id: "p1", paid_at: "2026-12-01T00:00:00Z" }), { invoiceId: "inv1", amount: 5000, paymentId: "p1", paidAt: "2026-12-01T00:00:00Z" });
  assert.equal(parseWebhookPayload({ event: "payment.refunded", invoice_id: "x" }), null);
  assert.equal(parseWebhookPayload({ event: "payment.paid" }), null);
  assert.equal(parseWebhookPayload({ event: "payment.paid", invoice_id: "x" })?.amount, null);
  assert.equal(parseWebhookPayload(null), null);
});

const valid = { name_mn: "НӨАТ-ын тайлангийн skill", summary_mn: "НӨАТ-ын тайланг шалгах Claude skill.", description_mn: "Сар бүрийн НӨАТ-ын тайланг бэлтгэх, шалгах алхмуудыг агуулна.", priceMnt: "50,000" };
const file = { name: "vat-skill.zip", size: 1024 };

test("бүтээгдэхүүн: зөв өгөгдөл; бусад хэл гурван талбар бүрэн бол л", () => {
  const r = validateProduct({ ...valid, name_en: "VAT skill", summary_en: "Checks VAT returns", description_en: "Steps to prepare and check monthly VAT returns.", name_ru: "Только название", hasCode: "on" }, file);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.value.priceMnt, 50_000n);
  assert.equal(r.value.hasCode, true);
  assert.deepEqual(Object.keys(r.value.texts), ["mn", "en"]);
});

test("бүтээгдэхүүн: алдаа кодоор; үнэ 0₮ / хэт их / тоо биш бол татгалзана", () => {
  assert.deepEqual(validateProduct({}, null), { ok: false, errors: { name: "required", summary: "required", description: "required", priceMnt: "required", file: "required" } });
  for (const priceMnt of ["0", "999", "50000001", "12.5", "abc", "-5"]) assert.deepEqual(validateProduct({ ...valid, priceMnt }, file), { ok: false, errors: { priceMnt: "invalid" } }, priceMnt);
});

test("файл: төрөл, хэмжээ, нэр", () => {
  assert.equal(validateFile({ name: "a.zip", size: MAX_FILE_BYTES }), null);
  assert.equal(validateFile({ name: "a.zip", size: MAX_FILE_BYTES + 1 }), "tooLarge");
  assert.equal(validateFile({ name: "a.exe", size: 10 }), "fileType");
  assert.equal(validateFile({ name: "noext", size: 10 }), "fileType");
  assert.equal(validateFile({ name: "a.zip", size: 0 }), "required");
  assert.equal(fileExtension("My Skill.ZIP"), "zip");
  assert.equal(safeFileName("../../etc/passwd"), "passwd");
  assert.equal(safeFileName('a"b<c>.zip'), "a_b_c_.zip");
  assert.equal(safeFileName("C:\\x\\тайлан.zip"), "тайлан.zip");
});

test("засвар — файл сонгоогүй бол хэвээр, сонгосон бол ижил шалгалт", () => {
  const fields = { name_mn: "НӨАТ skill", summary_mn: "Сарын НӨАТ-ын тайлан шалгах", description_mn: "НӨАТ-ын тайланг алхам алхмаар бэлтгэж шалгах заавар.", priceMnt: "15000" };
  assert.equal(validateProduct(fields, null, { fileRequired: false }).ok, true);
  assert.equal(validateProduct(fields, { name: "", size: 0 }, { fileRequired: false }).ok, true);
  const bad = validateProduct(fields, { name: "x.exe", size: 10 }, { fileRequired: false });
  assert.deepEqual(bad, { ok: false, errors: { file: "fileType" } });
  assert.deepEqual(validateProduct(fields, null), { ok: false, errors: { file: "required" } }, "шинэд файл заавал");
});

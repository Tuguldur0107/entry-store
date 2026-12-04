import { test } from "node:test";
import assert from "node:assert/strict";
import { openJson, openSession, safeNextPath, sealJson } from "../lib/auth/session.ts";
import { openStoreIdentity, sealStoreIdentity, STORE_SSO_VERSION } from "../lib/auth/sso-token.ts";
import { platformAuthorized } from "../lib/platform-auth.ts";
import { isSellerAction, SELLER_TRANSITIONS, validateApplication, validatePayoutAccount } from "../lib/seller/validate.ts";

const SECRET = "k".repeat(40);

test("сесс: битүүмжилж нээнэ; хугацаа дууссан / өөрчилсөн / өөр нууц → null", () => {
  const session = { sub: "u1", name: "Бат", email: "b@example.com", orgId: "o1", orgName: "ХХК", role: "admin", exp: 2000 };
  const token = sealJson(session, SECRET);
  assert.deepEqual(openSession(token, SECRET, 1999), session);
  assert.equal(openSession(token, SECRET, 2001), null);
  assert.equal(openSession(token, "x".repeat(40), 1999), null);
  assert.equal(openSession(token.slice(0, -2) + "AA", SECRET, 1999), null);
  assert.equal(openSession(undefined, SECRET, 1999), null);
  assert.equal(openJson("abc", SECRET), null);
});

test("SSO мэдэгдлийн нууцаар сесс нээгдэхгүй (түлхүүр тусдаа)", () => {
  const state = "a".repeat(43);
  const token = sealStoreIdentity(
    { v: STORE_SSO_VERSION, sub: "u1", name: "n", email: "e", orgId: "o", orgName: "on", role: "admin", state, iat: 1, exp: 100 },
    SECRET
  );
  assert.equal(openStoreIdentity(token, SECRET, { state, nowSeconds: 50 }).ok, true);
  assert.equal(openSession(token, SECRET, 50), null);
});

test("next зам — зөвхөн дотоод", () => {
  assert.equal(safeNextPath("/mn/seller", "/"), "/mn/seller");
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil", "/api/auth/logout", "", null]) assert.equal(safeNextPath(bad, "/"), "/");
});

test("platform API: зөв Bearer л; түлхүүр тохируулаагүй бол хаалттай", () => {
  const req = (auth?: string) => new Request("https://x/api", { headers: auth ? { authorization: auth } : {} });
  assert.equal(platformAuthorized(req(`Bearer ${SECRET}`), SECRET), true);
  assert.equal(platformAuthorized(req(`Bearer ${SECRET}x`), SECRET), false);
  assert.equal(platformAuthorized(req(), SECRET), false);
  assert.equal(platformAuthorized(req("Bearer "), ""), false);
});

const valid = { kind: "company", displayName: "Тооцоо Лаб", legalName: "Тооцоо Лаб ХХК", registerNo: "1234567", contactEmail: "A@Example.com", contactPhone: "9911 2233", applicationNote: "НӨАТ-ын тайлангийн skill зарна.", isVatPayer: "on" };

test("хүсэлт: зөв өгөгдөл цэвэрлэгдэнэ", () => {
  const r = validateApplication(valid);
  assert.equal(r.ok, true);
  if (r.ok) assert.deepEqual(r.value, { kind: "company", displayName: "Тооцоо Лаб", legalName: "Тооцоо Лаб ХХК", registerNo: "1234567", isVatPayer: true, contactEmail: "a@example.com", contactPhone: "99112233", applicationNote: "НӨАТ-ын тайлангийн skill зарна." });
});

test("хүсэлт: хувь хүнээс РД авахгүй; НӨАТ анхдагч үгүй", () => {
  const r = validateApplication({ ...valid, kind: "individual", registerNo: "УБ99112233", isVatPayer: undefined, contactPhone: "" });
  assert.equal(r.ok, true);
  if (r.ok) assert.deepEqual([r.value.registerNo, r.value.isVatPayer, r.value.contactPhone], [null, false, null]);
});

test("хүсэлт: алдаанууд кодоор", () => {
  const r = validateApplication({ kind: "x", displayName: "a", legalName: "", registerNo: "12", contactEmail: "nope", contactPhone: "abc", applicationNote: "богино" });
  assert.deepEqual(r, { ok: false, errors: { kind: "required", displayName: "required", legalName: "required", contactEmail: "invalid", contactPhone: "invalid", applicationNote: "required" } });
  const c = validateApplication({ ...valid, registerNo: "12" });
  assert.deepEqual(c, { ok: false, errors: { registerNo: "invalid" } });
  const long = validateApplication({ ...valid, displayName: "я".repeat(61), applicationNote: "я".repeat(1001) });
  assert.deepEqual(long, { ok: false, errors: { displayName: "tooLong", applicationNote: "tooLong" } });
});

test("төлөв: зөвхөн бүртгэлтэй шилжилт", () => {
  assert.deepEqual(Object.keys(SELLER_TRANSITIONS), ["approve", "reject", "suspend", "reinstate"]);
  assert.deepEqual(SELLER_TRANSITIONS.reject, { from: ["pending"], to: "rejected" });
  assert.deepEqual([...SELLER_TRANSITIONS.approve.from], ["pending", "rejected"], "татгалзсаныг дахин авч үзэж батална");
  assert.equal(isSellerAction("approve"), true);
  assert.equal(isSellerAction("delete"), false);
});

test("шилжүүлэх данс — зай/зураас хасна, буруу бол null", () => {
  assert.deepEqual(validatePayoutAccount({ bank: " Хаан  банк ", account: "5000 123-456" }), { bank: "Хаан банк", account: "5000123456" });
  assert.deepEqual(validatePayoutAccount({ bank: "Голомт", account: "mn12 0015 00 1234567890" })?.account, "MN12001500123456789" + "0");
  assert.equal(validatePayoutAccount({ bank: "Х", account: "5000123456" }), null);
  assert.equal(validatePayoutAccount({ bank: "Хаан", account: "123" }), null);
  assert.equal(validatePayoutAccount({ bank: "Хаан", account: "5000.123456" }), null);
});

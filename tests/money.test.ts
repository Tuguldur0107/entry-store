import { test } from "node:test";
import assert from "node:assert/strict";
import { divHalfUp, entryNetPositionMnt, splitSale } from "../lib/money/split.ts";
import { rateAt, type RatePeriod } from "../lib/money/rates.ts";

const base = { vatRateBp: 1000, commissionRateBp: 500, entryIsVatPayer: true };

test("divHalfUp хагасыг дээш тоймлоно", () => {
  assert.equal(divHalfUp(5n, 2n), 3n);
  assert.equal(divHalfUp(4n, 2n), 2n);
  assert.equal(divHalfUp(1n, 3n), 0n);
});

test("НӨАТ төлөгч seller — 100,000₮ (docs §3-ийн жишээ)", () => {
  const r = splitSale({ ...base, grossMnt: 100_000n, sellerIsVatPayer: true });
  assert.equal(r.vatMnt, 9_091n);
  assert.equal(r.netMnt, 90_909n);
  assert.equal(r.commissionMnt, 4_545n);
  assert.equal(r.sellerNetMnt, 86_364n);
  assert.equal(r.sellerVatMnt, 8_636n);
  assert.equal(r.sellerPayoutMnt, 95_000n);
  assert.equal(entryNetPositionMnt(r), r.commissionMnt);
});

test("Хувь хүн seller — Entry НӨАТ-ын алдагдал хүлээхгүй", () => {
  const r = splitSale({ ...base, grossMnt: 100_000n, sellerIsVatPayer: false });
  assert.equal(r.sellerVatMnt, 0n);
  assert.equal(r.sellerPayoutMnt, 86_364n);
  assert.equal(entryNetPositionMnt(r), 4_545n);
});

test("Entry-ийн цэвэр байр суурь үргэлж = шимтгэл", () => {
  for (const gross of [0n, 1n, 99n, 29_000n, 59_000n, 1_234_567n, 999_999_999n]) {
    for (const sellerIsVatPayer of [true, false]) {
      for (const commissionRateBp of [0, 500, 2500, 10_000]) {
        const r = splitSale({ ...base, grossMnt: gross, sellerIsVatPayer, commissionRateBp });
        assert.equal(entryNetPositionMnt(r), r.commissionMnt, `${gross} ${sellerIsVatPayer} ${commissionRateBp}`);
        assert.equal(r.vatMnt + r.commissionMnt + r.sellerNetMnt, gross);
      }
    }
  }
});

test("Буруу оролтод шиднэ", () => {
  assert.throws(() => splitSale({ ...base, grossMnt: -1n, sellerIsVatPayer: true }));
  assert.throws(() => splitSale({ ...base, grossMnt: 1n, sellerIsVatPayer: true, commissionRateBp: 10_001 }));
  assert.throws(() => splitSale({ ...base, grossMnt: 1n, sellerIsVatPayer: true, vatRateBp: 1.5 }));
});

const periods: RatePeriod[] = [
  { kind: "commission", rateBp: 500, effectiveFrom: "2026-11-30", effectiveTo: "2027-06-30" },
  { kind: "commission", rateBp: 700, effectiveFrom: "2027-07-01", effectiveTo: null },
];

test("rateAt огноогоор үе сонгоно", () => {
  assert.equal(rateAt(periods, "commission", "2026-12-15"), 500);
  assert.equal(rateAt(periods, "commission", "2027-06-30"), 500);
  assert.equal(rateAt(periods, "commission", "2027-07-01"), 700);
});

test("rateAt хувь ЗОХИОХГҮЙ — үе байхгүй / давхцвал шиднэ", () => {
  assert.throws(() => rateAt(periods, "commission", "2026-11-29"), /RATE_MISSING/);
  assert.throws(() => rateAt(periods, "vat", "2026-12-15"), /RATE_MISSING/);
  const overlap: RatePeriod[] = [...periods, { kind: "commission", rateBp: 1, effectiveFrom: "2027-01-01", effectiveTo: null }];
  assert.throws(() => rateAt(overlap, "commission", "2027-02-01"), /RATE_OVERLAP/);
});

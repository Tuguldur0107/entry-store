import { test } from "node:test";
import assert from "node:assert/strict";
import { checkoutHref } from "../lib/catalog/checkout.ts";
import { SEED_PRODUCTS } from "../lib/catalog/seed-data.ts";

const ai = SEED_PRODUCTS.find((p) => p.slug === "ai-accountant")!;

test("AI нягтлан → core-ийн бүртгэл (plan=skills)", () => {
  assert.equal(checkoutHref(ai, "https://app.entry.mn/"), "https://app.entry.mn/register?plan=skills");
});

test("ENTRY_APP_URL-гүй / store checkout-гүй төрөлд null", () => {
  assert.equal(checkoutHref(ai, undefined), null);
  assert.equal(checkoutHref({ ...ai, kind: "skill_pack", entryPlanId: null }, "https://app.entry.mn"), null);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LOCALES } from "../lib/catalog/types.ts";
import { SEED_PRODUCTS } from "../lib/catalog/seed-data.ts";

function keys(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keys(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`]
  ).sort();
}

test("4 хэлний messages ИЖИЛ түлхүүртэй", () => {
  const load = (l: string) => JSON.parse(readFileSync(new URL(`../messages/${l}.json`, import.meta.url), "utf8"));
  const mn = keys(load("mn"));
  for (const l of LOCALES) assert.deepEqual(keys(load(l)), mn, l);
});

test("Бүтээгдэхүүн бүр монгол тайлбартай, slug давхцахгүй", () => {
  const slugs = new Set<string>();
  for (const p of SEED_PRODUCTS) {
    assert.ok(p.texts.mn.name && p.texts.mn.summary && p.texts.mn.description, p.slug);
    assert.ok(!slugs.has(p.slug), p.slug);
    slugs.add(p.slug);
  }
});

test("Бүтээгдэхүүний агуулга 4 хэлэнд ижил бүтэцтэй (includes / steps / faq-ийн тоо)", () => {
  for (const p of SEED_PRODUCTS) {
    const shape = (l: (typeof LOCALES)[number]) => {
      const c = p.texts[l]?.content;
      return [c?.includes?.length ?? 0, c?.steps?.length ?? 0, c?.faq?.length ?? 0];
    };
    for (const l of LOCALES) assert.deepEqual(shape(l), shape("mn"), `${p.slug} ${l}`);
  }
});

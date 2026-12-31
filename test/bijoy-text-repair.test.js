import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  analyzeText,
  bijoyToUnicode,
  repairBrokenUnicode,
  repairMixedText,
  unicodeToBijoy,
} from "../src/index.js";

test("plain words and sentences", () => {
  assert.equal(bijoyToUnicode("evsjv"), "বাংলা");
  assert.equal(bijoyToUnicode("Avwg evsjvq Mvb MvB"), "আমি বাংলায় গান গাই");
  assert.equal(bijoyToUnicode("XvKv"), "ঢাকা");
  assert.equal(bijoyToUnicode("weRq"), "বিজয়");
});

test("pre-kars move after their consonant", () => {
  assert.equal(bijoyToUnicode("wK"), "কি");
  assert.equal(bijoyToUnicode("evsjv‡`k"), "বাংলাদেশ");
  assert.equal(bijoyToUnicode("wm‡jU"), "সিলেট");
  // ে + া merges into ো, ে + ৗ into ৌ
  assert.equal(bijoyToUnicode("‡Kv"), "কো");
  assert.equal(bijoyToUnicode("‡KŠ"), "কৌ");
  assert.equal(bijoyToUnicode("‡mvbvi"), "সোনার");
  assert.equal(bijoyToUnicode("fv‡jvevwm"), "ভালোবাসি");
});

test("reph moves before its cluster", () => {
  assert.equal(bijoyToUnicode("Kg©"), "কর্ম");
  assert.equal(bijoyToUnicode("K‡g©"), "কর্মে");
  assert.equal(bijoyToUnicode("KxwZ©"), "কীর্তি");
  assert.equal(bijoyToUnicode("A_©"), "অর্থ");
});

test("conjuncts, half forms and phalas", () => {
  assert.equal(bijoyToUnicode("wk¶v"), "শিক্ষা");
  assert.equal(bijoyToUnicode("Ávb"), "জ্ঞান");
  assert.equal(bijoyToUnicode("¯^vaxbZv"), "স্বাধীনতা");
  assert.equal(bijoyToUnicode("Kw¤úDUvi"), "কম্পিউটার");
  assert.equal(bijoyToUnicode("PÆMÖvg"), "চট্টগ্রাম");
  assert.equal(bijoyToUnicode("Kywgjøv"), "কুমিল্লা");
  assert.equal(bijoyToUnicode("¯¿x"), "স্ত্রী");
});

test("digits convert by default and can be kept", () => {
  assert.equal(bijoyToUnicode("2026"), "২০২৬");
  assert.equal(bijoyToUnicode("2026", { digits: false }), "2026");
});

test("punctuation and spacing survive", () => {
  assert.equal(bijoyToUnicode("evsjv|"), "বাংলা।");
  assert.equal(bijoyToUnicode("Avwg, evsjv!"), "আমি, বাংলা!");
  assert.equal(bijoyToUnicode(""), "");
});

test("unicode to bijoy", () => {
  assert.equal(unicodeToBijoy("বাংলা"), "evsjv");
  assert.equal(unicodeToBijoy("আমি বাংলায় গান গাই"), "Avwg evsjvq Mvb MvB");
  assert.equal(unicodeToBijoy("বাংলাদেশ"), "evsjv‡`k");
  assert.equal(unicodeToBijoy("কর্মে"), "K‡g©");
  assert.equal(unicodeToBijoy("২০২৬"), "2026");
});

test("round trip keeps the text", () => {
  const samples = [
    "বাংলা", "বাংলাদেশ", "কর্ম", "কীর্তি", "শিক্ষা", "স্বাধীনতা",
    "সোনার বাংলা", "ভালোবাসি", "চট্টগ্রাম", "কুমিল্লা", "দুর্গা",
    "অর্থ", "স্ত্রী", "কম্পিউটার", "মূর্তি", "ক্ষমা", "বিজ্ঞান",
    "কৃষি", "হৃদয়", "সৃষ্টি", "আমি বাংলায় গান গাই",
  ];
  for (const sample of samples) {
    assert.equal(bijoyToUnicode(unicodeToBijoy(sample)), sample, sample);
  }
});

test("analyzeText labels each line", () => {
  const { lines, counts } = analyzeText("Avwg evsjv\nআমি\nHello world\n");
  assert.equal(lines[0].kind, "bijoy");
  assert.equal(lines[1].kind, "unicode");
  assert.equal(lines[2].kind, "english");
  assert.equal(counts.mixed, 0);
});

test("repairMixedText converts only the Bijoy parts", () => {
  const input = [
    "Avwg evsjvq Mvb MvB",
    "আমি ঠিক আছি।",
    "This is English text here.",
    "See https://example.com/evsjv or mail a@b.com",
  ].join("\n");
  const { text, report } = repairMixedText(input);
  assert.equal(text, [
    "আমি বাংলায় গান গাই",
    "আমি ঠিক আছি।",
    "This is English text here.",
    "See https://example.com/evsjv or mail a@b.com",
  ].join("\n"));
  assert.equal(report.length, 4);
  assert.ok(report.every((change) => change.line === 1));
});

test("repairMixedText leaves code spans alone", () => {
  const { text } = repairMixedText("Avwg `evsjv` evsjvq");
  assert.equal(text, "আমি `evsjv` বাংলায়");
});

test("repairBrokenUnicode fixes visual order without breaking good text", () => {
  assert.equal(repairBrokenUnicode("িকছু"), "কিছু");
  assert.equal(repairBrokenUnicode("ঠিক আছে"), "ঠিক আছে");
  assert.equal(repairBrokenUnicode("বাংলা"), "বাংলা");
});

test("demo copy of the library has not drifted", () => {
  const src = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
  const demo = readFileSync(new URL("../docs/bijoy-text-repair.js", import.meta.url), "utf8");
  assert.equal(demo, src);
});

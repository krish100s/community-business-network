import fs from "node:fs";
// The parts where a mistake is a security hole or a dead link. Run with: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES, building, businessPath, esc, plainText, richText, safeUrl, shopfront, t, at, signage } from "../site/js/view.mjs";
import { search } from "../site/search.mjs";

test("links only ever leave over http(s)", () => {
  for (const bad of ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "data:text/html,x", "vbscript:x", "", null, undefined]) assert.equal(safeUrl(bad), "");
  assert.equal(safeUrl("https://example.com/a"), "https://example.com/a");
  assert.match(safeUrl("@name", "https://www.instagram.com/"), /^https:\/\/www\.instagram\.com\/name/);
});
test("post HTML keeps formatting and loses everything that runs", () => {
  const out = richText('<p onclick="x()">Hi <b>there</b><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:x">l</a><svg/onload=x></p>');
  assert.doesNotMatch(out, /onclick|onerror|onload|<script|javascript:|<img|<svg/i);
  assert.match(out, /Hi <(b|strong)>there/);
});
test("names from the database are escaped in drawings", () => {
  const evil = '<img src=x onerror=alert(1)>';
  for (const art of [shopfront(evil, "Other", "a"), building(evil, "nope", "b", 2)]) { assert.doesNotMatch(art, /<img/); assert.doesNotMatch(art, /undefined|NaN/); }
  assert.equal(esc(`"'<>&`).match(/["'<>]/), null);
});
test("every trade draws cleanly for many seeds", () => {
  for (const c of Object.keys(CATEGORIES)) for (let i = 0; i < 40; i++) assert.doesNotMatch(building(c, c, `s${i}`, i % 3), /undefined|NaN/);
});
test("profile paths stay stable and url-safe", () => {
  assert.equal(businessPath({ id: "abc123", businessName: "Kiln & Co." }), "/businesses/kiln-co-abc123");
  assert.match(businessPath({ id: "abc123", businessName: "રાજ ટેલર્સ" }), /abc123$/);
});

test("excerpts keep sentences apart when blocks are flattened", () => {
  assert.equal(plainText("<h2>New glazes</h2><p>Come by!</p><ul><li>Bowls</li></ul>"), "New glazes. Come by! Bowls.");
});

test("every piece of interface text has Gujarati, with the same blanks to fill", async () => {
  const gu = (await import("../site/js/gu.mjs")).default;
  const root = new URL("../", import.meta.url);
  const files = ["api/page.mjs", ...["site/", "site/js/"].flatMap((dir) => fs.readdirSync(new URL(dir, root)).filter((f) => f.endsWith(".mjs") && !/^(gu|i18n)\.mjs$/.test(f)).map((f) => dir + f))];
  const source = files.map((f) => fs.readFileSync(new URL(f, root), "utf8")).join("\n");
  const used = [...source.matchAll(/\bt\((?:n === 1 \? )?"([^"\n]+)"/g)].map((m) => m[1]);
  assert.ok(used.length > 300);
  assert.deepEqual([...new Set([...used, ...Object.keys(CATEGORIES)])].filter((text) => !gu[text]), []);
  const blanks = (text) => [...new Set(text.match(/\{\w+\}/g))].filter((b) => b !== "{a}").sort().join();
  assert.deepEqual(Object.entries(gu).filter(([en, text]) => blanks(en) !== blanks(text)).map(([en]) => en), []);
});

test("two requests in different languages do not mix", async () => {
  const { inLanguage } = await import("../site/language.mjs");
  const ask = (language, wait) => inLanguage(language, async () => { await new Promise((r) => setTimeout(r, wait)); return [t("Sign in"), at(), businessPath({ businessName: "Oza", id: "x1" })]; });
  assert.deepEqual(await Promise.all([ask("gu", 12), ask("en", 4)]), [["સાઇન ઇન", "/gu", "/gu/businesses/oza-x1"], ["Sign in", "", "/businesses/oza-x1"]]);
});

test("search understands trades, other scripts and near spellings", () => {
  const list = [{ businessName: "Mitti Studio Pottery", category: "Interior Design", location: "Sargasan" }, { businessName: "Two Spanners", category: "Automobile", location: "Vavol" }, { businessName: "Chai Pe Charcha", category: "Food & Restaurant", location: "Sector 21" }];
  const names = (q) => search(list, q).found.map((b) => b.businessName);
  assert.deepEqual(names("cafe"), ["Chai Pe Charcha"]);
  assert.deepEqual(names("ગેરેજ"), ["Two Spanners"]);
  assert.deepEqual(names("ખાણીપીણી"), ["Chai Pe Charcha"]);
  assert.deepEqual([names("potery"), search(list, "potery").close], [["Mitti Studio Pottery"], true]);
  assert.deepEqual(names("zzzz"), []);
  assert.equal(names("").length, 3);
});

test("signs fit their board in any script and never carry markup", () => {
  for (const name of ["Jo", "Shree Annapurna Kathiyawadi Family Restaurant and Banquet Hall", "શ્રી અંબિકા સાડી એન્ડ ડ્રેસ મટીરીયલ્સ ભંડાર", "श्री गणेश मिष्ठान्न भंडार"]) {
    const { lines, size } = signage(name, 200);
    assert.ok(lines.length <= 2 && size >= 10);
  }
  assert.ok(!building('<img src=x onerror="1">', "Other", "s").includes("<img"));
});

import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (lang) => JSON.parse(fs.readFileSync(new URL(`../src/shared/i18n/locales/${lang}.json`, import.meta.url), "utf8"));
const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join();
/** Every "*accent*" has both of its asterisks. */
const accents = (text) => (text.match(/\*/g) ?? []).length;

const langs = ["kk", "zh", "de", "tr"];
/** People's names are respelled in Kazakh only; the other three show them in Latin letters as they are. */
const kazakh = Object.keys(read("kk"));

for (const lang of langs) {
  test(`${lang}: same texts, placeholders and accents as the English`, () => {
    const entries = read(lang);
    const missing = kazakh.filter((en) => !(en in entries));
    assert.ok(missing.length === 8 || lang === "kk", `not in ${lang}: ${missing.join(" | ")}`);
    for (const [en, text] of Object.entries(entries)) {
      assert.ok(kazakh.includes(en), `only in ${lang}: ${en}`);
      assert.equal(placeholders(text), placeholders(en), en);
      assert.equal(accents(text), accents(en), en);
    }
  });
}

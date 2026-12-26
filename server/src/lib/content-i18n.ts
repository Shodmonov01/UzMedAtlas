import fs from "node:fs";
import { fileURLToPath } from "node:url";

/** Uzbek and English for a Russian clinic text, from src/i18n/content-translations.json (made by
 *  scripts/translate-content.mjs and reviewed by hand). `ru` is the site's own Russian wording for a brief's phrase
 *  ("роботическая хирургия" shows as "роботизированная хирургия"); the clinic's stored text stays as written. */
type Entry = { uz?: string; en?: string; ru?: string } & { [L in ExtraLang]?: string };

/** The site's added languages, with the suffix of their fields (fooKk). Each has its own file, Russian text →
 *  translation, in src/i18n/content-locales. A text missing there shows in Russian (Kazakh) or English (the others). */
const EXTRA_LANGS = { kk: "Kk", tr: "Tr", de: "De", zh: "Zh" } as const;
type ExtraLang = keyof typeof EXTRA_LANGS;
const EXTRA_ENTRIES = Object.entries(EXTRA_LANGS) as [ExtraLang, string][];

let table: Map<string, Entry> | null = null;

/** A JSON file of src/i18n, or null. It sits there both when the server runs from src (tsx) and from dist. */
function readI18n(file: string): unknown {
  for (const folder of ["../i18n/", "../../src/i18n/"]) {
    try {
      return JSON.parse(fs.readFileSync(fileURLToPath(new URL(folder + file, import.meta.url)), "utf8"));
    } catch {
      // Not at this path; try the next one.
    }
  }
  return null;
}

/** The translations of all languages, read once. */
function translations(): Map<string, Entry> {
  if (table) return table;
  const data = readI18n("content-translations.json") as { entries?: Record<string, Entry> } | null;
  const entries = new Map(Object.entries(data?.entries ?? {}));
  for (const [lang] of EXTRA_ENTRIES) {
    const texts = (readI18n(`content-locales/${lang}.json`) ?? {}) as Record<string, string>;
    for (const [text, translated] of Object.entries(texts)) entries.set(text, { ...entries.get(text), [lang]: translated });
  }
  table = entries;
  return table;
}

/** For tests: use these translations instead of the file. */
export function setContentTranslations(entries: Record<string, Entry> | null) {
  table = entries ? new Map(Object.entries(entries)) : null;
}

/** Fields kept in one language only (no fooRu/fooEn pair) that still show Russian text: people's names and equipment
 *  makers. They get fooUz, fooEn and the added languages beside them when the translations know the text. */
const PLAIN_KEYS = new Set(["founderName", "chiefDoctorName", "coordinatorName", "name", "manufacturer"]);
const CYRILLIC = /[Ѐ-ӿ]/;

function addTranslations(value: unknown, entries: Map<string, Entry>) {
  if (Array.isArray(value)) {
    for (const item of value) addTranslations(item, entries);
    return;
  }
  if (!value || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    const item = record[key];
    if (key.endsWith("Ru") && typeof item === "string") {
      const entry = entries.get(item.trim());
      if (!entry) continue;
      const base = key.slice(0, -2);
      const filled = (name: string) => typeof record[name] === "string" && (record[name] as string).trim() !== "";
      if (entry.uz && !filled(`${base}Uz`)) record[`${base}Uz`] = entry.uz;
      // An English text the clinic or a moderator wrote is kept; the translation only fills a missing one.
      if (entry.en && !filled(`${base}En`)) record[`${base}En`] = entry.en;
      for (const [lang, suffix] of EXTRA_ENTRIES) if (entry[lang]) record[base + suffix] = entry[lang];
      // Looked up by the stored text above, so the Russian can be reworded without losing its translations.
      if (entry.ru) record[key] = entry.ru;
    } else if (PLAIN_KEYS.has(key) && typeof item === "string" && CYRILLIC.test(item)) {
      const entry = entries.get(item.trim());
      if (entry?.uz) record[`${key}Uz`] = entry.uz;
      if (entry?.en) record[`${key}En`] = entry.en;
      for (const [lang, suffix] of EXTRA_ENTRIES) if (entry?.[lang]) record[key + suffix] = entry[lang];
    } else if (item && typeof item === "object") {
      addTranslations(item, entries);
    }
  }
}

/** A Russian text's translations into every language, for search. */
export function translationsOf(ru: string): string[] {
  const entry = translations().get(ru.trim());
  return entry ? Object.values(entry).filter((text): text is string => typeof text === "string") : [];
}

/** Adds the Uzbek (fooUz), the added languages (fooKk, fooTr, fooDe, fooZh) and any missing English (fooEn) next to every Russian text (fooRu) in an API answer, at any
 *  depth. A Russian text that changed since it was translated has no entry, so the site shows the Russian original
 *  instead of an outdated translation. */
export function withContentTranslations<T>(payload: T): T {
  const entries = translations();
  if (entries.size) addTranslations(payload, entries);
  return payload;
}

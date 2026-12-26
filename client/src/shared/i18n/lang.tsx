import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

/** The languages all copy is written in, side by side in the code: English (the default), Russian and Uzbek (Latin). */
export type Lang = "ru" | "uz" | "en";
/** Languages of the public site only. Their copy sits in locales/<lang>.json, keyed by the English text, and is loaded
 *  only when one of them is picked. The clinic cabinet is not translated into them. */
export type ExtraLang = "kk" | "zh" | "de" | "tr";
export type SiteLang = Lang | ExtraLang;

export const BASE_LANGS: readonly SiteLang[] = ["uz", "ru", "en"];
export const SITE_LANGS: readonly SiteLang[] = ["uz", "ru", "en", "kk", "tr", "de", "zh"];

/** A piece of copy, written next to where it is used. The other languages are looked up by its English version. */
export type Text = Record<Lang, string>;

type Dictionary = { exact: Map<string, string>; patterns: { test: RegExp; out: string }[] };
const dictionaries = new Map<SiteLang, Dictionary>();

const LOADERS: Record<ExtraLang, () => Promise<{ default: Record<string, string> }>> = {
  kk: () => import("./locales/kk.json"),
  zh: () => import("./locales/zh.json"),
  de: () => import("./locales/de.json"),
  tr: () => import("./locales/tr.json"),
};

const isExtra = (lang: SiteLang): lang is ExtraLang => lang in LOADERS;

/** Fetches a language's dictionary; at once for the languages written in the code. */
export async function loadLang(lang: SiteLang) {
  if (!isExtra(lang) || dictionaries.has(lang)) return;
  const entries = Object.entries((await LOADERS[lang]()).default);
  dictionaries.set(lang, {
    exact: new Map(entries),
    // "Show all ({0})" also answers for "Show all (42)": copy with a number or a name put into it.
    patterns: entries
      .filter(([en]) => en.includes("{0}"))
      .map(([en, out]) => ({
        test: new RegExp(`^${en.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\\{\d\\\}/g, "(.+?)")}$`, "s"),
        out,
      })),
  });
}

/** An English text in one of the added languages, or null when the dictionary does not know it. */
function lookUp(lang: SiteLang, en: string): string | null {
  const dictionary = dictionaries.get(lang);
  if (!dictionary) return null;
  const exact = dictionary.exact.get(en);
  if (exact !== undefined) return exact;
  for (const { test, out } of dictionary.patterns) {
    const match = test.exec(en);
    if (match) return out.replace(/\{(\d)\}/g, (_, i: string) => match[Number(i) + 1] ?? "");
  }
  return null;
}

/** The same for a text from the API: only a whole match counts. */
function lookUpExact(lang: SiteLang, en: string) {
  return dictionaries.get(lang)?.exact.get(en) ?? null;
}

/** A piece of copy in the given language; English stands in for one that is not translated yet. */
export function textIn(lang: SiteLang, text: Text): string {
  return isExtra(lang) ? lookUp(lang, text.en) ?? text.en : text[lang];
}

/** The closest language written in the code, for wording that only exists in those three. */
export function baseLang(lang: SiteLang): Lang {
  return isExtra(lang) ? "en" : lang;
}

/** The public site's language is stored only when the visitor picks one. ("uma_lang" was also written, as "en", for
 *  visitors who never chose, so from it only the other two languages count as a choice.) */
const STORAGE_KEY = "uma_lang_choice";
const OLD_STORAGE_KEY = "uma_lang";

/** The first of the browser's own languages that the site has. */
function browserLang(): SiteLang | null {
  for (const tag of navigator.languages ?? [navigator.language]) {
    const code = tag.toLowerCase().split("-")[0];
    const match = SITE_LANGS.find((lang) => lang === code);
    if (match) return match;
  }
  return null;
}

function savedLang(storageKey: string, langs: readonly SiteLang[]): SiteLang | null {
  try {
    const saved = localStorage.getItem(storageKey);
    return langs.find((lang) => lang === saved) ?? null;
  } catch {
    // Storage can be blocked; then nothing is remembered.
    return null;
  }
}

/** The public site's language on opening: the one picked before, else the browser's, else English. Also read outside
 *  the provider, by main.tsx and the opening loader. */
export function initialLang(): SiteLang {
  return savedLang(STORAGE_KEY, SITE_LANGS) ?? savedLang(OLD_STORAGE_KEY, ["ru", "uz"]) ?? browserLang() ?? "en";
}

type LangState = { lang: SiteLang; setLang: (lang: SiteLang) => void; langs: readonly SiteLang[] };
const LangContext = createContext<LangState | null>(null);

/** Holds the chosen language, remembers a pick in this browser and keeps <html lang> in step. The clinic cabinet nests
 *  its own provider (`cabinet`): its language never changes the public site's, and it has only the base three. */
export function LanguageProvider({ children, cabinet }: { children: ReactNode; cabinet?: { storageKey: string; fallback: Lang } }) {
  const storageKey = cabinet?.storageKey ?? STORAGE_KEY;
  const inCabinet = Boolean(cabinet);
  const langs = inCabinet ? BASE_LANGS : SITE_LANGS;
  const [lang, setLangState] = useState<SiteLang>(() => (cabinet ? savedLang(storageKey, langs) ?? cabinet.fallback : initialLang()));
  const wanted = useRef(lang);

  // A layout effect, and undone on leaving: the cabinet's provider sits inside the site's, and the inner one has the
  // last word (layout effects run from the inside out, so the outer one steps back while a cabinet page is open).
  useLayoutEffect(() => {
    if (!inCabinet && /^\/cabinet(\/|$)/.test(window.location.pathname)) return;
    const root = document.documentElement;
    const before = root.lang;
    root.lang = lang === "zh" ? "zh-CN" : lang;
    return () => {
      root.lang = before;
    };
  }, [lang, inCabinet]);

  const setLang = useCallback(
    (next: SiteLang) => {
      wanted.current = next;
      try {
        localStorage.setItem(storageKey, next);
      } catch {
        // Not remembered across visits then; the switch still works.
      }
      // Without its dictionary (no connection) the language still opens, in English.
      const show = () => {
        if (wanted.current === next) setLangState(next);
      };
      loadLang(next).then(show, show);
    },
    [storageKey],
  );

  const value = useMemo(() => ({ lang, setLang, langs }), [lang, setLang, langs]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

/** The current language, a way to change it, and t() to pick a piece of copy in it. */
export function useLang() {
  const ctx = useContext(LangContext);
  if (ctx === null) throw new Error("useLang must be used inside LanguageProvider");
  const { lang, setLang, langs } = ctx;
  const t = useCallback((text: Text) => textIn(lang, text), [lang]);
  return { lang, setLang, langs, t };
}

/** Copy with its accented words between asterisks: "Choose a *clinic*". */
export function RichText({ text }: { text: string }) {
  return text.split("*").map((part, i) => (i % 2 ? <em key={i}>{part}</em> : part));
}

/** A count with its noun in the current language: Russian has three forms (1, 2-4, 5+), English two, Uzbek one. */
export function countWord(lang: SiteLang, n: number, forms: { ru: [string, string, string]; uz: string; en: [string, string] }) {
  if (lang === "uz") return forms.uz;
  if (lang !== "ru") {
    const word = n === 1 ? forms.en[0] : forms.en[1];
    return lookUp(lang, word) ?? word;
  }
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms.ru[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms.ru[1];
  return forms.ru[2];
}

/** A text in the current language from its Russian, English and Uzbek versions; a missing one falls back to the
 *  Russian (the language clinics write their briefs in), then the English. In an added language the dictionary's
 *  wording comes first (a specialty's name), then `own`, the API's translation; without either, Kazakh readers get the
 *  Russian and the others the English. */
export function pickName(lang: SiteLang, ru?: string | null, en?: string | null, uz?: string | null, own?: string | null) {
  if (lang === "uz") return uz || ru || en || "";
  if (lang === "en") return en || ru || "";
  if (lang === "ru") return ru || en || "";
  return (en && lookUpExact(lang, en)) || own || (lang === "kk" ? ru || en : en || ru) || "";
}

/** The suffix of the current language's own field in an API answer: "Uz" in nameUz, "Kk" in nameKk. */
function fieldSuffix(lang: SiteLang) {
  return lang[0].toUpperCase() + lang.slice(1);
}

/** A text from the API in the current language: `item[field + "Ru" | "En" | "Uz" | "Kk" | …]`. Clinics write in
 *  Russian; the API adds the translations beside it (server/src/lib/content-i18n.ts), so a page is all in
 *  one language. A text not translated yet shows in Russian. */
export function localText(lang: SiteLang, item: object | null | undefined, field: string) {
  if (!item) return "";
  const record = item as Record<string, unknown>;
  const get = (suffix: string) => {
    const value = record[field + suffix];
    return typeof value === "string" ? value.trim() : "";
  };
  return pickName(lang, get("Ru"), get("En"), get("Uz"), isExtra(lang) ? get(fieldSuffix(lang)) : "");
}

/** A field kept in one language only (a person's name, an equipment maker) in the current language: the API adds
 *  fooUz, fooEn and the added languages' fields beside foo when the text is Russian. */
export function plainText(lang: SiteLang, item: object | null | undefined, key: string) {
  if (!item) return "";
  const record = item as Record<string, unknown>;
  const original = typeof record[key] === "string" ? (record[key] as string) : "";
  if (lang === "ru") return original;
  // Kazakh is written in Cyrillic too, so a name without its own spelling stays as it is.
  const suffixes = lang === "kk" ? ["Kk"] : lang === "uz" ? ["Uz"] : [fieldSuffix(lang), "En"];
  for (const suffix of suffixes) {
    const translated = record[key + suffix];
    if (typeof translated === "string" && translated) return translated;
  }
  return original;
}

/** The Uzbek letters oʻ and gʻ in a name typed with a quote or apostrophe ("Ko‘z Nuri", "Ko'z Nuri") get the
 *  turned comma ʻ that the Uzbek texts use ("Koʻz Nuri"). An English possessive ("Women's") stays as it is. */
export function uzbekLetters(name: string) {
  return name.replace(/(?<=[OoGg])[‘’'`ʼ](?=\p{L})(?!s\b)/gu, "ʻ");
}

/** A clinic's (or branch's) name: its brand name in Latin letters, the one the catalog sorts by A–Z. The original
 *  from the brief stands in when there is none. With `lang`, a "Brand — descriptor" name keeps the brand and shows the
 *  descriptor in that language ("TourLink — sayyohlik kompaniyasi"), when that language's name has the same shape. */
export function clinicName(item: { nameRu?: string | null; nameEn?: string | null; nameUz?: string | null }, lang?: SiteLang) {
  const name = uzbekLetters(item.nameEn || item.nameRu || "");
  if (!lang || lang === "en") return name;
  const own = (item as Record<string, unknown>)["name" + fieldSuffix(lang)];
  const local = (typeof own === "string" && own) || (lang === "kk" ? item.nameRu : "") || "";
  const at = name.indexOf(" — ");
  const localAt = local.indexOf(" — ");
  return at > 0 && localAt > 0 ? name.slice(0, at) + local.slice(localAt) : name;
}

/** English copy for code written without t(): a count with its noun ("1 clinic", "3 clinics"). */
export function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

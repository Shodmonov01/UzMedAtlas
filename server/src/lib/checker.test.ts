import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { describesSymptoms, detectRedFlags, rankSpecialties } from "./checker";
import { SYMPTOM_WORDS } from "./checker-words";

const specialties = [
  { slug: "dentistry", keywords: "tooth, teeth, dental, зуб, стомат, десна" },
  { slug: "orthopedics", keywords: "knee, joint, колено, сустав" },
  { slug: "diagnostics", keywords: "mri, checkup, обследован" },
];

describe("rankSpecialties", () => {
  it("picks a specialty from a single short whole-word keyword", () => {
    const ranked = rankSpecialties({ text: "болит зуб уже неделю" }, specialties);
    expect(ranked.map((item) => item.specialty.slug)).toEqual(["dentistry"]);
  });

  it("never returns an empty list when a keyword matched only weakly", () => {
    const ranked = rankSpecialties({ text: "зубы" }, specialties);
    expect(ranked[0]?.specialty.slug).toBe("dentistry");
  });

  it("falls back to diagnostics when nothing matches", () => {
    const ranked = rankSpecialties({ text: "чувствую себя странно" }, specialties);
    expect(ranked[0]?.specialty.slug).toBe("diagnostics");
  });
});

describe("the chat's own examples in every language", () => {
  // The examples the site offers, in Uzbek and in the added languages' dictionaries.
  const dictionary = (lang: string) =>
    JSON.parse(fs.readFileSync(new URL(`../../../client/src/shared/i18n/locales/${lang}.json`, import.meta.url), "utf8")) as Record<string, string>;
  const all = Object.keys(SYMPTOM_WORDS).map((slug) => ({ slug, keywords: "" }));
  const examples = [
    ["My knee hurts when I walk", "Yurganda tizzam ogʻriydi", "orthopedics"],
    ["I often have headaches and dizziness", "Boshim tez-tez ogʻriydi va aylanadi", "neurology"],
    ["I want to check my heart", "Yuragimni tekshirmoqchiman", "cardiology"],
    ["My sight got worse in one eye", "Bir koʻzimning koʻrishi pasaydi", "ophthalmology"],
  ];
  it.each(["uz", "kk", "tr", "de", "zh"])("finds the specialty in %s", (lang) => {
    const words = lang === "uz" ? null : dictionary(lang);
    for (const [en, uz, slug] of examples) {
      const text = words ? words[en] : uz;
      expect(describesSymptoms(text), text).toBe(true);
      expect(rankSpecialties({ text }, all)[0].specialty.slug, text).toBe(slug);
    }
  });
});

describe("detectRedFlags", () => {
  it.each([
    ["chest", ["Болит грудь и одышка", "My chest hurts", "Koʻkragim qattiq ogʻriyapti", "Nafasim qisilyapti", "Кеудем қатты ауырады", "Göğsüm ağrıyor", "Nefes alamıyorum", "Brustschmerzen und Atemnot beim Gehen", "胸口很痛", "呼吸困难"]],
    ["stroke", ["Yuzim qiyshayib qoldi", "Бетім қисайып кетті", "Yüzüm kaydı ve konuşamıyorum", "Mein Gesicht hängt herab", "Ich kann nicht sprechen", "突然说不出话"]],
    ["bleeding", ["Qon toʻxtamayapti", "Қан тоқтамай жатыр", "Kanama durmuyor", "Ich habe eine starke Blutung", "出血不止"]],
  ])("sees %s in every language", (flag, texts) => {
    for (const text of texts) expect(detectRedFlags(text), text).toContain(flag);
  });

  it("stays quiet about ordinary complaints", () => {
    for (const text of ["Yurganda tizzam ogʻriydi", "Тісім ауырады", "Dişim ağrıyor", "Mein Knie schmerzt beim Gehen", "走路时膝盖疼", "Болит колено"])
      expect(detectRedFlags(text), text).toEqual([]);
  });
});

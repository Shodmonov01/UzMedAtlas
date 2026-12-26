import fs from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { setContentTranslations, withContentTranslations } from "./content-i18n";

describe("withContentTranslations", () => {
  afterEach(() => setContentTranslations(null));

  it("adds Uzbek and fills a missing English next to each Russian text, at any depth", () => {
    setContentTranslations({
      "Врач-уролог": { uz: "Urolog shifokor", en: "Urologist" },
      "Кардиология": { uz: "Kardiologiya", en: "Cardiology (machine)" },
    });
    const payload = {
      descriptionRu: "Врач-уролог",
      descriptionEn: "",
      specialties: [{ nameRu: "Кардиология", nameEn: "Cardiology" }],
      doctors: [{ roleRu: " Врач-уролог ", roleEn: "Urologist" }],
    };
    const result = withContentTranslations(payload) as Record<string, unknown> & typeof payload;
    expect(result.descriptionUz).toBe("Urolog shifokor");
    expect(result.descriptionEn).toBe("Urologist");
    // An English text that is already there is kept.
    expect(result.specialties[0]).toMatchObject({ nameEn: "Cardiology", nameUz: "Kardiologiya" });
    expect(result.doctors[0]).toMatchObject({ roleUz: "Urolog shifokor" });
  });

  it("adds Uzbek and English beside people's names and makers kept in one field", () => {
    setContentTranslations({
      "Пулатов Зафар Уткурович": { uz: "Pulatov Zafar Utkurovich", en: "Pulatov Zafar Utkurovich" },
      "Pentax (Япония)": { uz: "Pentax (Yaponiya)", en: "Pentax (Japan)" },
    });
    const result = withContentTranslations({
      founderName: "Пулатов Зафар Уткурович",
      leaders: [{ name: "Пулатов Зафар Уткурович", roleRu: "Директор" }],
      equipment: [{ manufacturer: "Pentax (Япония)" }, { manufacturer: "Siemens" }],
    }) as Record<string, unknown> & { leaders: Record<string, unknown>[]; equipment: Record<string, unknown>[] };
    expect(result.founderNameUz).toBe("Pulatov Zafar Utkurovich");
    expect(result.leaders[0].nameEn).toBe("Pulatov Zafar Utkurovich");
    expect(result.equipment[0]).toMatchObject({ manufacturerUz: "Pentax (Yaponiya)", manufacturerEn: "Pentax (Japan)" });
    expect(result.equipment[1].manufacturerUz).toBeUndefined();
  });

  it("shows the site's Russian wording and still finds the translations by the stored text", () => {
    setContentTranslations({
      "Роботическая хирургия": { ru: "Роботизированная хирургия", uz: "Robotlashtirilgan jarrohlik" },
    });
    const result = withContentTranslations({ nameRu: "Роботическая хирургия", nameEn: "Robotic surgery" }) as Record<string, unknown>;
    expect(result).toMatchObject({ nameRu: "Роботизированная хирургия", nameUz: "Robotlashtirilgan jarrohlik", nameEn: "Robotic surgery" });
  });

  it("adds the site's added languages beside a text and a name kept in one field", () => {
    setContentTranslations({
      "Кардиология": { uz: "Kardiologiya", kk: "Кардиология", tr: "Kardiyoloji", de: "Kardiologie", zh: "心脏科" },
      "Pentax (Япония)": { tr: "Pentax (Japonya)" },
    });
    const result = withContentTranslations({ nameRu: "Кардиология", equipment: [{ manufacturer: "Pentax (Япония)" }] }) as Record<string, unknown> & {
      equipment: Record<string, unknown>[];
    };
    expect(result).toMatchObject({ nameKk: "Кардиология", nameTr: "Kardiyoloji", nameDe: "Kardiologie", nameZh: "心脏科" });
    expect(result.equipment[0].manufacturerTr).toBe("Pentax (Japonya)");
  });

  it("reads the files of the added languages: same lines as the Russian, no Cyrillic outside Kazakh", () => {
    const read = (file: string) => JSON.parse(fs.readFileSync(new URL(`../i18n/${file}`, import.meta.url), "utf8"));
    const lines = (text: string) => text.trim().split("\n").length;
    const table = read("content-translations.json").entries as Record<string, { en?: string }>;
    const known = Object.keys(table).filter((ru) => /[Ѐ-ӿ]/.test(ru) && !table[ru].en);
    for (const lang of ["kk", "tr", "de", "zh"]) {
      const texts = read(`content-locales/${lang}.json`) as Record<string, string>;
      // Kazakh leaves out what is spelled the same as in Russian; the others have every text with Russian letters.
      if (lang !== "kk") expect(known.filter((ru) => !texts[ru])).toEqual([]);
      for (const [ru, text] of Object.entries(texts)) {
        expect(lines(text), `${lang}: ${ru}`).toBe(lines(ru));
        if (lang !== "kk") expect(text, `${lang}: ${ru}`).not.toMatch(/[Ѐ-ӿ]/);
      }
    }
    const result = withContentTranslations({ roleRu: "Врач-уролог" }) as Record<string, unknown>;
    expect(result).toMatchObject({ roleTr: "Ürolog", roleDe: "Urologe", roleZh: "泌尿科医生" });
  });

  it("leaves a Russian text it has no translation for (or one that changed) alone", () => {
    setContentTranslations({ "Старый текст": { uz: "Eski matn", en: "Old text" } });
    const result = withContentTranslations({ descriptionRu: "Новый текст", descriptionEn: "" }) as Record<string, unknown>;
    expect(result.descriptionUz).toBeUndefined();
    expect(result.descriptionEn).toBe("");
  });
});

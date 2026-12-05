import { useId, useMemo, useState } from "react";
import { ArrowUpRight, Baby, Info, MagnifyingGlass, Stamp, X } from "@phosphor-icons/react";
import { useLang, type Lang, type Text } from "@/shared/i18n/lang";
import { PhotoLightbox } from "@/shared/ui/PhotoCarousel";
import {
  FLAG_COLUMNS,
  FLAG_ORDER,
  FLAG_ROWS,
  VISA_GROUPS,
  VISA_SPECIAL,
  VISA_UPDATED,
  normalizeName,
  type VisaCountry,
  type VisaGroup,
  type VisaGroupId,
  type VisaSpecial,
} from "./visa-data";

/** The Foreign Ministry's page in the reader's language. */
const MFA: Record<Lang, string> = { ru: "https://gov.uz/ru/mfa", uz: "https://gov.uz/uz/mfa", en: "https://gov.uz/en/mfa" };

/** A round flag cut from the sprite (public/images/flags.webp). */
function Flag({ code }: { code: string }) {
  const i = FLAG_ORDER.indexOf(code);
  if (i < 0) return <span className="visa-flag" aria-hidden="true" />;
  const x = ((i % FLAG_COLUMNS) / (FLAG_COLUMNS - 1)) * 100;
  const y = (Math.floor(i / FLAG_COLUMNS) / (FLAG_ROWS - 1)) * 100;
  return <span className="visa-flag" style={{ backgroundPosition: `${x}% ${y}%` }} aria-hidden="true" />;
}

/** "Up to 30 days" → "up to 30 days", to follow "Visa-free ·". */
function lower(text: string) {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

type Entry = { country: VisaCountry; keys: string[]; group?: VisaGroup; special?: VisaSpecial };

/** Every country with the names it can be found by (in the three languages and the usual other names). */
function buildIndex(): Entry[] {
  const keysOf = (country: VisaCountry) =>
    [country.name.en, country.name.ru, country.name.uz, country.alt || ""].map(normalizeName).filter(Boolean);
  return [
    ...VISA_GROUPS.flatMap((group) => group.regions.flatMap((region) => region.countries.map((country) => ({ country, keys: keysOf(country), group })))),
    ...VISA_SPECIAL.flatMap((special) => special.countries.map((country) => ({ country, keys: keysOf(country), special }))),
  ];
}

/** Home page, after the questions: who can come to Uzbekistan without a visa and for how long. A search answers for
 *  one country; the switch shows every country of one length of stay; then the special conditions and a word on
 *  checking before the trip, with the Foreign Ministry as the source. */
export function Visa() {
  const { lang, t } = useLang();
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<VisaGroupId>("30");
  const [doc, setDoc] = useState<number | null>(null);
  const index = useMemo(buildIndex, []);

  const needle = normalizeName(query);
  const found = useMemo(() => {
    if (!needle) return [];
    const score = (entry: Entry) => {
      if (entry.keys.some((key) => key.startsWith(needle))) return 0;
      if (entry.keys.some((key) => key.split(" ").some((word) => word.startsWith(needle)))) return 1;
      if (needle.length >= 3 && entry.keys.some((key) => key.includes(needle))) return 2;
      return -1;
    };
    return index
      .map((entry) => ({ entry, rank: score(entry) }))
      .filter((item) => item.rank >= 0)
      .sort((a, b) => a.rank - b.rank || a.entry.country.name[lang].localeCompare(b.entry.country.name[lang]))
      .slice(0, 6)
      .map((item) => item.entry);
  }, [index, needle, lang]);

  const freeCount = VISA_GROUPS.reduce((sum, group) => sum + group.regions.reduce((n, region) => n + region.countries.length, 0), 0);
  const specialCount = VISA_SPECIAL.reduce((sum, special) => sum + special.countries.length, 0);
  const group = VISA_GROUPS.find((g) => g.id === tab) || VISA_GROUPS[0];
  const visaFree: Text = { ru: "Без визы", uz: "Vizasiz", en: "Visa-free" };

  return (
    <section id="visa" className="visa" aria-labelledby="visa-title">
      <div className="wrap">
        <div className="visa-top">
          <div className="visa-head">
            <p className="visa-kicker">
              <Stamp size={18} aria-hidden="true" />
              {t({ ru: "Виза", uz: "Viza", en: "Visa" })}
            </p>
            <h2 id="visa-title" className="section-title">
              {lang === "uz" ? (
                <>
                  Oʻzbekistonga <em>vizasiz</em> kirish
                </>
              ) : lang === "en" ? (
                <>
                  Entering Uzbekistan <em>visa-free</em>
                </>
              ) : (
                <>
                  Въезд в Узбекистан <em>без визы</em>
                </>
              )}
            </h2>
            <p className="section-lead">
              {t({
                ru: `Граждане ${freeCount} стран могут приехать в Узбекистан без визы, ещё ${specialCount} — на особых условиях. Найдите свою страну, чтобы узнать срок пребывания.`,
                uz: `${freeCount} ta davlat fuqarolari Oʻzbekistonga vizasiz kelishi mumkin, yana ${specialCount} tasi — maxsus shartlar bilan. Qancha muddat qolish mumkinligini bilish uchun davlatingizni toping.`,
                en: `Citizens of ${freeCount} countries can come to Uzbekistan without a visa, and ${specialCount} more on special conditions. Find your country to see how long you can stay.`,
              })}
            </p>
          </div>

          <div className="visa-search">
            <label htmlFor={searchId} className="visa-search-label">
              {t({ ru: "Ваше гражданство", uz: "Fuqaroligingiz", en: "Your citizenship" })}
            </label>
            <div className="visa-field">
              <MagnifyingGlass size={22} aria-hidden="true" />
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t({ ru: "Например, Германия, Турция, США", uz: "Masalan, Germaniya, Turkiya, AQSh", en: "For example, Germany, Türkiye, USA" })}
                autoComplete="off"
                spellCheck={false}
              />
              {query ? (
                <button type="button" className="visa-clear" onClick={() => setQuery("")} aria-label={t({ ru: "Очистить", uz: "Tozalash", en: "Clear" })}>
                  <X size={16} weight="bold" />
                </button>
              ) : null}
            </div>

            {needle ? (
              <ul className="visa-results" aria-live="polite">
                {found.map(({ country, group: g, special }) => (
                  <li key={country.code} className={special ? "is-special" : undefined}>
                    <Flag code={country.code} />
                    <div className="min-w-0">
                      <strong>{t(country.name)}</strong>
                      <span className="visa-status">
                        {special
                          ? `${t({ ru: "Без визы на особых условиях", uz: "Maxsus shartlar bilan vizasiz", en: "Visa-free on special conditions" })} · ${t(special.days)}`
                          : `${t(visaFree)} · ${lower(t(g!.label))}`}
                      </span>
                      {special ? <p>{t(special.text)}</p> : g?.note ? <p>{t(g.note)}</p> : null}
                    </div>
                  </li>
                ))}
                {!found.length ? (
                  <li className="is-none">
                    <span className="visa-none-icon">
                      <Info size={22} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <strong>{t({ ru: "Этой страны нет в списке безвизовых", uz: "Bu davlat vizasiz roʻyxatda yoʻq", en: "This country is not on the visa-free list" })}</strong>
                      <p>
                        {t({
                          ru: "Скорее всего, понадобится виза: её можно оформить онлайн на ",
                          uz: "Katta ehtimol bilan viza kerak boʻladi: uni onlayn rasmiylashtirish mumkin — ",
                          en: "You will most likely need a visa. You can apply online at ",
                        })}
                        <a href="https://e-visa.gov.uz" target="_blank" rel="noreferrer">
                          e-visa.gov.uz
                        </a>
                        {t({ ru: " или уточнить в консульстве.", uz: " yoki konsullikdan aniqlang.", en: " or ask the consulate." })}
                      </p>
                    </div>
                  </li>
                ) : null}
              </ul>
            ) : null}
          </div>
        </div>

        <div className="visa-board">
          <div className="visa-tabs" role="tablist" aria-label={t({ ru: "Срок пребывания без визы", uz: "Vizasiz qolish muddati", en: "Visa-free stay" })}>
            {VISA_GROUPS.map((g) => {
              const count = g.regions.reduce((n, region) => n + region.countries.length, 0);
              return (
                <button key={g.id} type="button" role="tab" aria-selected={tab === g.id} className={tab === g.id ? "is-active" : undefined} onClick={() => setTab(g.id)}>
                  {t(g.label)}
                  <b>{count}</b>
                </button>
              );
            })}
          </div>

          <div className="visa-panel" role="tabpanel">
            {group.note ? <p className="visa-note">{t(group.note)}</p> : null}
            {group.regions.map((region, i) => (
              <div key={region.title?.en || i} className="visa-region">
                {region.title ? <h3>{t(region.title)}</h3> : null}
                <ul className="visa-countries">
                  {region.countries.map((country) => (
                    <li key={country.code}>
                      <Flag code={country.code} />
                      <span>{t(country.name)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="visa-bottom">
          <div className="visa-special">
            <h3>{t({ ru: "Особые условия въезда", uz: "Kirishning maxsus shartlari", en: "Special entry conditions" })}</h3>
            <ul>
              {VISA_SPECIAL.map((special) => (
                <li key={special.key}>
                  <span className="visa-special-mark">
                    {special.countries.length ? (
                      special.countries.map((country) => <Flag key={country.code} code={country.code} />)
                    ) : special.icon === "child" ? (
                      <span className="visa-special-icon">
                        <Baby size={20} aria-hidden="true" />
                      </span>
                    ) : (
                      <Flag code="ae" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <strong>
                      {special.title ? t(special.title) : special.countries.map((country) => t(country.name)).join(", ")}
                      <span> · {t(special.days)}</span>
                    </strong>
                    <p>{t(special.text)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="visa-before">
            <h3>{t({ ru: "Перед поездкой", uz: "Safardan oldin", en: "Before your trip" })}</h3>
            <p>
              {t({
                ru: "Проверьте условия въезда по своему паспорту и цели поездки.",
                uz: "Pasportingiz va safar maqsadingiz boʻyicha kirish shartlarini tekshiring.",
                en: "Check the entry rules for your passport and the purpose of your trip.",
              })}
            </p>
            <p>
              {t({
                ru: "Если вы планируете длительное лечение, уточните в консульстве, какая виза потребуется.",
                uz: "Uzoq davolanishni rejalashtirsangiz, qaysi viza kerakligini konsullikdan aniqlang.",
                en: "If you plan a long treatment, ask the consulate which visa you will need.",
              })}
            </p>
            {/* The team's infographic itself, with the association's name and the date on it: the source of this section. */}
            <button type="button" className="visa-doc" onClick={() => setDoc(0)}>
              <span className="visa-doc-image">
                <img src="/images/visa/visa-free-entry-thumb.webp" alt="" width={720} height={500} loading="lazy" />
              </span>
              <span className="visa-doc-text">
                <strong>{t({ ru: "Инфографика ассоциации", uz: "Assotsiatsiya infografikasi", en: "The association's infographic" })}</strong>
                <small>
                  {t(VISA_UPDATED)}
                  {lang === "ru" ? "" : t({ ru: "", uz: " · rus tilida", en: " · in Russian" })}
                </small>
              </span>
              <span className="visa-doc-open">{t({ ru: "Открыть", uz: "Ochish", en: "Open" })}</span>
            </button>
            <PhotoLightbox
              photos={[{ id: "visa-free-entry", url: "/images/visa/visa-free-entry.webp", alt: t({ ru: "Въезд в Узбекистан без визы", uz: "Oʻzbekistonga vizasiz kirish", en: "Entering Uzbekistan visa-free" }) }]}
              index={doc}
              onIndexChange={setDoc}
            />
            <a href={MFA[lang]} target="_blank" rel="noreferrer" className="visa-before-link">
              {t({ ru: "МИД Узбекистана", uz: "Oʻzbekiston TIV", en: "Foreign Ministry of Uzbekistan" })}
              <ArrowUpRight size={18} weight="bold" aria-hidden="true" />
            </a>
            <small>
              {t({ ru: "Источники: МИД Узбекистана и консульские представительства", uz: "Manbalar: Oʻzbekiston TIV va konsullik vakolatxonalari", en: "Sources: the Foreign Ministry of Uzbekistan and consular offices" })}
              {" · "}
              {t({ ru: "на ", uz: "", en: "as of " })}
              {t(VISA_UPDATED)}
              {lang === "uz" ? " holatiga" : ""}
            </small>
          </div>
        </div>
      </div>
    </section>
  );
}

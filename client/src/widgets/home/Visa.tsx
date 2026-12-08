import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Baby, CaretDown, Info, MagnifyingGlass, Stamp, X } from "@phosphor-icons/react";
import { useLang, type Lang, type Text } from "@/shared/i18n/lang";
import { glideTo } from "@/shared/lib/gsap";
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

/** How many countries a closed list shows: three rows of six on wide screens, four of three on tablets, five of two
 *  on phones (the columns are set in visa.css). */
const LIMITS: [query: string, count: number][] = [
  ["(max-width: 767px)", 10],
  ["(max-width: 1023px)", 12],
];
const WIDE_LIMIT = 18;

function currentLimit() {
  if (typeof window === "undefined") return WIDE_LIMIT;
  return LIMITS.find(([query]) => window.matchMedia(query).matches)?.[1] ?? WIDE_LIMIT;
}

function useCountryLimit() {
  const [limit, setLimit] = useState(currentLimit);
  useEffect(() => {
    const lists = LIMITS.map(([query]) => window.matchMedia(query));
    const update = () => setLimit(currentLimit());
    lists.forEach((list) => list.addEventListener("change", update));
    return () => lists.forEach((list) => list.removeEventListener("change", update));
  }, []);
  return limit;
}

type Tab = VisaGroupId | "special";

/** Home page, right after the clinic catalog (its hotels block): who can come to Uzbekistan without a visa and for how
 *  long. The search answers for one country. Under it one board: a switch by length of stay plus "Special conditions";
 *  a long list shows its first rows and opens fully on "Show all". Then a slim ink strip with the word before the trip,
 *  the association's infographic and the Foreign Ministry. */
export function Visa() {
  const { lang, t } = useLang();
  const searchId = useId();
  const panelId = useId();
  const board = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  // The answers open over the page under the field (they never push the board down) and close on a tap elsewhere or Esc.
  const [listOpen, setListOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("30");
  const [open, setOpen] = useState(false);
  const [doc, setDoc] = useState<number | null>(null);
  const limit = useCountryLimit();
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
  const group = tab === "special" ? null : VISA_GROUPS.find((g) => g.id === tab) || VISA_GROUPS[0];
  const total = group ? group.regions.reduce((n, region) => n + region.countries.length, 0) : 0;
  const closed = total > limit && !open;
  const visaFree: Text = { ru: "Без визы", uz: "Vizasiz", en: "Visa-free" };

  // A closed list keeps its first `limit` countries, region by region; a region with none left is not shown.
  const regions = useMemo(() => {
    if (!group) return [];
    let left = closed ? limit : Infinity;
    return group.regions
      .map((region) => {
        const countries = region.countries.slice(0, Math.max(0, left));
        left -= countries.length;
        return { ...region, countries };
      })
      .filter((region) => region.countries.length > 0);
  }, [group, closed, limit]);

  useEffect(() => {
    if (!listOpen) return;
    const away = (event: PointerEvent) => {
      if (!search.current?.contains(event.target as Node)) setListOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [listOpen]);

  function pick(next: Tab) {
    setTab(next);
    setOpen(false);
  }

  function toggle() {
    if (open) {
      setOpen(false);
      // Closing a long list from its foot would leave the reader far below the board: bring its top back into view.
      const top = board.current?.getBoundingClientRect().top ?? 0;
      if (board.current && top < 0) glideTo(board.current, 96);
    } else {
      setOpen(true);
    }
  }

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
                ru: `Граждане ${freeCount} стран могут приехать без визы, ещё ${specialCount} — на особых условиях.`,
                uz: `${freeCount} ta davlat fuqarolari vizasiz, yana ${specialCount} tasi – maxsus shartlar bilan kelishlari mumkin.`,
                en: `Citizens of ${freeCount} countries can come without a visa, and ${specialCount} more on special conditions.`,
              })}
            </p>
          </div>

          <div ref={search} className="visa-search" onKeyDown={(e) => e.key === "Escape" && setListOpen(false)}>
            <label htmlFor={searchId} className="visa-search-label">
              {t({ ru: "Найдите свою страну", uz: "Davlatingizni toping", en: "Find your country" })}
            </label>
            <div className="visa-field">
              <MagnifyingGlass size={22} aria-hidden="true" />
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setListOpen(true);
                }}
                onFocus={() => setListOpen(true)}
                aria-expanded={Boolean(needle) && listOpen}
                aria-controls={`${searchId}-list`}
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

            {needle && listOpen ? (
              <ul id={`${searchId}-list`} className="visa-results" aria-live="polite">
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

        <div ref={board} className="visa-board">
          <div className="visa-tabs" role="tablist" aria-label={t({ ru: "Срок пребывания без визы", uz: "Vizasiz qolish muddati", en: "Visa-free stay" })}>
            {VISA_GROUPS.map((g) => (
              <button key={g.id} type="button" role="tab" aria-selected={tab === g.id} aria-controls={panelId} className={tab === g.id ? "is-active" : undefined} onClick={() => pick(g.id)}>
                {t(g.label)}
                <b>{g.regions.reduce((n, region) => n + region.countries.length, 0)}</b>
              </button>
            ))}
            <button type="button" role="tab" aria-selected={tab === "special"} aria-controls={panelId} className={tab === "special" ? "is-active" : undefined} onClick={() => pick("special")}>
              {t({ ru: "Особые условия", uz: "Maxsus shartlar", en: "Special conditions" })}
            </button>
          </div>

          <div id={panelId} className="visa-panel" role="tabpanel">
            {group ? (
              <>
                {group.note ? <p className="visa-note">{t(group.note)}</p> : null}
                {regions.map((region, i) => (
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
                {total > limit ? (
                  <button type="button" className={`visa-more${open ? " is-open" : ""}`} aria-expanded={open} aria-controls={panelId} onClick={toggle}>
                    {open
                      ? t({ ru: "Свернуть", uz: "Yigʻish", en: "Show less" })
                      : t({ ru: `Показать все страны · ${total}`, uz: `Barcha davlatlar · ${total}`, en: `Show all countries · ${total}` })}
                    <CaretDown size={16} weight="bold" aria-hidden="true" />
                  </button>
                ) : null}
              </>
            ) : (
              <ul className="visa-special">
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
            )}
          </div>
        </div>

        <div className="visa-before">
          <div className="visa-before-text">
            <h3>{t({ ru: "Перед поездкой", uz: "Safardan oldin", en: "Before your trip" })}</h3>
            <p>
              {t({
                ru: "Проверьте условия въезда по своему паспорту и цели поездки. Если планируете длительное лечение, уточните в консульстве, какая виза потребуется.",
                uz: "Pasportingiz va safar maqsadingiz boʻyicha kirish shartlarini tekshiring. Uzoq davolanishni rejalashtirsangiz, qaysi viza kerakligini konsullikdan aniqlang.",
                en: "Check the entry rules for your passport and the purpose of your trip. If you plan a long treatment, ask the consulate which visa you will need.",
              })}
            </p>
            <small>
              {t({ ru: "Источники: МИД Узбекистана и консульские представительства", uz: "Manbalar: Oʻzbekiston TIV va konsullik vakolatxonalari", en: "Sources: the Foreign Ministry of Uzbekistan and consular offices" })}
              {" · "}
              {t({ ru: "на ", uz: "", en: "as of " })}
              {t(VISA_UPDATED)}
              {lang === "uz" ? " holatiga" : ""}
            </small>
          </div>

          <div className="visa-before-actions">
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
            </button>
            <a href={MFA[lang]} target="_blank" rel="noreferrer" className="visa-before-link">
              {t({ ru: "МИД Узбекистана", uz: "Oʻzbekiston TIV", en: "Foreign Ministry of Uzbekistan" })}
              <ArrowUpRight size={18} weight="bold" aria-hidden="true" />
            </a>
          </div>
          <PhotoLightbox
            photos={[{ id: "visa-free-entry", url: "/images/visa/visa-free-entry.webp", alt: t({ ru: "Въезд в Узбекистан без визы", uz: "Oʻzbekistonga vizasiz kirish", en: "Entering Uzbekistan visa-free" }) }]}
            index={doc}
            onIndexChange={setDoc}
          />
        </div>
      </div>
    </section>
  );
}

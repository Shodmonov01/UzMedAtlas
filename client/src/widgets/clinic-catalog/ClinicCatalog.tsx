import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { SaveClinicButton } from "@/shared/ui/SaveClinicButton";
import { ListBullets, MapTrifold, NavigationArrow, X } from "@phosphor-icons/react";
import { formatDistance, nearestPoint, type LatLng } from "@/shared/lib/geo";
import { CatalogMap } from "./CatalogMap";
import { HotelPartners } from "./HotelPartners";
import { CITY_LABELS, fetchClinics, fetchSpecialties, type ClinicListItem } from "@/shared/api/client";
import { SelectField } from "@/shared/ui/SelectField";
import { languageName } from "@/widgets/clinic-profile/ClinicProfile";
import { ClinicLogo } from "@/shared/ui/ClinicLogo";
import { FitImage } from "@/shared/ui/FitImage";
import { ArrowIcon } from "@/shared/ui/ArrowIcon";
import { CITY_OPTIONS, cityName } from "@/shared/lib/cities";
import { COMPANY_LANGUAGES_MORE, companyLanguages, isTourismCompany } from "@/shared/lib/tourism";
import { clinicName, countWord, localText, useLang, type Lang, type Text } from "@/shared/i18n/lang";

export type CatalogSearch = {
  q?: string;
  city?: string;
  specialty?: string;
  lang?: string;
  sort?: string;
  service?: string;
  priceMin?: string;
  priceMax?: string;
  responseMax?: string;
  medicalTourism?: string;
};

type Props = {
  search: CatalogSearch;
  onPatchSearch: (patch: Partial<CatalogSearch>) => void;
  onClearSearch: () => void;
};

const SERVICE_OPTIONS: { value: string; label: Text }[] = [
  { value: "", label: { ru: "Любая услуга", uz: "Istalgan xizmat", en: "Any service" } },
  { value: "mri", label: { ru: "МРТ", uz: "MRT", en: "MRI" } },
  { value: "ct", label: { ru: "КТ", uz: "KT", en: "CT" } },
  { value: "ultrasound", label: { ru: "УЗИ", uz: "UTT", en: "Ultrasound" } },
  { value: "checkup", label: { ru: "Check-up", uz: "Check-up", en: "Check-up" } },
  { value: "consultation", label: { ru: "Консультация", uz: "Konsultatsiya", en: "Consultation" } },
  { value: "surgery", label: { ru: "Операция", uz: "Operatsiya", en: "Surgery" } },
  { value: "endoscopy", label: { ru: "Эндоскопия", uz: "Endoskopiya", en: "Endoscopy" } },
];

const RESPONSE_OPTIONS: { value: string; label: Text }[] = [
  { value: "", label: { ru: "Не важно", uz: "Farqi yoʻq", en: "Any time" } },
  { value: "6", label: { ru: "До 6 часов", uz: "6 soatgacha", en: "Within 6 hours" } },
  { value: "12", label: { ru: "До 12 часов", uz: "12 soatgacha", en: "Within 12 hours" } },
  { value: "24", label: { ru: "До 24 часов", uz: "24 soatgacha", en: "Within 24 hours" } },
  { value: "48", label: { ru: "До 48 часов", uz: "48 soatgacha", en: "Within 48 hours" } },
];

/** A list of options with its labels in the current language, ready for a SelectField. */
const inLang = (lang: Lang, options: { value: string; label: Text }[]) => options.map((o) => ({ value: o.value, label: o.label[lang] }));

/** The spoken languages a clinic can be filtered by; their names come from languageName in the site language. */
const LANG_CODES = ["ru", "en", "uz", "tr", "ar", "kz"];

/** How many clinics one page of results shows. */
const PAGE = 9;

function countAdvanced(search: CatalogSearch) {
  return [search.lang, search.service, search.priceMin, search.priceMax, search.responseMax, search.medicalTourism].filter(Boolean).length;
}

function hasAnyFilter(search: CatalogSearch) {
  return Boolean(
    search.q ||
      search.city ||
      search.specialty ||
      search.lang ||
      search.service ||
      search.priceMin ||
      search.priceMax ||
      search.responseMax ||
      search.medicalTourism ||
      (search.sort && search.sort !== "name"),
  );
}

/** The clinic catalog on the home page: heading, one search bar, the active filters and the clinics as photo-led tiles.
 *  The heading and bar rise in once; tiles rise in batches as they scroll into view and again after every new search. */
export function ClinicCatalog({ search, onPatchSearch, onClearSearch }: Props) {
  const root = useRef<HTMLElement>(null);
  const titleId = useId();
  const { lang, t } = useLang();
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<CatalogSearch>(search);
  const [q, setQ] = useState(search.q || "");
  // The results come a page at a time ("show more"), starting again from the first page for every new search.
  const [shown, setShown] = useState(PAGE);

  const specialties = useQuery({ queryKey: ["specialties"], queryFn: fetchSpecialties });

  const clinics = useQuery({
    queryKey: ["clinics", search],
    queryFn: () =>
      fetchClinics({
        q: search.q,
        city: search.city,
        specialty: search.specialty,
        lang: search.lang,
        sort: search.sort || "name",
        service: search.service,
        priceMin: search.priceMin,
        priceMax: search.priceMax,
        responseMax: search.responseMax,
        medicalTourism: search.medicalTourism,
      }),
  });

  // Kept stable between renders (typing in the search box must not refit the map).
  const found = useMemo(() => (clinics.data ?? []).filter((clinic) => !isTourism(clinic)), [clinics.data]);
  const tourism = (clinics.data ?? []).filter(isTourism);

  // List or map, and "nearest to me": the visitor's place stays in this browser (never in the URL or sent anywhere);
  // with it the clinics are ordered by their closest branch and every tile shows how far it is.
  const [view, setView] = useState<"list" | "map">("list");
  const [here, setHere] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState(false);
  const away = useMemo(() => (here ? new Map(found.map((clinic) => [clinic.id, nearestPoint(clinic.points, here)?.km ?? null])) : null), [found, here]);
  const medical = useMemo(() => (away ? [...found].sort((a, b) => (away.get(a.id) ?? Infinity) - (away.get(b.id) ?? Infinity)) : found), [found, away]);

  function locate() {
    if (!navigator.geolocation) {
      setGeoError(true);
      return;
    }
    setLocating(true);
    setGeoError(false);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setHere({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocating(false);
      },
      () => {
        setGeoError(true);
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
    );
  }

  useEffect(() => {
    setQ(search.q || "");
  }, [search.q]);

  // Back to the first page only when the search itself changes. Not on every refetch (react-query refetches when the
  // window regains focus), or the list would collapse back to one page under the reader.
  const searchKey = JSON.stringify(search);
  useEffect(() => {
    setShown(PAGE);
  }, [searchKey]);

  useEffect(() => {
    if (modalOpen) setDraft(search);
  }, [modalOpen, search]);

  // While the filters are open the page behind stays put (the scrollbar gap is kept so nothing shifts); Esc closes.
  useEffect(() => {
    if (!modalOpen) return;
    // Esc in an open dropdown closes only the dropdown (SelectField handles that); otherwise it closes the dialog.
    // Checked in the capture phase, before SelectField's own listener has closed the dropdown.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector('.filters-modal [aria-expanded="true"]')) setModalOpen(false);
    };
    const root = document.documentElement;
    const gap = window.innerWidth - root.clientWidth;
    root.style.overflow = "hidden";
    if (gap > 0) root.style.paddingRight = `${gap}px`;
    window.addEventListener("keydown", onKey, true);
    return () => {
      root.style.removeProperty("overflow");
      root.style.removeProperty("padding-right");
      window.removeEventListener("keydown", onKey, true);
    };
  }, [modalOpen]);

  // No entrance animation here: the catalog and its tiles are simply there (animations tied to the scroll could leave
  // tiles hidden when the page shifted, so they were removed).

  const advancedCount = countAdvanced(search);
  const specialtyOptions = [
    { value: "", label: t({ ru: "Все направления", uz: "Barcha yoʻnalishlar", en: "All specialties" }) },
    ...(specialties.data || []).map((s) => ({ value: s.slug, label: localText(lang, s, "name") })),
  ];
  const specialtyName = (slug: string) => {
    const found = (specialties.data || []).find((s) => s.slug === slug);
    return found ? localText(lang, found, "name") : slug;
  };
  const langOptions = [
    { value: "", label: t({ ru: "Любой язык", uz: "Istalgan til", en: "Any language" }) },
    ...LANG_CODES.map((code) => ({ value: code, label: languageName(code, lang) })),
  ];

  const cityOptions = [
    { value: "", label: t({ ru: "Все города", uz: "Barcha shaharlar", en: "All cities" }) },
    ...CITY_OPTIONS.map((c) => ({ value: c.value, label: cityName(lang, c.value) })),
  ];
  // A city in the URL that is not in the list (typed into an old link) still shows as its own option.
  if (search.city && !cityOptions.some((c) => c.value === search.city)) cityOptions.push({ value: search.city, label: search.city });

  // The text search applies on submit; the city, direction and sort chips apply as soon as they are picked.
  function applyQuick(e: React.FormEvent) {
    e.preventDefault();
    onPatchSearch({ q: q.trim() || undefined });
  }

  function applyAdvanced() {
    onPatchSearch({
      lang: draft.lang || undefined,
      service: draft.service || undefined,
      priceMin: draft.priceMin || undefined,
      priceMax: draft.priceMax || undefined,
      responseMax: draft.responseMax || undefined,
      medicalTourism: draft.medicalTourism === "1" ? "1" : undefined,
    });
    setModalOpen(false);
  }

  return (
    <section ref={root} id="catalog" className="catalog" aria-labelledby="catalog-title">
      <div className="wrap">
        <div className="catalog-head">
          <h2 id="catalog-title" className="section-title">
            {lang === "uz" ? (
              <>
                <em>Klinikani</em> tanlang
              </>
            ) : lang === "en" ? (
              <>
                Choose a <em>clinic</em>
              </>
            ) : (
              <>
                Выберите <em>клинику</em>
              </>
            )}
          </h2>
          {/* The count sits beside the heading, out of the search bar. */}
          <div className="catalog-head-side">
            {!clinics.isLoading && clinics.data ? (
              <p className="catalog-count">
                {clinics.data.length} {countWord(lang, clinics.data.length, { ru: ["клиника", "клиники", "клиник"], uz: "ta klinika", en: ["clinic", "clinics"] })}
              </p>
            ) : null}
          </div>
        </div>

        <form id="catalog-search" className="search" onSubmit={applyQuick}>
          <div className="search-main">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" />
              <path d="m16 16 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <input
              className="search-main-input"
              type="search"
              aria-label={t({ ru: "Клиника, услуга или направление", uz: "Klinika, xizmat yoki yoʻnalish", en: "Clinic, service or specialty" })}
              placeholder={t({ ru: "Клиника, услуга или направление", uz: "Klinika, xizmat yoki yoʻnalish", en: "Clinic, service or specialty" })}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button className="pill-btn is-ink" type="submit" aria-label={t({ ru: "Найти", uz: "Topish", en: "Search" })}>
              <span className="search-submit-text">{t({ ru: "Найти", uz: "Topish", en: "Search" })}</span>
              <span className="pill-btn-icon">
                <ArrowIcon />
              </span>
            </button>
          </div>

          <div className="search-chips">
            <div className="search-chip">
              <span>{t({ ru: "Город", uz: "Shahar", en: "City" })}</span>
              <SelectField title={t({ ru: "Город", uz: "Shahar", en: "City" })} value={search.city || ""} options={cityOptions} onChange={(value) => onPatchSearch({ city: value || undefined })} />
            </div>
            <div className="search-chip">
              <span>{t({ ru: "Направление", uz: "Yoʻnalish", en: "Specialty" })}</span>
              <SelectField title={t({ ru: "Направление", uz: "Yoʻnalish", en: "Specialty" })} value={search.specialty || ""} options={specialtyOptions} onChange={(value) => onPatchSearch({ specialty: value || undefined })} />
            </div>
            <button type="button" className="search-chip is-button" aria-label={t({ ru: "Ещё фильтры", uz: "Boshqa filtrlar", en: "More filters" })} onClick={() => setModalOpen(true)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M4 7h10m4 0h2M4 17h4m4 0h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <circle cx="16" cy="7" r="2" stroke="currentColor" strokeWidth="2" />
                <circle cx="10" cy="17" r="2" stroke="currentColor" strokeWidth="2" />
              </svg>
              <span className="search-chip-text">{t({ ru: "Фильтры", uz: "Filtrlar", en: "Filters" })}</span>
              {advancedCount ? <b>{advancedCount}</b> : null}
            </button>
          </div>
        </form>

        {/* One tap on a specialty filters the list (and a second tap on it clears it). */}
        {specialties.data?.length ? (
          <div className="catalog-quick" role="group" aria-label={t({ ru: "Быстрый выбор направления", uz: "Yoʻnalishni tez tanlash", en: "Quick specialty filter" })}>
            <button type="button" aria-pressed={!search.specialty} className={!search.specialty ? "is-active" : undefined} onClick={() => onPatchSearch({ specialty: undefined })}>
              {t({ ru: "Все", uz: "Barchasi", en: "All" })}
            </button>
            {specialties.data.map((s) => (
              <button
                key={s.slug}
                type="button"
                aria-pressed={search.specialty === s.slug}
                className={search.specialty === s.slug ? "is-active" : undefined}
                onClick={() => onPatchSearch({ specialty: search.specialty === s.slug ? undefined : s.slug })}
              >
                {localText(lang, s, "name")}
              </button>
            ))}
          </div>
        ) : null}

        {search.specialty ? (
          <p className="catalog-note">
            {t({ ru: "Подборка по направлению", uz: "Yoʻnalish boʻyicha tanlov:", en: "Clinics for the specialty" })} «{specialtyName(search.specialty)}»
          </p>
        ) : null}

        {hasAnyFilter(search) ? (
          <div className="catalog-chips">
            {search.city ? <span className="chip">{cityName(lang, search.city) || CITY_LABELS[search.city] || search.city}</span> : null}
            {search.specialty ? <span className="chip">{specialtyName(search.specialty)}</span> : null}
            {search.lang ? <span className="chip">{search.lang.toUpperCase()}</span> : null}
            {search.service ? <span className="chip">{SERVICE_OPTIONS.find((s) => s.value === search.service)?.label[lang] || search.service}</span> : null}
            {search.priceMin || search.priceMax ? (
              <span className="chip">
                ${search.priceMin || "0"}-{search.priceMax || "∞"}
              </span>
            ) : null}
            {search.responseMax ? <span className="chip">{t({ ru: `ответ до ${search.responseMax} ч`, uz: `javob ${search.responseMax} soatgacha`, en: `reply within ${search.responseMax} h` })}</span> : null}
            {search.medicalTourism === "1" ? <span className="chip">{t({ ru: "медтуризм", uz: "tibbiy turizm", en: "medical travel" })}</span> : null}
            <button type="button" className="catalog-reset" onClick={onClearSearch}>
              {t({ ru: "Сбросить", uz: "Tozalash", en: "Clear" })}
            </button>
          </div>
        ) : null}

        <div id="clinic-results" className="catalog-results scroll-mt-28">
          {clinics.isLoading ? (
            <div className="clinic-tiles" aria-busy="true">
              {[0, 1, 2].map((item) => (
                <div key={item} className="clinic-tile is-skeleton">
                  <div className="clinic-tile-cover animate-pulse" />
                  <div className="h-6 w-3/4 animate-pulse rounded-full bg-sand" />
                  <div className="h-4 w-1/2 animate-pulse rounded-full bg-sand" />
                </div>
              ))}
            </div>
          ) : null}

          {clinics.isError ? <p className="catalog-error">{t({ ru: "Не удалось загрузить клиники. Попробуйте обновить страницу.", uz: "Klinikalarni yuklab boʻlmadi. Sahifani yangilab koʻring.", en: "Could not load the clinics. Try reloading the page." })}</p> : null}

          {!clinics.isLoading && clinics.data?.length === 0 ? (
            <div className="catalog-empty">
              <p className="catalog-empty-title">{t({ ru: "Пока не нашли совпадений", uz: "Hozircha mos klinika topilmadi", en: "No matches yet" })}</p>
              <p>{t({ ru: "Попробуйте убрать часть фильтров или выбрать другое направление.", uz: "Ayrim filtrlarni olib tashlang yoki boshqa yoʻnalishni tanlang.", en: "Try removing some filters or picking another specialty." })}</p>
              <button type="button" className="pill-btn is-outline" onClick={onClearSearch}>
                {t({ ru: "Сбросить фильтры", uz: "Filtrlarni tozalash", en: "Clear filters" })}
              </button>
            </div>
          ) : null}

          {medical.length ? (
            <div className="catalog-tools">
              <div className="catalog-views" role="group" aria-label={t({ ru: "Вид", uz: "Koʻrinish", en: "View" })}>
                <button type="button" aria-pressed={view === "list"} className={view === "list" ? "is-active" : undefined} onClick={() => setView("list")}>
                  <ListBullets size={18} weight="bold" aria-hidden="true" />
                  {t({ ru: "Список", uz: "Roʻyxat", en: "List" })}
                </button>
                <button type="button" aria-pressed={view === "map"} className={view === "map" ? "is-active" : undefined} onClick={() => setView("map")}>
                  <MapTrifold size={18} weight="bold" aria-hidden="true" />
                  {t({ ru: "Карта", uz: "Xarita", en: "Map" })}
                </button>
              </div>
              {here ? (
                <button type="button" className="catalog-near is-on" onClick={() => setHere(null)} aria-label={t({ ru: "Убрать сортировку по расстоянию", uz: "Masofa boʻyicha saralashni olib tashlash", en: "Stop sorting by distance" })}>
                  <NavigationArrow size={17} weight="fill" aria-hidden="true" />
                  <NearLabel long={t(NEAR_LONG)} short={t(NEAR_SHORT)} />
                  <X size={15} weight="bold" aria-hidden="true" />
                </button>
              ) : (
                <button type="button" className="catalog-near" onClick={locate} disabled={locating}>
                  <NavigationArrow size={17} weight="bold" aria-hidden="true" />
                  {locating ? (
                    <NearLabel long={t({ ru: "Определяем место…", uz: "Joylashuv aniqlanmoqda…", en: "Finding you…" })} short={t({ ru: "Ищем…", uz: "Qidirilmoqda…", en: "Finding…" })} />
                  ) : (
                    <NearLabel long={t(NEAR_LONG)} short={t(NEAR_SHORT)} />
                  )}
                </button>
              )}
              {geoError ? (
                <p className="catalog-near-error" role="status">
                  {t({
                    ru: "Не удалось определить ваше место. Разрешите доступ к геолокации в браузере и попробуйте снова.",
                    uz: "Joylashuvingizni aniqlab boʻlmadi. Brauzerda joylashuvga ruxsat bering va qayta urinib koʻring.",
                    en: "We couldn't find your location. Allow location access in your browser and try again.",
                  })}
                </p>
              ) : null}
            </div>
          ) : null}

          {medical.length && view === "map" ? <CatalogMap clinics={medical} here={here} /> : null}

          {medical.length && view === "list" ? (
            <div className="clinic-tiles">
              {medical.slice(0, shown).map((clinic) => {
                const km = away?.get(clinic.id);
                return <ClinicCard key={clinic.id} clinic={clinic} distance={km != null ? formatDistance(km, lang) : undefined} />;
              })}
            </div>
          ) : null}

          {view === "list" && medical.length > shown ? (
            <div className="catalog-more">
              <button type="button" className="pill-btn is-outline" onClick={() => setShown((n) => n + PAGE)}>
                {t({ ru: "Показать ещё", uz: "Yana koʻrsatish", en: "Show more" })}
                <span className="catalog-more-count">{Math.min(PAGE, medical.length - shown)}</span>
              </button>
              <p>
                {t({
                  ru: `Показано ${shown} из ${medical.length}`,
                  uz: `${medical.length} tadan ${shown} tasi koʻrsatildi`,
                  en: `Showing ${shown} of ${medical.length}`,
                })}
              </p>
            </div>
          ) : null}

          {tourism.length ? (
            <div className="catalog-tourism">
              <div className="catalog-tourism-head">
                <span className="eyebrow">{t({ ru: "Туризм", uz: "Turizm", en: "Tourism" })}</span>
                <h3>{t({ ru: "Партнеры по туризму", uz: "Sayohat hamkorlari", en: "Travel partners" })}</h3>
                <p>
                  {t({
                    ru: "Компании, которые организуют поездку вокруг лечения: визы, перелёты, отели и трансферы.",
                    uz: "Davolanish atrofida safaringizni tashkil qiladigan kompaniyalar: viza, parvozlar, mehmonxona va transfer.",
                    en: "Companies that plan your trip around the treatment: visas, flights, hotels and transfers.",
                  })}
                </p>
              </div>
              <div className="clinic-tiles">
                {tourism.map((clinic) => (
                  <ClinicCard key={clinic.id} clinic={clinic} />
                ))}
              </div>
            </div>
          ) : null}

          <HotelPartners />
        </div>
      </div>

      {modalOpen ? (
        <div className="filters-overlay" role="presentation" onClick={() => setModalOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="filters-modal" onClick={(e) => e.stopPropagation()}>
            <div className="filters-head">
              <div>
                <h2 id={titleId}>{t({ ru: "Дополнительные фильтры", uz: "Qoʻshimcha filtrlar", en: "More filters" })}</h2>
                <p>{t({ ru: "Цена, услуга, язык и медтуризм", uz: "Narx, xizmat, til va tibbiy turizm", en: "Price, service, language and medical travel" })}</p>
              </div>
              <button type="button" className="filters-close" aria-label={t({ ru: "Закрыть", uz: "Yopish", en: "Close" })} onClick={() => setModalOpen(false)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="filters-body">
              <div className="filters-field">
                <span>{t({ ru: "Язык обслуживания", uz: "Xizmat tili", en: "Service language" })}</span>
                <SelectField value={draft.lang || ""} options={langOptions} onChange={(value) => setDraft((d) => ({ ...d, lang: value || undefined }))} />
              </div>

              <div className="filters-field">
                <span>{t({ ru: "Услуга", uz: "Xizmat", en: "Service" })}</span>
                <SelectField value={draft.service || ""} options={inLang(lang, SERVICE_OPTIONS)} onChange={(value) => setDraft((d) => ({ ...d, service: value || undefined }))} />
              </div>

              <div className="filters-row">
                <label className="filters-field">
                  <span>{t({ ru: "Цена от, $", uz: "Narx dan, $", en: "Price from, $" })}</span>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    className="field"
                    placeholder="0"
                    value={draft.priceMin || ""}
                    onChange={(e) => setDraft((d) => ({ ...d, priceMin: e.target.value || undefined }))}
                  />
                </label>
                <label className="filters-field">
                  <span>{t({ ru: "Цена до, $", uz: "Narx gacha, $", en: "Price up to, $" })}</span>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    className="field"
                    placeholder="500"
                    value={draft.priceMax || ""}
                    onChange={(e) => setDraft((d) => ({ ...d, priceMax: e.target.value || undefined }))}
                  />
                </label>
              </div>

              <div className="filters-field">
                <span>{t({ ru: "Ответ координатора", uz: "Koordinator javobi", en: "Coordinator reply" })}</span>
                <SelectField value={draft.responseMax || ""} options={inLang(lang, RESPONSE_OPTIONS)} onChange={(value) => setDraft((d) => ({ ...d, responseMax: value || undefined }))} />
              </div>

              <label className="filters-switch">
                <span>{t({ ru: "Поддержка медицинского туризма", uz: "Tibbiy turizmni qoʻllab-quvvatlash", en: "Supports medical travel" })}</span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={draft.medicalTourism === "1"}
                  onChange={(e) => setDraft((d) => ({ ...d, medicalTourism: e.target.checked ? "1" : undefined }))}
                />
              </label>
            </div>

            <div className="filters-actions">
              <button
                type="button"
                className="pill-btn is-outline"
                onClick={() => {
                  setDraft({});
                  onPatchSearch({ lang: undefined, service: undefined, priceMin: undefined, priceMax: undefined, responseMax: undefined, medicalTourism: undefined });
                  setModalOpen(false);
                }}
              >
                {t({ ru: "Сбросить", uz: "Tozalash", en: "Clear" })}
              </button>
              <button type="button" className="pill-btn is-ink" onClick={applyAdvanced}>
                {t({ ru: "Применить", uz: "Qoʻllash", en: "Apply" })}
                <span className="pill-btn-icon">
                  <ArrowIcon />
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

/** "Nearest to me": the full words on wide screens, one short word on phones so the row stays on one line. */
const NEAR_LONG: Text = { ru: "Ближайшие ко мне", uz: "Menga eng yaqin", en: "Nearest to me" };
const NEAR_SHORT: Text = { ru: "Рядом", uz: "Yaqin", en: "Nearby" };

function NearLabel({ long, short }: { long: string; short: string }) {
  return (
    <>
      <span className="catalog-near-long">{long}</span>
      <span className="catalog-near-short">{short}</span>
    </>
  );
}

/** A clinic tile with the save heart over its photo. The heart sits beside the link, not in it (a button cannot be
 *  inside a link); `footer` adds a row under the tile, such as the compare switch on the saved page. */
export function ClinicCard({ clinic, footer, distance }: { clinic: ClinicListItem; footer?: ReactNode; distance?: string }) {
  const { lang } = useLang();
  return (
    <div className="clinic-card">
      <ClinicTile clinic={clinic} distance={distance} />
      <SaveClinicButton slug={clinic.slug} name={clinicName(clinic, lang)} className="clinic-card-save" />
      {footer}
    </div>
  );
}

/** A real cover photo; the seeded SVG drawings stand in for missing photos and get the brand cover instead. */
function ClinicTile({ clinic, distance }: { clinic: ClinicListItem; distance?: string }) {
    const { lang, t } = useLang();
    const name = clinicName(clinic, lang);
    const photo = clinic.photos?.[0]?.url;
    // A travel company shows no reply time, and its languages end with "and others".
    const company = isTourism(clinic);
    const languages = company ? companyLanguages(clinic.languages) : clinic.languages ?? [];
    const meta = [
      clinic.branchCount
        ? `${clinic.branchCount} ${countWord(lang, clinic.branchCount, { ru: ["филиал", "филиала", "филиалов"], uz: "ta filial", en: ["branch", "branches"] })}`
        : null,
      clinic.fromPrice != null ? t({ ru: `от ${clinic.fromPrice}`, uz: `${clinic.fromPrice} dan`, en: `from ${clinic.fromPrice}` }) : null,
    ].filter(Boolean);
    return (
      <Link key={clinic.id} to="/clinics/$slug" params={{ slug: clinic.slug }} className="clinic-tile">
        <div className="clinic-tile-cover">
          {hasPhoto(photo) ? (
            <FitImage src={photo} className="clinic-tile-photo" />
          ) : (
            <div className="clinic-tile-placeholder">
              <img src="/brand/logo.svg?v=2" alt="" width={64} height={64} />
            </div>
          )}
          {clinic.logoUrl && hasPhoto(photo) ? <ClinicLogo src={clinic.logoUrl} name={name} className="clinic-tile-logo" wide /> : null}
        </div>
        <div className="clinic-tile-body">
          <h3>{name}</h3>
          <p className="clinic-tile-meta">
            <span className="clinic-tile-city">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
                <path d="M12 2.5a7.5 7.5 0 0 0-7.5 7.5c0 5.2 6 10.6 6.8 11.3.4.3.9.3 1.3 0 .8-.7 6.9-6.1 6.9-11.3A7.5 7.5 0 0 0 12 2.5Zm0 10.3a2.8 2.8 0 1 1 0-5.6 2.8 2.8 0 0 1 0 5.6Z" />
              </svg>
              {cityName(lang, clinic.city)}
            </span>
            {distance ? (
              <span className="clinic-tile-distance">
                <NavigationArrow size={13} weight="fill" aria-hidden="true" />
                {distance}
              </span>
            ) : null}
            {meta.length ? <span>{meta.join(" · ")}</span> : null}
          </p>
          <p className="clinic-tile-text">{localText(lang, clinic, "description")}</p>
          {clinic.specialties?.length ? (
            <p className="clinic-tile-tags">
              {clinic.specialties.slice(0, 3).map((s) => (
                <span key={s.slug}>{localText(lang, s, "name")}</span>
              ))}
            </p>
          ) : null}
        </div>
        <p className="clinic-tile-foot">
          {clinic.responseHours && !company ? (
            <span className="clinic-tile-reply">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
                <path d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Zm.9 9.1 3 2.2a.9.9 0 0 1-1 1.5l-3.4-2.5a.9.9 0 0 1-.4-.8V7.2a.9.9 0 0 1 1.8 0v4.4Z" />
              </svg>
              {t({ ru: `Ответ ~${clinic.responseHours} ч`, uz: `Javob ~${clinic.responseHours} soat`, en: `Reply ~${clinic.responseHours} h` })}
            </span>
          ) : null}
          {languages.length ? (
            <span className="clinic-tile-langs">
              {languages.slice(0, 4).map((code) => (
                <span key={code}>{code}</span>
              ))}
              {company ? <span className="clinic-tile-langs-more">{t(COMPANY_LANGUAGES_MORE)}</span> : null}
            </span>
          ) : null}
          <span className="clinic-tile-arrow" aria-hidden="true">
            <ArrowIcon size={15} />
          </span>
        </p>
      </Link>
    );
}

/** Travel companies sit in the clinic list with only medical-tourism specialties; they get their own block below the clinics. */
function isTourism(clinic: ClinicListItem) {
  return isTourismCompany(clinic.specialties);
}

export function hasPhoto(url?: string | null): url is string {
  return Boolean(url) && !url!.toLowerCase().endsWith(".svg");
}

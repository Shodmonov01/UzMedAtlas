import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueries } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Check, Medal, ShareNetwork, X } from "@phosphor-icons/react";
import { fetchClinic } from "@/shared/api/client";
import { SITE_NAME, useSeo } from "@/shared/lib/seo";
import { cityName } from "@/shared/lib/cities";
import { formatServicePrice } from "@/shared/lib/format-price";
import { COMPANY_LANGUAGES_MORE, companyLanguages, isTourismCompany } from "@/shared/lib/tourism";
import { clinicName, countWord, localText, useLang, type Text, type SiteLang } from "@/shared/i18n/lang";
import { ArrowIcon } from "@/shared/ui/ArrowIcon";
import { ClinicLogo } from "@/shared/ui/ClinicLogo";
import { FitImage } from "@/shared/ui/FitImage";
import { hasPhoto } from "@/widgets/clinic-catalog/ClinicCatalog";
import { Icon, languageName } from "@/widgets/clinic-profile/ClinicProfile";

/** At most three clinics side by side; the list travels in the address (?c=slug,slug) so it can be shared. */
const MAX = 3;
/** Specialties listed per clinic before "+N". */
const SPECIALTIES_SHOWN = 8;

export const Route = createFileRoute("/compare")({
  validateSearch: (search: Record<string, unknown>): { c?: string } => ({
    c: typeof search.c === "string" && search.c.trim() ? search.c : undefined,
  }),
  component: ComparePage,
});

const L = {
  catalog: { ru: "Каталог клиник", uz: "Klinikalar katalogi", en: "Clinic catalog" },
  saved: { ru: "Сохранённые", uz: "Saqlanganlar", en: "Saved" },
  title: { ru: "Сравнение клиник", uz: "Klinikalarni solishtirish", en: "Compare clinics" },
  lead: {
    ru: "Главное о клиниках рядом. Лучшее значение в строке отмечено.",
    uz: "Klinikalar haqidagi asosiy maʼlumot yonma-yon. Har qatordagi eng yaxshi koʻrsatkich belgilangan.",
    en: "The key facts side by side. The best value in each row is marked.",
  },
  share: { ru: "Поделиться", uz: "Ulashish", en: "Share" },
  copied: { ru: "Ссылка скопирована", uz: "Havola nusxalandi", en: "Link copied" },
  remove: { ru: "Убрать из сравнения", uz: "Solishtirishdan olib tashlash", en: "Remove from comparison" },
  tooFew: { ru: "Для сравнения нужны хотя бы две клиники", uz: "Solishtirish uchun kamida ikkita klinika kerak", en: "Pick at least two clinics to compare" },
  tooFewText: {
    ru: "Сохраните клиники сердечком и отметьте их на странице сохранённых.",
    uz: "Klinikalarni yurakcha bilan saqlang va saqlanganlar sahifasida belgilang.",
    en: "Save clinics with the heart, then pick them on the saved page.",
  },
  toSaved: { ru: "К сохранённым", uz: "Saqlanganlarga", en: "Go to saved" },
  loading: { ru: "Загружаем клиники…", uz: "Klinikalar yuklanmoqda…", en: "Loading clinics…" },
  missing: { ru: "Одну из клиник сейчас не удалось открыть.", uz: "Klinikalardan birini hozir ochib boʻlmadi.", en: "One of the clinics could not be opened right now." },
  rows: {
    city: { ru: "Город", uz: "Shahar", en: "City" },
    specialties: { ru: "Направления", uz: "Yoʻnalishlar", en: "Specialties" },
    sharedHint: { ru: "Общие для всех выделены", uz: "Hammasida borlari ajratilgan", en: "Shared ones are highlighted" },
    price: { ru: "Цены", uz: "Narxlar", en: "Prices" },
    doctors: { ru: "Специалисты", uz: "Mutaxassislar", en: "Specialists" },
    reply: { ru: "Время ответа", uz: "Javob vaqti", en: "Reply time" },
    languages: { ru: "Языки", uz: "Tillar", en: "Languages" },
    foreign: { ru: "Иностранные пациенты", uz: "Chet ellik bemorlar", en: "Foreign patients" },
    founded: { ru: "Год основания", uz: "Tashkil topgan", en: "Founded" },
    branches: { ru: "Филиалы", uz: "Filiallar", en: "Branches" },
    certificates: { ru: "Сертификаты", uz: "Sertifikatlar", en: "Certificates" },
    equipment: { ru: "Оборудование", uz: "Uskunalar", en: "Equipment" },
  },
  best: {
    price: { ru: "Дешевле всех", uz: "Eng arzon", en: "Lowest price" },
    doctors: { ru: "Больше всех", uz: "Eng koʻp", en: "Most" },
    reply: { ru: "Быстрее всех", uz: "Eng tez", en: "Fastest" },
    founded: { ru: "Дольше всех", uz: "Eng tajribali", en: "Longest running" },
    certificates: { ru: "Больше всех", uz: "Eng koʻp", en: "Most" },
  },
  foreignYes: { ru: "Принимает", uz: "Qabul qiladi", en: "Welcomes them" },
  notStated: { ru: "Не указано", uz: "Koʻrsatilmagan", en: "Not stated" },
  from: { ru: "от {p}", uz: "{p} dan", en: "from {p}" },
  since: { ru: "{n} лет работы", uz: "{n} yildan beri", en: "{n} years running" },
  open: { ru: "Страница клиники", uz: "Klinika sahifasi", en: "Clinic page" },
  request: { ru: "Отправить заявку", uz: "Soʻrov yuborish", en: "Send a request" },
};

type Named = { slug?: string; nameEn?: string; nameRu?: string; nameUz?: string };
type Detail = {
  slug: string;
  nameEn: string;
  nameRu: string;
  nameUz?: string;
  city: string;
  cities?: string[];
  logoUrl: string | null;
  photos?: { url: string }[];
  specialties?: (Named & { slug: string })[];
  services?: { priceUsd: number | null; currency?: string | null; unit?: string | null }[];
  doctors?: unknown[];
  branches?: unknown[];
  certificates?: unknown[];
  equipment?: unknown[];
  foundedYear?: number | null;
  languages?: string[];
  responseHours?: number | null;
  medicalTourism?: boolean;
};

type Row = {
  key: string;
  label: string;
  hint?: string;
  cells: (ReactNode | null)[];
  /** When set, the best of these numbers gets a mark (lower or higher wins). */
  best?: { values: (number | null)[]; wins: "low" | "high"; label: string };
};

function ComparePage() {
  const { lang, t } = useLang();
  useSeo({ title: `${t(L.title)} | ${SITE_NAME}`, noindex: true });
  const { c } = Route.useSearch();
  const navigate = Route.useNavigate();
  const slugs = [...new Set((c ?? "").split(",").map((s) => s.trim()).filter(Boolean))].slice(0, MAX);

  const results = useQueries({
    queries: slugs.map((slug) => ({ queryKey: ["clinic", slug], queryFn: () => fetchClinic(slug) as Promise<Detail> })),
  });
  const loading = results.some((r) => r.isLoading);
  const clinics = results.map((r) => r.data).filter((d): d is Detail => Boolean(d));
  const failed = results.some((r) => r.isError);

  const remove = (slug: string) => {
    const rest = slugs.filter((s) => s !== slug);
    void navigate({ search: { c: rest.length ? rest.join(",") : undefined }, replace: true });
  };

  return (
    <div className="sv cmp-page">
      <div className="wrap">
        <nav className="cp-crumbs" aria-label={t({ ru: "Навигационная цепочка", uz: "Sahifa yoʻli", en: "Breadcrumbs" })}>
          <Link to="/" hash="catalog">
            {t(L.catalog)}
          </Link>
          <span aria-hidden="true">
            <Icon name="chevron" size={14} />
          </span>
          <Link to="/saved">{t(L.saved)}</Link>
          <span aria-hidden="true">
            <Icon name="chevron" size={14} />
          </span>
          <span>{t(L.title)}</span>
        </nav>

        <header className="sv-head cmp-head">
          <div>
            <h1>{t(L.title)}</h1>
            {clinics.length >= 2 ? <p>{t(L.lead)}</p> : null}
          </div>
          {clinics.length >= 2 ? <ShareButton title={t(L.title)} label={t(L.share)} done={t(L.copied)} /> : null}
        </header>

        {loading ? <p className="sv-note">{t(L.loading)}</p> : null}
        {!loading && failed && clinics.length ? <p className="sv-note">{t(L.missing)}</p> : null}

        {!loading && clinics.length < 2 ? (
          <div className="sv-empty">
            <span className="sv-empty-icon" aria-hidden="true">
              <Icon name="grid" size={30} />
            </span>
            <h2>{t(L.tooFew)}</h2>
            <p>{t(L.tooFewText)}</p>
            <Link to="/saved" className="pill-btn is-ink">
              {t(L.toSaved)}
              <span className="pill-btn-icon">
                <ArrowIcon />
              </span>
            </Link>
          </div>
        ) : null}

        {!loading && clinics.length >= 2 ? <Board clinics={clinics} lang={lang} t={t} onRemove={remove} /> : null}
      </div>
    </div>
  );
}

function Board({ clinics, lang, t, onRemove }: { clinics: Detail[]; lang: SiteLang; t: (text: Text) => string; onRemove: (slug: string) => void }) {
  const n = clinics.length;
  const companies = clinics.map((clinic) => isTourismCompany(clinic.specialties ?? []));

  // Specialties every compared clinic offers are highlighted, and listed first.
  const specialtySets = clinics.map((clinic) => new Set((clinic.specialties ?? []).map((s) => s.slug)));
  const shared = new Set([...specialtySets[0]!].filter((slug) => specialtySets.every((set) => set.has(slug))));

  const cheapest = clinics.map((clinic) =>
    (clinic.services ?? []).filter((s) => s.priceUsd != null).sort((a, b) => (a.priceUsd as number) - (b.priceUsd as number))[0] ?? null,
  );
  // Prices are only ranked when they are in the same currency.
  const currencies = new Set(cheapest.filter(Boolean).map((s) => s!.currency || "UZS"));
  const year = new Date().getFullYear();
  const count = (list: unknown[] | undefined) => (list?.length ? list.length : null);

  const rows: Row[] = [
    {
      key: "city",
      label: t(L.rows.city),
      cells: clinics.map((clinic) => (clinic.cities?.length ? clinic.cities : [clinic.city]).map((city) => cityName(lang, city)).join(", ") || null),
    },
    {
      key: "specialties",
      label: t(L.rows.specialties),
      hint: shared.size && n > 1 ? t(L.rows.sharedHint) : undefined,
      cells: clinics.map((clinic) => {
        const list = [...(clinic.specialties ?? [])].sort((a, b) => Number(shared.has(b.slug)) - Number(shared.has(a.slug)));
        if (!list.length) return null;
        // The shared ones first, then the rest up to a short list; the clinic page has them all.
        const shown = list.slice(0, Math.max(SPECIALTIES_SHOWN, [...list].filter((s) => shared.has(s.slug)).length));
        return (
          <span className="cmp-chips">
            {shown.map((s) => (
              <span key={s.slug} className={shared.has(s.slug) ? "is-shared" : undefined}>
                {shared.has(s.slug) ? <Check size={12} weight="bold" aria-hidden="true" /> : null}
                {localText(lang, s, "name")}
              </span>
            ))}
            {list.length > shown.length ? <span className="is-more">+{list.length - shown.length}</span> : null}
          </span>
        );
      }),
    },
    {
      key: "price",
      label: t(L.rows.price),
      cells: cheapest.map((service) => (service ? t(L.from).replace("{p}", formatServicePrice(service) ?? "") : null)),
      best: currencies.size === 1 ? { values: cheapest.map((s) => s?.priceUsd ?? null), wins: "low", label: t(L.best.price) } : undefined,
    },
    {
      key: "doctors",
      label: t(L.rows.doctors),
      cells: clinics.map((clinic) => {
        const k = count(clinic.doctors);
        return k ? <Big value={k} unit={countWord(lang, k, { ru: ["специалист", "специалиста", "специалистов"], uz: "mutaxassis", en: ["specialist", "specialists"] })} /> : null;
      }),
      best: { values: clinics.map((clinic) => count(clinic.doctors)), wins: "high", label: t(L.best.doctors) },
    },
    {
      key: "reply",
      label: t(L.rows.reply),
      cells: clinics.map((clinic, i) =>
        clinic.responseHours && !companies[i] ? <Big value={`~${clinic.responseHours}`} unit={t({ ru: "ч", uz: "soat", en: "h" })} /> : null,
      ),
      best: { values: clinics.map((clinic, i) => (companies[i] ? null : clinic.responseHours || null)), wins: "low", label: t(L.best.reply) },
    },
    {
      key: "languages",
      label: t(L.rows.languages),
      cells: clinics.map((clinic, i) => {
        const codes = companies[i] ? companyLanguages(clinic.languages ?? []) : clinic.languages ?? [];
        if (!codes.length) return null;
        return codes.map((code) => languageName(code, lang)).join(", ") + (companies[i] ? ` ${t(COMPANY_LANGUAGES_MORE)}` : "");
      }),
    },
    {
      key: "foreign",
      label: t(L.rows.foreign),
      cells: clinics.map((clinic) =>
        clinic.medicalTourism ? (
          <span className="cmp-yes">
            <Check size={16} weight="bold" aria-hidden="true" />
            {t(L.foreignYes)}
          </span>
        ) : (
          <span className="cmp-none">{t(L.notStated)}</span>
        ),
      ),
    },
    {
      key: "founded",
      label: t(L.rows.founded),
      cells: clinics.map((clinic) =>
        clinic.foundedYear ? (
          <Big value={clinic.foundedYear} unit={year - clinic.foundedYear > 0 ? t(L.since).replace("{n}", String(year - clinic.foundedYear)) : undefined} />
        ) : null,
      ),
      best: { values: clinics.map((clinic) => clinic.foundedYear ?? null), wins: "low", label: t(L.best.founded) },
    },
    {
      key: "branches",
      label: t(L.rows.branches),
      cells: clinics.map((clinic) => {
        const k = count(clinic.branches);
        return k ? <Big value={k} unit={countWord(lang, k, { ru: ["филиал", "филиала", "филиалов"], uz: "filial", en: ["branch", "branches"] })} /> : null;
      }),
    },
    {
      key: "certificates",
      label: t(L.rows.certificates),
      cells: clinics.map((clinic) => {
        const k = count(clinic.certificates);
        return k ? <Big value={k} unit={countWord(lang, k, { ru: ["сертификат", "сертификата", "сертификатов"], uz: "sertifikat", en: ["certificate", "certificates"] })} /> : null;
      }),
      best: { values: clinics.map((clinic) => count(clinic.certificates)), wins: "high", label: t(L.best.certificates) },
    },
    {
      key: "equipment",
      label: t(L.rows.equipment),
      cells: clinics.map((clinic) => {
        const k = count(clinic.equipment);
        return k ? <Big value={k} unit={countWord(lang, k, { ru: ["аппарат", "аппарата", "аппаратов"], uz: "ta uskuna", en: ["device", "devices"] })} /> : null;
      }),
    },
  ].filter((row) => row.cells.some((cell) => cell != null)) as Row[];

  return (
    <div className="cmp" style={{ ["--n" as string]: n }}>
      <div className="cmp-scroll">
        <div className="cmp-grid">
          <div className="cmp-corner" aria-hidden="true" />
          {clinics.map((clinic) => (
            <Head key={clinic.slug} clinic={clinic} lang={lang} removeLabel={t(L.remove)} onRemove={() => onRemove(clinic.slug)} />
          ))}

          {rows.map((row) => {
            const marks = bestOf(row.best);
            return (
              <div key={row.key} className="cmp-row">
                <div className="cmp-label">
                  <span>
                    {row.label}
                    {row.hint ? <small>{row.hint}</small> : null}
                  </span>
                </div>
                {row.cells.map((cell, i) => (
                  <div key={i} className={`cmp-cell${marks.has(i) ? " is-best" : ""}`}>
                    {cell ?? <span className="cmp-none">—</span>}
                    {marks.has(i) ? (
                      <span className="cmp-best">
                        <Medal size={14} weight="fill" aria-hidden="true" />
                        {row.best!.label}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            );
          })}

          <div className="cmp-row cmp-row-actions">
            <div className="cmp-label" aria-hidden="true" />
            {clinics.map((clinic) => (
              <div key={clinic.slug} className="cmp-cell">
                <Link to="/clinics/$slug" params={{ slug: clinic.slug }} hash="lead" className="pill-btn is-ink">
                  {t(L.request)}
                  <span className="pill-btn-icon">
                    <ArrowIcon />
                  </span>
                </Link>
                <Link to="/clinics/$slug" params={{ slug: clinic.slug }} className="cmp-open">
                  {t(L.open)}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The clinic at the top of its column: photo, logo, name, and a cross to take it out of the comparison. */
function Head({ clinic, lang, removeLabel, onRemove }: { clinic: Detail; lang: SiteLang; removeLabel: string; onRemove: () => void }) {
  const name = clinicName(clinic, lang);
  const photo = clinic.photos?.find((p) => hasPhoto(p.url))?.url;
  return (
    <div className="cmp-clinic">
      <div className="cmp-cover">
        {photo ? (
          <FitImage src={photo} className="cmp-photo" />
        ) : (
          <div className="clinic-tile-placeholder">
            <img src="/brand/logo.svg?v=2" alt="" width={52} height={52} />
          </div>
        )}
        {clinic.logoUrl && photo ? <ClinicLogo src={clinic.logoUrl} name={name} className="cmp-logo" wide /> : null}
        <button type="button" className="cmp-remove" aria-label={`${removeLabel}: ${name}`} title={removeLabel} onClick={onRemove}>
          <X size={16} weight="bold" aria-hidden="true" />
        </button>
      </div>
      <Link to="/clinics/$slug" params={{ slug: clinic.slug }} className="cmp-name">
        {name}
      </Link>
    </div>
  );
}

function Big({ value, unit }: { value: ReactNode; unit?: string }) {
  return (
    <span className="cmp-big">
      <b>{value}</b>
      {unit ? <span>{unit}</span> : null}
    </span>
  );
}

/** Which columns hold the best number of a row: only when two or more clinics have one and they differ. */
function bestOf(best: Row["best"]) {
  const marks = new Set<number>();
  if (!best) return marks;
  const known = best.values.filter((v): v is number => v != null);
  if (known.length < 2 || known.every((v) => v === known[0])) return marks;
  const top = best.wins === "low" ? Math.min(...known) : Math.max(...known);
  best.values.forEach((v, i) => {
    if (v === top) marks.add(i);
  });
  return marks;
}

/** Shares the comparison link (the phone's share sheet where there is one, otherwise the link is copied). */
function ShareButton({ title, label, done }: { title: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="pill-btn is-outline cmp-share"
      onClick={async () => {
        const url = window.location.href;
        if (navigator.share) {
          try {
            await navigator.share({ title, url });
            return;
          } catch {
            // Closed without sharing: nothing to do.
            return;
          }
        }
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2200);
        } catch {
          // No clipboard access (an old browser or a blocked permission): the address bar still has the link.
        }
      }}
    >
      <ShareNetwork size={18} weight="bold" aria-hidden="true" />
      {copied ? done : label}
    </button>
  );
}

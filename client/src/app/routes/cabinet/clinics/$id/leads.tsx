import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft,
  Baby,
  CalendarBlank,
  ChatCircleText,
  Check,
  Clock,
  Copy,
  EnvelopeSimple,
  Globe,
  MagnifyingGlass,
  PaperPlaneTilt,
  Phone,
  Quotes,
  Stethoscope,
  Sun,
  TelegramLogo,
  Tray,
  User,
  WhatsappLogo,
} from "@phosphor-icons/react";
import { cabinetMe, fetchCabinetClinic, fetchCabinetLeads, updateCabinetLead, type CabinetLead } from "@/shared/api/cabinet";
import { fetchSpecialties, type Specialty } from "@/shared/api/client";
import { clinicName, countWord, localText, useLang, type Lang, type Text } from "@/shared/i18n/lang";
import { WsLoading, WsToast } from "@/widgets/workspace/Workspace";
import { TelegramConnect } from "@/widgets/cabinet/TelegramConnect";
import {
  CONTACT_TEXT,
  COUNTRY_TEXT,
  DATE_LOCALE,
  DURATION_TEXT,
  GENDER_TEXT,
  HOURS_TEXT,
  LEAD_STATUS_TEXT,
  REPLY_SUBJECT,
  patientLanguage,
  replyTemplate,
} from "@/widgets/cabinet/lead-text";

export const Route = createFileRoute("/cabinet/clinics/$id/leads")({
  // ?lead=<id>: the open request (a Telegram message links straight to it).
  validateSearch: (search: Record<string, unknown>): { lead?: string } => ({
    lead: typeof search.lead === "string" && /^[A-Za-z0-9_-]{6,64}$/.test(search.lead) ? search.lead : undefined,
  }),
  component: CabinetLeadsPage,
});

type Filter = "all" | "new" | "contacted" | "closed";
type Status = "new" | "contacted" | "closed";
const STATUSES: Status[] = ["new", "contacted", "closed"];

const WIDE = "(min-width: 1024px)";
function useWide() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

type Day = "today" | "yesterday" | "week" | "older";
const DAY_TEXT: Record<Day, Text> = {
  today: { uz: "Bugun", ru: "Сегодня", en: "Today" },
  yesterday: { uz: "Kecha", ru: "Вчера", en: "Yesterday" },
  week: { uz: "Shu hafta", ru: "На этой неделе", en: "This week" },
  older: { uz: "Oldinroq", ru: "Раньше", en: "Earlier" },
};

function dayOf(iso: string): Day {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const time = new Date(iso).getTime();
  if (time >= today) return "today";
  if (time >= today - 86_400_000) return "yesterday";
  if (time >= today - 6 * 86_400_000) return "week";
  return "older";
}

/** The clinic's requests as an inbox: an ink head with the counts by status (they filter the list), the list grouped
 *  by day, and the open request: its status as steps, the patient's words and details, how to reach them, and a ready
 *  reply for WhatsApp, Telegram or email. On phones the list, and a request opens over it. In the cabinet's language. */
function CabinetLeadsPage() {
  const { t, lang } = useLang();
  const { id } = Route.useParams();
  const { lead: selectedId } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const wide = useWide();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [toastError, setToastError] = useState<string | null>(null);

  const auth = useQuery({ queryKey: ["cabinet-me"], queryFn: cabinetMe, retry: false });
  const clinic = useQuery({ queryKey: ["cabinet-clinic", id], queryFn: () => fetchCabinetClinic(id), enabled: auth.data === true, retry: false });
  const leads = useQuery({ queryKey: ["cabinet-leads", id], queryFn: () => fetchCabinetLeads(id), enabled: auth.data === true, retry: false, refetchInterval: 60_000 });
  const specialties = useQuery({ queryKey: ["specialties"], queryFn: fetchSpecialties, staleTime: 60 * 60 * 1000 });

  useEffect(() => {
    // Not signed in: to the sign-in, which brings the clinic straight back to this request.
    if (auth.isError || auth.data === false) {
      void navigate({ to: "/cabinet/login", search: { redirect: window.location.pathname + window.location.search } });
    }
  }, [auth.data, auth.isError, navigate]);

  const patch = useMutation({
    mutationFn: (p: { leadId: string; status: Status }) => updateCabinetLead(id, p.leadId, { status: p.status }),
    onSuccess: (_data, p) => {
      qc.setQueryData<CabinetLead[]>(["cabinet-leads", id], (prev) => prev?.map((lead) => (lead.id === p.leadId ? { ...lead, status: p.status } : lead)));
      setToast(`${t({ uz: "Holat", ru: "Статус", en: "Status" })}: ${t(LEAD_STATUS_TEXT[p.status])}`);
    },
    onError: () => setToastError(t({ uz: "Saqlab boʻlmadi. Qayta urinib koʻring.", ru: "Не удалось сохранить. Попробуйте ещё раз.", en: "Could not save. Please try again." })),
  });

  const list = useMemo(() => leads.data ?? [], [leads.data]);
  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: list.length, new: 0, contacted: 0, closed: 0 };
    for (const lead of list) if (lead.status in c) c[lead.status as Status] += 1;
    return c;
  }, [list]);
  const todayCount = useMemo(() => list.filter((lead) => dayOf(lead.createdAt) === "today").length, [list]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, "");
    return list.filter((lead) => {
      if (filter !== "all" && lead.status !== filter) return false;
      if (!q) return true;
      return (
        lead.fullName.toLowerCase().includes(q) ||
        (digits.length >= 3 && lead.phone.replace(/\D/g, "").includes(digits)) ||
        `${lead.symptoms ?? ""} ${lead.medicalNeed ?? ""}`.toLowerCase().includes(q)
      );
    });
  }, [list, filter, query]);
  // The list comes newest first, so each day's group keeps that order.
  const groups = useMemo(() => {
    const byDay = new Map<Day, CabinetLead[]>();
    for (const lead of shown) {
      const day = dayOf(lead.createdAt);
      byDay.set(day, [...(byDay.get(day) ?? []), lead]);
    }
    return [...byDay.entries()];
  }, [shown]);

  // The open request: the one in the address, else (on wide screens) the first in the list.
  const selected = (selectedId ? list.find((lead) => lead.id === selectedId) : undefined) ?? (wide ? shown[0] : undefined);

  // A request opened from Telegram: bring its row into view in the list.
  useEffect(() => {
    if (wide && selectedId && leads.data) document.getElementById(`row-${selectedId}`)?.scrollIntoView({ block: "nearest" });
  }, [wide, selectedId, leads.data]);

  function open(leadId: string | undefined) {
    // On phones each opened request is a step back can undo; on wide screens picking another one replaces it.
    void navigate({ to: "/cabinet/clinics/$id/leads", params: { id }, search: leadId ? { lead: leadId } : {}, replace: wide, resetScroll: !wide });
  }

  if (auth.isLoading || !auth.data) return <WsLoading label={t({ uz: "Tekshirilmoqda…", ru: "Проверяем вход…", en: "Checking your session…" })} />;

  if (clinic.isError) {
    return (
      <div className="cab-empty">
        <Tray size={44} weight="duotone" />
        <h2>{t({ uz: "Bu klinika sizning akkauntingizda emas", ru: "Эта клиника не в вашем аккаунте", en: "This clinic is not in your account" })}</h2>
        <p>
          {t({
            uz: "Ehtimol, boshqa akkaunt bilan kirgansiz. Chiqib, klinikangiz akkaunti bilan qayta kiring.",
            ru: "Возможно, вы вошли под другим аккаунтом. Выйдите и войдите в аккаунт вашей клиники.",
            en: "You may be signed in to another account. Sign out and sign in to your clinic's account.",
          })}
        </p>
        <Link to="/cabinet" className="cab-btn is-ink">
          {t({ uz: "Kabinetga", ru: "В кабинет", en: "To the cabinet" })}
        </Link>
      </div>
    );
  }

  const label = clinic.data ? clinicName(clinic.data, lang) : "";
  const specialtyBySlug = new Map((specialties.data ?? []).map((s) => [s.slug, s]));
  const specialtyOf = (lead: CabinetLead) => (lead.recommendedSpecialty ? specialtyBySlug.get(lead.recommendedSpecialty.slug) ?? lead.recommendedSpecialty : null);
  const phoneDetail = !wide && selected;

  const stats: { value: Filter; label: Text; note: Text }[] = [
    {
      value: "all",
      label: { uz: "Hammasi", ru: "Все", en: "All" },
      note: todayCount ? { uz: `bugun +${todayCount}`, ru: `сегодня +${todayCount}`, en: `today +${todayCount}` } : { uz: "jami soʻrov", ru: "всего заявок", en: "requests in total" },
    },
    { value: "new", label: LEAD_STATUS_TEXT.new, note: { uz: "javob kutmoqda", ru: "ждут ответа", en: "waiting for a reply" } },
    { value: "contacted", label: LEAD_STATUS_TEXT.contacted, note: { uz: "ish jarayonida", ru: "в работе", en: "in progress" } },
    { value: "closed", label: LEAD_STATUS_TEXT.closed, note: { uz: "yakunlangan", ru: "завершены", en: "done" } },
  ];

  return (
    <div className="ld">
      {phoneDetail ? null : (
        <section className="ld-hero">
          <div className="ld-hero-top">
            <div className="min-w-0">
              {label ? <p className="ld-eyebrow">{label}</p> : null}
              <h1>{t({ uz: "Soʻrovlar", ru: "Заявки", en: "Requests" })}</h1>
              <p className="ld-hero-sub">
                {counts.new
                  ? t({ uz: `${counts.new} ta yangi soʻrov javob kutmoqda`, ru: `Новых заявок: ${counts.new} — ждут ответа`, en: `${counts.new} new ${counts.new === 1 ? "request is" : "requests are"} waiting for a reply` })
                  : t({ uz: "Bemorlar klinika sahifasidan yuborgan soʻrovlar", ru: "Заявки, которые пациенты отправили со страницы клиники", en: "Requests patients sent from your clinic page" })}
              </p>
            </div>
            <TelegramConnect clinicId={id} />
          </div>
          {list.length ? (
            <div className="ld-stats" role="tablist" aria-label={t({ uz: "Holat boʻyicha", ru: "По статусу", en: "By status" })}>
              {stats.map((s) => (
                <button key={s.value} type="button" role="tab" aria-selected={filter === s.value} className={`ld-stat is-${s.value}${filter === s.value ? " is-active" : ""}`} onClick={() => setFilter(s.value)}>
                  <span className="ld-stat-label">
                    <i aria-hidden="true" />
                    {t(s.label)}
                  </span>
                  <strong>{counts[s.value]}</strong>
                  <small>{t(s.note)}</small>
                </button>
              ))}
            </div>
          ) : null}
        </section>
      )}

      {leads.isLoading ? <WsLoading label={t({ uz: "Soʻrovlar yuklanmoqda…", ru: "Загружаем заявки…", en: "Loading requests…" })} inline /> : null}
      {leads.isError ? (
        <div className="cab-empty">
          <h2>{t({ uz: "Soʻrovlarni yuklab boʻlmadi", ru: "Не удалось загрузить заявки", en: "Could not load the requests" })}</h2>
          <p>{t({ uz: "Bir daqiqadan keyin sahifani yangilang.", ru: "Обновите страницу через минуту.", en: "Refresh the page in a minute." })}</p>
        </div>
      ) : null}

      {leads.data && list.length === 0 ? (
        <div className="cab-empty">
          <Tray size={44} weight="duotone" />
          <h2>{t({ uz: "Hali soʻrov yoʻq", ru: "Заявок пока нет", en: "No requests yet" })}</h2>
          <p>
            {t({
              uz: "Bemor klinika sahifasida soʻrov qoldirsa, u shu yerda paydo boʻladi. Telegram'ni ulang — darhol xabar olasiz.",
              ru: "Когда пациент оставит заявку на странице клиники, она появится здесь. Подключите Telegram — узнаете сразу.",
              en: "When a patient leaves a request on your clinic page, it shows up here. Connect Telegram to hear about it at once.",
            })}
          </p>
        </div>
      ) : null}

      {list.length ? (
        <div className={`ld-inbox${phoneDetail ? " is-detail" : ""}`}>
          {phoneDetail ? null : (
            <div className="ld-list">
              <label className="ld-search">
                <MagnifyingGlass size={18} aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t({ uz: "Ism, telefon yoki shikoyat", ru: "Имя, телефон или жалоба", en: "Name, phone or complaint" })}
                  aria-label={t({ uz: "Soʻrovlardan qidirish", ru: "Поиск по заявкам", en: "Search the requests" })}
                />
              </label>
              {groups.length === 0 ? (
                <p className="ld-list-empty">{t({ uz: "Bu yerda hech narsa yoʻq", ru: "Здесь ничего нет", en: "Nothing here" })}</p>
              ) : (
                groups.map(([day, items]) => (
                  <div key={day} className="ld-group" role="list" aria-label={t(DAY_TEXT[day])}>
                    <p className="ld-group-label">
                      {t(DAY_TEXT[day])}
                      <span>{items.length}</span>
                    </p>
                    {items.map((lead) => (
                      <LeadRow key={lead.id} lead={lead} active={lead.id === selected?.id} onOpen={() => open(lead.id)} />
                    ))}
                  </div>
                ))
              )}
            </div>
          )}
          {selected ? (
            <LeadDetail
              key={selected.id}
              lead={selected}
              clinicLabel={label}
              specialty={specialtyOf(selected)}
              busy={patch.isPending}
              onBack={wide ? undefined : () => void navigate({ to: "/cabinet/clinics/$id/leads", params: { id }, search: {}, replace: true })}
              onStatus={(status) => patch.mutate({ leadId: selected.id, status })}
            />
          ) : wide ? (
            <div className="ld-detail is-blank">
              <Tray size={44} weight="duotone" />
              <p>{t({ uz: "Soʻrovni tanlang", ru: "Выберите заявку", en: "Pick a request" })}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      <WsToast
        message={toast}
        error={toastError}
        onDone={() => {
          setToast(null);
          setToastError(null);
        }}
      />
    </div>
  );
}

// Written out by hand: browsers often have no Uzbek date words and fall back to English.
const UZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];

/** "5 daqiqa oldin" / "kecha, 14:20" for the last week, then the date; and the full date and time. */
function when(lang: Lang, iso: string) {
  const date = new Date(iso);
  const hm = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  const sameYear = date.getFullYear() === new Date().getFullYear();
  const full = lang === "uz" ? `${date.getDate()}-${UZ_MONTHS[date.getMonth()]}, ${date.getFullYear()}, ${hm}` : date.toLocaleString(DATE_LOCALE[lang], { dateStyle: "long", timeStyle: "short" });
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(minutes / 1440);
  const pick = (text: Text) => text[lang];
  let short: string;
  if (minutes < 1) short = pick({ uz: "hozirgina", ru: "только что", en: "just now" });
  else if (minutes < 60) short = pick({ uz: `${minutes} daq. oldin`, ru: `${minutes} мин назад`, en: `${minutes} min ago` });
  else if (hours < 24) short = pick({ uz: `${hours} soat oldin`, ru: `${hours} ч назад`, en: `${hours} h ago` });
  else if (days < 2) short = pick({ uz: `kecha, ${hm}`, ru: `вчера, ${hm}`, en: `yesterday, ${hm}` });
  else if (days < 7) short = pick({ uz: `${days} kun oldin`, ru: `${days} дн. назад`, en: `${days} days ago` });
  else if (lang === "uz") short = `${date.getDate()}-${UZ_MONTHS[date.getMonth()].slice(0, 3)}${sameYear ? "" : ` ${date.getFullYear()}`}`;
  else short = date.toLocaleDateString(DATE_LOCALE[lang], { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
  return { short, full };
}

/** +998 90 123 45 67 / +7 701 000 00 01; any other number as it was typed. */
function prettyPhone(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("998") && d.length === 12) return `+998 ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10)}`;
  if (d.startsWith("7") && d.length === 11) return `+7 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}`;
  return phone;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

function ChannelIcon({ method, size = 18 }: { method: string; size?: number }) {
  if (method === "whatsapp") return <WhatsappLogo size={size} weight="fill" className="is-wa" />;
  if (method === "telegram") return <TelegramLogo size={size} weight="fill" className="is-tg" />;
  if (method === "email") return <EnvelopeSimple size={size} weight="bold" />;
  return <Phone size={size} weight="bold" />;
}

function statusOf(lead: CabinetLead): Status {
  return STATUSES.includes(lead.status as Status) ? (lead.status as Status) : "new";
}

function countryOf(t: (text: Text) => string, country: string) {
  return COUNTRY_TEXT[country] ? t(COUNTRY_TEXT[country]) : country;
}

function LeadRow({ lead, active, onOpen }: { lead: CabinetLead; active: boolean; onOpen: () => void }) {
  const { t, lang } = useLang();
  const status = statusOf(lead);
  const need = (lead.symptoms || lead.medicalNeed || "").trim();
  return (
    <button type="button" role="listitem" id={`row-${lead.id}`} className={`ld-row is-${status}${active ? " is-active" : ""}`} aria-current={active ? "true" : undefined} onClick={onOpen}>
      <span className={`ld-avatar is-${status}`}>{initials(lead.fullName)}</span>
      <span className="ld-row-body">
        <span className="ld-row-top">
          <strong>{lead.fullName}</strong>
          <time dateTime={lead.createdAt}>{when(lang, lead.createdAt).short}</time>
        </span>
        <span className="ld-row-text">{need || "—"}</span>
        <span className="ld-row-meta">
          <span className={`ld-pill is-${status}`}>{t(LEAD_STATUS_TEXT[status])}</span>
          <span className="ld-row-way">
            <ChannelIcon method={lead.contactMethod} size={14} />
            {countryOf(t, lead.country)}
          </span>
        </span>
      </span>
    </button>
  );
}

function LeadDetail({
  lead,
  clinicLabel,
  specialty,
  busy,
  onBack,
  onStatus,
}: {
  lead: CabinetLead;
  clinicLabel: string;
  specialty: Pick<Specialty, "nameRu" | "nameEn"> | null;
  busy: boolean;
  onBack?: () => void;
  onStatus: (status: Status) => void;
}) {
  const { t, lang } = useLang();
  const [copied, setCopied] = useState(false);
  const status = statusOf(lead);
  const step = STATUSES.indexOf(status);
  const time = when(lang, lead.createdAt);
  const tel = `tel:${lead.phone.replace(/[^\d+]/g, "")}`;
  const need = (lead.symptoms || lead.medicalNeed || "").trim();
  const extra = lead.symptoms && lead.medicalNeed && lead.medicalNeed.trim() !== lead.symptoms.trim() ? lead.medicalNeed.trim() : "";
  const specialtyName = specialty ? localText(lang, specialty, "name") : "";

  const facts: { key: string; icon: React.ReactNode; label: Text; value: string }[] = [];
  if (specialtyName) facts.push({ key: "spec", icon: <Stethoscope size={16} />, label: { uz: "Yoʻnalish", ru: "Направление", en: "Specialty" }, value: specialtyName });
  if (lead.age != null) facts.push({ key: "age", icon: <User size={16} />, label: { uz: "Yoshi", ru: "Возраст", en: "Age" }, value: `${lead.age} ${countWord(lang, lead.age, { ru: ["год", "года", "лет"], uz: "yosh", en: ["year old", "years old"] })}` });
  if (lead.gender && GENDER_TEXT[lead.gender]) facts.push({ key: "gender", icon: <User size={16} />, label: { uz: "Jinsi", ru: "Пол", en: "Gender" }, value: t(GENDER_TEXT[lead.gender]) });
  if (lead.duration && DURATION_TEXT[lead.duration]) facts.push({ key: "dur", icon: <Clock size={16} />, label: { uz: "Qachondan beri", ru: "Как давно", en: "How long" }, value: t(DURATION_TEXT[lead.duration]) });
  if (lead.forChild) facts.push({ key: "child", icon: <Baby size={16} />, label: { uz: "Kim uchun", ru: "Для кого", en: "For whom" }, value: t({ uz: "Bola uchun", ru: "Для ребёнка", en: "For a child" }) });
  if (lead.arrivalDate) facts.push({ key: "arrival", icon: <CalendarBlank size={16} />, label: { uz: "Kelish", ru: "Приезд", en: "Arrival" }, value: `${lead.arrivalType === "approximate" ? "~ " : ""}${lead.arrivalDate}` });
  if (lead.preferredHours && HOURS_TEXT[lead.preferredHours]) facts.push({ key: "hours", icon: <Sun size={16} />, label: { uz: "Qulay vaqt", ru: "Удобное время", en: "Best time" }, value: t(HOURS_TEXT[lead.preferredHours]) });

  return (
    <section className="ld-detail" aria-label={lead.fullName}>
      {onBack ? (
        <button type="button" className="ld-back" onClick={onBack}>
          <ArrowLeft size={18} weight="bold" />
          {t({ uz: "Barcha soʻrovlar", ru: "Все заявки", en: "All requests" })}
        </button>
      ) : null}

      <header className="ld-head">
        <span className={`ld-avatar is-lg is-${status}`}>{initials(lead.fullName)}</span>
        <div className="min-w-0">
          <h2>{lead.fullName}</h2>
          <p className="ld-head-meta">
            <span>
              <Globe size={15} />
              {countryOf(t, lead.country)}
            </span>
            <span>
              <Clock size={15} />
              {time.full}
            </span>
            <span>{lead.source === "checker" ? "Health Checker" : t({ uz: "Klinika sahifasidan", ru: "Со страницы клиники", en: "From the clinic page" })}</span>
          </p>
        </div>
      </header>

      <ol className="ld-steps" aria-label={t({ uz: "Holat", ru: "Статус", en: "Status" })}>
        {STATUSES.map((s, i) => (
          <li key={s} className={i < step ? "is-done" : i === step ? "is-current" : undefined}>
            <button type="button" aria-pressed={status === s} disabled={busy || status === s} onClick={() => onStatus(s)}>
              <i>{i < step ? <Check size={14} weight="bold" /> : i + 1}</i>
              <span>{t(LEAD_STATUS_TEXT[s])}</span>
            </button>
          </li>
        ))}
      </ol>

      <div className="ld-body">
        <div className="ld-main">
          {need ? (
            <div className="ld-quote">
              <p className="ld-label">
                <Quotes size={16} weight="fill" />
                {lead.source === "checker" ? t({ uz: "Bemorning shikoyati", ru: "Жалобы пациента", en: "What the patient feels" }) : t({ uz: "Bemor yozgani", ru: "Что написал пациент", en: "What the patient wrote" })}
              </p>
              <p className="ld-quote-text">{need}</p>
              {extra ? <p className="ld-quote-extra">{extra}</p> : null}
            </div>
          ) : null}

          {facts.length ? (
            <dl className="ld-facts">
              {facts.map((f) => (
                <div key={f.key}>
                  <dt>
                    {f.icon}
                    {t(f.label)}
                  </dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          <div className="ld-card">
            <p className="ld-label">
              <Phone size={16} weight="fill" />
              {t({ uz: "Aloqa", ru: "Контакты", en: "Contact" })}
            </p>
            <div className="ld-phone-row">
              <a className="ld-phone" href={tel}>
                {prettyPhone(lead.phone)}
              </a>
              <div className="ld-phone-actions">
                <a className="cab-btn is-ink" href={tel} onClick={() => status === "new" && onStatus("contacted")}>
                  <Phone size={18} weight="fill" />
                  {t({ uz: "Qoʻngʻiroq", ru: "Позвонить", en: "Call" })}
                </a>
                <button
                  type="button"
                  className="cab-btn"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(lead.phone);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1600);
                    } catch {
                      setCopied(false);
                    }
                  }}
                >
                  {copied ? <Check size={18} weight="bold" /> : <Copy size={18} />}
                  {copied ? t({ uz: "Nusxalandi", ru: "Скопирован", en: "Copied" }) : t({ uz: "Nusxalash", ru: "Копировать", en: "Copy" })}
                </button>
              </div>
            </div>
            <ul className="ld-ways">
              <li className="is-choice">
                <ChannelIcon method={lead.contactMethod} size={20} />
                <span>{t({ uz: "Bemor tanlagan aloqa", ru: "Пациент выбрал", en: "Patient's choice" })}</span>
                <strong>{CONTACT_TEXT[lead.contactMethod] ? t(CONTACT_TEXT[lead.contactMethod]) : lead.contactMethod}</strong>
              </li>
              {lead.telegram ? (
                <li>
                  <TelegramLogo size={20} weight="fill" className="is-tg" />
                  <span>Telegram username</span>
                  <a href={`https://t.me/${lead.telegram}`} target="_blank" rel="noreferrer">
                    @{lead.telegram}
                  </a>
                </li>
              ) : null}
              {lead.telegramPhone ? (
                <li>
                  <TelegramLogo size={20} weight="fill" className="is-tg" />
                  <span>{t({ uz: "Telegram raqami", ru: "Номер в Telegram", en: "Telegram number" })}</span>
                  <a href={`https://t.me/+${lead.telegramPhone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">
                    {prettyPhone(lead.telegramPhone)}
                  </a>
                </li>
              ) : null}
              {lead.email ? (
                <li>
                  <EnvelopeSimple size={20} weight="bold" />
                  <span>Email</span>
                  <a href={`mailto:${lead.email}`}>{lead.email}</a>
                </li>
              ) : null}
            </ul>
          </div>
        </div>

        <ReplyBox lead={lead} clinicLabel={clinicLabel} need={need} onSent={() => status === "new" && onStatus("contacted")} />
      </div>
    </section>
  );
}

type Channel = "whatsapp" | "telegram" | "email";
const MESSAGE_LANGS: { value: Lang; label: string }[] = [
  { value: "uz", label: "Oʻzbekcha" },
  { value: "ru", label: "Русский" },
  { value: "en", label: "English" },
];

/** The reply, on an ink card: the way (the patient's choice comes first and is marked), the message's language (guessed
 *  from the country), the ready text to edit, and one button. WhatsApp and email open with the text filled in; Telegram
 *  cannot take a text, so the text is copied and the chat opens: by the patient's username when they left one, else by
 *  their Telegram number (which only finds people whose number is not hidden). */
function ReplyBox({ lead, clinicLabel, need, onSent }: { lead: CabinetLead; clinicLabel: string; need: string; onSent: () => void }) {
  const { t } = useLang();
  const channels: Channel[] = lead.email ? ["whatsapp", "telegram", "email"] : ["whatsapp", "telegram"];
  const [channel, setChannel] = useState<Channel>(channels.includes(lead.contactMethod as Channel) ? (lead.contactMethod as Channel) : "whatsapp");
  const [msgLang, setMsgLang] = useState<Lang>(patientLanguage(lead.country));
  const [text, setText] = useState(() => replyTemplate(msgLang, { fullName: lead.fullName, clinic: clinicLabel, need }));
  const [edited, setEdited] = useState(false);
  const [copied, setCopied] = useState(false);
  const digits = lead.phone.replace(/\D/g, "");
  const telegramNumber = lead.telegramPhone || lead.phone;

  // The clinic's name may arrive after the box opened: the ready text follows until the clinic edits it.
  useEffect(() => {
    if (!edited) setText(replyTemplate(msgLang, { fullName: lead.fullName, clinic: clinicLabel, need }));
  }, [clinicLabel, msgLang, edited, lead.fullName, need]);

  const href =
    channel === "whatsapp"
      ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
      : channel === "telegram"
        ? lead.telegram
          ? `https://t.me/${lead.telegram}`
          : `https://t.me/+${telegramNumber.replace(/\D/g, "")}`
        : `mailto:${lead.email}?subject=${encodeURIComponent(REPLY_SUBJECT[msgLang])}&body=${encodeURIComponent(text)}`;

  return (
    <div className="ld-reply">
      <p className="ld-reply-title">
        <ChatCircleText size={20} weight="fill" />
        {t({ uz: "Javob yozish", ru: "Ответить пациенту", en: "Reply to the patient" })}
      </p>
      <div className="ld-channels" role="group" aria-label={t({ uz: "Qayerga yozish", ru: "Куда написать", en: "Where to write" })}>
        {channels.map((c) => (
          <button key={c} type="button" className={channel === c ? "is-active" : undefined} aria-pressed={channel === c} onClick={() => setChannel(c)}>
            <ChannelIcon method={c} size={20} />
            <span>
              {t(CONTACT_TEXT[c])}
              {lead.contactMethod === c ? <small>{t({ uz: "bemor tanlagan", ru: "выбор пациента", en: "patient's choice" })}</small> : null}
            </span>
          </button>
        ))}
      </div>
      <div className="ld-langs" role="group" aria-label={t({ uz: "Xabar tili", ru: "Язык сообщения", en: "Message language" })}>
        <span>{t({ uz: "Xabar tili", ru: "Язык сообщения", en: "Message language" })}</span>
        <div>
          {MESSAGE_LANGS.map((l) => (
            <button key={l.value} type="button" className={msgLang === l.value ? "is-active" : undefined} aria-pressed={msgLang === l.value} onClick={() => setMsgLang(l.value)}>
              {l.label}
            </button>
          ))}
        </div>
      </div>
      <textarea
        className="ld-textarea"
        aria-label={t({ uz: "Xabar matni", ru: "Текст сообщения", en: "Message text" })}
        value={text}
        rows={6}
        onChange={(e) => {
          setText(e.target.value);
          setEdited(true);
        }}
      />
      <a
        className={`ld-send is-${channel}`}
        href={href}
        target={channel === "email" ? undefined : "_blank"}
        rel="noreferrer"
        onClick={() => {
          if (channel === "telegram") void navigator.clipboard?.writeText(text).then(() => setCopied(true), () => setCopied(false));
          onSent();
        }}
      >
        {channel === "telegram" ? <TelegramLogo size={21} weight="fill" /> : channel === "whatsapp" ? <WhatsappLogo size={21} weight="fill" /> : <PaperPlaneTilt size={21} weight="fill" />}
        {channel === "whatsapp"
          ? t({ uz: "WhatsApp'da yuborish", ru: "Отправить в WhatsApp", en: "Send on WhatsApp" })
          : channel === "telegram"
            ? t({ uz: "Telegram'da yozish", ru: "Написать в Telegram", en: "Write on Telegram" })
            : t({ uz: "Email yuborish", ru: "Отправить email", en: "Send an email" })}
      </a>
      <p className="ld-reply-hint">
        {channel === "telegram"
          ? copied
            ? t({ uz: "Matn nusxalandi — chatga joylashtiring.", ru: "Текст скопирован — вставьте его в чат.", en: "Text copied: paste it into the chat." })
            : lead.telegram
              ? t({ uz: `Matn nusxalanadi va @${lead.telegram} chati ochiladi.`, ru: `Текст скопируется, откроется чат @${lead.telegram}.`, en: `The text is copied and the chat with @${lead.telegram} opens.` })
              : t({
                  uz: `Bemor username qoldirmagan: chat Telegram raqami (${prettyPhone(telegramNumber)}) orqali ochiladi. Raqami yashirilgan boʻlsa ochilmaydi — unda WhatsApp yoki qoʻngʻiroq.`,
                  ru: `Пациент не оставил username: чат откроется по номеру Telegram (${prettyPhone(telegramNumber)}). Если номер скрыт, чат не найдётся — тогда WhatsApp или звонок.`,
                  en: `No username left: the chat opens by the Telegram number (${prettyPhone(telegramNumber)}). If the number is hidden it will not open, so use WhatsApp or a call.`,
                })
          : t({ uz: "Yuborgach, soʻrov «Bogʻlanildi» boʻladi.", ru: "После отправки заявка станет «На связи».", en: "After sending, the request moves to “In contact”." })}
      </p>
    </div>
  );
}

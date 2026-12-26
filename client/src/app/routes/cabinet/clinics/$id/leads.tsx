import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ChatsCircle, Check, CheckCircle, Copy, MagnifyingGlass, PaperPlaneRight, Phone, Sparkle, Tray } from "@phosphor-icons/react";
import { FaTelegramPlane } from "react-icons/fa";
import { IoLogoWhatsapp, IoMail } from "react-icons/io5";
import { cabinetMe, fetchCabinetClinic, fetchCabinetLeads, updateCabinetLead, type CabinetLead } from "@/shared/api/cabinet";
import { fetchSpecialties, type Specialty } from "@/shared/api/client";
import { clinicName, countWord, localText, useLang, baseLang, type Lang, type Text } from "@/shared/i18n/lang";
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

function isToday(iso: string) {
  const now = new Date();
  return new Date(iso).getTime() >= new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

/** The clinic's requests as a light dashboard: a large title, four count cards that filter (the new ones on the blue
 *  card), the requests as a table (patient, request, way, when, status) and, beside it, the open request in cards:
 *  the patient and the status, what they wrote, how to reach them, and a ready reply. On phones the table becomes a
 *  list and a request opens on its own. In the cabinet's own language. */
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
  const todayCount = useMemo(() => list.filter((lead) => isToday(lead.createdAt)).length, [list]);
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

  // The open request: the one in the address, else (on wide screens) the first in the list.
  const selected = (selectedId ? list.find((lead) => lead.id === selectedId) : undefined) ?? (wide ? shown[0] : undefined);

  // A request opened from Telegram: bring its row into view.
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

  const stats: { value: Filter; icon: React.ReactNode; label: Text; note: Text }[] = [
    { value: "new", icon: <Sparkle size={18} />, label: { uz: "Yangi", ru: "Новые", en: "New" }, note: { uz: "javob kutmoqda", ru: "ждут ответа", en: "waiting for a reply" } },
    { value: "contacted", icon: <ChatsCircle size={18} />, label: { uz: "Bogʻlanildi", ru: "На связи", en: "In contact" }, note: { uz: "ish jarayonida", ru: "в работе", en: "in progress" } },
    { value: "closed", icon: <CheckCircle size={18} />, label: { uz: "Yopilgan", ru: "Закрыты", en: "Closed" }, note: { uz: "yakunlangan", ru: "завершены", en: "done" } },
    {
      value: "all",
      icon: <Tray size={18} />,
      label: { uz: "Hammasi", ru: "Все заявки", en: "All requests" },
      note: todayCount ? { uz: `bugun +${todayCount}`, ru: `сегодня +${todayCount}`, en: `today +${todayCount}` } : { uz: "jami", ru: "всего", en: "in total" },
    },
  ];
  const tableTitle: Record<Filter, Text> = {
    all: { uz: "Barcha soʻrovlar", ru: "Все заявки", en: "All requests" },
    new: { uz: "Yangi soʻrovlar", ru: "Новые заявки", en: "New requests" },
    contacted: { uz: "Bogʻlanilganlar", ru: "На связи", en: "In contact" },
    closed: { uz: "Yopilganlar", ru: "Закрытые", en: "Closed" },
  };

  return (
    <div className="lx">
      {phoneDetail ? null : (
        <>
          <header className="lx-head">
            <div className="min-w-0">
              {label ? <p className="lx-eyebrow">{label}</p> : null}
              <h1>{t({ uz: "Soʻrovlar", ru: "Заявки", en: "Requests" })}</h1>
              <p className="lx-sub">
                {counts.new
                  ? t({ uz: `${counts.new} ta yangi soʻrov javob kutmoqda`, ru: `Новых заявок: ${counts.new} — ждут ответа`, en: `${counts.new} new ${counts.new === 1 ? "request is" : "requests are"} waiting for a reply` })
                  : t({ uz: "Bemorlar klinika sahifasidan yuborgan soʻrovlar", ru: "Заявки, которые пациенты отправили со страницы клиники", en: "Requests patients sent from your clinic page" })}
              </p>
            </div>
            <TelegramConnect clinicId={id} />
          </header>

          {list.length ? (
            <div className="lx-stats" role="tablist" aria-label={t({ uz: "Holat boʻyicha", ru: "По статусу", en: "By status" })}>
              {stats.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  role="tab"
                  aria-selected={filter === s.value}
                  className={`lx-stat is-${s.value}${filter === s.value ? " is-active" : ""}`}
                  onClick={() => setFilter(s.value)}
                >
                  <span className="lx-stat-top">
                    <i>{s.icon}</i>
                    {t(s.label)}
                  </span>
                  <strong>{counts[s.value]}</strong>
                  <small>{t(s.note)}</small>
                </button>
              ))}
            </div>
          ) : null}
        </>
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
        <div className={`lx-main${phoneDetail ? " is-detail" : ""}`}>
          {phoneDetail ? null : (
            <section className="lx-card lx-board" aria-label={t(tableTitle[filter])}>
              <div className="lx-board-head">
                <h2>
                  {t(tableTitle[filter])}
                  <span>{shown.length}</span>
                </h2>
                <label className="lx-search">
                  <MagnifyingGlass size={17} aria-hidden="true" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t({ uz: "Ism, telefon yoki shikoyat", ru: "Имя, телефон или жалоба", en: "Name, phone or complaint" })}
                    aria-label={t({ uz: "Soʻrovlardan qidirish", ru: "Поиск по заявкам", en: "Search the requests" })}
                  />
                </label>
              </div>
              {shown.length === 0 ? (
                <p className="lx-none">{t({ uz: "Hech narsa topilmadi", ru: "Ничего не найдено", en: "Nothing found" })}</p>
              ) : (
                <table className="lx-table">
                  <thead>
                    <tr>
                      <th className="is-who">{t({ uz: "Bemor", ru: "Пациент", en: "Patient" })}</th>
                      <th className="is-need">{t({ uz: "Soʻrov", ru: "Запрос", en: "Request" })}</th>
                      <th className="is-way">{t({ uz: "Aloqa", ru: "Связь", en: "Contact" })}</th>
                      <th className="is-when">{t({ uz: "Qachon", ru: "Когда", en: "When" })}</th>
                      <th className="is-state">{t({ uz: "Holat", ru: "Статус", en: "Status" })}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((lead) => (
                      <LeadRow key={lead.id} lead={lead} active={lead.id === selected?.id} onOpen={() => open(lead.id)} />
                    ))}
                  </tbody>
                </table>
              )}
            </section>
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
            <div className="lx-card lx-blank">
              <Tray size={40} weight="duotone" />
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

function statusOf(lead: CabinetLead): Status {
  return STATUSES.includes(lead.status as Status) ? (lead.status as Status) : "new";
}

function countryOf(t: (text: Text) => string, country: string) {
  return COUNTRY_TEXT[country] ? t(COUNTRY_TEXT[country]) : country;
}

type Brand = "whatsapp" | "telegram" | "email";
const BRAND_MARK = { whatsapp: IoLogoWhatsapp, telegram: FaTelegramPlane, email: IoMail } as const;
const isBrand = (method: string): method is Brand => method === "whatsapp" || method === "telegram" || method === "email";

/** How to reach the patient. WhatsApp, Telegram and email are their own marks (react-icons): in "dot" a white mark on a
 *  circle of the app's colour, in "mark" the mark alone in that colour. The phone is a plain line glyph. */
function WayIcon({ method, look }: { method: string; look: "mark" | "dot" }) {
  if (!isBrand(method)) return <Phone className="lx-way-phone" size={look === "dot" ? 18 : 16} weight={look === "dot" ? "fill" : "bold"} aria-hidden="true" />;
  const Mark = BRAND_MARK[method];
  return (
    <span className={`lx-brand is-${look} is-${method}`} aria-hidden="true">
      <Mark size={look === "dot" ? 17 : 16} />
    </span>
  );
}

/** A round button that copies a value and shows a tick for a moment. */
function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={`lx-round${done ? " is-done" : ""}`}
      aria-label={label}
      title={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          window.setTimeout(() => setDone(false), 1500);
        } catch {
          setDone(false);
        }
      }}
    >
      {done ? <Check size={18} weight="bold" /> : <Copy size={18} />}
    </button>
  );
}

function LeadRow({ lead, active, onOpen }: { lead: CabinetLead; active: boolean; onOpen: () => void }) {
  const { t, lang } = useLang();
  const status = statusOf(lead);
  const need = (lead.symptoms || lead.medicalNeed || "").trim();
  return (
    <tr id={`row-${lead.id}`} className={`lx-row is-${status}${active ? " is-active" : ""}`} onClick={onOpen}>
      <td className="is-who">
        <button
          type="button"
          className="lx-who"
          aria-current={active ? "true" : undefined}
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
          }}
        >
          <span className="lx-avatar">{initials(lead.fullName)}</span>
          <span className="lx-who-text">
            <strong>{lead.fullName}</strong>
            <small>{countryOf(t, lead.country)}</small>
          </span>
        </button>
      </td>
      <td className="is-need">{need || "—"}</td>
      <td className="is-way">
        <span className="lx-way">
          <WayIcon method={lead.contactMethod} look="mark" />
          <span>{CONTACT_TEXT[lead.contactMethod] ? t(CONTACT_TEXT[lead.contactMethod]) : lead.contactMethod}</span>
        </span>
      </td>
      <td className="is-when">
        <time dateTime={lead.createdAt}>{when(baseLang(lang), lead.createdAt).short}</time>
      </td>
      <td className="is-state">
        <span className={`lx-state is-${status}`}>{t(LEAD_STATUS_TEXT[status])}</span>
      </td>
    </tr>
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
  const status = statusOf(lead);
  const time = when(baseLang(lang), lead.createdAt);
  const tel = `tel:${lead.phone.replace(/[^\d+]/g, "")}`;
  const need = (lead.symptoms || lead.medicalNeed || "").trim();
  const extra = lead.symptoms && lead.medicalNeed && lead.medicalNeed.trim() !== lead.symptoms.trim() ? lead.medicalNeed.trim() : "";
  const specialtyName = specialty ? localText(lang, specialty, "name") : "";
  const copy = t({ uz: "Nusxalash", ru: "Скопировать", en: "Copy" });

  const facts: { key: string; label: Text; value: string }[] = [];
  if (specialtyName) facts.push({ key: "spec", label: { uz: "Yoʻnalish", ru: "Направление", en: "Specialty" }, value: specialtyName });
  if (lead.age != null) facts.push({ key: "age", label: { uz: "Yoshi", ru: "Возраст", en: "Age" }, value: `${lead.age} ${countWord(lang, lead.age, { ru: ["год", "года", "лет"], uz: "yosh", en: ["year old", "years old"] })}` });
  if (lead.gender && GENDER_TEXT[lead.gender]) facts.push({ key: "gender", label: { uz: "Jinsi", ru: "Пол", en: "Gender" }, value: t(GENDER_TEXT[lead.gender]) });
  if (lead.duration && DURATION_TEXT[lead.duration]) facts.push({ key: "dur", label: { uz: "Qachondan beri", ru: "Как давно", en: "How long" }, value: t(DURATION_TEXT[lead.duration]) });
  if (lead.forChild) facts.push({ key: "child", label: { uz: "Kim uchun", ru: "Для кого", en: "For whom" }, value: t({ uz: "Bola uchun", ru: "Для ребёнка", en: "For a child" }) });
  if (lead.arrivalDate) facts.push({ key: "arrival", label: { uz: "Kelish", ru: "Приезд", en: "Arrival" }, value: `${lead.arrivalType === "approximate" ? "~ " : ""}${lead.arrivalDate}` });
  if (lead.preferredHours && HOURS_TEXT[lead.preferredHours]) facts.push({ key: "hours", label: { uz: "Qulay vaqt", ru: "Удобное время", en: "Best time" }, value: t(HOURS_TEXT[lead.preferredHours]) });
  const source = lead.source === "checker" ? "Health Checker" : t({ uz: "klinika sahifasidan", ru: "со страницы клиники", en: "from the clinic page" });

  return (
    <aside className="lx-side" aria-label={lead.fullName}>
      {onBack ? (
        <button type="button" className="lx-back" onClick={onBack}>
          <ArrowLeft size={18} weight="bold" />
          {t({ uz: "Barcha soʻrovlar", ru: "Все заявки", en: "All requests" })}
        </button>
      ) : null}

      <section className="lx-card lx-person">
        <div className="lx-person-top">
          <span className="lx-avatar is-lg">{initials(lead.fullName)}</span>
          <div className="min-w-0">
            <h2>{lead.fullName}</h2>
            <p>
              {countryOf(t, lead.country)} · {time.full}
            </p>
            <p>{source}</p>
          </div>
        </div>
        <div className="lx-pills" role="group" aria-label={t({ uz: "Holat", ru: "Статус", en: "Status" })}>
          {STATUSES.map((s) => (
            <button key={s} type="button" className={`is-${s}${status === s ? " is-active" : ""}`} aria-pressed={status === s} disabled={busy || status === s} onClick={() => onStatus(s)}>
              <i aria-hidden="true" />
              {t(LEAD_STATUS_TEXT[s])}
            </button>
          ))}
        </div>
      </section>

      {need || facts.length ? (
        <section className="lx-card">
          <h3 className="lx-card-title">{lead.source === "checker" ? t({ uz: "Bemorning shikoyati", ru: "Жалобы пациента", en: "What the patient feels" }) : t({ uz: "Soʻrov", ru: "Запрос", en: "Request" })}</h3>
          {need ? <p className="lx-need-text">{need}</p> : null}
          {extra ? <p className="lx-need-extra">{extra}</p> : null}
          {facts.length ? (
            <ul className="lx-facts">
              {facts.map((f) => (
                <li key={f.key}>
                  <small>{t(f.label)}</small>
                  <b>{f.value}</b>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <section className="lx-card">
        <h3 className="lx-card-title">{t({ uz: "Aloqa", ru: "Контакты", en: "Contact" })}</h3>
        <div className="lx-phone">
          <div className="min-w-0">
            <small>{t({ uz: "Telefon", ru: "Телефон", en: "Phone" })}</small>
            <a href={tel}>{prettyPhone(lead.phone)}</a>
          </div>
          <div className="lx-round-row">
            <a className="lx-round is-ink" href={tel} aria-label={t({ uz: "Qoʻngʻiroq qilish", ru: "Позвонить", en: "Call" })} title={t({ uz: "Qoʻngʻiroq qilish", ru: "Позвонить", en: "Call" })} onClick={() => status === "new" && onStatus("contacted")}>
              <Phone size={18} weight="fill" />
            </a>
            <CopyButton value={lead.phone} label={copy} />
          </div>
        </div>
        {lead.telegram || lead.telegramPhone || lead.email ? (
          <ul className="lx-lines">
            {lead.telegram ? (
              <li>
                <WayIcon method="telegram" look="dot" />
                <span>
                  <small>Telegram</small>
                  <a href={`https://t.me/${lead.telegram}`} target="_blank" rel="noreferrer">
                    @{lead.telegram}
                  </a>
                </span>
                <CopyButton value={`@${lead.telegram}`} label={copy} />
              </li>
            ) : null}
            {lead.telegramPhone ? (
              <li>
                <WayIcon method="telegram" look="dot" />
                <span>
                  <small>{t({ uz: "Telegram raqami", ru: "Номер в Telegram", en: "Telegram number" })}</small>
                  <a href={`https://t.me/+${lead.telegramPhone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">
                    {prettyPhone(lead.telegramPhone)}
                  </a>
                </span>
                <CopyButton value={lead.telegramPhone} label={copy} />
              </li>
            ) : null}
            {lead.email ? (
              <li>
                <WayIcon method="email" look="dot" />
                <span>
                  <small>Email</small>
                  <a href={`mailto:${lead.email}`}>{lead.email}</a>
                </span>
                <CopyButton value={lead.email} label={copy} />
              </li>
            ) : null}
          </ul>
        ) : null}
        <p className="lx-pref">
          {t({ uz: "Bemor tanlagan aloqa:", ru: "Пациент выбрал связь:", en: "The patient prefers:" })} <b>{CONTACT_TEXT[lead.contactMethod] ? t(CONTACT_TEXT[lead.contactMethod]) : lead.contactMethod}</b>
        </p>
      </section>

      <ReplyBox lead={lead} clinicLabel={clinicLabel} need={need} onSent={() => status === "new" && onStatus("contacted")} />
    </aside>
  );
}

const MESSAGE_LANGS: { value: Lang; label: string }[] = [
  { value: "uz", label: "Oʻzbekcha" },
  { value: "ru", label: "Русский" },
  { value: "en", label: "English" },
];

/** The ready reply: its language (guessed from the country), the text to edit, the way to send it (round app buttons,
 *  the patient's choice picked first) and the blue send pill. WhatsApp and email open with the text filled in; Telegram
 *  cannot take a text, so the text is copied and the chat opens: by the patient's username when they left one, else by
 *  their Telegram number (which only finds people whose number is not hidden). */
function ReplyBox({ lead, clinicLabel, need, onSent }: { lead: CabinetLead; clinicLabel: string; need: string; onSent: () => void }) {
  const { t } = useLang();
  const channels: Brand[] = lead.email ? ["whatsapp", "telegram", "email"] : ["whatsapp", "telegram"];
  const [channel, setChannel] = useState<Brand>(channels.includes(lead.contactMethod as Brand) ? (lead.contactMethod as Brand) : "whatsapp");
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
  const sendLabel =
    channel === "whatsapp"
      ? t({ uz: "WhatsApp'da yuborish", ru: "Отправить в WhatsApp", en: "Send on WhatsApp" })
      : channel === "telegram"
        ? t({ uz: "Telegram'da yozish", ru: "Написать в Telegram", en: "Write on Telegram" })
        : t({ uz: "Email yuborish", ru: "Отправить email", en: "Send an email" });

  return (
    <section className="lx-card lx-reply">
      <h3 className="lx-card-title">{t({ uz: "Javob yozish", ru: "Ответ пациенту", en: "Reply" })}</h3>
      <div className="lx-pills is-small" role="group" aria-label={t({ uz: "Xabar tili", ru: "Язык сообщения", en: "Message language" })}>
        {MESSAGE_LANGS.map((l) => (
          <button key={l.value} type="button" className={msgLang === l.value ? "is-active" : undefined} aria-pressed={msgLang === l.value} onClick={() => setMsgLang(l.value)}>
            {l.label}
          </button>
        ))}
      </div>
      <textarea
        className="lx-text"
        aria-label={t({ uz: "Xabar matni", ru: "Текст сообщения", en: "Message text" })}
        value={text}
        rows={6}
        onChange={(e) => {
          setText(e.target.value);
          setEdited(true);
        }}
      />
      <div className="lx-send-row">
        <div className="lx-channels" role="group" aria-label={t({ uz: "Qayerga yozish", ru: "Куда написать", en: "Where to write" })}>
          {channels.map((c) => {
            const Mark = BRAND_MARK[c];
            return (
              <button key={c} type="button" className={`lx-brand-btn is-${c}${channel === c ? " is-picked" : ""}`} aria-pressed={channel === c} aria-label={t(CONTACT_TEXT[c])} title={t(CONTACT_TEXT[c])} onClick={() => setChannel(c)}>
                <Mark size={21} aria-hidden="true" />
              </button>
            );
          })}
        </div>
        <a
          className="lx-send"
          href={href}
          target={channel === "email" ? undefined : "_blank"}
          rel="noreferrer"
          onClick={() => {
            if (channel === "telegram") void navigator.clipboard?.writeText(text).then(() => setCopied(true), () => setCopied(false));
            onSent();
          }}
        >
          {sendLabel}
          <PaperPlaneRight size={17} weight="fill" />
        </a>
      </div>
      <p className="lx-hint">
        {channel === "telegram" && copied
          ? t({ uz: "Matn nusxalandi — Telegram chatiga joylashtiring.", ru: "Текст скопирован — вставьте его в чат Telegram.", en: "Text copied: paste it into the Telegram chat." })
          : channel === "telegram" && !lead.telegram
            ? t({
                uz: `Username yoʻq: chat raqam (${prettyPhone(telegramNumber)}) orqali ochiladi, raqam yashirilgan boʻlsa topilmaydi.`,
                ru: `Username нет: чат откроется по номеру (${prettyPhone(telegramNumber)}), если номер скрыт — не найдётся.`,
                en: `No username: the chat opens by number (${prettyPhone(telegramNumber)}) and is not found if the number is hidden.`,
              })
            : t({ uz: "Yuborgach, soʻrov «Bogʻlanildi» boʻladi.", ru: "После отправки заявка станет «На связи».", en: "After sending, the request moves to “In contact”." })}
      </p>
    </section>
  );
}

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { ChatsCircle, CheckCircle, MagnifyingGlass, Sparkle, Tray } from "@phosphor-icons/react";
import { adminMe, fetchAdminLeads } from "@/shared/api/cabinet";
import { WayIcon, initials, prettyPhone, when } from "@/widgets/cabinet/lead-parts";
import { CONTACT_TEXT, LEAD_STATUS_TEXT } from "@/widgets/cabinet/lead-text";
import { LeadPanel } from "@/widgets/moderation/LeadPanel";
import { WsLoading, WsNote, WsToast } from "@/widgets/workspace/Workspace";

type Search = { status?: string; source?: string; q?: string; lead?: string };
const word = (value: unknown) => (typeof value === "string" && value ? value : undefined);

export const Route = createFileRoute("/moderation/leads/")({
  // ?lead=<id>: the open request.
  validateSearch: (search: Record<string, unknown>): Search => ({
    status: word(search.status),
    source: word(search.source),
    q: word(search.q),
    lead: typeof search.lead === "string" && /^[A-Za-z0-9_-]{6,64}$/.test(search.lead) ? search.lead : undefined,
  }),
  component: AdminLeadsPage,
});

const STATS = [
  { value: "new", label: "Новые", note: "ждут ответа", icon: <Sparkle size={18} /> },
  { value: "contacted", label: "На связи", note: "в работе", icon: <ChatsCircle size={18} /> },
  { value: "closed", label: "Закрыты", note: "завершены", icon: <CheckCircle size={18} /> },
  { value: undefined, label: "Все заявки", note: "всего", icon: <Tray size={18} /> },
];
const SOURCES = [
  { value: undefined, label: "Все" },
  { value: "catalog", label: "Каталог" },
  { value: "checker", label: "Health Checker" },
];

/** Every patient request: count cards that filter, one table, and the request itself in a panel over it. */
function AdminLeadsPage() {
  const navigate = useNavigate();
  const { lead: openId, ...filters } = Route.useSearch();
  const [q, setQ] = useState(filters.q || "");
  const [toast, setToast] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);
  const auth = useQuery({ queryKey: ["admin-me"], queryFn: adminMe, retry: false });
  const leads = useQuery({
    queryKey: ["admin-leads", filters],
    queryFn: () => fetchAdminLeads(filters),
    enabled: auth.data === true,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  useEffect(() => {
    if (auth.isError || auth.data === false) void navigate({ to: "/moderation/login" });
  }, [auth.data, auth.isError, navigate]);

  // The search runs by itself a moment after the typing stops.
  const applied = filters.q || "";
  useEffect(() => {
    const next = q.trim();
    if (next === applied) return;
    const timer = window.setTimeout(() => void navigate({ to: "/moderation/leads", search: (prev: Search) => ({ ...prev, q: next || undefined }), replace: true, resetScroll: false }), 350);
    return () => window.clearTimeout(timer);
  }, [q, applied, navigate]);

  if (auth.isLoading || !auth.data) return <WsLoading label="Проверка сессии…" />;

  const go = (next: Search) => void navigate({ to: "/moderation/leads", search: { ...filters, lead: openId, ...next }, resetScroll: false });
  const items = leads.data?.items ?? [];
  const counts = leads.data?.counts ?? {};
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const current = filters.status ? counts[filters.status] ?? 0 : total;
  const active = STATS.find((s) => s.value === filters.status) ?? STATS[3];

  return (
    <div className="lx">
      <header className="lx-head">
        <div className="min-w-0">
          <h1>Заявки</h1>
          <p className="lx-sub">Обращения пациентов ко всем клиникам</p>
        </div>
      </header>

      <div className="lx-stats" role="group" aria-label="Фильтр по статусу">
        {STATS.map((s) => (
          <button key={s.label} type="button" aria-pressed={filters.status === s.value} className={`lx-stat is-${s.value ?? "all"}${filters.status === s.value ? " is-active" : ""}`} onClick={() => go({ status: s.value })}>
            <span className="lx-stat-top">
              <i>{s.icon}</i>
              {s.label}
            </span>
            <strong>{leads.data ? (s.value ? counts[s.value] ?? 0 : total) : "–"}</strong>
            <small>{s.note}</small>
          </button>
        ))}
      </div>

      <section className="lx-card lx-board" aria-label={active.label}>
        <div className="lx-board-head">
          <h2>
            {active.label}
            <span>{current}</span>
          </h2>
          <div className="lx-tools">
            <div className="lx-pills" role="group" aria-label="Источник">
              {SOURCES.map((s) => (
                <button key={s.label} type="button" aria-pressed={filters.source === s.value} className={filters.source === s.value ? "is-active" : undefined} onClick={() => go({ source: s.value })}>
                  {s.label}
                </button>
              ))}
            </div>
            <label className="lx-search">
              <MagnifyingGlass size={17} aria-hidden="true" />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Имя, телефон или клиника" aria-label="Поиск по заявкам" />
            </label>
          </div>
        </div>

        {leads.isLoading ? <WsLoading label="Загружаем заявки…" /> : null}
        {leads.isError ? <WsNote tone="danger" title="Не удалось загрузить заявки" /> : null}
        {leads.data && !items.length ? <p className="lx-none">{applied || filters.status || filters.source ? "По этим условиям ничего не нашлось" : "Заявок пока нет"}</p> : null}
        {items.length ? (
          <table className="lx-table is-leads">
            <thead>
              <tr>
                <th className="is-who">Пациент</th>
                <th className="is-clinic">Клиника</th>
                <th className="is-need">Запрос</th>
                <th className="is-way">Связь</th>
                <th className="is-when">Когда</th>
                <th className="is-state">Статус</th>
              </tr>
            </thead>
            <tbody>
              {items.map((lead) => (
                <tr key={lead.id} className={`lx-row is-${lead.status}${lead.id === openId ? " is-active" : ""}`} onClick={() => go({ lead: lead.id })}>
                  <td className="is-who">
                    <button type="button" className="lx-who" aria-haspopup="dialog">
                      <span className="lx-avatar">{initials(lead.fullName)}</span>
                      <span className="lx-who-text">
                        <strong>{lead.fullName}</strong>
                        <small>{prettyPhone(lead.phone)}</small>
                      </span>
                    </button>
                  </td>
                  <td className="is-clinic">{lead.clinic?.nameRu || lead.clinic?.nameEn || "—"}</td>
                  <td className="is-need">{(lead.symptoms || lead.medicalNeed || "").trim() || "—"}</td>
                  <td className="is-way">
                    <span className="lx-way">
                      <WayIcon method={lead.contactMethod} look="mark" />
                      {CONTACT_TEXT[lead.contactMethod]?.ru ?? lead.contactMethod}
                    </span>
                  </td>
                  <td className="is-when">
                    <time dateTime={lead.createdAt}>{when("ru", lead.createdAt).short}</time>
                  </td>
                  <td className="is-state">
                    <span className={`lx-state is-${lead.status}`}>{LEAD_STATUS_TEXT[lead.status]?.ru ?? lead.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {current > items.length && items.length ? <p className="lx-note">Показаны последние {items.length}. Чтобы найти более старую заявку, воспользуйтесь поиском.</p> : null}
      </section>

      {openId ? <LeadPanel key={openId} id={openId} onClose={() => go({ lead: undefined })} onSaved={setToast} /> : null}
      <WsToast message={toast} onDone={clearToast} />
    </div>
  );
}

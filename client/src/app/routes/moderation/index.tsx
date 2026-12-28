import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { CaretRight, CheckCircle, Globe, HourglassMedium, MagnifyingGlass, PencilSimple, Stack } from "@phosphor-icons/react";
import { adminMe, fetchModerationQueue } from "@/shared/api/cabinet";
import { cityName } from "@/shared/lib/cities";
import { ClinicLogo } from "@/shared/ui/ClinicLogo";
import { STATUS_LABELS_RU } from "@/shared/ui/StatusBadge";
import { when } from "@/widgets/cabinet/lead-parts";
import { WsLoading, WsNote } from "@/widgets/workspace/Workspace";

export const Route = createFileRoute("/moderation/")({
  component: ModerationQueuePage,
});

const STATS = [
  { value: "moderation", label: "На проверке", icon: <HourglassMedium size={18} /> },
  { value: "needs_changes", label: "На доработке", icon: <PencilSimple size={18} /> },
  { value: "approved", label: "Одобрены", icon: <CheckCircle size={18} /> },
  { value: "published", label: "На сайте", icon: <Globe size={18} /> },
  { value: "all", label: "Все клиники", icon: <Stack size={18} /> },
];

/** The clinics by review status: count cards that filter, then one table; a row opens the clinic. */
function ModerationQueuePage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState("moderation");
  const [q, setQ] = useState("");
  const auth = useQuery({ queryKey: ["admin-me"], queryFn: adminMe, retry: false });
  const queue = useQuery({ queryKey: ["moderation-queue"], queryFn: () => fetchModerationQueue("all"), enabled: auth.data === true, refetchInterval: 60_000 });

  useEffect(() => {
    if (auth.isError || auth.data === false) void navigate({ to: "/moderation/login" });
  }, [auth.data, auth.isError, navigate]);

  if (auth.isLoading || !auth.data) return <WsLoading label="Проверка сессии…" />;

  const all = queue.data ?? [];
  const count = (value: string) => (value === "all" ? all.length : all.filter((c) => c.status === value).length);
  const waiting = count("moderation");
  const needle = q.trim().toLowerCase();
  const list = all.filter(
    (c) => (status === "all" || c.status === status) && (!needle || `${c.nameRu} ${c.nameEn} ${c.city} ${cityName("ru", c.city)}`.toLowerCase().includes(needle)),
  );
  const active = STATS.find((s) => s.value === status)!;

  return (
    <div className="lx">
      <header className="lx-head">
        <div className="min-w-0">
          <h1>Клиники</h1>
          <p className="lx-sub">{queue.data ? (waiting ? `Ждут проверки: ${waiting}` : "Все клиники проверены") : "Проверка и публикация профилей"}</p>
        </div>
      </header>

      <div className="lx-stats is-five" role="group" aria-label="Фильтр по статусу">
        {STATS.map((s) => (
          <button key={s.value} type="button" aria-pressed={status === s.value} className={`lx-stat${s.value === "moderation" ? " is-new" : ""}${status === s.value ? " is-active" : ""}`} onClick={() => setStatus(s.value)}>
            <span className="lx-stat-top">
              <i>{s.icon}</i>
              {s.label}
            </span>
            <strong>{queue.data ? count(s.value) : "–"}</strong>
          </button>
        ))}
      </div>

      <section className="lx-card lx-board" aria-label={active.label}>
        <div className="lx-board-head">
          <h2>
            {active.label}
            <span>{list.length}</span>
          </h2>
          <label className="lx-search">
            <MagnifyingGlass size={17} aria-hidden="true" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Клиника или город" aria-label="Поиск клиники" />
          </label>
        </div>

        {queue.isLoading ? <WsLoading label="Загружаем клиники…" /> : null}
        {queue.isError ? <WsNote tone="danger" title="Не удалось загрузить клиники" /> : null}
        {queue.data && !list.length ? <p className="lx-none">{needle ? "Ничего не нашлось" : status === "moderation" ? "Новых клиник на проверку нет" : "Здесь пока пусто"}</p> : null}
        {list.length ? (
          <table className="lx-table is-queue">
            <thead>
              <tr>
                <th className="is-who">Клиника</th>
                <th className="is-num">Филиалы</th>
                <th className="is-num">Врачи</th>
                <th className="is-when">Обновлено</th>
                <th className="is-state">Статус</th>
                <th className="is-act" aria-label="Открыть" />
              </tr>
            </thead>
            <tbody>
              {list.map((c) => {
                const name = c.nameRu || c.nameEn;
                return (
                  <tr key={c.id} className="lx-row" onClick={() => void navigate({ to: "/moderation/$id", params: { id: c.id } })}>
                    <td className="is-who">
                      <button type="button" className="lx-who">
                        <ClinicLogo src={c.logoUrl} name={name} className="lx-logo" />
                        <span className="lx-who-text">
                          <strong>{name}</strong>
                          <small>{cityName("ru", c.city)}</small>
                        </span>
                      </button>
                    </td>
                    <td className="is-num">{c.branchCount ?? 0}</td>
                    <td className="is-num">{c.doctorCount ?? 0}</td>
                    <td className="is-when">
                      <time dateTime={c.updatedAt}>{when("ru", c.updatedAt).short}</time>
                    </td>
                    <td className="is-state">
                      <span className={`lx-state is-${c.status}`}>{STATUS_LABELS_RU[c.status]}</span>
                    </td>
                    <td className="is-act">
                      <span className="lx-round is-go" aria-hidden="true">
                        <CaretRight size={17} weight="bold" />
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}
      </section>
    </div>
  );
}

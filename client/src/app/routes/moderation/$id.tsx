import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowSquareOut, ArrowUUpLeft, Check, MapPin } from "@phosphor-icons/react";
import { adminMe, approveClinic, fetchModerationClinic, publishClinic, rejectClinic, unpublishClinic, type ModerationChecklist } from "@/shared/api/cabinet";
import { cityName } from "@/shared/lib/cities";
import { ClinicLogo } from "@/shared/ui/ClinicLogo";
import { Modal, askConfirm } from "@/shared/ui/Modal";
import { STATUS_LABELS_RU } from "@/shared/ui/StatusBadge";
import { CabinetAccessPanel, TelegramPanel } from "@/widgets/telegram/TelegramPanel";
import { ClinicPreview } from "@/widgets/clinic-form/ClinicPreview";
import { WsIcon, WsLoading, WsNote, WsToast } from "@/widgets/workspace/Workspace";
import axios from "axios";

export const Route = createFileRoute("/moderation/$id")({
  component: ModerationDetailPage,
});

const ACTION_LABELS: Record<string, string> = {
  submit: "Отправлено на модерацию",
  approve: "Одобрено",
  reject: "Возврат на доработку",
  publish: "Опубликовано",
  unpublish: "Снято с публикации",
};

/* The server sends the checklist in English (the cabinet reads it too); moderation shows it in Russian by key. */
const CHECK_LABELS_RU: Record<string, string> = {
  name: "Название клиники",
  logo: "Логотип",
  description: "Описание",
  contacts: "Телефон и email",
  address: "Город и адрес",
  specialties: "Направления",
  branches: "Филиал с адресом, телефоном и направлением",
  photos: "Фото",
  doctors: "Врачи",
  equipment: "Оборудование",
};

type Tab = "profile" | "branches" | "history" | "access";

/** A clinic under review: its profile, branches, history and access as tabs, with the decision and the checklist
 *  always beside them. Every decision is asked once more in a window. */
function ModerationDetailPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("profile");
  const [rejecting, setRejecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const clearNotice = useCallback(() => {
    setMessage(null);
    setError(null);
  }, []);

  const auth = useQuery({ queryKey: ["admin-me"], queryFn: adminMe, retry: false });
  const clinic = useQuery({ queryKey: ["moderation-clinic", id], queryFn: () => fetchModerationClinic(id), enabled: auth.data === true });

  useEffect(() => {
    if (auth.isError || auth.data === false) void navigate({ to: "/moderation/login" });
  }, [auth.data, auth.isError, navigate]);

  if (!auth.data || clinic.isLoading) return <WsLoading label="Загрузка…" />;
  if (!clinic.data) return <WsNote tone="danger" title="Клиника не найдена" />;

  const c = clinic.data;
  const name = c.nameRu || c.nameEn;
  const branches = c.branches || [];
  const logs = c.moderationLogs || [];
  const missing = c.checklist ? c.checklist.required.filter((item) => !item.ok) : [];
  const ready = c.checklist?.ready ?? true;

  async function run(action: () => Promise<unknown>, done: string, failed: string) {
    clearNotice();
    setBusy(true);
    try {
      await action();
      setMessage(done);
      return true;
    } catch (err) {
      const code = axios.isAxiosError(err) ? err.response?.data?.error : null;
      setError(code === "checklist_failed" ? "Нельзя одобрить: не заполнены обязательные пункты" : code === "invalid_status" ? "Статус клиники уже изменился. Данные обновлены." : failed);
      return false;
    } finally {
      // Also after a failure: another moderator may have decided first.
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["moderation-clinic", id] }),
        qc.invalidateQueries({ queryKey: ["moderation-queue"] }),
        qc.invalidateQueries({ queryKey: ["admin-stats"] }),
      ]);
      setBusy(false);
    }
  }

  async function approve() {
    if (!(await askConfirm({ title: "Одобрить клинику?", text: `«${name}» получит статус «Одобрена». На сайте она появится после публикации.`, confirm: "Одобрить" }))) return;
    await run(() => approveClinic(id), "Клиника одобрена", "Не удалось одобрить");
  }
  async function publish() {
    if (!(await askConfirm({ title: "Опубликовать на сайте?", text: `«${name}» появится в каталоге, и пациенты смогут оставлять заявки.`, confirm: "Опубликовать" }))) return;
    await run(() => publishClinic(id), "Опубликовано в каталоге", "Не удалось опубликовать");
  }
  async function unpublish() {
    if (!(await askConfirm({ title: "Снять с публикации?", text: `«${name}» пропадёт из каталога, и пациенты не смогут её найти.`, confirm: "Снять", tone: "danger" }))) return;
    await run(() => unpublishClinic(id), "Снято с публикации", "Не удалось снять с публикации");
  }

  const decision: Record<string, [string, string]> = {
    moderation: ready ? ["Готова к одобрению", "Все обязательные пункты заполнены."] : [`Не хватает пунктов: ${missing.length}`, "Верните клинику на доработку: одобрить её пока нельзя."],
    approved: ["Можно публиковать", "Профиль одобрен, но на сайте его ещё нет."],
    published: ["Клиника на сайте", "Её видят пациенты в каталоге."],
    needs_changes: ["Ждём правок", "Клиника получила комментарий и готовит изменения."],
    draft: ["Черновик", "Клиника ещё не отправила профиль на проверку."],
  };
  const [decisionTitle, decisionText] = decision[c.status] ?? decision.draft;
  const tabs: { value: Tab; label: string; count?: number }[] = [
    { value: "profile", label: "Профиль" },
    { value: "branches", label: "Филиалы", count: branches.length },
    { value: "history", label: "История", count: logs.length },
    { value: "access", label: "Доступ" },
  ];

  return (
    <div className="lx">
      <WsToast message={message} error={error} onDone={clearNotice} />
      <Link to="/moderation" className="lx-back">
        <ArrowLeft size={18} weight="bold" />
        Все клиники
      </Link>
      <header className="lx-head">
        <div className="lx-head-who">
          <ClinicLogo src={c.logoUrl} name={name} className="lx-head-logo" />
          <div className="min-w-0">
            <p className="lx-eyebrow">{cityName("ru", c.city)}</p>
            <h1>{name}</h1>
          </div>
        </div>
        {c.status === "published" ? (
          <div className="lx-head-actions">
            <Link to="/clinics/$slug" params={{ slug: c.slug }} target="_blank" className="cab-btn">
              <ArrowSquareOut size={18} />
              Открыть на сайте
            </Link>
          </div>
        ) : null}
      </header>

      <div className="dk">
        <div className="dk-main">
          <div className="md-tabs" role="group" aria-label="Разделы">
            {tabs.map((item) => (
              <button key={item.value} type="button" aria-pressed={tab === item.value} className={tab === item.value ? "is-active" : undefined} onClick={() => setTab(item.value)}>
                {item.label}
                {item.count != null ? <span>{item.count}</span> : null}
              </button>
            ))}
          </div>

          {tab === "profile" ? <ClinicPreview clinic={c} ru /> : null}

          {tab === "branches" ? (
            <section className="lx-card dk-card">
              {branches.length ? (
                <ul className="ce-items">
                  {branches.map((b) => (
                    <li key={b.id}>
                      <span className="ce-initial">
                        <MapPin size={19} />
                      </span>
                      <div className="min-w-0">
                        <strong>{b.nameRu || b.nameEn}</strong>
                        <small>{[cityName("ru", b.city), b.addressRu || b.addressEn, b.phone].filter(Boolean).join(" · ")}</small>
                        <small>
                          Направлений: {b.specialtyCount ?? b.specialties?.length ?? 0} · врачей: {b.doctorCount ?? 0} · фото: {b.photoCount ?? 0}
                        </small>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="ce-empty">Филиалов нет. Без филиала клинику нельзя одобрить.</p>
              )}
            </section>
          ) : null}

          {tab === "history" ? (
            <section className="lx-card dk-card">
              {logs.length ? (
                <ul className="ws-timeline !mt-0">
                  {logs.map((log) => (
                    <li key={log.id}>
                      <strong>{ACTION_LABELS[log.action] || log.action}</strong>
                      <small>{new Date(log.createdAt).toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" })}</small>
                      {log.note ? <p>{log.note}</p> : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="ce-empty">Решений пока не было</p>
              )}
            </section>
          ) : null}

          {tab === "access" ? (
            <div className="dk-access">
              <CabinetAccessPanel clinicId={id} />
              <TelegramPanel clinicId={id} />
            </div>
          ) : null}
        </div>

        <aside className="dk-side">
          <section className="lx-card dk-card dk-decision">
            <span className={`lx-state is-${c.status}`}>{STATUS_LABELS_RU[c.status]}</span>
            <h2>{decisionTitle}</h2>
            <p>{decisionText}</p>
            {c.moderatorNote ? (
              <div className="ce-notice is-warning mt-4">
                <div>
                  <strong>Комментарий клинике</strong>
                  {c.moderatorNote}
                </div>
              </div>
            ) : null}
            {c.status === "moderation" ? (
              <div className="dk-actions">
                <button type="button" className="cab-btn is-ink" disabled={busy || !ready} onClick={() => void approve()}>
                  <Check size={18} weight="bold" />
                  Одобрить
                </button>
                <button type="button" className="cab-btn" disabled={busy} onClick={() => setRejecting(true)}>
                  <ArrowUUpLeft size={18} />
                  Вернуть на доработку
                </button>
              </div>
            ) : null}
            {c.status === "approved" ? (
              <div className="dk-actions">
                <button type="button" className="cab-btn is-ink" disabled={busy} onClick={() => void publish()}>
                  Опубликовать
                </button>
              </div>
            ) : null}
            {c.status === "published" ? (
              <div className="dk-actions">
                <button type="button" className="cab-btn is-quiet-red" disabled={busy} onClick={() => void unpublish()}>
                  Снять с публикации
                </button>
              </div>
            ) : null}
          </section>
          {c.checklist ? <CheckCard checklist={c.checklist} /> : null}
        </aside>
      </div>

      {rejecting ? (
        <RejectModal
          name={name}
          missing={missing.map((item) => CHECK_LABELS_RU[item.key] || item.label)}
          onClose={() => setRejecting(false)}
          onSend={async (note) => {
            if (await run(() => rejectClinic(id, note), "Возвращено на доработку", "Не удалось отправить")) setRejecting(false);
          }}
          busy={busy}
          error={error}
        />
      ) : null}
    </div>
  );
}

function CheckCard({ checklist }: { checklist: ModerationChecklist }) {
  const done = checklist.required.filter((item) => item.ok).length;
  const list = (items: ModerationChecklist["required"], optional: boolean) => (
    <ul className="ws-checks">
      {items.map((item) => (
        <li key={item.key} className={item.ok ? undefined : optional ? "is-optional" : "is-missing"}>
          <span>
            <WsIcon name={item.ok ? "check" : "close"} size={13} />
          </span>
          {CHECK_LABELS_RU[item.key] || item.label}
        </li>
      ))}
    </ul>
  );
  return (
    <section className="lx-card dk-card">
      <div className="dk-check-head">
        <h3 className="lx-card-title">Чеклист</h3>
        <span>
          {done} из {checklist.required.length}
        </span>
      </div>
      {list(checklist.required, false)}
      {checklist.recommended.length ? (
        <>
          <p className="dk-check-more">Желательно</p>
          {list(checklist.recommended, true)}
        </>
      ) : null}
    </section>
  );
}

/** What the clinic has to fix: the missing points one tap away, and the comment it will read. */
function RejectModal({ name, missing, busy, error, onClose, onSend }: { name: string; missing: string[]; busy: boolean; error: string | null; onClose: () => void; onSend: (note: string) => Promise<void> }) {
  const [note, setNote] = useState("");
  return (
    <Modal
      title="Вернуть на доработку"
      text={`«${name}» увидит этот комментарий в своём кабинете.`}
      closeLabel="Закрыть"
      busy={busy}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cab-btn" disabled={busy} onClick={onClose}>
            Отмена
          </button>
          <button type="button" className="cab-btn is-ink" disabled={busy || note.trim().length < 5} onClick={() => void onSend(note.trim())}>
            {busy ? "Отправляем…" : "Отправить"}
          </button>
        </>
      }
    >
      {missing.length ? (
        <div className="dk-reasons" role="group" aria-label="Чего не хватает">
          {missing.map((label) => (
            <button key={label} type="button" onClick={() => setNote((prev) => `${prev.trim() ? `${prev.trimEnd()}\n` : ""}Заполните: ${label.toLowerCase()}`)}>
              + {label}
            </button>
          ))}
        </div>
      ) : null}
      <label className="ws-field">
        <span className="ws-field-label">Что исправить</span>
        <textarea className="field min-h-32" data-autofocus maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Например: добавьте фото фасада и телефон филиала" />
      </label>
      {error ? (
        <p className="ce-error" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}

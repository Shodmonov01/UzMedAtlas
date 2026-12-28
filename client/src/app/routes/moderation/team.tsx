import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Key, Plus, Power, TelegramLogo } from "@phosphor-icons/react";
import axios from "axios";
import { adminProfile, listStaff, createStaff, toggleStaff, inviteStaff, resetStaffPassword, type Invite, type Staff } from "@/shared/api/telegram";
import { Modal, askConfirm } from "@/shared/ui/Modal";
import { CopyButton, initials } from "@/widgets/cabinet/lead-parts";
import { InvitationLink } from "@/widgets/telegram/TelegramPanel";
import { Field } from "@/widgets/clinic-form/FormField";
import { WsLoading, WsNote, WsToast } from "@/widgets/workspace/Workspace";

export const Route = createFileRoute("/moderation/team")({ component: TeamPage });

type Access = { email: string; password?: string; invite?: Invite | null };

/** The moderators as one table; adding one and the details to hand over open in windows. */
function TeamPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const profile = useQuery({ queryKey: ["admin-profile"], queryFn: adminProfile, retry: false });
  const staff = useQuery({ queryKey: ["staff"], queryFn: listStaff, enabled: profile.data?.role === "administrator", refetchInterval: 15000 });
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [access, setAccess] = useState<Access | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const clearNotice = useCallback(() => {
    setMessage(null);
    setError(null);
  }, []);

  useEffect(() => {
    if (profile.isError) void navigate({ to: "/moderation/login" });
  }, [profile.isError, navigate]);

  if (!profile.data) return <WsLoading label="Проверка сессии…" />;
  if (profile.data.role !== "administrator") {
    return (
      <div className="lx">
        <WsNote tone="warning" title="Только для администратора">
          <p>Управлять сотрудниками может только администратор.</p>
        </WsNote>
        <Link to="/moderation" className="lx-back">
          <ArrowLeft size={18} weight="bold" />
          Все клиники
        </Link>
      </div>
    );
  }

  async function run(action: () => Promise<void>, failed: string) {
    clearNotice();
    setBusy(true);
    try {
      await action();
      await qc.invalidateQueries({ queryKey: ["staff"] });
    } catch {
      setError(failed);
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(item: Staff) {
    if (!(await askConfirm({ title: "Создать новый пароль?", text: `Старый пароль ${item.name} перестанет работать.`, confirm: "Создать" }))) return;
    await run(async () => setAccess({ email: item.email, password: await resetStaffPassword(item.id) }), "Не удалось создать пароль");
  }

  async function toggle(item: Staff) {
    if (item.active && !(await askConfirm({ title: `Отключить ${item.name}?`, text: "Сотрудник не сможет войти и перестанет получать уведомления. Аккаунт можно включить снова.", confirm: "Отключить", tone: "danger" }))) return;
    await run(async () => {
      await toggleStaff(item.id, !item.active);
      setMessage(item.active ? "Аккаунт отключён" : "Аккаунт включён");
    }, "Не удалось изменить аккаунт");
  }

  return (
    <div className="lx">
      <WsToast message={message} error={error} onDone={clearNotice} />
      <header className="lx-head">
        <div className="min-w-0">
          <h1>Модераторы</h1>
          <p className="lx-sub">Кто проверяет клиники и видит заявки</p>
        </div>
        <button type="button" className="cab-btn is-ink is-big" onClick={() => setAdding(true)}>
          <Plus size={18} weight="bold" />
          Добавить
        </button>
      </header>

      <section className="lx-card lx-board">
        {staff.isLoading ? <WsLoading label="Загружаем команду…" /> : null}
        {staff.isError ? <WsNote tone="danger" title="Не удалось загрузить команду" /> : null}
        {staff.data?.length === 0 ? <p className="lx-none">Пока только вы. Добавьте первого модератора.</p> : null}
        {staff.data?.length ? (
          <table className="lx-table is-team">
            <thead>
              <tr>
                <th className="is-who">Сотрудник</th>
                <th className="is-way">Telegram</th>
                <th className="is-state">Аккаунт</th>
                <th className="is-act" aria-label="Действия" />
              </tr>
            </thead>
            <tbody>
              {staff.data.map((item) => {
                const connected = item.connections.some((c) => c.active);
                return (
                  <tr key={item.id} className={`lx-row${item.active ? "" : " is-off"}`}>
                    <td className="is-who">
                      <span className="lx-who !cursor-default">
                        <span className="lx-avatar">{initials(item.name)}</span>
                        <span className="lx-who-text">
                          <strong>{item.name}</strong>
                          <small>{item.email}</small>
                        </span>
                      </span>
                    </td>
                    <td className="is-way">
                      <span className={`lx-state ${connected ? "is-on" : "is-off"}`}>{connected ? "Подключён" : "Не подключён"}</span>
                    </td>
                    <td className="is-state">
                      <span className={`lx-state ${item.active ? "is-on" : "is-off"}`}>{item.active ? "Активен" : "Отключён"}</span>
                    </td>
                    <td className="is-act">
                      <span className="lx-round-row">
                        {item.active ? (
                          <button
                            type="button"
                            className="lx-round"
                            disabled={busy}
                            aria-label={`Пригласить в бот: ${item.name}`}
                            title="Пригласить в бот"
                            onClick={() => void run(async () => setAccess({ email: item.email, invite: await inviteStaff(item.id) }), "Не удалось создать приглашение. Проверьте, настроен ли бот.")}
                          >
                            <TelegramLogo size={18} />
                          </button>
                        ) : null}
                        <button type="button" className="lx-round" disabled={busy} aria-label={`Новый пароль: ${item.name}`} title="Новый пароль" onClick={() => void resetPassword(item)}>
                          <Key size={18} />
                        </button>
                        <button
                          type="button"
                          className={`lx-round${item.active ? " is-danger" : ""}`}
                          disabled={busy}
                          aria-label={`${item.active ? "Отключить" : "Включить"}: ${item.name}`}
                          title={item.active ? "Отключить аккаунт" : "Включить аккаунт"}
                          onClick={() => void toggle(item)}
                        >
                          <Power size={18} />
                        </button>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}
      </section>

      {adding ? (
        <AddModal
          onClose={() => setAdding(false)}
          onCreated={(created) => {
            setAdding(false);
            setAccess(created);
            void qc.invalidateQueries({ queryKey: ["staff"] });
          }}
        />
      ) : null}
      {access ? <AccessModal access={access} onClose={() => setAccess(null)} /> : null}
    </div>
  );
}

function AddModal({ onClose, onCreated }: { onClose: () => void; onCreated: (access: Access) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal
      title="Новый модератор"
      text="Пароль и ссылка в Telegram-бот появятся сразу после создания."
      closeLabel="Закрыть"
      busy={busy}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="cab-btn" disabled={busy} onClick={onClose}>
            Отмена
          </button>
          <button type="submit" form="add-staff" className="cab-btn is-ink" disabled={busy}>
            {busy ? "Создаём…" : "Создать"}
          </button>
        </>
      }
    >
      <form
        id="add-staff"
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            onCreated(await createStaff(name.trim(), email.trim()));
          } catch (err) {
            setError(axios.isAxiosError(err) && err.response?.status === 409 ? "Этот email уже занят" : "Не удалось создать аккаунт. Проверьте данные.");
            setBusy(false);
          }
        }}
      >
        <Field label="Имя">
          <input className="field" data-autofocus value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={100} required />
        </Field>
        <Field label="Email для входа">
          <input type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} required />
        </Field>
        {error ? (
          <p className="ce-error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}

/** What to hand over to the moderator. The password is shown this once, so closing asks nothing but says so. */
function AccessModal({ access, onClose }: { access: Access; onClose: () => void }) {
  return (
    <Modal
      title="Данные для входа"
      text={access.password ? "Скопируйте и передайте сотруднику: пароль показывается только один раз." : "Передайте ссылку сотруднику."}
      closeLabel="Закрыть"
      onClose={onClose}
      footer={
        <button type="button" className="cab-btn is-ink" onClick={onClose}>
          Готово
        </button>
      }
    >
      <div className="dk-secret">
        <div>
          <small>Email</small>
          <b>{access.email}</b>
        </div>
        <CopyButton value={access.email} label="Скопировать email" />
      </div>
      {access.password ? (
        <div className="dk-secret">
          <div>
            <small>Пароль</small>
            <b>{access.password}</b>
          </div>
          <CopyButton value={access.password} label="Скопировать пароль" />
        </div>
      ) : null}
      {access.invite ? <InvitationLink invite={access.invite} /> : null}
    </Modal>
  );
}

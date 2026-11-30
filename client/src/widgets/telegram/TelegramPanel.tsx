import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { telegramStatus, telegramInvite, telegramDisconnect, type Invite } from "@/shared/api/telegram";
import { createClinicCabinetInvite, fetchClinicCabinetAccess } from "@/shared/api/cabinet";
import { WsIcon } from "@/widgets/workspace/Workspace";

/** The Telegram mark in a small ink disc, at the head of the panels below. */
function TelegramMark() {
  return (
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-paper text-ink">
      <WsIcon name="send" size={20} />
    </span>
  );
}

export function InvitationLink({ invite }: { invite: Invite }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="ws-group">
      <p className="text-sm leading-relaxed text-ink">
        Одноразовое приглашение действует до <strong>{new Date(invite.expiresAt).toLocaleString("ru-RU")}</strong>. Откройте ссылку и нажмите «Запустить» в Telegram.
      </p>
      <input aria-label="Ссылка приглашения" className="field" readOnly value={invite.url} onFocus={(e) => e.target.select()} />
      <div className="flex flex-wrap gap-2">
        <a href={invite.url} target="_blank" rel="noreferrer" className="ws-pill is-ink">
          Открыть бота
          <WsIcon name="external" size={14} />
        </a>
        <button
          type="button"
          className="ws-pill"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(invite.url);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? "Ссылка скопирована" : "Скопировать приглашение"}
        </button>
      </div>
    </div>
  );
}

export function TelegramPanel({ clinicId }: { clinicId?: string }) {
  const base = clinicId ? `/api/admin/clinics/${clinicId}/telegram` : "/api/admin/telegram";
  const qc = useQueryClient();
  const status = useQuery({ queryKey: ["telegram", base], queryFn: () => telegramStatus(base), refetchInterval: 10000 });
  const [invite, setInvite] = useState<Invite | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function act(action: "invite" | "disconnect") {
    setBusy(true);
    setError(null);
    try {
      if (action === "invite") setInvite(await telegramInvite(base));
      else {
        await telegramDisconnect(base);
        setInvite(null);
      }
      await qc.invalidateQueries({ queryKey: ["telegram", base] });
    } catch {
      setError("Не удалось выполнить действие. Обновите страницу и попробуйте снова.");
    } finally {
      setBusy(false);
    }
  }
  const connection = status.data?.connection;
  return (
    <section className="ws-card is-pad space-y-4">
      <div className="flex items-start gap-4">
        <TelegramMark />
        <div className="min-w-0 flex-1">
          <h2 className="ws-card-title">{clinicId ? "Бот для владельца клиники" : "Мои уведомления в Telegram"}</h2>
          <p className="ws-card-text">
            {clinicId
              ? "Создайте приглашение и передайте его владельцу. Он получит уведомления только по этой клинике."
              : "Получайте сообщения о новых заявках и клиниках на модерации. Подробности открываются в кабинете."}
          </p>
        </div>
        {status.data ? (
          <span className={`ws-status ${connection?.active ? "is-published" : "is-draft"}`}>{connection?.active ? "Подключён" : "Не подключён"}</span>
        ) : null}
      </div>
      {status.isLoading ? <p className="text-sm text-muted">Проверяем подключение…</p> : null}
      {status.isError ? <p className="text-sm text-danger">Не удалось проверить подключение. У клиники должен быть назначен владелец.</p> : null}
      {status.data ? (
        <>
          {connection?.active ? (
            <p className="text-sm font-semibold text-ink">
              {connection.displayName}
              {connection.username ? ` (@${connection.username})` : ""}
            </p>
          ) : null}
          {status.data.configured ? (
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => void act("invite")} className="ws-pill is-ink">
                {connection?.active ? "Новое приглашение" : clinicId ? "Пригласить владельца" : "Подключить бота"}
              </button>
              {connection?.active || invite ? (
                <button type="button" disabled={busy} onClick={() => void act("disconnect")} className="ws-pill is-danger">
                  Отозвать подключение и приглашения
                </button>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-danger">Бот пока не настроен. Обратитесь к администратору.</p>
          )}
        </>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      {invite ? <InvitationLink invite={invite} /> : null}
    </section>
  );
}

/** For the moderation desk: who holds a clinic's cabinet, and the clinic's invitation link. The clinic opens the link,
 *  chooses its email and password, and the clinic moves into that account with all its requests. */
export function CabinetAccessPanel({ clinicId }: { clinicId: string }) {
  const access = useQuery({ queryKey: ["cabinet-access", clinicId], queryFn: () => fetchClinicCabinetAccess(clinicId) });
  const [link, setLink] = useState<{ url: string; expiresAt: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const owner = access.data?.owner;
  const shared = Boolean(owner && owner.clinicCount > 1);
  return (
    <section className="ws-card is-pad space-y-4">
      <div className="flex items-start gap-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-paper text-ink">
          <WsIcon name="user" size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="ws-card-title">Кабинет клиники</h2>
          <p className="ws-card-text">
            Ссылка для клиники: она сама придумает email и пароль, клиника перейдёт в её аккаунт вместе со всеми заявками.
          </p>
        </div>
        {access.data ? <span className={`ws-status ${shared || !owner ? "is-moderation" : "is-published"}`}>{shared || !owner ? "Нет своего входа" : "Свой вход"}</span> : null}
      </div>
      {access.isLoading ? <p className="text-sm text-muted">Проверяем…</p> : null}
      {owner ? (
        <p className="text-sm leading-relaxed text-ink">
          Сейчас: <strong>{owner.email}</strong>
          {shared ? ` — общий аккаунт на ${owner.clinicCount} клиник. Не давайте его клинике: в нём видны заявки всех этих клиник.` : null}
        </p>
      ) : access.data ? (
        <p className="text-sm text-ink">У клиники пока нет аккаунта.</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="ws-pill is-ink"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            setCopied(false);
            try {
              const invite = await createClinicCabinetInvite(clinicId);
              setLink({ url: `${window.location.origin}/cabinet/join/${invite.token}`, expiresAt: invite.expiresAt });
            } catch {
              setError("Не удалось создать ссылку. Обновите страницу и попробуйте снова.");
            } finally {
              setBusy(false);
            }
          }}
        >
          {link ? "Новая ссылка" : "Создать ссылку для клиники"}
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      {link ? (
        <div className="ws-group">
          <p className="text-sm leading-relaxed text-ink">
            Отправьте ссылку клинике (WhatsApp, Telegram). Действует до <strong>{new Date(link.expiresAt).toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" })}</strong> и только один раз.
            После входа клиника сама подключит Telegram в своём кабинете.
          </p>
          <input aria-label="Ссылка для клиники" className="field" readOnly value={link.url} onFocus={(e) => e.target.select()} />
          <button
            type="button"
            className="ws-pill"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link.url);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? "Ссылка скопирована" : "Скопировать ссылку"}
          </button>
        </div>
      ) : null}
    </section>
  );
}

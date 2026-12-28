import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { ArrowsClockwise } from "@phosphor-icons/react";
import { adminProfile, deliveryStatus, retryDelivery } from "@/shared/api/telegram";
import { TelegramPanel } from "@/widgets/telegram/TelegramPanel";
import { WsLoading, WsToast } from "@/widgets/workspace/Workspace";

export const Route = createFileRoute("/moderation/telegram")({ component: TelegramPage });

const LABELS: Record<string, string> = { sent: "Отправлены", pending: "Ожидают", failed: "С ошибкой", cancelled: "Отменены" };
const ONE: Record<string, string> = { sent: "Отправлено", pending: "Ожидает", failed: "Ошибка", cancelled: "Отменено" };

function TelegramPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState<string | null>(null);
  const clearNotice = useCallback(() => {
    setMessage(null);
    setError(null);
  }, []);
  const profile = useQuery({ queryKey: ["admin-profile"], queryFn: adminProfile, retry: false });
  const delivery = useQuery({ queryKey: ["telegram-deliveries"], queryFn: deliveryStatus, enabled: profile.data?.role === "administrator", refetchInterval: 10000 });

  useEffect(() => {
    if (profile.isError) void navigate({ to: "/moderation/login" });
  }, [profile.isError, navigate]);

  if (!profile.data) return <WsLoading label="Проверка сессии…" />;

  async function retry(id: string) {
    clearNotice();
    setRetrying(id);
    try {
      await retryDelivery(id);
      await qc.invalidateQueries({ queryKey: ["telegram-deliveries"] });
      setMessage("Сообщение отправляется снова");
    } catch {
      setError("Получатель отключён от бота. Сначала подключите его заново.");
    } finally {
      setRetrying(null);
    }
  }

  return (
    <div className="lx">
      <WsToast message={message} error={error} onDone={clearNotice} />
      <header className="lx-head">
        <div className="min-w-0">
          <h1>Уведомления</h1>
          <p className="lx-sub">Новые заявки и клиники на проверке приходят в Telegram</p>
        </div>
      </header>

      <TelegramPanel />

      {profile.data.role === "administrator" ? (
        <>
          <div className="lx-stats is-static">
            {Object.entries(LABELS).map(([key, label]) => (
              <div key={key} className="lx-stat">
                <span className={`lx-state is-${key}`}>{label}</span>
                <strong>{delivery.data ? delivery.data.counts[key] || 0 : "–"}</strong>
              </div>
            ))}
          </div>
          <section className="lx-card lx-board">
            <div className="lx-board-head">
              <h2>Последние сообщения</h2>
            </div>
            {delivery.isLoading ? <WsLoading label="Загружаем журнал…" /> : null}
            {delivery.isError ? <p className="lx-none">Не удалось загрузить журнал</p> : null}
            {delivery.data && !delivery.data.items.length ? <p className="lx-none">Сообщений пока не было</p> : null}
            {delivery.data?.items.length ? (
              <ul className="ce-items px-2 pb-1">
                {delivery.data.items.map((item) => (
                  <li key={item.id}>
                    <div className="min-w-0 flex-1 pl-2">
                      <strong>{new Date(item.createdAt).toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" })}</strong>
                      <small>Попыток: {item.attempts}</small>
                    </div>
                    {item.status === "failed" ? (
                      <button type="button" className="cab-btn" disabled={retrying === item.id} onClick={() => void retry(item.id)}>
                        <ArrowsClockwise size={17} />
                        Повторить
                      </button>
                    ) : null}
                    <span className={`lx-state is-${item.status} pr-2`}>{ONE[item.status] || item.status}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
}

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { askConfirm } from "@/shared/ui/Modal";
import { useState } from "react";
import { CheckCircle, TelegramLogo } from "@phosphor-icons/react";
import { ownerTelegramInvite, ownerTelegramStatus, telegramDisconnect, type Invite } from "@/shared/api/telegram";
import { useLang } from "@/shared/i18n/lang";

/** The clinic's Telegram notifications as one control: "Connect Telegram" makes a one-time link to the bot, the link
 *  opens the bot (the clinic presses Start), and once connected it reads "Telegram connected" with a way to turn off. */
export function TelegramConnect({ clinicId }: { clinicId: string }) {
  const { t } = useLang();
  const qc = useQueryClient();
  const [invite, setInvite] = useState<Invite | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const status = useQuery({
    queryKey: ["owner-telegram"],
    queryFn: ownerTelegramStatus,
    // While the bot link is out, look every few seconds so the button turns into "connected" by itself.
    refetchInterval: invite ? 4000 : 60_000,
  });
  const item = status.data?.find((entry) => entry.clinicId === clinicId);
  if (!status.data || !item) return null;

  if (item.connection) {
    return (
      <div className="cab-tg is-on">
        <CheckCircle size={18} weight="fill" />
        <span>
          {t({ uz: "Telegram ulangan", ru: "Telegram подключён", en: "Telegram connected" })}
          <small>{item.connection.username ? `@${item.connection.username}` : item.connection.displayName}</small>
        </span>
        <button
          type="button"
          onClick={async () => {
            if (!(await askConfirm({ title: t({ uz: "Telegram xabarnomalarini oʻchirasizmi?", ru: "Отключить уведомления в Telegram?", en: "Turn off Telegram notifications?" }), text: t({ uz: "Yangi soʻrovlar faqat kabinetda koʻrinadi.", ru: "Новые заявки будут видны только в кабинете.", en: "New requests will show only in the cabinet." }), confirm: t({ uz: "Oʻchirish", ru: "Отключить", en: "Turn off" }), tone: "danger" }))) return;
            await telegramDisconnect(`/api/cabinet/telegram/${clinicId}`);
            setInvite(null);
            await qc.invalidateQueries({ queryKey: ["owner-telegram"] });
          }}
        >
          {t({ uz: "Oʻchirish", ru: "Отключить", en: "Turn off" })}
        </button>
      </div>
    );
  }

  if (invite) {
    return (
      <a className="cab-tg is-link" href={invite.url} target="_blank" rel="noreferrer">
        <TelegramLogo size={20} weight="fill" />
        <span>
          {t({ uz: "Botni ochib «Start» bosing", ru: "Откройте бота и нажмите «Start»", en: "Open the bot and press “Start”" })}
        </span>
      </a>
    );
  }

  return (
    <div className="cab-tg-wrap">
      <button
        type="button"
        className="cab-tg is-off"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(false);
          try {
            setInvite(await ownerTelegramInvite(clinicId));
          } catch {
            setError(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        <TelegramLogo size={20} weight="fill" />
        <span>{t({ uz: "Telegram'ni ulash", ru: "Подключить Telegram", en: "Connect Telegram" })}</span>
      </button>
      {error ? <small className="cab-tg-error">{t({ uz: "Hozir ulab boʻlmadi, keyinroq urinib koʻring", ru: "Сейчас не получилось, попробуйте позже", en: "Could not connect now, try later" })}</small> : null}
    </div>
  );
}

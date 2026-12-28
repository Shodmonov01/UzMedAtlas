import { useState, type ReactNode } from "react";
import { askConfirm } from "@/shared/ui/Modal";
import { CheckCircle, Info, PencilSimple } from "@phosphor-icons/react";
import { useLang } from "@/shared/i18n/lang";

const key = (clinicId: string) => `cab-editing-${clinicId}`;

/** Editing a clinic that is live on the site takes it off the site until a moderator approves it again (the server
 *  sends it back to draft on any saved change). So the profile and its branches open read-only, with a plain note and
 *  a "Start editing" button that asks first; the choice holds for this browser tab. A clinic in review is read-only. */
export function useEditGate(clinic: { id: string; status: string } | undefined): { locked: boolean; notice: ReactNode } {
  const { t } = useLang();
  // Read on every render: the clinic arrives after the first one, and another page may have started editing.
  const [, rerender] = useState(0);
  if (!clinic) return { locked: true, notice: null };
  let editing = false;
  try {
    editing = sessionStorage.getItem(key(clinic.id)) === "1";
  } catch {
    editing = false;
  }

  if (clinic.status === "moderation") {
    return {
      locked: true,
      notice: (
        <div className="ce-notice is-info">
          <Info size={22} weight="fill" />
          <div>
            <strong>{t({ uz: "Profil tekshiruvda", ru: "Профиль на проверке", en: "The profile is in review" })}</strong>
            <p>{t({ uz: "Tekshiruv tugaguncha oʻzgartirib boʻlmaydi. Qaror kabinetga va Telegram'ga keladi.", ru: "Пока идёт проверка, править нельзя. Решение придёт в кабинет и в Telegram.", en: "It cannot be changed while it is reviewed. The decision arrives in the cabinet and on Telegram." })}</p>
          </div>
        </div>
      ),
    };
  }

  if (clinic.status === "published" && !editing) {
    return {
      locked: true,
      notice: (
        <div className="ce-notice is-success">
          <CheckCircle size={22} weight="fill" />
          <div>
            <strong>{t({ uz: "Klinikangiz saytda koʻrinmoqda", ru: "Ваша клиника видна на сайте", en: "Your clinic is live on the site" })}</strong>
            <p>
              {t({
                uz: "Oʻzgartirish saqlansa, sahifa saytdan vaqtincha olinadi: oʻzgarishlarni tugatib, «Tekshiruvga yuborish»ni bosing. Moderator tasdiqlagach, sahifa yana chiqadi.",
                ru: "Если сохранить изменения, страница временно уйдёт с сайта: закончите правки и нажмите «Отправить на проверку». После одобрения модератора она вернётся.",
                en: "Once a change is saved, the page leaves the site for a while: finish your changes and press “Send for review”. It returns once a moderator approves it.",
              })}
            </p>
            <button
              type="button"
              className="cab-btn"
              onClick={async () => {
                if (!(await askConfirm({ title: t({ uz: "Tahrirlashni boshlaysizmi?", ru: "Начать правки?", en: "Start editing?" }), text: t({ uz: "Birinchi saqlashdan keyin sahifa saytdan vaqtincha olinadi va moderator tasdiqlagach qaytadi.", ru: "После первого сохранения страница временно уйдёт с сайта и вернётся, когда модератор её одобрит.", en: "After the first save the page leaves the site for a while and returns once a moderator approves it." }), confirm: t({ uz: "Boshlash", ru: "Начать", en: "Start" }) }))) return;
                try {
                  sessionStorage.setItem(key(clinic.id), "1");
                } catch {
                  // Storage blocked: editing cannot be remembered, so the page stays read-only.
                }
                rerender((n) => n + 1);
              }}
            >
              <PencilSimple size={17} />
              {t({ uz: "Oʻzgartirishni boshlash", ru: "Начать правки", en: "Start editing" })}
            </button>
          </div>
        </div>
      ),
    };
  }

  return { locked: false, notice: null };
}

import { useState, type ReactNode } from "react";
import { ImageSquare, Plus, UploadSimple } from "@phosphor-icons/react";
import { uploadCabinetFile } from "@/shared/api/cabinet";
import { useLang } from "@/shared/i18n/lang";

/* Pieces shared by the clinic and branch editors in the cabinet. */

/** A form control with its name above and an optional hint below. A text kept in Russian and English carries its
 *  language, and only the language picked in the switch is shown (both are still saved). */
export function F({ label, hint, wide, lang, children }: { label: string; hint?: string; wide?: boolean; lang?: "ru" | "en"; children: ReactNode }) {
  return (
    <label className={`ws-field ce-f${lang ? ` is-${lang}` : ""}${wide ? " is-wide" : ""}`}>
      <span className="ws-field-label">
        {label}
        {lang ? <i className="ce-lang-badge">{lang.toUpperCase()}</i> : null}
      </span>
      {children}
      {hint ? <span className="ws-field-hint">{hint}</span> : null}
    </label>
  );
}

/** A picture chosen as a file: its preview, "choose" and "remove". It is uploaded at once; the link goes to onChange. */
export function PhotoPicker({ value, onChange, disabled, round = false }: { value: string | null; onChange: (url: string | null) => Promise<void> | void; disabled?: boolean; round?: boolean }) {
  const { t } = useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  return (
    <div className="ce-photo">
      <span className={`ce-photo-preview${round ? " is-round" : ""}`}>{value ? <img src={value} alt="" /> : <ImageSquare size={26} weight="duotone" />}</span>
      {!disabled ? (
        <div className="ce-photo-actions">
          <label className={`cab-btn${busy ? " is-busy" : ""}`}>
            <UploadSimple size={17} weight="bold" />
            {busy ? t({ uz: "Yuklanmoqda…", ru: "Загружаем…", en: "Uploading…" }) : value ? t({ uz: "Boshqasini tanlash", ru: "Выбрать другое", en: "Choose another" }) : t({ uz: "Rasm tanlash", ru: "Выбрать фото", en: "Choose a photo" })}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              disabled={busy}
              onChange={async (e) => {
                const input = e.target;
                const file = input.files?.[0];
                if (!file) return;
                setBusy(true);
                setError(false);
                try {
                  await onChange(await uploadCabinetFile(file));
                } catch {
                  setError(true);
                } finally {
                  setBusy(false);
                  input.value = "";
                }
              }}
            />
          </label>
          {value && !busy ? (
            <button type="button" className="ce-link is-danger" onClick={() => void onChange(null)}>
              {t({ uz: "Olib tashlash", ru: "Убрать", en: "Remove" })}
            </button>
          ) : null}
          {error ? <span className="ce-error">{t({ uz: "Yuklab boʻlmadi", ru: "Не удалось загрузить", en: "Upload failed" })}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

/** A dashed "+ Add …" button that opens its form; the form closes again after adding. */
export function AddPanel({ label, open, onOpen, onClose, children }: { label: string; open: boolean; onOpen: () => void; onClose: () => void; children: ReactNode }) {
  const { t } = useLang();
  if (!open) {
    return (
      <button type="button" className="ce-add" onClick={onOpen}>
        <Plus size={18} weight="bold" />
        {label}
      </button>
    );
  }
  return (
    <div className="ce-add-panel">
      <div className="ce-add-head">
        <strong>{label}</strong>
        <button type="button" className="ce-link" onClick={onClose}>
          {t({ uz: "Bekor qilish", ru: "Отмена", en: "Cancel" })}
        </button>
      </div>
      {children}
    </div>
  );
}

import { useState } from "react";
import { askConfirm } from "@/shared/ui/Modal";
import { FirstAidKit, PencilSimple, Trash } from "@phosphor-icons/react";
import type { CabinetEquipment } from "@/shared/api/cabinet";
import { addBranchEquipment, deleteBranchEquipment, updateBranchEquipment, uploadCabinetFile } from "@/shared/api/cabinet";
import { useLang } from "@/shared/i18n/lang";
import { AddPanel, F } from "./EditorUi";

type Props = {
  clinicId: string;
  branchId: string;
  equipment: CabinetEquipment[];
  locked?: boolean;
  onChanged: () => Promise<void>;
};

/** The fields of a piece of equipment, empty for a new one or filled from `item`. */
function EquipmentFields({ item }: { item?: CabinetEquipment }) {
  const { t } = useLang();
  return (
    <div className="ce-grid">
      <F label={t({ uz: "Nomi *", ru: "Название *", en: "Name *" })} lang="ru">
        <input name="nameRu" required className="field" defaultValue={item?.nameRu} placeholder="МРТ 3 Тесла" />
      </F>
      <F label={t({ uz: "Nomi", ru: "Название", en: "Name" })} lang="en">
        <input name="nameEn" className="field" defaultValue={item?.nameEn} placeholder="3T MRI" />
      </F>
      <F label={t({ uz: "Ishlab chiqaruvchi", ru: "Производитель", en: "Manufacturer" })}>
        <input name="manufacturer" className="field" defaultValue={item?.manufacturer || ""} placeholder="Siemens, GE, Philips…" />
      </F>
      <F label={t({ uz: "Rasmi", ru: "Фото", en: "Photo" })} hint={item?.photoUrl ? t({ uz: "Yangisini tanlasangiz almashadi", ru: "Новое фото заменит текущее", en: "A new file replaces the current photo" }) : undefined}>
        <input name="file" type="file" accept="image/*" className="field" />
      </F>
      <F label={t({ uz: "Nima uchun ishlatiladi", ru: "Для чего используется", en: "What it is used for" })} lang="ru" wide>
        <textarea name="descriptionRu" rows={2} className="field" defaultValue={item?.descriptionRu || ""} />
      </F>
      <F label={t({ uz: "Nima uchun ishlatiladi", ru: "Для чего используется", en: "What it is used for" })} lang="en" wide>
        <textarea name="descriptionEn" rows={2} className="field" defaultValue={item?.descriptionEn || ""} />
      </F>
    </div>
  );
}

async function read(form: HTMLFormElement, current: string | null) {
  const fd = new FormData(form);
  const file = (form.elements.namedItem("file") as HTMLInputElement)?.files?.[0];
  const nameRu = String(fd.get("nameRu") || "").trim();
  return {
    nameRu,
    nameEn: String(fd.get("nameEn") || "").trim() || nameRu,
    manufacturer: String(fd.get("manufacturer") || ""),
    descriptionRu: String(fd.get("descriptionRu") || ""),
    descriptionEn: String(fd.get("descriptionEn") || ""),
    photoUrl: file ? await uploadCabinetFile(file) : current,
  };
}

/** Machines at this branch: a list with edit and delete, and "Add equipment". */
export function BranchEquipmentPanel({ clinicId, branchId, equipment, locked, onChanged }: Props) {
  const { t } = useLang();
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <div className="ce-form">
      <p className="ce-lead">{t({ uz: "Shu filialdagi apparatlar: MRT, KT, UTT va boshqalar.", ru: "Аппараты этого филиала: МРТ, КТ, УЗИ и другие.", en: "Machines at this branch: MRI, CT, ultrasound and more." })}</p>
      {error ? <p className="ce-error">{error}</p> : null}
      {equipment.length ? (
        <ul className="ce-items">
          {equipment.map((item) =>
            editingId === item.id && !locked ? (
              <li key={item.id} className="is-editing">
                <form
                  className="ce-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError(null);
                    setBusy(true);
                    try {
                      await updateBranchEquipment(clinicId, branchId, item.id, await read(e.currentTarget, item.photoUrl || null));
                      setEditingId(null);
                      await onChanged();
                    } catch {
                      setError(t({ uz: "Saqlab boʻlmadi", ru: "Не удалось сохранить", en: "Could not save" }));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <EquipmentFields item={item} />
                  <div className="ce-form-foot">
                    <button type="button" className="cab-btn" onClick={() => setEditingId(null)}>
                      {t({ uz: "Bekor qilish", ru: "Отмена", en: "Cancel" })}
                    </button>
                    <button type="submit" className="cab-btn is-ink" disabled={busy}>
                      {t({ uz: "Saqlash", ru: "Сохранить", en: "Save" })}
                    </button>
                  </div>
                </form>
              </li>
            ) : (
              <li key={item.id}>
                {item.photoUrl ? <img src={item.photoUrl} alt="" /> : <span className="ce-initial"><FirstAidKit size={18} /></span>}
                <span className="min-w-0">
                  <strong>{item.nameRu || item.nameEn}</strong>
                  <small>{[item.manufacturer, item.descriptionRu || item.descriptionEn].filter(Boolean).join(" · ")}</small>
                </span>
                {!locked ? (
                  <span className="ce-item-actions">
                    <button type="button" className="ce-icon-btn" aria-label={t({ uz: "Tahrirlash", ru: "Изменить", en: "Edit" })} onClick={() => setEditingId(item.id)}>
                      <PencilSimple size={17} />
                    </button>
                    <button
                      type="button"
                      className="ce-icon-btn is-danger"
                      aria-label={t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" })}
                      onClick={async () => {
                        if (!(await askConfirm({ title: t({ uz: "Jihozni oʻchirasizmi?", ru: "Удалить оборудование?", en: "Delete this equipment?" }), text: t({ uz: "Buni qaytarib boʻlmaydi.", ru: "Вернуть будет нельзя.", en: "This cannot be undone." }), confirm: t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" }), tone: "danger" }))) return;
                        setError(null);
                        try {
                          await deleteBranchEquipment(clinicId, branchId, item.id);
                          await onChanged();
                        } catch {
                          setError(t({ uz: "Oʻchirib boʻlmadi", ru: "Не удалось удалить", en: "Could not delete" }));
                        }
                      }}
                    >
                      <Trash size={17} />
                    </button>
                  </span>
                ) : null}
              </li>
            ),
          )}
        </ul>
      ) : (
        <p className="ce-empty">{t({ uz: "Hali jihoz qoʻshilmagan", ru: "Оборудование пока не добавлено", en: "No equipment yet" })}</p>
      )}
      {!locked ? (
        <AddPanel label={t({ uz: "Jihoz qoʻshish", ru: "Добавить оборудование", en: "Add equipment" })} open={adding} onOpen={() => setAdding(true)} onClose={() => setAdding(false)}>
          <form
            className="ce-form"
            onSubmit={async (e) => {
              e.preventDefault();
              setError(null);
              setBusy(true);
              const form = e.currentTarget;
              try {
                await addBranchEquipment(clinicId, branchId, await read(form, null));
                form.reset();
                setAdding(false);
                await onChanged();
              } catch {
                setError(t({ uz: "Qoʻshib boʻlmadi", ru: "Не удалось добавить", en: "Could not add" }));
              } finally {
                setBusy(false);
              }
            }}
          >
            <EquipmentFields />
            <div className="ce-form-foot">
              <button type="submit" className="cab-btn is-ink" disabled={busy}>
                {busy ? t({ uz: "Yuklanmoqda…", ru: "Загружаем…", en: "Uploading…" }) : t({ uz: "Qoʻshish", ru: "Добавить", en: "Add" })}
              </button>
            </div>
          </form>
        </AddPanel>
      ) : null}
    </div>
  );
}

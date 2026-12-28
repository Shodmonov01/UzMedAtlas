import { useState } from "react";
import { askConfirm } from "@/shared/ui/Modal";
import { PencilSimple, Trash } from "@phosphor-icons/react";
import type { CabinetService } from "@/shared/api/cabinet";
import { addBranchService, deleteBranchService, updateBranchService } from "@/shared/api/cabinet";
import { pickName, useLang } from "@/shared/i18n/lang";
import { AddPanel, F } from "./EditorUi";

type SpecialtyOption = { id: string; nameRu: string; nameEn: string; nameUz?: string };

type Props = {
  clinicId: string;
  branchId: string;
  services: CabinetService[];
  specialties: SpecialtyOption[];
  locked?: boolean;
  onChanged: () => Promise<void>;
};

/** The service's price as patients see it, or nothing when it has none. */
function price(service: CabinetService) {
  if (service.priceUsd == null) return "";
  const amount = service.priceUsd.toLocaleString("ru-RU");
  const unit = service.unit ? ` / ${service.unit}` : "";
  return service.currency === "USD" ? `$${amount}${unit}` : `${amount} soʻm${unit}`;
}

/** The fields of a service, empty for a new one or filled from `service`. */
function ServiceFields({ service, specialties }: { service?: CabinetService; specialties: SpecialtyOption[] }) {
  const { t, lang } = useLang();
  return (
    <div className="ce-grid">
      <F label={t({ uz: "Xizmat nomi *", ru: "Название услуги *", en: "Service name *" })} lang="ru">
        <input name="nameRu" required className="field" defaultValue={service?.nameRu} placeholder="МРТ головного мозга" />
      </F>
      <F label={t({ uz: "Xizmat nomi", ru: "Название услуги", en: "Service name" })} lang="en">
        <input name="nameEn" className="field" defaultValue={service?.nameEn} placeholder="Brain MRI" />
      </F>
      <F label={t({ uz: "Yoʻnalishi *", ru: "Направление *", en: "Specialty *" })} wide>
        <select name="specialtyId" required className="field" defaultValue={service ? service.specialtyId : specialties[0]?.id}>
          {specialties.map((s) => (
            <option key={s.id} value={s.id}>
              {pickName(lang, s.nameRu, s.nameEn, s.nameUz)}
            </option>
          ))}
        </select>
      </F>
      <F label={t({ uz: "Narxi", ru: "Цена", en: "Price" })} hint={t({ uz: "Boʻsh qoldirsa boʻladi", ru: "Можно оставить пустым", en: "Can be left empty" })}>
        <input name="priceUsd" type="number" min={0} className="field" defaultValue={service?.priceUsd ?? ""} placeholder="500000" />
      </F>
      <div className="ce-grid is-tight">
        <F label={t({ uz: "Valyuta", ru: "Валюта", en: "Currency" })}>
          <select name="currency" className="field" defaultValue={service?.currency || "UZS"}>
            <option value="UZS">{t({ uz: "soʻm", ru: "сум", en: "UZS" })}</option>
            <option value="USD">USD</option>
          </select>
        </F>
        <F label={t({ uz: "Nima uchun", ru: "За что", en: "Per" })}>
          <input name="unit" className="field" defaultValue={service?.unit || ""} placeholder={t({ uz: "qabul, seans…", ru: "приём, сеанс…", en: "visit, session…" })} />
        </F>
      </div>
      <F label={t({ uz: "Nimalar kiradi", ru: "Что входит", en: "What it includes" })} lang="ru" wide>
        <textarea name="descriptionRu" rows={2} className="field" defaultValue={service?.descriptionRu} />
      </F>
      <F label={t({ uz: "Nimalar kiradi", ru: "Что входит", en: "What it includes" })} lang="en" wide>
        <textarea name="descriptionEn" rows={2} className="field" defaultValue={service?.descriptionEn} />
      </F>
    </div>
  );
}

function payload(fd: FormData) {
  const nameRu = String(fd.get("nameRu") || "").trim();
  return {
    nameRu,
    nameEn: String(fd.get("nameEn") || "").trim() || nameRu,
    specialtyId: String(fd.get("specialtyId")),
    descriptionRu: String(fd.get("descriptionRu") || ""),
    descriptionEn: String(fd.get("descriptionEn") || ""),
    priceUsd: fd.get("priceUsd") ? Number(fd.get("priceUsd")) : null,
    currency: String(fd.get("currency") || "UZS") as "UZS" | "USD",
    unit: String(fd.get("unit") || ""),
  };
}

export function BranchServicesPanel({ clinicId, branchId, services, specialties, locked, onChanged }: Props) {
  const { t, lang } = useLang();
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  if (!specialties.length) {
    return <p className="ce-empty">{t({ uz: "Avval «Yoʻnalishlar» boʻlimida filial yoʻnalishlarini tanlang va saqlang.", ru: "Сначала выберите направления филиала в разделе «Направления» и сохраните.", en: "First choose the branch specialties in “Specialties” and save." })}</p>;
  }

  return (
    <div className="ce-form">
      <p className="ce-lead">{t({ uz: "Narxi koʻrsatilgan xizmatlarni bemorlar koʻproq tanlaydi.", ru: "Услуги с ценой пациенты выбирают чаще.", en: "Patients choose services with a price more often." })}</p>
      {error ? <p className="ce-error">{error}</p> : null}
      {services.length ? (
        <ul className="ce-items">
          {services.map((service) =>
            editingId === service.id && !locked ? (
              <li key={service.id} className="is-editing">
                <form
                  className="ce-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setError(null);
                    try {
                      await updateBranchService(clinicId, branchId, service.id, payload(new FormData(e.currentTarget)));
                      setEditingId(null);
                      await onChanged();
                    } catch {
                      setError(t({ uz: "Saqlab boʻlmadi", ru: "Не удалось сохранить", en: "Could not save" }));
                    }
                  }}
                >
                  <ServiceFields service={service} specialties={specialties} />
                  <div className="ce-form-foot">
                    <button type="button" className="cab-btn" onClick={() => setEditingId(null)}>
                      {t({ uz: "Bekor qilish", ru: "Отмена", en: "Cancel" })}
                    </button>
                    <button type="submit" className="cab-btn is-ink">
                      {t({ uz: "Saqlash", ru: "Сохранить", en: "Save" })}
                    </button>
                  </div>
                </form>
              </li>
            ) : (
              <li key={service.id}>
                <span className="min-w-0">
                  <strong>{service.nameRu || service.nameEn}</strong>
                  <small>{[service.specialty ? pickName(lang, service.specialty.nameRu, service.specialty.nameEn) : "", price(service)].filter(Boolean).join(" · ")}</small>
                </span>
                {!locked ? (
                  <span className="ce-item-actions">
                    <button type="button" className="ce-icon-btn" aria-label={t({ uz: "Tahrirlash", ru: "Изменить", en: "Edit" })} onClick={() => setEditingId(service.id)}>
                      <PencilSimple size={17} />
                    </button>
                    <button
                      type="button"
                      className="ce-icon-btn is-danger"
                      aria-label={t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" })}
                      onClick={async () => {
                        if (!(await askConfirm({ title: t({ uz: "Xizmatni oʻchirasizmi?", ru: "Удалить услугу?", en: "Delete this service?" }), text: t({ uz: "Buni qaytarib boʻlmaydi.", ru: "Вернуть будет нельзя.", en: "This cannot be undone." }), confirm: t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" }), tone: "danger" }))) return;
                        setError(null);
                        try {
                          await deleteBranchService(clinicId, branchId, service.id);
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
        <p className="ce-empty">{t({ uz: "Hali xizmat yoʻq", ru: "Услуг пока нет", en: "No services yet" })}</p>
      )}
      {!locked ? (
        <AddPanel label={t({ uz: "Xizmat qoʻshish", ru: "Добавить услугу", en: "Add a service" })} open={adding} onOpen={() => setAdding(true)} onClose={() => setAdding(false)}>
          <form
            className="ce-form"
            onSubmit={async (e) => {
              e.preventDefault();
              setError(null);
              const form = e.currentTarget;
              try {
                await addBranchService(clinicId, branchId, payload(new FormData(form)));
                form.reset();
                setAdding(false);
                await onChanged();
              } catch {
                setError(t({ uz: "Qoʻshib boʻlmadi", ru: "Не удалось добавить", en: "Could not add" }));
              }
            }}
          >
            <ServiceFields specialties={specialties} />
            <div className="ce-form-foot">
              <button type="submit" className="cab-btn is-ink">
                {t({ uz: "Qoʻshish", ru: "Добавить", en: "Add" })}
              </button>
            </div>
          </form>
        </AddPanel>
      ) : null}
    </div>
  );
}

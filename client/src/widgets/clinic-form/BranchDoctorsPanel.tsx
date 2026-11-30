import { useEffect, useMemo, useState } from "react";
import { CaretDown, CheckCircle, Circle } from "@phosphor-icons/react";
import type { CabinetDoctor } from "@/shared/api/cabinet";
import { addClinicDoctor, setBranchDoctors } from "@/shared/api/cabinet";
import { pickName, useLang } from "@/shared/i18n/lang";
import { AddPanel, F } from "./EditorUi";

type Props = {
  clinicId: string;
  branchId: string;
  clinicDoctors: CabinetDoctor[];
  branchDoctorIds: string[];
  specialtyIds: string[];
  specialtyOptions: { id: string; nameRu: string; nameEn: string; nameUz?: string }[];
  onUpload?: (file: File) => Promise<string>;
  locked?: boolean;
  onChanged: () => Promise<void>;
};

/** Which of the clinic's doctors see patients at this branch (tap to tick), and a new doctor added straight here. */
export function BranchDoctorsPanel({ clinicId, branchId, clinicDoctors, branchDoctorIds, specialtyIds, specialtyOptions, onUpload, locked, onChanged }: Props) {
  const { t, lang } = useLang();
  const [selected, setSelected] = useState<string[]>(branchDoctorIds);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const savedKey = useMemo(() => branchDoctorIds.slice().sort().join(","), [branchDoctorIds]);
  const localKey = useMemo(() => selected.slice().sort().join(","), [selected]);
  const dirty = savedKey !== localKey;

  useEffect(() => {
    setSelected(branchDoctorIds);
  }, [savedKey, branchDoctorIds]);

  return (
    <div className="ce-form">
      <p className="ce-lead">{t({ uz: "Shu filialda qabul qiladigan shifokorlarni belgilang.", ru: "Отметьте врачей, которые принимают в этом филиале.", en: "Tick the doctors who see patients at this branch." })}</p>
      {error ? <p className="ce-error">{error}</p> : null}
      {message ? <p className="ce-notice is-success">{message}</p> : null}
      {clinicDoctors.length ? (
        <div className="ce-specs">
          {clinicDoctors.map((doctor) => {
            const on = selected.includes(doctor.id);
            return (
              <button key={doctor.id} type="button" className={`ce-spec is-person${on ? " is-on" : ""}`} aria-pressed={on} disabled={locked} onClick={() => setSelected((prev) => (on ? prev.filter((x) => x !== doctor.id) : [...prev, doctor.id]))}>
                {on ? <CheckCircle size={20} weight="fill" /> : <Circle size={20} />}
                {doctor.photoUrl ? <img src={doctor.photoUrl} alt="" /> : null}
                <span className="min-w-0">
                  <strong>{doctor.nameRu || doctor.nameEn}</strong>
                  <small>{doctor.roleRu || doctor.roleEn}</small>
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="ce-empty">{t({ uz: "Klinikada hali shifokor yoʻq — pastdan qoʻshing.", ru: "В клинике пока нет врачей — добавьте ниже.", en: "The clinic has no doctors yet: add one below." })}</p>
      )}
      {!locked && dirty ? (
        <div className="ce-form-foot">
          <button
            type="button"
            className="cab-btn is-ink"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              setError(null);
              try {
                await setBranchDoctors(clinicId, branchId, selected);
                setMessage(t({ uz: "Shifokorlar saqlandi", ru: "Врачи сохранены", en: "Doctors saved" }));
                await onChanged();
              } catch {
                setError(t({ uz: "Saqlab boʻlmadi", ru: "Не удалось сохранить", en: "Could not save" }));
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving ? t({ uz: "Saqlanmoqda…", ru: "Сохраняем…", en: "Saving…" }) : t({ uz: "Tanlovni saqlash", ru: "Сохранить выбор", en: "Save the choice" })}
          </button>
        </div>
      ) : null}

      {!locked ? (
        <AddPanel label={t({ uz: "Yangi shifokor qoʻshish", ru: "Добавить нового врача", en: "Add a new doctor" })} open={adding} onOpen={() => setAdding(true)} onClose={() => setAdding(false)}>
          <form
            className="ce-form"
            onSubmit={async (e) => {
              e.preventDefault();
              setError(null);
              const form = e.currentTarget;
              const fd = new FormData(form);
              const get = (key: string) => String(fd.get(key) || "").trim();
              try {
                const photoFile = (form.elements.namedItem("photoFile") as HTMLInputElement)?.files?.[0];
                const photoUrl = photoFile && onUpload ? await onUpload(photoFile) : null;
                const nameRu = get("nameRu");
                await addClinicDoctor(clinicId, {
                  nameRu,
                  nameEn: get("nameEn") || nameRu,
                  roleRu: get("roleRu"),
                  roleEn: get("roleEn"),
                  category: get("category"),
                  bioRu: get("bioRu"),
                  certsRu: get("certsRu"),
                  continuingEducationRu: get("continuingEducationRu"),
                  internationalExperienceRu: get("internationalExperienceRu"),
                  researchActivityRu: get("researchActivityRu"),
                  awardsRu: get("awardsRu"),
                  achievementsRu: get("achievementsRu"),
                  photoUrl,
                  experienceYears: fd.get("experienceYears") ? Number(fd.get("experienceYears")) : null,
                  specialtyIds: [get("specialtyId")].filter(Boolean),
                  branchIds: [branchId],
                });
                form.reset();
                setAdding(false);
                setMessage(t({ uz: "Shifokor shu filialga qoʻshildi", ru: "Врач добавлен в этот филиал", en: "Doctor added to this branch" }));
                await onChanged();
              } catch {
                setError(t({ uz: "Shifokorni qoʻshib boʻlmadi", ru: "Не удалось добавить врача", en: "Could not add the doctor" }));
              }
            }}
          >
            <div className="ce-grid">
              <F label={t({ uz: "Ism-familiyasi *", ru: "ФИО *", en: "Full name *" })} hint={t({ uz: "Ruscha", ru: "По-русски", en: "In Russian" })}>
                <input name="nameRu" required className="field" placeholder="Алишер Рахимов" />
              </F>
              <F label={t({ uz: "Ism-familiyasi (inglizcha)", ru: "ФИО (по-английски)", en: "Full name (English)" })}>
                <input name="nameEn" className="field" placeholder="Alisher Rakhimov" />
              </F>
              <F label={t({ uz: "Mutaxassisligi", ru: "Специальность", en: "Position" })}>
                <input name="roleRu" className="field" placeholder="кардиолог" />
              </F>
              <F label={t({ uz: "Tajribasi, yil", ru: "Стаж, лет", en: "Experience, years" })}>
                <input name="experienceYears" type="number" min={0} className="field" placeholder="10" />
              </F>
              <F label={t({ uz: "Toifasi", ru: "Категория", en: "Category" })}>
                <select name="category" className="field" defaultValue="">
                  <option value="">{t({ uz: "Toifasiz", ru: "Без категории", en: "No category" })}</option>
                  <option value="highest">{t({ uz: "Oliy toifa", ru: "Высшая", en: "Highest" })}</option>
                  <option value="first">{t({ uz: "Birinchi toifa", ru: "Первая", en: "First" })}</option>
                  <option value="second">{t({ uz: "Ikkinchi toifa", ru: "Вторая", en: "Second" })}</option>
                  <option value="other">{t({ uz: "Boshqa", ru: "Другая", en: "Other" })}</option>
                </select>
              </F>
              <F label={t({ uz: "Yoʻnalishi", ru: "Направление", en: "Specialty" })}>
                <select name="specialtyId" className="field" defaultValue={specialtyIds[0] || ""}>
                  <option value="">{t({ uz: "Tanlanmagan", ru: "Не выбрано", en: "Not chosen" })}</option>
                  {specialtyOptions.filter((s) => specialtyIds.includes(s.id)).map((s) => (
                    <option key={s.id} value={s.id}>
                      {pickName(lang, s.nameRu, s.nameEn, s.nameUz)}
                    </option>
                  ))}
                </select>
              </F>
              {onUpload ? (
                <F label={t({ uz: "Rasmi", ru: "Фото", en: "Photo" })} hint={t({ uz: "Portret, kvadrat rasm yaxshi chiqadi", ru: "Портрет, лучше квадратный", en: "A portrait, square works best" })}>
                  <input name="photoFile" type="file" accept="image/*" className="field" />
                </F>
              ) : null}
              <F label={t({ uz: "Qisqacha u haqida", ru: "Кратко о враче", en: "Short bio" })} wide>
                <textarea name="bioRu" rows={2} className="field" />
              </F>
            </div>
            <details className="ce-more">
              <summary>
                {t({ uz: "Batafsil: sertifikatlar, malaka, mukofotlar", ru: "Подробнее: сертификаты, обучение, награды", en: "More: certificates, training, awards" })}
                <CaretDown size={16} />
              </summary>
              <div className="ce-grid">
                <F label={t({ uz: "Sertifikatlar", ru: "Сертификаты", en: "Certificates" })}>
                  <textarea name="certsRu" rows={2} className="field" />
                </F>
                <F label={t({ uz: "Malaka oshirish", ru: "Повышение квалификации", en: "Further training" })}>
                  <textarea name="continuingEducationRu" rows={2} className="field" />
                </F>
                <F label={t({ uz: "Xorijiy tajriba", ru: "Зарубежный опыт", en: "International experience" })}>
                  <textarea name="internationalExperienceRu" rows={2} className="field" />
                </F>
                <F label={t({ uz: "Ilmiy faoliyat", ru: "Научная деятельность", en: "Research" })}>
                  <textarea name="researchActivityRu" rows={2} className="field" />
                </F>
                <F label={t({ uz: "Mukofotlar", ru: "Награды", en: "Awards" })}>
                  <textarea name="awardsRu" rows={2} className="field" />
                </F>
                <F label={t({ uz: "Yutuqlar", ru: "Достижения", en: "Achievements" })}>
                  <textarea name="achievementsRu" rows={2} className="field" />
                </F>
              </div>
            </details>
            <div className="ce-form-foot">
              <button type="submit" className="cab-btn is-ink">
                {t({ uz: "Shifokorni qoʻshish", ru: "Добавить врача", en: "Add the doctor" })}
              </button>
            </div>
          </form>
        </AddPanel>
      ) : null}
    </div>
  );
}

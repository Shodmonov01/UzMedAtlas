import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Buildings,
  CaretDown,
  Certificate,
  ChatCircleText,
  CheckCircle,
  Circle,
  Eye,
  FirstAidKit,
  Image as ImageIcon,
  InstagramLogo,
  MagnifyingGlass,
  Phone,
  Plus,
  Sparkle,
  Star,
  Stethoscope,
  TelegramLogo,
  Trash,
  UploadSimple,
  UserCircle,
  UsersThree,
  WhatsappLogo,
  YoutubeLogo,
  ArrowsClockwise,
} from "@phosphor-icons/react";
import type { Specialty } from "@/shared/api/client";
import {
  addClinicCertificate,
  addClinicDoctor,
  addClinicEquipment,
  addClinicPhoto,
  addClinicSpecialty,
  deleteClinicCertificate,
  deleteClinicDoctor,
  deleteClinicEquipment,
  deleteClinicPhoto,
  reorderClinicPhotos,
  replaceClinicPhoto,
  setClinicMainPhoto,
  updateCabinetClinic,
  uploadCabinetFile,
  type CabinetClinic,
  type AchievementItem,
  type ClinicFormPayload,
  type LeaderItem,
  type SocialItem,
  type WizardSectionId,
} from "@/shared/api/cabinet";
import { localText, useLang, type Text } from "@/shared/i18n/lang";
import { ClinicPreview } from "./ClinicPreview";
import { AddPanel, F, PhotoPicker } from "./EditorUi";
import { CITY_OPTIONS, displayCity, normalizeCity } from "@/shared/lib/cities";
import { BranchMap } from "@/shared/ui/BranchMap";
import { AddressMapSearchButton } from "@/shared/ui/AddressMapSearchButton";
import { BriefUpload } from "./BriefUpload";
import { ArrowIcon } from "@/shared/ui/ArrowIcon";
import { WsToast } from "@/widgets/workspace/Workspace";

/** The editor's sections, in the order a clinic fills them. Branches have their own tab in the cabinet. */
type Section = "basic" | "about" | "directions" | "leadership" | "doctors" | "equipment" | "contacts" | "photos" | "extra" | "preview";
const SECTIONS: { id: Section; icon: ReactNode; title: Text; hint: Text }[] = [
  { id: "basic", icon: <Buildings size={20} />, title: { uz: "Asosiy maʼlumot", ru: "Основное", en: "Basics" }, hint: { uz: "Nomi, logotipi va shahri", ru: "Название, логотип и город", en: "Name, logo and city" } },
  { id: "about", icon: <ChatCircleText size={20} />, title: { uz: "Klinika haqida", ru: "О клинике", en: "About" }, hint: { uz: "Tavsif, tarix va yutuqlar", ru: "Описание, история и достижения", en: "Description, history and awards" } },
  { id: "directions", icon: <Stethoscope size={20} />, title: { uz: "Yoʻnalishlar", ru: "Направления", en: "Specialties" }, hint: { uz: "Qaysi kasalliklarni davolaysiz", ru: "Что вы лечите", en: "What you treat" } },
  { id: "leadership", icon: <UserCircle size={20} />, title: { uz: "Rahbariyat", ru: "Руководство", en: "Leadership" }, hint: { uz: "Bosh shifokor va koordinator", ru: "Главврач и координатор", en: "Chief physician and coordinator" } },
  { id: "doctors", icon: <UsersThree size={20} />, title: { uz: "Shifokorlar", ru: "Врачи", en: "Doctors" }, hint: { uz: "Jamoangiz", ru: "Ваша команда", en: "Your team" } },
  { id: "equipment", icon: <Certificate size={20} />, title: { uz: "Jihozlar va sertifikatlar", ru: "Оборудование и сертификаты", en: "Equipment and certificates" }, hint: { uz: "Apparatlar, usullar, litsenziyalar", ru: "Аппараты, методы, лицензии", en: "Machines, methods, licences" } },
  { id: "contacts", icon: <Phone size={20} />, title: { uz: "Aloqa", ru: "Контакты", en: "Contacts" }, hint: { uz: "Manzil, telefon, messenjerlar", ru: "Адрес, телефон, мессенджеры", en: "Address, phone, messengers" } },
  { id: "photos", icon: <ImageIcon size={20} />, title: { uz: "Rasmlar", ru: "Фото", en: "Photos" }, hint: { uz: "Bino, xonalar, jihozlar", ru: "Здание, кабинеты, техника", en: "Building, rooms, equipment" } },
  { id: "extra", icon: <Sparkle size={20} />, title: { uz: "Qoʻshimcha", ru: "Дополнительно", en: "Extra" }, hint: { uz: "Nega sizni tanlashadi", ru: "Почему выбирают вас", en: "Why patients choose you" } },
];

/** Sections with texts in Russian and English: they get the switch between the two. */
const BILINGUAL = new Set<Section>(["basic", "about", "leadership", "contacts", "extra", "doctors", "equipment"]);

const LANG_NAMES: { code: string; name: string }[] = [
  { code: "ru", name: "Русский" },
  { code: "uz", name: "Oʻzbekcha" },
  { code: "en", name: "English" },
  { code: "kz", name: "Қазақша" },
  { code: "tr", name: "Türkçe" },
  { code: "ar", name: "العربية" },
];

const PHOTO_CATS: { value: string; label: Text }[] = [
  { value: "facade", label: { uz: "Bino tashqarisi", ru: "Фасад", en: "Facade" } },
  { value: "reception", label: { uz: "Qabulxona", ru: "Ресепшн", en: "Reception" } },
  { value: "hall", label: { uz: "Zal", ru: "Холл", en: "Lobby" } },
  { value: "waiting", label: { uz: "Kutish zali", ru: "Зона ожидания", en: "Waiting area" } },
  { value: "rooms", label: { uz: "Palatalar", ru: "Палаты", en: "Rooms" } },
  { value: "or", label: { uz: "Operatsiya xonasi", ru: "Операционная", en: "Operating room" } },
  { value: "equipment", label: { uz: "Jihozlar", ru: "Оборудование", en: "Equipment" } },
  { value: "staff", label: { uz: "Tibbiy jamoa", ru: "Медицинская команда", en: "Medical team" } },
  { value: "leadership", label: { uz: "Rahbariyat", ru: "Руководство", en: "Leadership" } },
  { value: "patients", label: { uz: "Bemorlar bilan ish", ru: "Работа с пациентами", en: "Patients / process" } },
  { value: "team", label: { uz: "Xodimlar", ru: "Персонал", en: "Staff" } },
  { value: "other", label: { uz: "Boshqa", ru: "Другое", en: "Other" } },
];

const DOCTOR_CATEGORIES: { value: string; label: Text }[] = [
  { value: "", label: { uz: "Toifasiz", ru: "Без категории", en: "No category" } },
  { value: "highest", label: { uz: "Oliy toifa", ru: "Высшая", en: "Highest" } },
  { value: "first", label: { uz: "Birinchi toifa", ru: "Первая", en: "First" } },
  { value: "second", label: { uz: "Ikkinchi toifa", ru: "Вторая", en: "Second" } },
  { value: "other", label: { uz: "Boshqa", ru: "Другая", en: "Other" } },
];

type Props = {
  clinic: CabinetClinic;
  specialties: Specialty[];
  locked?: boolean;
  onSaved: () => Promise<void>;
  initialSection?: WizardSectionId;
};

/** Whether a section has what a patient needs to see (a tick in the list of sections). */
function sectionDone(id: Section, c: CabinetClinic, specialtyCount: number) {
  switch (id) {
    case "basic":
      return Boolean(c.nameRu && c.city && c.logoUrl);
    case "about":
      return Boolean(c.descriptionRu?.trim());
    case "directions":
      return specialtyCount > 0;
    case "leadership":
      return Boolean(c.chiefDoctorName?.trim());
    case "doctors":
      return (c.doctors?.length ?? 0) > 0;
    case "equipment":
      return (c.equipment?.length ?? 0) + (c.technologies?.length ?? 0) + (c.certificates?.length ?? 0) > 0;
    case "contacts":
      return Boolean(c.addressRu?.trim() && c.phone?.trim() && c.email?.trim());
    case "photos":
      return (c.photos?.length ?? 0) > 0;
    case "extra":
      return Boolean(c.whyChooseRu?.trim() || c.popularServicesRu?.trim());
    default:
      return false;
  }
}

export function ClinicWizard({ clinic, specialties, locked, onSaved, initialSection }: Props) {
  const { t, lang } = useLang();
  const editorRoot = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const firstSection = SECTIONS.some((s) => s.id === initialSection) ? (initialSection as Section) : "basic";
  const [section, setSection] = useState<Section>(firstSection);
  // The language of the texts being edited: clinics write in Russian and English (Uzbek is translated for them).
  const [clang, setClang] = useState<"ru" | "en">("ru");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [logoUrl, setLogoUrl] = useState(clinic.logoUrl || "");
  useEffect(() => setLogoUrl(clinic.logoUrl || ""), [clinic.logoUrl]);
  const [founderPhoto, setFounderPhoto] = useState(clinic.founderPhotoUrl || "");
  const [chiefPhoto, setChiefPhoto] = useState(clinic.chiefDoctorPhotoUrl || "");
  const [draftSavedAt, setDraftSavedAt] = useState<Date | null>(null);
  const [languages, setLanguages] = useState(clinic.languages?.length ? clinic.languages : ["ru", "en"]);
  const [specialtyIds, setSpecialtyIds] = useState(clinic.specialtyIds || []);
  const [specialtyQuery, setSpecialtyQuery] = useState("");
  const [addedSpecialties, setAddedSpecialties] = useState<Specialty[]>(
    (clinic.specialties || []).filter((item) => !specialties.some((listed) => listed.id === item.id)),
  );
  const [addingSpecialty, setAddingSpecialty] = useState(false);
  const [leaders, setLeaders] = useState<LeaderItem[]>(clinic.leaders || []);
  const [achievements, setAchievements] = useState<AchievementItem[]>(clinic.achievements || []);
  const [socials, setSocials] = useState<SocialItem[]>(clinic.socials || []);
  const [clinicAddressRu, setClinicAddressRu] = useState(clinic.addressRu || "");
  const [clinicCoords, setClinicCoords] = useState<{ lat: number | null; lng: number | null }>({ lat: clinic.lat ?? null, lng: clinic.lng ?? null });
  const [openAdd, setOpenAdd] = useState<string | null>(null);
  const [photoCat, setPhotoCat] = useState("facade");
  const [photoBusy, setPhotoBusy] = useState(false);
  const continueAfterSave = useRef(false);
  const quietSave = useRef(false);
  const skipSpecialtyAutosave = useRef(true);
  const draftTimer = useRef<number | null>(null);

  const order = SECTIONS.map((s) => s.id);
  const index = Math.max(0, order.indexOf(section));
  const prev = SECTIONS[index - 1];
  const next = SECTIONS[index + 1];

  function pick(id: Section) {
    setSection(id);
    setMessage(null);
    setError(null);
    setOpenAdd(null);
    const top = editorRoot.current;
    if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: "start" });
  }

  function goNext() {
    if (next) pick(next.id);
  }

  const clearNotice = useCallback(() => {
    setMessage(null);
    setError(null);
  }, []);

  async function save(payload: ClinicFormPayload) {
    if (locked) return;
    setSaving(true);
    setError(null);
    const quiet = quietSave.current;
    quietSave.current = false;
    try {
      await updateCabinetClinic(clinic.id, payload);
      if (quiet) setDraftSavedAt(new Date());
      else {
        setDraftSavedAt(new Date());
        setMessage(t({ uz: "Saqlandi", ru: "Сохранено", en: "Saved" }));
      }
      await onSaved();
      if (continueAfterSave.current) {
        continueAfterSave.current = false;
        goNext();
      }
    } catch {
      setMessage(null);
      setError(t({ uz: "Saqlab boʻlmadi. Maydonlarni tekshirib, qayta urinib koʻring.", ru: "Не удалось сохранить. Проверьте поля и попробуйте снова.", en: "Could not save. Check the fields and try again." }));
      continueAfterSave.current = false;
    } finally {
      setSaving(false);
    }
  }

  function queueDraftAutosave(form: HTMLFormElement) {
    if (locked) return;
    if (draftTimer.current) window.clearTimeout(draftTimer.current);
    draftTimer.current = window.setTimeout(() => {
      quietSave.current = true;
      if (form.checkValidity()) form.requestSubmit();
      else quietSave.current = false;
    }, 1200);
  }

  // Specialties save themselves a moment after a tick changes.
  useEffect(() => {
    if (locked) return;
    if (skipSpecialtyAutosave.current) {
      skipSpecialtyAutosave.current = false;
      return;
    }
    const same = specialtyIds.length === (clinic.specialtyIds || []).length && specialtyIds.every((id) => (clinic.specialtyIds || []).includes(id));
    if (same) return;
    const timer = window.setTimeout(() => {
      quietSave.current = true;
      void save({ specialtyIds });
    }, 900);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specialtyIds, locked]);

  useEffect(() => {
    setLeaders(clinic.leaders || []);
    setAchievements(clinic.achievements || []);
    setSocials(clinic.socials || []);
  }, [clinic.id, clinic.updatedAt]);

  useEffect(() => () => {
    if (draftTimer.current) window.clearTimeout(draftTimer.current);
  }, []);

  async function refresh() {
    await qc.invalidateQueries({ queryKey: ["cabinet-clinic", clinic.id] });
    await onSaved();
  }

  /** Runs an add / delete / reorder call with a message after it, or the error. */
  async function act(run: () => Promise<unknown>, done?: Text) {
    setError(null);
    try {
      await run();
      await refresh();
      if (done) setMessage(t(done));
      return true;
    } catch {
      setError(t({ uz: "Bajarib boʻlmadi. Qayta urinib koʻring.", ru: "Не получилось. Попробуйте ещё раз.", en: "That did not work. Please try again." }));
      return false;
    }
  }

  const doneCount = SECTIONS.filter((s) => sectionDone(s.id, clinic, specialtyIds.length)).length;
  const current = SECTIONS.find((s) => s.id === section);
  const allSpecialties = [...specialties, ...addedSpecialties.filter((added) => !specialties.some((item) => item.id === added.id))];
  const specialtyName = (item: Specialty) => localText(lang, item, "name") || item.nameEn || item.nameRu;
  const shownSpecialties = specialtyQuery.trim()
    ? allSpecialties.filter((item) => specialtyName(item).toLowerCase().includes(specialtyQuery.trim().toLowerCase()))
    : allSpecialties;

  /** The bar at the bottom of a form: whether it is saved, back, save, next. */
  const saveBar = (onContinue = true) =>
    locked ? null : (
      <div className="wz-actions ce-bar">
        <span className="ce-bar-note">
          {saving ? (
            t({ uz: "Saqlanmoqda…", ru: "Сохраняем…", en: "Saving…" })
          ) : draftSavedAt ? (
            <>
              <CheckCircle size={17} weight="fill" />
              {t({ uz: "Saqlandi", ru: "Сохранено", en: "Saved" })} {draftSavedAt.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}
            </>
          ) : (
            t({ uz: "Yozganingiz oʻzi saqlanadi", ru: "Всё сохраняется само", en: "Changes save themselves" })
          )}
        </span>
        <button className="cab-btn" type="submit" disabled={saving}>
          {t({ uz: "Saqlash", ru: "Сохранить", en: "Save" })}
        </button>
        {onContinue && next ? (
          <button className="cab-btn is-ink" type="submit" disabled={saving} onClick={() => (continueAfterSave.current = true)}>
            {t({ uz: "Keyingisi", ru: "Далее", en: "Next" })}
            <ArrowIcon size={15} />
          </button>
        ) : null}
      </div>
    );

  /** Back and next for the sections that save each change on their own. */
  const pager = (
    <div className="ce-pager">
      {prev ? (
        <button type="button" className="cab-btn" onClick={() => pick(prev.id)}>
          <span className="inline-flex -scale-x-100">
            <ArrowIcon size={15} />
          </span>
          {t(prev.title)}
        </button>
      ) : (
        <span />
      )}
      {next ? (
        <button type="button" className="cab-btn is-ink" onClick={() => pick(next.id)}>
          {t(next.title)}
          <ArrowIcon size={15} />
        </button>
      ) : null}
    </div>
  );

  const langSwitch = BILINGUAL.has(section) ? (
    <div className="ce-clang">
      <span>{t({ uz: "Matnlar tili", ru: "Язык текстов", en: "Text language" })}</span>
      <div role="group">
        {(["ru", "en"] as const).map((code) => (
          <button key={code} type="button" className={clang === code ? "is-active" : undefined} aria-pressed={clang === code} onClick={() => setClang(code)}>
            {code === "ru" ? t({ uz: "Ruscha", ru: "Русский", en: "Russian" }) : t({ uz: "Inglizcha", ru: "Английский", en: "English" })}
          </button>
        ))}
      </div>
      <small>
        {t({
          uz: "Oʻzbekcha tarjimani assotsiatsiya qiladi. Inglizchasi boʻsh qolsa, ruscha matn koʻrsatiladi.",
          ru: "Узбекский перевод делает ассоциация. Если английский пуст, покажется русский текст.",
          en: "The association adds the Uzbek translation. An empty English text shows the Russian one.",
        })}
      </small>
    </div>
  ) : null;

  const text = (name: string, value: string | null | undefined, rows = 3, required = false) => (
    <textarea name={name} rows={rows} required={required} className="field" defaultValue={value || ""} disabled={locked} />
  );
  const input = (name: string, value: string | number | null | undefined, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input name={name} className="field" defaultValue={value ?? ""} disabled={locked} {...extra} />
  );
  const val = (fd: FormData, key: string) => String(fd.get(key) || "").trim();
  const opt = (fd: FormData, key: string) => val(fd, key) || null;

  return (
    <div ref={editorRoot} className="ce">
      <WsToast message={message} error={error} onDone={clearNotice} />

      <nav className="ce-nav" aria-label={t({ uz: "Profil boʻlimlari", ru: "Разделы профиля", en: "Profile sections" })}>
        <div className="ce-progress">
          <p>
            {t({ uz: "Toʻldirildi", ru: "Заполнено", en: "Filled in" })} <strong>{doneCount} / {SECTIONS.length}</strong>
          </p>
          <span>
            <i style={{ width: `${(doneCount / SECTIONS.length) * 100}%` }} />
          </span>
        </div>
        <ol>
          {SECTIONS.map((item) => {
            const done = sectionDone(item.id, clinic, specialtyIds.length);
            return (
              <li key={item.id}>
                <button type="button" className={`ce-step${section === item.id ? " is-active" : ""}${done ? " is-done" : ""}`} aria-current={section === item.id ? "step" : undefined} onClick={() => pick(item.id)}>
                  <span className="ce-step-icon">{item.icon}</span>
                  <span className="ce-step-text">
                    <strong>{t(item.title)}</strong>
                    <small>{t(item.hint)}</small>
                  </span>
                  <span className="ce-step-mark" aria-label={done ? t({ uz: "toʻldirilgan", ru: "заполнено", en: "filled in" }) : undefined}>
                    {done ? <CheckCircle size={20} weight="fill" /> : <Circle size={20} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <button type="button" className={`ce-preview-btn${section === "preview" ? " is-active" : ""}`} onClick={() => pick("preview")}>
          <Eye size={19} />
          {t({ uz: "Saytda qanday koʻrinadi", ru: "Как выглядит на сайте", en: "How it looks on the site" })}
        </button>
      </nav>

      <div className="ce-panel" data-clang={clang}>
        {section !== "preview" && current ? (
          <header className="ce-panel-head">
            <span className="ce-panel-icon">{current.icon}</span>
            <div className="min-w-0">
              <p className="ce-panel-step">
                {t({ uz: "Boʻlim", ru: "Раздел", en: "Section" })} {index + 1} / {SECTIONS.length}
              </p>
              <h2>{t(current.title)}</h2>
            </div>
          </header>
        ) : null}
        {langSwitch}

        {section === "basic" ? (
          <>
            {!locked ? (
              <details className="ce-helper">
                <summary>
                  <Sparkle size={18} weight="fill" />
                  {t({ uz: "Taqdimotdan avtomatik toʻldirish", ru: "Заполнить из презентации", en: "Fill in from a presentation" })}
                  <CaretDown size={16} className="ce-helper-caret" />
                </summary>
                <BriefUpload
                  onApply={async (fields) => {
                    if (draftTimer.current) window.clearTimeout(draftTimer.current);
                    await updateCabinetClinic(clinic.id, fields);
                    if (fields.addressRu) setClinicAddressRu(fields.addressRu);
                    await onSaved();
                    editorRoot.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input[name], textarea[name]").forEach((element) => {
                      const value = fields[element.name];
                      if (value !== undefined) element.value = element.name === "city" ? displayCity(value) : value;
                    });
                    setMessage(t({ uz: "Maʼlumotlar qoʻyildi", ru: "Данные подставлены", en: "Data applied" }));
                  }}
                />
              </details>
            ) : null}
            <form
              className="ce-form"
              onInvalidCapture={() => setClang("ru")}
              onInput={(e) => queueDraftAutosave(e.currentTarget)}
              onSubmit={async (e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const nameRu = val(fd, "nameRu");
                await save({
                  nameRu,
                  nameEn: val(fd, "nameEn") || nameRu,
                  shortName: opt(fd, "shortName"),
                  foundedYear: fd.get("foundedYear") ? Number(fd.get("foundedYear")) : null,
                  slug: val(fd, "slug") || undefined,
                  city: normalizeCity(val(fd, "city")),
                  coverColor: String(fd.get("coverColor") || clinic.coverColor),
                  logoUrl: logoUrl || null,
                  addressRu: clinic.addressRu,
                  addressEn: clinic.addressEn,
                  descriptionRu: clinic.descriptionRu,
                  descriptionEn: clinic.descriptionEn,
                  phone: clinic.phone,
                  email: clinic.email,
                });
              }}
            >
              <div className="ce-grid">
                <F label={t({ uz: "Klinika nomi", ru: "Название клиники", en: "Clinic name" })} lang="ru">
                  {input("nameRu", clinic.nameRu, { required: true })}
                </F>
                <F label={t({ uz: "Klinika nomi", ru: "Название клиники", en: "Clinic name" })} lang="en">
                  {input("nameEn", clinic.nameEn)}
                </F>
                <F label={t({ uz: "Qisqa nomi", ru: "Короткое название", en: "Short name" })} hint={t({ uz: "Masalan: «Shox»", ru: "Например: «Шох»", en: "e.g. “Shox”" })}>
                  {input("shortName", clinic.shortName)}
                </F>
                <F label={t({ uz: "Shahar", ru: "Город", en: "City" })}>
                  <input name="city" list="clinic-city-options" required className="field" defaultValue={displayCity(clinic.city)} disabled={locked} />
                  <datalist id="clinic-city-options">
                    {CITY_OPTIONS.map((city) => (
                      <option key={city.value} value={city.label} />
                    ))}
                  </datalist>
                </F>
                <F label={t({ uz: "Tashkil topgan yili", ru: "Год основания", en: "Year founded" })}>
                  {input("foundedYear", clinic.foundedYear, { type: "number", min: 1800, max: 2100, placeholder: "2010" })}
                </F>
              </div>
              <div className="ws-field">
                <span className="ws-field-label">{t({ uz: "Logotip", ru: "Логотип", en: "Logo" })}</span>
                <PhotoPicker
                  value={logoUrl || null}
                  disabled={locked}
                  onChange={async (url) => {
                    setLogoUrl(url || "");
                    await save({ logoUrl: url });
                  }}
                />
                <span className="ws-field-hint">{t({ uz: "PNG, JPG, WEBP yoki SVG, 2 MB gacha. Tanlashingiz bilan saqlanadi.", ru: "PNG, JPG, WEBP или SVG до 2 МБ. Сохраняется сразу.", en: "PNG, JPG, WEBP or SVG up to 2 MB. Saved at once." })}</span>
              </div>
              <details className="ce-more">
                <summary>
                  {t({ uz: "Qoʻshimcha sozlamalar", ru: "Дополнительные настройки", en: "More settings" })}
                  <CaretDown size={16} />
                </summary>
                <div className="ce-grid">
                  <F label={t({ uz: "Sahifa manzili", ru: "Адрес страницы", en: "Page address" })} hint={t({ uz: "uzmedguide.uz/clinics/… — lotin harflari, raqam va chiziqcha", ru: "uzmedguide.uz/clinics/… — латиница, цифры и дефис", en: "uzmedguide.uz/clinics/… — Latin letters, digits and hyphens" })}>
                    {input("slug", clinic.slug)}
                  </F>
                  <F label={t({ uz: "Sahifa rangi", ru: "Цвет страницы", en: "Page colour" })}>
                    <input name="coverColor" type="color" className="field ce-color" defaultValue={clinic.coverColor || "#1570ef"} disabled={locked} />
                  </F>
                </div>
              </details>
              {saveBar()}
            </form>
          </>
        ) : null}

        {section === "about" ? (
          <form
            className="ce-form"
            // A required Russian text that is hidden behind the English switch: show the Russian texts.
            onInvalidCapture={() => setClang("ru")}
            onInput={(e) => queueDraftAutosave(e.currentTarget)}
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const descriptionRu = val(fd, "descriptionRu");
              await save({
                descriptionRu,
                descriptionEn: val(fd, "descriptionEn") || descriptionRu,
                historyRu: opt(fd, "historyRu"),
                historyEn: opt(fd, "historyEn"),
                missionRu: opt(fd, "missionRu"),
                missionEn: opt(fd, "missionEn"),
                advantagesRu: opt(fd, "advantagesRu"),
                advantagesEn: opt(fd, "advantagesEn"),
                founderName: opt(fd, "founderName"),
                founderRoleRu: opt(fd, "founderRoleRu"),
                founderRoleEn: opt(fd, "founderRoleEn"),
                founderBioRu: opt(fd, "founderBioRu"),
                founderBioEn: opt(fd, "founderBioEn"),
                founderPhotoUrl: founderPhoto || null,
                achievements: achievements.filter((item) => item.titleRu.trim()),
              });
            }}
          >
            <F label={t({ uz: "Klinika haqida qisqacha", ru: "Коротко о клинике", en: "About the clinic in short" })} hint={t({ uz: "2–4 gap: kimlarni, qanday davolaysiz", ru: "2–4 предложения: кого и как вы лечите", en: "2–4 sentences: whom you treat and how" })} lang="ru">
              {text("descriptionRu", clinic.descriptionRu, 4, true)}
            </F>
            <F label={t({ uz: "Klinika haqida qisqacha", ru: "Коротко о клинике", en: "About the clinic in short" })} lang="en">
              {text("descriptionEn", clinic.descriptionEn, 4)}
            </F>
            <F label={t({ uz: "Tarixi", ru: "История", en: "History" })} lang="ru">{text("historyRu", clinic.historyRu)}</F>
            <F label={t({ uz: "Tarixi", ru: "История", en: "History" })} lang="en">{text("historyEn", clinic.historyEn)}</F>
            <F label={t({ uz: "Missiyasi", ru: "Миссия", en: "Mission" })} lang="ru">{text("missionRu", clinic.missionRu, 2)}</F>
            <F label={t({ uz: "Missiyasi", ru: "Миссия", en: "Mission" })} lang="en">{text("missionEn", clinic.missionEn, 2)}</F>
            <F label={t({ uz: "Afzalliklari", ru: "Преимущества", en: "Advantages" })} hint={t({ uz: "Har biri yangi qatordan", ru: "Каждое с новой строки", en: "One per line" })} lang="ru">{text("advantagesRu", clinic.advantagesRu)}</F>
            <F label={t({ uz: "Afzalliklari", ru: "Преимущества", en: "Advantages" })} hint={t({ uz: "Har biri yangi qatordan", ru: "Каждое с новой строки", en: "One per line" })} lang="en">{text("advantagesEn", clinic.advantagesEn)}</F>

            <div className="ce-card">
              <h3>{t({ uz: "Asoschi", ru: "Основатель", en: "Founder" })}</h3>
              <PhotoPicker
                value={founderPhoto || null}
                disabled={locked}
                round
                onChange={async (url) => {
                  setFounderPhoto(url || "");
                  await save({ founderPhotoUrl: url });
                }}
              />
              <div className="ce-grid">
                <F label={t({ uz: "Ism-familiyasi", ru: "ФИО", en: "Full name" })}>{input("founderName", clinic.founderName)}</F>
                <F label={t({ uz: "Lavozimi", ru: "Должность", en: "Position" })} lang="ru">{input("founderRoleRu", clinic.founderRoleRu)}</F>
                <F label={t({ uz: "Lavozimi", ru: "Должность", en: "Position" })} lang="en">{input("founderRoleEn", clinic.founderRoleEn)}</F>
                <F label={t({ uz: "Qisqacha biografiya", ru: "Кратко о нём", en: "Short bio" })} lang="ru" wide>{text("founderBioRu", clinic.founderBioRu, 2)}</F>
                <F label={t({ uz: "Qisqacha biografiya", ru: "Кратко о нём", en: "Short bio" })} lang="en" wide>{text("founderBioEn", clinic.founderBioEn, 2)}</F>
              </div>
            </div>

            <div className="ce-card">
              <div className="ce-card-head">
                <h3>{t({ uz: "Yutuqlar va mukofotlar", ru: "Достижения и награды", en: "Achievements and awards" })}</h3>
                {!locked ? (
                  <button type="button" className="ce-link" onClick={() => setAchievements((items) => [...items, { titleRu: "", descriptionRu: "", year: null }])}>
                    <Plus size={16} weight="bold" />
                    {t({ uz: "Qoʻshish", ru: "Добавить", en: "Add" })}
                  </button>
                ) : null}
              </div>
              {achievements.length ? (
                achievements.map((item, i) => (
                  <div key={item.id || i} className="ce-row">
                    <input className="field" value={item.titleRu} disabled={locked} placeholder={t({ uz: "Nomi (ruscha)", ru: "Название", en: "Title (in Russian)" })} onChange={(event) => setAchievements((items) => items.map((cur, j) => (j === i ? { ...cur, titleRu: event.target.value } : cur)))} />
                    <input className="field ce-year" type="number" min={1800} max={2100} value={item.year ?? ""} disabled={locked} placeholder={t({ uz: "Yili", ru: "Год", en: "Year" })} onChange={(event) => setAchievements((items) => items.map((cur, j) => (j === i ? { ...cur, year: event.target.value ? Number(event.target.value) : null } : cur)))} />
                    <textarea className="field ce-row-wide" rows={2} value={item.descriptionRu || ""} disabled={locked} placeholder={t({ uz: "Qisqacha tavsif", ru: "Короткое описание", en: "Short description" })} onChange={(event) => setAchievements((items) => items.map((cur, j) => (j === i ? { ...cur, descriptionRu: event.target.value } : cur)))} />
                    {!locked ? (
                      <button type="button" className="ce-icon-btn is-danger" aria-label={t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" })} onClick={() => setAchievements((items) => items.filter((_, j) => j !== i))}>
                        <Trash size={17} />
                      </button>
                    ) : null}
                  </div>
                ))
              ) : (
                <p className="ce-muted">{t({ uz: "Hali qoʻshilmagan", ru: "Пока не добавлено", en: "Nothing added yet" })}</p>
              )}
            </div>
            {saveBar()}
          </form>
        ) : null}

        {section === "directions" ? (
          <div className="ce-form">
            <p className="ce-lead">
              {t({
                uz: "Klinikangiz ishlaydigan yoʻnalishlarni belgilang — bemorlar katalogda shular boʻyicha qidiradi. Belgilashingiz bilan saqlanadi.",
                ru: "Отметьте направления, в которых работает клиника, — по ним пациенты ищут в каталоге. Сохраняется сразу.",
                en: "Tick the specialties your clinic works in: patients search the catalog by them. Each tick saves at once.",
              })}
            </p>
            <div className="ce-spec-tools">
              <label className="cab-search">
                <MagnifyingGlass size={18} aria-hidden="true" />
                <input type="search" value={specialtyQuery} onChange={(e) => setSpecialtyQuery(e.target.value)} placeholder={t({ uz: "Yoʻnalishni qidirish", ru: "Найти направление", en: "Find a specialty" })} />
              </label>
              <span className="ce-count">
                {t({ uz: "Tanlangan", ru: "Выбрано", en: "Chosen" })}: <b>{specialtyIds.length}</b>
              </span>
            </div>
            <div className="ce-specs">
              {shownSpecialties.map((item) => {
                const id = item.id || item.slug;
                const on = specialtyIds.includes(id);
                return (
                  <button key={id} type="button" className={`ce-spec${on ? " is-on" : ""}`} aria-pressed={on} disabled={locked} onClick={() => setSpecialtyIds((prevIds) => (on ? prevIds.filter((x) => x !== id) : [...prevIds, id]))}>
                    {on ? <CheckCircle size={20} weight="fill" /> : <Circle size={20} />}
                    {specialtyName(item)}
                  </button>
                );
              })}
            </div>
            {!locked ? (
              <AddPanel label={t({ uz: "Roʻyxatda yoʻq yoʻnalish qoʻshish", ru: "Добавить своё направление", en: "Add a specialty not on the list" })} open={openAdd === "spec"} onOpen={() => setOpenAdd("spec")} onClose={() => setOpenAdd(null)}>
                <form
                  className="ce-grid"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (addingSpecialty) return;
                    const form = e.currentTarget;
                    const fd = new FormData(form);
                    const nameRu = val(fd, "nameRu");
                    const nameEn = val(fd, "nameEn");
                    setAddingSpecialty(true);
                    setError(null);
                    try {
                      const specialty = (await addClinicSpecialty(clinic.id, { nameRu, ...(nameEn ? { nameEn } : {}) })) as Specialty;
                      setAddedSpecialties((items) => [...items.filter((item) => item.id !== specialty.id), specialty]);
                      setSpecialtyIds((ids) => (ids.includes(specialty.id) ? ids : [...ids, specialty.id]));
                      form.reset();
                      setOpenAdd(null);
                      await refresh();
                      setMessage(t({ uz: "Yoʻnalish qoʻshildi", ru: "Направление добавлено", en: "Specialty added" }));
                    } catch {
                      setError(t({ uz: "Qoʻshib boʻlmadi. Nomini tekshiring.", ru: "Не удалось добавить. Проверьте название.", en: "Could not add it. Check the name." }));
                    } finally {
                      setAddingSpecialty(false);
                    }
                  }}
                >
                  <F label={t({ uz: "Nomi (ruscha)", ru: "Название (по-русски)", en: "Name (in Russian)" })}>
                    <input name="nameRu" required minLength={2} maxLength={120} className="field" />
                  </F>
                  <F label={t({ uz: "Nomi (inglizcha, ixtiyoriy)", ru: "Название (по-английски, необязательно)", en: "Name (in English, optional)" })}>
                    <input name="nameEn" minLength={2} maxLength={120} className="field" />
                  </F>
                  <div className="ce-form-foot">
                    <button className="cab-btn is-ink" type="submit" disabled={addingSpecialty}>
                      {addingSpecialty ? t({ uz: "Qoʻshilmoqda…", ru: "Добавляем…", en: "Adding…" }) : t({ uz: "Qoʻshish", ru: "Добавить", en: "Add" })}
                    </button>
                  </div>
                </form>
              </AddPanel>
            ) : null}
            {pager}
          </div>
        ) : null}

        {section === "leadership" ? (
          <form
            className="ce-form"
            // A required Russian text that is hidden behind the English switch: show the Russian texts.
            onInvalidCapture={() => setClang("ru")}
            onInput={(e) => queueDraftAutosave(e.currentTarget)}
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              await save({
                chiefDoctorName: opt(fd, "chiefDoctorName"),
                chiefDoctorRoleRu: opt(fd, "chiefDoctorRoleRu"),
                chiefDoctorRoleEn: opt(fd, "chiefDoctorRoleEn"),
                chiefDoctorPhotoUrl: chiefPhoto || null,
                chiefDoctorBioRu: opt(fd, "chiefDoctorBioRu"),
                chiefDoctorBioEn: opt(fd, "chiefDoctorBioEn"),
                coordinatorName: opt(fd, "coordinatorName"),
                coordinatorRoleRu: opt(fd, "coordinatorRoleRu"),
                coordinatorRoleEn: opt(fd, "coordinatorRoleEn"),
                leaders: leaders.map((l) => ({ ...l, name: l.name.trim() })).filter((l) => l.name),
              });
            }}
          >
            <div className="ce-card">
              <h3>{t({ uz: "Bosh shifokor", ru: "Главный врач", en: "Chief physician" })}</h3>
              <PhotoPicker
                value={chiefPhoto || null}
                disabled={locked}
                round
                onChange={async (url) => {
                  setChiefPhoto(url || "");
                  await save({ chiefDoctorPhotoUrl: url });
                }}
              />
              <div className="ce-grid">
                <F label={t({ uz: "Ism-familiyasi", ru: "ФИО", en: "Full name" })}>{input("chiefDoctorName", clinic.chiefDoctorName)}</F>
                <F label={t({ uz: "Lavozimi", ru: "Должность", en: "Position" })} lang="ru">{input("chiefDoctorRoleRu", clinic.chiefDoctorRoleRu)}</F>
                <F label={t({ uz: "Lavozimi", ru: "Должность", en: "Position" })} lang="en">{input("chiefDoctorRoleEn", clinic.chiefDoctorRoleEn)}</F>
                <F label={t({ uz: "U haqida", ru: "О нём", en: "About them" })} lang="ru" wide>{text("chiefDoctorBioRu", clinic.chiefDoctorBioRu, 2)}</F>
                <F label={t({ uz: "U haqida", ru: "О нём", en: "About them" })} lang="en" wide>{text("chiefDoctorBioEn", clinic.chiefDoctorBioEn, 2)}</F>
              </div>
            </div>
            <div className="ce-card">
              <h3>{t({ uz: "Bemorlar koordinatori", ru: "Координатор пациентов", en: "Patient coordinator" })}</h3>
              <p className="ce-muted">{t({ uz: "Chet ellik bemorlar bilan bogʻlanadigan xodim", ru: "Сотрудник, который ведёт иностранных пациентов", en: "The person who looks after patients from abroad" })}</p>
              <div className="ce-grid">
                <F label={t({ uz: "Ism-familiyasi", ru: "ФИО", en: "Full name" })}>{input("coordinatorName", clinic.coordinatorName)}</F>
                <F label={t({ uz: "Lavozimi", ru: "Должность", en: "Position" })} lang="ru">{input("coordinatorRoleRu", clinic.coordinatorRoleRu)}</F>
                <F label={t({ uz: "Lavozimi", ru: "Должность", en: "Position" })} lang="en">{input("coordinatorRoleEn", clinic.coordinatorRoleEn)}</F>
              </div>
            </div>
            <div className="ce-card">
              <div className="ce-card-head">
                <h3>{t({ uz: "Boshqa rahbarlar", ru: "Другие руководители", en: "Other leaders" })}</h3>
                {!locked ? (
                  <button type="button" className="ce-link" onClick={() => setLeaders((items) => [...items, { name: "", roleRu: "", roleEn: "", bioRu: "", photoUrl: null }])}>
                    <Plus size={16} weight="bold" />
                    {t({ uz: "Qoʻshish", ru: "Добавить", en: "Add" })}
                  </button>
                ) : null}
              </div>
              {leaders.length ? (
                leaders.map((leader, i) => {
                  const setLeader = (patch: Partial<LeaderItem>) => setLeaders((items) => items.map((item, j) => (j === i ? { ...item, ...patch } : item)));
                  return (
                    <div key={leader.id || `leader-${i}`} className="ce-person">
                      <PhotoPicker value={leader.photoUrl || null} disabled={locked} round onChange={(url) => setLeader({ photoUrl: url })} />
                      <div className="ce-grid">
                        <F label={t({ uz: "Ism-familiyasi", ru: "ФИО", en: "Full name" })}>
                          <input className="field" value={leader.name} disabled={locked} onChange={(e) => setLeader({ name: e.target.value })} />
                        </F>
                        <F label={t({ uz: "Lavozimi", ru: "Должность", en: "Position" })} lang="ru">
                          <input className="field" value={leader.roleRu || ""} disabled={locked} onChange={(e) => setLeader({ roleRu: e.target.value })} />
                        </F>
                        <F label={t({ uz: "Lavozimi", ru: "Должность", en: "Position" })} lang="en">
                          <input className="field" value={leader.roleEn || ""} disabled={locked} onChange={(e) => setLeader({ roleEn: e.target.value })} />
                        </F>
                        <F label={t({ uz: "U haqida", ru: "О нём", en: "About them" })} wide>
                          <textarea className="field" rows={2} value={leader.bioRu || ""} disabled={locked} onChange={(e) => setLeader({ bioRu: e.target.value })} />
                        </F>
                      </div>
                      {!locked ? (
                        <button type="button" className="ce-link is-danger" onClick={() => setLeaders((items) => items.filter((_, j) => j !== i))}>
                          <Trash size={16} />
                          {t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" })}
                        </button>
                      ) : null}
                    </div>
                  );
                })
              ) : (
                <p className="ce-muted">{t({ uz: "Hali qoʻshilmagan", ru: "Пока не добавлено", en: "Nothing added yet" })}</p>
              )}
            </div>
            {saveBar()}
          </form>
        ) : null}

        {section === "doctors" ? (
          <div className="ce-form">
            <p className="ce-lead">{t({ uz: "Bemorlar shifokorni koʻrib tanlaydi: rasm, tajriba va yoʻnalishini qoʻshing.", ru: "Пациенты выбирают врача: добавьте фото, стаж и направление.", en: "Patients pick a doctor: add a photo, experience and specialty." })}</p>
            {(clinic.doctors || []).length ? (
              <ul className="ce-people">
                {(clinic.doctors || []).map((d) => {
                  const branchNames = (clinic.branches || []).filter((b) => (d.branchIds || []).includes(b.id)).map((b) => b.nameRu || b.nameEn);
                  const category = DOCTOR_CATEGORIES.find((c) => c.value === d.category);
                  return (
                    <li key={d.id} className="ce-person-card">
                      {d.photoUrl ? <img src={d.photoUrl} alt="" /> : <span className="ce-initial">{(d.nameRu || d.nameEn).slice(0, 1)}</span>}
                      <div className="min-w-0">
                        <strong>{clang === "en" ? d.nameEn || d.nameRu : d.nameRu || d.nameEn}</strong>
                        <p>{clang === "en" ? d.roleEn || d.roleRu : d.roleRu || d.roleEn}</p>
                        <p className="ce-muted">
                          {[d.experienceYears ? t({ uz: `${d.experienceYears} yil tajriba`, ru: `стаж ${d.experienceYears} лет`, en: `${d.experienceYears} years' experience` }) : "", d.category && category ? t(category.label) : "", branchNames.join(", ")].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      {!locked ? (
                        <button
                          type="button"
                          className="ce-icon-btn is-danger"
                          aria-label={t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" })}
                          onClick={async () => {
                            if (!window.confirm(t({ uz: "Shifokorni oʻchirasizmi?", ru: "Удалить врача?", en: "Delete this doctor?" }))) return;
                            await act(() => deleteClinicDoctor(clinic.id, d.id), { uz: "Oʻchirildi", ru: "Удалено", en: "Deleted" });
                          }}
                        >
                          <Trash size={17} />
                        </button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="ce-empty">{t({ uz: "Hali shifokor qoʻshilmagan", ru: "Врачей пока нет", en: "No doctors yet" })}</p>
            )}
            {!locked ? (
              <AddPanel label={t({ uz: "Shifokor qoʻshish", ru: "Добавить врача", en: "Add a doctor" })} open={openAdd === "doctor"} onOpen={() => setOpenAdd("doctor")} onClose={() => setOpenAdd(null)}>
                <form
                  className="ce-form is-inner"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const fd = new FormData(form);
                    const photoFile = (form.elements.namedItem("photoFile") as HTMLInputElement)?.files?.[0];
                    const nameRu = val(fd, "nameRu");
                    const ok = await act(async () => {
                      const photoUrl = photoFile ? await uploadCabinetFile(photoFile) : null;
                      await addClinicDoctor(clinic.id, {
                        nameRu,
                        nameEn: val(fd, "nameEn") || nameRu,
                        roleRu: val(fd, "roleRu"),
                        roleEn: val(fd, "roleEn"),
                        category: val(fd, "category") || undefined,
                        certsRu: val(fd, "certsRu") || undefined,
                        certsEn: val(fd, "certsEn") || undefined,
                        continuingEducationRu: val(fd, "continuingEducationRu") || undefined,
                        internationalExperienceRu: val(fd, "internationalExperienceRu") || undefined,
                        researchActivityRu: val(fd, "researchActivityRu") || undefined,
                        awardsRu: val(fd, "awardsRu") || undefined,
                        achievementsRu: val(fd, "achievementsRu") || undefined,
                        photoUrl,
                        bioRu: val(fd, "bioRu") || undefined,
                        experienceYears: fd.get("experienceYears") ? Number(fd.get("experienceYears")) : null,
                        specialtyIds: [val(fd, "doctorSpecialtyId")].filter(Boolean),
                        branchIds: fd.getAll("branchIds").map(String),
                      });
                    }, { uz: "Shifokor qoʻshildi", ru: "Врач добавлен", en: "Doctor added" });
                    if (ok) {
                      form.reset();
                      setOpenAdd(null);
                    }
                  }}
                >
                  <div className="ce-grid">
                    <F label={t({ uz: "Ism-familiyasi *", ru: "ФИО *", en: "Full name *" })} lang="ru">
                      <input name="nameRu" required className="field" placeholder="Алишер Рахимов" />
                    </F>
                    <F label={t({ uz: "Ism-familiyasi", ru: "ФИО", en: "Full name" })} lang="en">
                      <input name="nameEn" className="field" placeholder="Alisher Rakhimov" />
                    </F>
                    <F label={t({ uz: "Mutaxassisligi", ru: "Специальность", en: "Position" })} lang="ru">
                      <input name="roleRu" className="field" placeholder="кардиолог" />
                    </F>
                    <F label={t({ uz: "Mutaxassisligi", ru: "Специальность", en: "Position" })} lang="en">
                      <input name="roleEn" className="field" placeholder="cardiologist" />
                    </F>
                    <F label={t({ uz: "Tajribasi, yil", ru: "Стаж, лет", en: "Experience, years" })}>
                      <input name="experienceYears" type="number" min={0} className="field" placeholder="10" />
                    </F>
                    <F label={t({ uz: "Toifasi", ru: "Категория", en: "Category" })}>
                      <select name="category" className="field" defaultValue="">
                        {DOCTOR_CATEGORIES.map((c) => (
                          <option key={c.value || "none"} value={c.value}>
                            {t(c.label)}
                          </option>
                        ))}
                      </select>
                    </F>
                    <F label={t({ uz: "Yoʻnalishi", ru: "Направление", en: "Specialty" })}>
                      <select name="doctorSpecialtyId" className="field" defaultValue={specialtyIds[0] || ""}>
                        <option value="">{t({ uz: "Tanlanmagan", ru: "Не выбрано", en: "Not chosen" })}</option>
                        {allSpecialties.filter((item) => specialtyIds.includes(item.id)).map((item) => (
                          <option key={item.id} value={item.id}>
                            {specialtyName(item)}
                          </option>
                        ))}
                      </select>
                    </F>
                    <F label={t({ uz: "Rasmi", ru: "Фото", en: "Photo" })} hint={t({ uz: "Portret, kvadrat rasm yaxshi chiqadi", ru: "Портрет, лучше квадратный", en: "A portrait, square works best" })}>
                      <input name="photoFile" type="file" accept="image/*" className="field" />
                    </F>
                    <F label={t({ uz: "Qisqacha u haqida", ru: "Кратко о враче", en: "Short bio" })} wide>
                      <textarea name="bioRu" rows={2} className="field" />
                    </F>
                  </div>
                  {(clinic.branches || []).length ? (
                    <fieldset className="ce-fieldset">
                      <legend>{t({ uz: "Qaysi filiallarda qabul qiladi", ru: "В каких филиалах принимает", en: "Branches where they see patients" })}</legend>
                      <div className="ce-checks">
                        {(clinic.branches || []).map((b) => (
                          <label key={b.id}>
                            <input type="checkbox" name="branchIds" value={b.id} />
                            {b.nameRu || b.nameEn}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  ) : null}
                  <details className="ce-more">
                    <summary>
                      {t({ uz: "Batafsil: sertifikatlar, malaka, mukofotlar", ru: "Подробнее: сертификаты, обучение, награды", en: "More: certificates, training, awards" })}
                      <CaretDown size={16} />
                    </summary>
                    <div className="ce-grid">
                      <F label={t({ uz: "Sertifikatlar va malaka", ru: "Сертификаты и квалификация", en: "Certificates and qualifications" })} lang="ru">
                        <textarea name="certsRu" rows={2} className="field" />
                      </F>
                      <F label={t({ uz: "Sertifikatlar va malaka", ru: "Сертификаты и квалификация", en: "Certificates and qualifications" })} lang="en">
                        <textarea name="certsEn" rows={2} className="field" />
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
                      <F label={t({ uz: "Yutuqlar", ru: "Достижения", en: "Achievements" })} wide>
                        <textarea name="achievementsRu" rows={2} className="field" />
                      </F>
                    </div>
                  </details>
                  <div className="ce-form-foot">
                    <button className="cab-btn is-ink" type="submit">
                      <Plus size={17} weight="bold" />
                      {t({ uz: "Shifokorni qoʻshish", ru: "Добавить врача", en: "Add the doctor" })}
                    </button>
                  </div>
                </form>
              </AddPanel>
            ) : null}
            {pager}
          </div>
        ) : null}

        {section === "equipment" ? (
          <div className="ce-form">
            <div className="ce-card">
              <h3>{t({ uz: "Jihozlar", ru: "Оборудование", en: "Equipment" })}</h3>
              {(clinic.equipment || []).length ? (
                <ul className="ce-items">
                  {(clinic.equipment || []).map((item) => (
                    <li key={item.id}>
                      {item.photoUrl ? <img src={item.photoUrl} alt="" /> : <span className="ce-initial"><FirstAidKit size={18} /></span>}
                      <span className="min-w-0">
                        <strong>{clang === "en" ? item.nameEn || item.nameRu : item.nameRu || item.nameEn}</strong>
                        {item.manufacturer ? <small>{item.manufacturer}</small> : null}
                      </span>
                      {!locked ? (
                        <button type="button" className="ce-icon-btn is-danger" aria-label={t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" })} onClick={() => void act(() => deleteClinicEquipment(clinic.id, item.id), { uz: "Oʻchirildi", ru: "Удалено", en: "Deleted" })}>
                          <Trash size={17} />
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="ce-muted">{t({ uz: "MRT, KT, UTT kabi apparatlar", ru: "Аппараты: МРТ, КТ, УЗИ и другие", en: "Machines such as MRI, CT, ultrasound" })}</p>
              )}
              {!locked ? (
                <AddPanel label={t({ uz: "Jihoz qoʻshish", ru: "Добавить оборудование", en: "Add equipment" })} open={openAdd === "equipment"} onOpen={() => setOpenAdd("equipment")} onClose={() => setOpenAdd(null)}>
                  <form
                    className="ce-grid"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      const fd = new FormData(form);
                      const photoFile = (form.elements.namedItem("photoFile") as HTMLInputElement)?.files?.[0];
                      const nameRu = val(fd, "nameRu");
                      const ok = await act(async () => {
                        const photoUrl = photoFile ? await uploadCabinetFile(photoFile) : null;
                        await addClinicEquipment(clinic.id, { nameRu, nameEn: val(fd, "nameEn") || nameRu, manufacturer: val(fd, "manufacturer"), descriptionRu: val(fd, "descriptionRu"), photoUrl });
                      }, { uz: "Jihoz qoʻshildi", ru: "Оборудование добавлено", en: "Equipment added" });
                      if (ok) {
                        form.reset();
                        setOpenAdd(null);
                      }
                    }}
                  >
                    <F label={t({ uz: "Nomi *", ru: "Название *", en: "Name *" })} lang="ru">
                      <input name="nameRu" required className="field" placeholder="МРТ 3 Тесла" />
                    </F>
                    <F label={t({ uz: "Nomi", ru: "Название", en: "Name" })} lang="en">
                      <input name="nameEn" className="field" placeholder="3T MRI" />
                    </F>
                    <F label={t({ uz: "Ishlab chiqaruvchi", ru: "Производитель", en: "Manufacturer" })}>
                      <input name="manufacturer" className="field" placeholder="Siemens, GE, Philips…" />
                    </F>
                    <F label={t({ uz: "Nima uchun ishlatiladi", ru: "Для чего используется", en: "What it is used for" })}>
                      <input name="descriptionRu" className="field" />
                    </F>
                    <F label={t({ uz: "Rasmi", ru: "Фото", en: "Photo" })}>
                      <input name="photoFile" type="file" accept="image/*" className="field" />
                    </F>
                    <div className="ce-form-foot">
                      <button className="cab-btn is-ink" type="submit">
                        {t({ uz: "Qoʻshish", ru: "Добавить", en: "Add" })}
                      </button>
                    </div>
                  </form>
                </AddPanel>
              ) : null}
            </div>

            <div className="ce-card">
              <h3>{t({ uz: "Davolash usullari", ru: "Методы и технологии", en: "Treatment methods" })}</h3>
              {(clinic.technologies || []).length ? (
                <ul className="ce-items">
                  {(clinic.technologies || []).map((item) => (
                    <li key={item.id || item.nameRu}>
                      <span className="ce-initial"><Sparkle size={18} /></span>
                      <span className="min-w-0">
                        <strong>{clang === "en" ? item.nameEn || item.nameRu : item.nameRu || item.nameEn}</strong>
                        {item.descriptionRu ? <small>{item.descriptionRu}</small> : null}
                      </span>
                      {!locked ? (
                        <button
                          type="button"
                          className="ce-icon-btn is-danger"
                          aria-label={t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" })}
                          onClick={() => void save({ technologies: (clinic.technologies || []).filter((x) => (x.id || x.nameRu) !== (item.id || item.nameRu)) })}
                        >
                          <Trash size={17} />
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="ce-muted">{t({ uz: "Masalan: laparoskopiya, lazer bilan davolash", ru: "Например: лапароскопия, лазерное лечение", en: "e.g. laparoscopy, laser treatment" })}</p>
              )}
              {!locked ? (
                <AddPanel label={t({ uz: "Usul qoʻshish", ru: "Добавить метод", en: "Add a method" })} open={openAdd === "tech"} onOpen={() => setOpenAdd("tech")} onClose={() => setOpenAdd(null)}>
                  <form
                    className="ce-grid"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      const fd = new FormData(form);
                      const nameRu = val(fd, "nameRu");
                      if (!nameRu) return;
                      await save({ technologies: [...(clinic.technologies || []), { nameRu, nameEn: val(fd, "nameEn") || nameRu, descriptionRu: val(fd, "descriptionRu"), descriptionEn: val(fd, "descriptionEn") }] });
                      form.reset();
                      setOpenAdd(null);
                    }}
                  >
                    <F label={t({ uz: "Nomi *", ru: "Название *", en: "Name *" })} lang="ru">
                      <input name="nameRu" required className="field" placeholder="лапароскопия" />
                    </F>
                    <F label={t({ uz: "Nomi", ru: "Название", en: "Name" })} lang="en">
                      <input name="nameEn" className="field" placeholder="laparoscopy" />
                    </F>
                    <F label={t({ uz: "Bemorga qanday foyda beradi", ru: "Чем помогает пациенту", en: "How it helps the patient" })} wide>
                      <input name="descriptionRu" className="field" />
                    </F>
                    <div className="ce-form-foot">
                      <button className="cab-btn is-ink" type="submit">
                        {t({ uz: "Qoʻshish", ru: "Добавить", en: "Add" })}
                      </button>
                    </div>
                  </form>
                </AddPanel>
              ) : null}
            </div>

            <div className="ce-card">
              <h3>{t({ uz: "Sertifikatlar va litsenziyalar", ru: "Сертификаты и лицензии", en: "Certificates and licences" })}</h3>
              {(clinic.certificates || []).length ? (
                <ul className="ce-items">
                  {(clinic.certificates || []).map((item) => (
                    <li key={item.id}>
                      {item.imageUrl ? <img src={item.imageUrl} alt="" /> : <span className="ce-initial"><Certificate size={18} /></span>}
                      <span className="min-w-0">
                        <strong>{clang === "en" ? item.nameEn || item.nameRu : item.nameRu || item.nameEn}</strong>
                        <small>
                          {[item.year ? String(item.year) : "", item.validUntil ? `${t({ uz: "amal qiladi", ru: "действует до", en: "valid until" })} ${item.validUntil}` : ""].filter(Boolean).join(" · ")}
                          {item.fileUrl ? (
                            <>
                              {" "}
                              <a href={item.fileUrl} target="_blank" rel="noreferrer">
                                {t({ uz: "faylni ochish", ru: "открыть файл", en: "open file" })}
                              </a>
                            </>
                          ) : null}
                        </small>
                      </span>
                      {!locked ? (
                        <button type="button" className="ce-icon-btn is-danger" aria-label={t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" })} onClick={() => void act(() => deleteClinicCertificate(clinic.id, item.id), { uz: "Oʻchirildi", ru: "Удалено", en: "Deleted" })}>
                          <Trash size={17} />
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="ce-muted">{t({ uz: "Litsenziya, akkreditatsiya, sifat belgilari", ru: "Лицензии, аккредитации, знаки качества", en: "Licences, accreditations, quality marks" })}</p>
              )}
              {!locked ? (
                <AddPanel label={t({ uz: "Sertifikat qoʻshish", ru: "Добавить сертификат", en: "Add a certificate" })} open={openAdd === "cert"} onOpen={() => setOpenAdd("cert")} onClose={() => setOpenAdd(null)}>
                  <form
                    className="ce-grid"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      const fd = new FormData(form);
                      const file = (form.elements.namedItem("file") as HTMLInputElement)?.files?.[0];
                      const logo = (form.elements.namedItem("logo") as HTMLInputElement)?.files?.[0];
                      const nameRu = val(fd, "nameRu");
                      const ok = await act(async () => {
                        const fileUrl = file ? await uploadCabinetFile(file) : null;
                        const imageUrl = logo ? await uploadCabinetFile(logo) : null;
                        await addClinicCertificate(clinic.id, {
                          nameRu,
                          nameEn: val(fd, "nameEn") || nameRu,
                          issuerRu: val(fd, "issuerRu"),
                          year: null,
                          receivedAt: opt(fd, "receivedAt"),
                          validUntil: opt(fd, "validUntil"),
                          fileUrl,
                          imageUrl,
                        });
                      }, { uz: "Sertifikat qoʻshildi", ru: "Сертификат добавлен", en: "Certificate added" });
                      if (ok) {
                        form.reset();
                        setOpenAdd(null);
                      }
                    }}
                  >
                    <F label={t({ uz: "Nomi *", ru: "Название *", en: "Name *" })} lang="ru">
                      <input name="nameRu" required className="field" placeholder="аккредитация JCI" />
                    </F>
                    <F label={t({ uz: "Nomi", ru: "Название", en: "Name" })} lang="en">
                      <input name="nameEn" className="field" placeholder="JCI accreditation" />
                    </F>
                    <F label={t({ uz: "Kim bergan", ru: "Кем выдан", en: "Issued by" })}>
                      <input name="issuerRu" className="field" />
                    </F>
                    <F label={t({ uz: "Berilgan sana", ru: "Дата выдачи", en: "Date issued" })}>
                      <input name="receivedAt" type="date" className="field" />
                    </F>
                    <F label={t({ uz: "Amal qilish muddati", ru: "Действует до", en: "Valid until" })}>
                      <input name="validUntil" type="date" className="field" />
                    </F>
                    <F label={t({ uz: "Belgisi (rasm)", ru: "Значок (картинка)", en: "Mark (image)" })}>
                      <input name="logo" type="file" accept="image/*" className="field" />
                    </F>
                    <F label={t({ uz: "Hujjat nusxasi (PDF yoki rasm)", ru: "Скан документа (PDF или фото)", en: "Document scan (PDF or photo)" })} wide>
                      <input name="file" type="file" accept="image/*,application/pdf" className="field" />
                    </F>
                    <div className="ce-form-foot">
                      <button className="cab-btn is-ink" type="submit">
                        {t({ uz: "Qoʻshish", ru: "Добавить", en: "Add" })}
                      </button>
                    </div>
                  </form>
                </AddPanel>
              ) : null}
            </div>
            {pager}
          </div>
        ) : null}

        {section === "contacts" ? (
          <form
            className="ce-form"
            // A required Russian text that is hidden behind the English switch: show the Russian texts.
            onInvalidCapture={() => setClang("ru")}
            onInput={(e) => queueDraftAutosave(e.currentTarget)}
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              await save({
                addressRu: clinicAddressRu,
                addressEn: val(fd, "addressEn") || clinicAddressRu,
                lat: clinicCoords.lat,
                lng: clinicCoords.lng,
                phone: val(fd, "phone"),
                email: val(fd, "email"),
                website: opt(fd, "website"),
                whatsapp: opt(fd, "whatsapp"),
                telegram: opt(fd, "telegram"),
                instagram: opt(fd, "instagram"),
                youtube: opt(fd, "youtube"),
                socials: socials.filter((item) => item.label.trim() && item.url.trim()),
                responseHours: Number(fd.get("responseHours") || 24),
                languages,
              });
            }}
          >
            <div className="ce-card">
              <h3>{t({ uz: "Manzil", ru: "Адрес", en: "Address" })}</h3>
              <div className="ce-grid">
                <F label={t({ uz: "Manzil", ru: "Адрес", en: "Address" })} lang="ru" wide>
                  <input name="addressRu" required className="field" value={clinicAddressRu} disabled={locked} onChange={(event) => setClinicAddressRu(event.target.value)} />
                </F>
                <F label={t({ uz: "Manzil", ru: "Адрес", en: "Address" })} lang="en" wide>
                  {input("addressEn", clinic.addressEn)}
                </F>
              </div>
              <AddressMapSearchButton address={clinicAddressRu.trim() ? `${clinicAddressRu}, ${displayCity(clinic.city)}` : clinicAddressRu} disabled={locked} onFound={({ lat, lng }) => setClinicCoords({ lat, lng })} />
              <p className="ce-muted">{t({ uz: "Xaritani bosing yoki belgini suring — bemorlar sizni shu nuqtada koʻradi.", ru: "Нажмите на карту или передвиньте метку — здесь пациенты увидят клинику.", en: "Click the map or drag the pin: patients see the clinic here." })}</p>
              <BranchMap mode={locked ? "view" : "pick"} lat={clinicCoords.lat} lng={clinicCoords.lng} onPick={({ lat, lng }) => setClinicCoords({ lat, lng })} />
            </div>
            <div className="ce-card">
              <h3>{t({ uz: "Telefon va internet", ru: "Телефон и интернет", en: "Phone and web" })}</h3>
              <div className="ce-grid">
                <F label={t({ uz: "Telefon", ru: "Телефон", en: "Phone" })}>{input("phone", clinic.phone, { required: true, type: "tel", placeholder: "+998 90 123 45 67" })}</F>
                <F label="Email">{input("email", clinic.email, { required: true, type: "email" })}</F>
                <F label={t({ uz: "Sayt", ru: "Сайт", en: "Website" })}>{input("website", clinic.website, { placeholder: "https://" })}</F>
                <F label={t({ uz: "Javob berish vaqti, soat", ru: "Время ответа, часов", en: "Reply time, hours" })} hint={t({ uz: "Katalogda «~12 soatda javob» deb chiqadi", ru: "В каталоге: «Ответ ~12 ч»", en: "Shown in the catalog as “Reply ~12 h”" })}>
                  {input("responseHours", clinic.responseHours, { type: "number", min: 1, max: 168 })}
                </F>
              </div>
            </div>
            <div className="ce-card">
              <h3>{t({ uz: "Messenjer va ijtimoiy tarmoqlar", ru: "Мессенджеры и соцсети", en: "Messengers and social media" })}</h3>
              <div className="ce-grid">
                <F label="WhatsApp">
                  <span className="ce-icon-field">
                    <WhatsappLogo size={20} weight="fill" className="is-wa" />
                    {input("whatsapp", clinic.whatsapp, { placeholder: "+998 90 123 45 67" })}
                  </span>
                </F>
                <F label="Telegram">
                  <span className="ce-icon-field">
                    <TelegramLogo size={20} weight="fill" className="is-tg" />
                    {input("telegram", clinic.telegram, { placeholder: "@clinic" })}
                  </span>
                </F>
                <F label="Instagram">
                  <span className="ce-icon-field">
                    <InstagramLogo size={20} />
                    {input("instagram", clinic.instagram, { placeholder: "@clinic" })}
                  </span>
                </F>
                <F label="YouTube">
                  <span className="ce-icon-field">
                    <YoutubeLogo size={20} />
                    {input("youtube", clinic.youtube, { placeholder: "https://youtube.com/…" })}
                  </span>
                </F>
              </div>
              {socials.map((item, i) => (
                <div key={i} className="ce-row">
                  <input className="field" value={item.label} disabled={locked} placeholder={t({ uz: "Tarmoq nomi", ru: "Название сети", en: "Network name" })} onChange={(event) => setSocials((items) => items.map((cur, j) => (j === i ? { ...cur, label: event.target.value } : cur)))} />
                  <input className="field" value={item.url} disabled={locked} placeholder={t({ uz: "Havola", ru: "Ссылка", en: "Link" })} onChange={(event) => setSocials((items) => items.map((cur, j) => (j === i ? { ...cur, url: event.target.value } : cur)))} />
                  {!locked ? (
                    <button type="button" className="ce-icon-btn is-danger" aria-label={t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" })} onClick={() => setSocials((items) => items.filter((_, j) => j !== i))}>
                      <Trash size={17} />
                    </button>
                  ) : null}
                </div>
              ))}
              {!locked ? (
                <button type="button" className="ce-link" onClick={() => setSocials((items) => [...items, { label: "", url: "" }])}>
                  <Plus size={16} weight="bold" />
                  {t({ uz: "Boshqa tarmoq qoʻshish", ru: "Добавить другую сеть", en: "Add another network" })}
                </button>
              ) : null}
            </div>
            <div className="ce-card">
              <h3>{t({ uz: "Xodimlar qaysi tillarda gaplashadi", ru: "На каких языках говорит персонал", en: "Languages your staff speak" })}</h3>
              <div className="ce-langs">
                {LANG_NAMES.map(({ code, name }) => {
                  const on = languages.includes(code);
                  return (
                    <button key={code} type="button" className={`ce-spec${on ? " is-on" : ""}`} aria-pressed={on} disabled={locked} onClick={() => setLanguages((items) => (on ? items.filter((x) => x !== code) : [...items, code]))}>
                      {on ? <CheckCircle size={20} weight="fill" /> : <Circle size={20} />}
                      {name}
                    </button>
                  );
                })}
              </div>
            </div>
            {saveBar()}
          </form>
        ) : null}

        {section === "photos" ? (
          <div className="ce-form">
            <p className="ce-lead">{t({ uz: "Birinchi rasm — sahifa muqovasi. Bino, qabulxona va xonalar rasmlari boʻlgan klinikalarni koʻproq tanlashadi.", ru: "Первое фото — обложка страницы. Клиники с фото фасада, холла и кабинетов выбирают чаще.", en: "The first photo is the page cover. Clinics with photos of the building, lobby and rooms are chosen more often." })}</p>
            {!locked ? (
              <div className="ce-upload">
                <F label={t({ uz: "Rasmda nima bor", ru: "Что на фото", en: "What the photo shows" })}>
                  <select className="field" value={photoCat} onChange={(e) => setPhotoCat(e.target.value)}>
                    {PHOTO_CATS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {t(c.label)}
                      </option>
                    ))}
                  </select>
                </F>
                <label className={`ce-drop${photoBusy ? " is-busy" : ""}`}>
                  <UploadSimple size={26} />
                  <strong>{photoBusy ? t({ uz: "Yuklanmoqda…", ru: "Загружаем…", en: "Uploading…" }) : t({ uz: "Rasm yuklash", ru: "Загрузить фото", en: "Upload photos" })}</strong>
                  <small>{t({ uz: "JPG, PNG yoki WEBP · bir nechtasini birdan tanlash mumkin", ru: "JPG, PNG или WEBP · можно выбрать несколько", en: "JPG, PNG or WEBP · you can pick several" })}</small>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    disabled={photoBusy}
                    onChange={async (e) => {
                      const input = e.target;
                      const files = Array.from(input.files || []);
                      if (!files.length) return;
                      setPhotoBusy(true);
                      await act(async () => {
                        for (const file of files) {
                          const url = await uploadCabinetFile(file);
                          await addClinicPhoto(clinic.id, { url, category: photoCat, altRu: "" });
                        }
                      }, { uz: "Rasm qoʻshildi", ru: "Фото добавлено", en: "Photo added" });
                      setPhotoBusy(false);
                      input.value = "";
                    }}
                  />
                </label>
              </div>
            ) : null}
            {(clinic.photos || []).length ? (
              <div className="ce-photos">
                {(clinic.photos || []).map((photo, i) => (
                  <figure key={photo.id} className="ce-photo-item">
                    <div className="ce-photo-img">
                      <img src={photo.url} alt={photo.altRu || ""} loading="lazy" />
                      {i === 0 ? <b>{t({ uz: "Muqova", ru: "Обложка", en: "Cover" })}</b> : null}
                    </div>
                    <figcaption>{t(PHOTO_CATS.find((c) => c.value === photo.category)?.label ?? { uz: "Boshqa", ru: "Другое", en: "Other" })}</figcaption>
                    {!locked ? (
                      <div className="ce-photo-tools">
                        <button type="button" disabled={i === 0} title={t({ uz: "Oldinga", ru: "Выше", en: "Move up" })} aria-label={t({ uz: "Oldinga", ru: "Выше", en: "Move up" })} onClick={() => {
                          const ids = (clinic.photos || []).map((p) => p.id);
                          [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
                          void act(() => reorderClinicPhotos(clinic.id, ids));
                        }}>
                          <ArrowUp size={16} />
                        </button>
                        <button type="button" disabled={i >= (clinic.photos?.length || 0) - 1} title={t({ uz: "Orqaga", ru: "Ниже", en: "Move down" })} aria-label={t({ uz: "Orqaga", ru: "Ниже", en: "Move down" })} onClick={() => {
                          const ids = (clinic.photos || []).map((p) => p.id);
                          [ids[i], ids[i + 1]] = [ids[i + 1], ids[i]];
                          void act(() => reorderClinicPhotos(clinic.id, ids));
                        }}>
                          <ArrowDown size={16} />
                        </button>
                        {i !== 0 ? (
                          <button type="button" title={t({ uz: "Muqova qilish", ru: "Сделать обложкой", en: "Make cover" })} aria-label={t({ uz: "Muqova qilish", ru: "Сделать обложкой", en: "Make cover" })} onClick={() => void act(() => setClinicMainPhoto(clinic.id, photo.id), { uz: "Muqova yangilandi", ru: "Обложка обновлена", en: "Cover updated" })}>
                            <Star size={16} />
                          </button>
                        ) : null}
                        <label title={t({ uz: "Almashtirish", ru: "Заменить", en: "Replace" })} aria-label={t({ uz: "Almashtirish", ru: "Заменить", en: "Replace" })}>
                          <ArrowsClockwise size={16} />
                          <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                            const target = e.target;
                            const file = target.files?.[0];
                            if (!file) return;
                            await act(async () => replaceClinicPhoto(clinic.id, photo.id, { url: await uploadCabinetFile(file) }), { uz: "Rasm almashtirildi", ru: "Фото заменено", en: "Photo replaced" });
                            target.value = "";
                          }} />
                        </label>
                        <button type="button" className="is-danger" title={t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" })} aria-label={t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" })} onClick={() => {
                          if (!window.confirm(t({ uz: "Rasmni oʻchirasizmi?", ru: "Удалить фото?", en: "Delete this photo?" }))) return;
                          void act(() => deleteClinicPhoto(clinic.id, photo.id));
                        }}>
                          <Trash size={16} />
                        </button>
                      </div>
                    ) : null}
                  </figure>
                ))}
              </div>
            ) : (
              <p className="ce-empty">{t({ uz: "Hali rasm yoʻq", ru: "Фото пока нет", en: "No photos yet" })}</p>
            )}
            {pager}
          </div>
        ) : null}

        {section === "extra" ? (
          <form
            className="ce-form"
            // A required Russian text that is hidden behind the English switch: show the Russian texts.
            onInvalidCapture={() => setClang("ru")}
            onInput={(e) => queueDraftAutosave(e.currentTarget)}
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              await save({
                whyChooseRu: opt(fd, "whyChooseRu"),
                whyChooseEn: opt(fd, "whyChooseEn"),
                popularServicesRu: opt(fd, "popularServicesRu"),
                popularServicesEn: opt(fd, "popularServicesEn"),
                developmentPlansRu: opt(fd, "developmentPlansRu"),
                developmentPlansEn: opt(fd, "developmentPlansEn"),
                medicalTourism: fd.get("medicalTourism") === "on",
                medicalTourismRu: opt(fd, "medicalTourismRu"),
                medicalTourismEn: opt(fd, "medicalTourismEn"),
              });
            }}
          >
            <F label={t({ uz: "Nega bemorlar sizni tanlaydi", ru: "Почему пациенты выбирают вас", en: "Why patients choose you" })} lang="ru">{text("whyChooseRu", clinic.whyChooseRu)}</F>
            <F label={t({ uz: "Nega bemorlar sizni tanlaydi", ru: "Почему пациенты выбирают вас", en: "Why patients choose you" })} lang="en">{text("whyChooseEn", clinic.whyChooseEn)}</F>
            <F label={t({ uz: "Mashhur xizmatlar", ru: "Популярные услуги", en: "Popular services" })} hint={t({ uz: "Har biri yangi qatordan", ru: "Каждая с новой строки", en: "One per line" })} lang="ru">{text("popularServicesRu", clinic.popularServicesRu)}</F>
            <F label={t({ uz: "Mashhur xizmatlar", ru: "Популярные услуги", en: "Popular services" })} hint={t({ uz: "Har biri yangi qatordan", ru: "Каждая с новой строки", en: "One per line" })} lang="en">{text("popularServicesEn", clinic.popularServicesEn)}</F>
            <F label={t({ uz: "Rivojlanish rejalari", ru: "Планы развития", en: "Development plans" })} lang="ru">{text("developmentPlansRu", clinic.developmentPlansRu, 2)}</F>
            <F label={t({ uz: "Rivojlanish rejalari", ru: "Планы развития", en: "Development plans" })} lang="en">{text("developmentPlansEn", clinic.developmentPlansEn, 2)}</F>
            <label className="ce-toggle">
              <input type="checkbox" name="medicalTourism" defaultChecked={clinic.medicalTourism} disabled={locked} />
              <span>
                <strong>{t({ uz: "Chet ellik bemorlarni qabul qilamiz", ru: "Принимаем иностранных пациентов", en: "We welcome patients from abroad" })}</strong>
                <small>{t({ uz: "Tibbiy turizm: kutib olish, tarjimon, mehmonxona", ru: "Медицинский туризм: встреча, переводчик, гостиница", en: "Medical tourism: pick-up, interpreter, hotel" })}</small>
              </span>
            </label>
            <F label={t({ uz: "Chet elliklar uchun nimalar bor", ru: "Что есть для иностранцев", en: "What you offer patients from abroad" })} lang="ru">{text("medicalTourismRu", clinic.medicalTourismRu, 2)}</F>
            <F label={t({ uz: "Chet elliklar uchun nimalar bor", ru: "Что есть для иностранцев", en: "What you offer patients from abroad" })} lang="en">{text("medicalTourismEn", clinic.medicalTourismEn, 2)}</F>
            {saveBar(false)}
          </form>
        ) : null}

        {section === "preview" ? <ClinicPreview clinic={clinic} /> : null}
      </div>
    </div>
  );
}

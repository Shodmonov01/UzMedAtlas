import { useRef, useState } from "react";
import { CaretDown, CheckCircle, Circle, Plus, Trash, WhatsappLogo, TelegramLogo, InstagramLogo } from "@phosphor-icons/react";
import type { BranchFormPayload, BranchSchedule, CabinetBranch } from "@/shared/api/cabinet";
import type { Specialty } from "@/shared/api/client";
import { localText, useLang, type Text } from "@/shared/i18n/lang";
import { BranchMap } from "@/shared/ui/BranchMap";
import { ArrowIcon } from "@/shared/ui/ArrowIcon";
import { EMPTY_DAY } from "@/shared/lib/schedule";
import { CITY_OPTIONS, displayCity, normalizeCity } from "@/shared/lib/cities";
import { F } from "./EditorUi";

const DAYS: { key: keyof BranchSchedule; label: Text }[] = [
  { key: "mon", label: { uz: "Dushanba", ru: "Понедельник", en: "Monday" } },
  { key: "tue", label: { uz: "Seshanba", ru: "Вторник", en: "Tuesday" } },
  { key: "wed", label: { uz: "Chorshanba", ru: "Среда", en: "Wednesday" } },
  { key: "thu", label: { uz: "Payshanba", ru: "Четверг", en: "Thursday" } },
  { key: "fri", label: { uz: "Juma", ru: "Пятница", en: "Friday" } },
  { key: "sat", label: { uz: "Shanba", ru: "Суббота", en: "Saturday" } },
  { key: "sun", label: { uz: "Yakshanba", ru: "Воскресенье", en: "Sunday" } },
];

/** The branch's own sections (saved together with one form); services, doctors, photos and equipment follow on the
 *  branch page. */
export const BRANCH_CORE_SECTIONS: { id: "basic" | "address" | "contacts" | "schedule" | "directions"; title: Text; hint: Text }[] = [
  { id: "basic", title: { uz: "Asosiy", ru: "Основное", en: "Basics" }, hint: { uz: "Nomi, shahri, tavsifi", ru: "Название, город, описание", en: "Name, city, description" } },
  { id: "address", title: { uz: "Manzil va xarita", ru: "Адрес и карта", en: "Address and map" }, hint: { uz: "Bemor qanday topadi", ru: "Как пациенту найти", en: "How patients find it" } },
  { id: "contacts", title: { uz: "Aloqa", ru: "Контакты", en: "Contacts" }, hint: { uz: "Telefon va messenjerlar", ru: "Телефон и мессенджеры", en: "Phone and messengers" } },
  { id: "schedule", title: { uz: "Ish vaqti", ru: "Часы работы", en: "Opening hours" }, hint: { uz: "Kunlar va soatlar", ru: "Дни и часы", en: "Days and hours" } },
  { id: "directions", title: { uz: "Yoʻnalishlar", ru: "Направления", en: "Specialties" }, hint: { uz: "Shu filialda nimalar bor", ru: "Что есть в этом филиале", en: "What this branch offers" } },
];

export type BranchCoreSectionId = (typeof BRANCH_CORE_SECTIONS)[number]["id"];

const DEFAULT_SCHEDULE: BranchSchedule = {
  mon: { ...EMPTY_DAY },
  tue: { ...EMPTY_DAY },
  wed: { ...EMPTY_DAY },
  thu: { ...EMPTY_DAY },
  fri: { ...EMPTY_DAY },
  sat: { ...EMPTY_DAY, close: "14:00" },
  sun: null,
};

type Props = {
  specialties: Specialty[];
  allowedSpecialtyIds: string[];
  initial?: Partial<CabinetBranch>;
  locked?: boolean;
  submitLabel?: string;
  onSubmit: (payload: BranchFormPayload) => Promise<void>;
  /** Controlled section (the branch page shows its own list of sections). */
  activeSection?: BranchCoreSectionId;
  onActiveSectionChange?: (id: BranchCoreSectionId) => void;
  hideNav?: boolean;
  onUpload?: (file: File) => Promise<string>;
  /** Called by "Next" on the last of these sections. */
  onContinuePastEnd?: () => void;
};

export function BranchEditorForm({ specialties, allowedSpecialtyIds, initial, locked, submitLabel, onSubmit, activeSection, onActiveSectionChange, hideNav, onUpload, onContinuePastEnd }: Props) {
  const { t, lang } = useLang();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [internalSection, setInternalSection] = useState<BranchCoreSectionId>("basic");
  const section = activeSection ?? internalSection;
  const setSection = (id: BranchCoreSectionId) => {
    onActiveSectionChange?.(id);
    if (activeSection === undefined) setInternalSection(id);
  };
  const [clang, setClang] = useState<"ru" | "en">("ru");
  const [specialtyIds, setSpecialtyIds] = useState<string[]>(initial?.specialtyIds?.length ? initial.specialtyIds : []);
  const [schedule, setSchedule] = useState<BranchSchedule>(Object.keys(initial?.schedule || {}).length ? initial!.schedule! : DEFAULT_SCHEDULE);
  const [coords, setCoords] = useState<{ lat: number | null; lng: number | null }>({ lat: initial?.lat ?? null, lng: initial?.lng ?? null });
  const [addressRu, setAddressRu] = useState(initial?.addressRu || "");
  const [addressEn, setAddressEn] = useState(initial?.addressEn || "");
  const [phones, setPhones] = useState<string[]>(initial?.phones?.length ? initial.phones.filter((p) => p !== initial.phone) : []);
  const [instagram, setInstagram] = useState(initial?.instagram || "");
  const [socials, setSocials] = useState(initial?.socials || []);
  const [medicalTourism, setMedicalTourism] = useState(Boolean(initial?.medicalTourism));
  const [coverUrl, setCoverUrl] = useState(initial?.coverUrl || "");
  const [coverBusy, setCoverBusy] = useState(false);
  const addressTouchedRef = useRef(Boolean(initial?.addressRu?.trim()));
  const continueAfterSave = useRef(false);

  const available = specialties.filter((s) => allowedSpecialtyIds.includes(s.id));
  const index = BRANCH_CORE_SECTIONS.findIndex((s) => s.id === section);
  const isLast = index === BRANCH_CORE_SECTIONS.length - 1;

  function goNextSection() {
    if (!isLast) setSection(BRANCH_CORE_SECTIONS[index + 1].id);
    else onContinuePastEnd?.();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked) return;
    setLoading(true);
    setError(null);
    const fd = new FormData(event.currentTarget);
    const get = (key: string) => String(fd.get(key) || "").trim();
    const nameRu = get("nameRu");
    const payload: BranchFormPayload = {
      nameRu,
      nameEn: get("nameEn") || nameRu,
      slug: get("slug") || undefined,
      city: normalizeCity(get("city") || "tashkent"),
      addressRu,
      addressEn: addressEn.trim() || addressRu,
      country: get("country") || "Uzbekistan",
      region: get("region") || null,
      district: get("district") || null,
      street: get("street") || null,
      building: get("building") || null,
      addressExtra: get("addressExtra") || null,
      phone: get("phone"),
      phones: phones.filter(Boolean),
      email: get("email") || null,
      whatsapp: get("whatsapp") || null,
      telegram: get("telegram") || null,
      website: get("website") || null,
      instagram: instagram || null,
      socials: socials.filter((item) => item.label.trim() && item.url.trim()),
      descriptionRu: get("descriptionRu"),
      descriptionEn: get("descriptionEn"),
      advantagesRu: get("advantagesRu"),
      featuresRu: get("featuresRu"),
      medicalTourism,
      medicalTourismInfoRu: get("medicalTourismInfoRu"),
      coverUrl: coverUrl || null,
      lat: coords.lat,
      lng: coords.lng,
      specialtyIds,
      schedule,
    };
    try {
      await onSubmit(payload);
      if (continueAfterSave.current) {
        continueAfterSave.current = false;
        goNextSection();
      }
    } catch {
      setError(t({ uz: "Saqlab boʻlmadi. Majburiy maydonlarni tekshiring.", ru: "Не удалось сохранить. Проверьте обязательные поля.", en: "Could not save. Check the required fields." }));
      continueAfterSave.current = false;
    } finally {
      setLoading(false);
    }
  }

  // Every section stays in the form (hidden when not picked), so one save sends all of them.
  const pane = (id: BranchCoreSectionId) => (section === id ? "ce-form" : "hidden");
  const bilingual = section === "basic" || section === "address";

  return (
    <form
      onSubmit={handleSubmit}
      // A required field may sit in a hidden section or behind the English switch: show the section that needs it.
      onInvalidCapture={(e) => {
        setClang("ru");
        const pane = (e.target as HTMLElement).closest<HTMLElement>("[data-pane]")?.dataset.pane as BranchCoreSectionId | undefined;
        if (pane && pane !== section) setSection(pane);
      }}
      className="ce-branch-form"
      data-clang={clang}
    >
      {!hideNav ? (
        <nav className="ce-chips" aria-label={t({ uz: "Filial boʻlimlari", ru: "Разделы филиала", en: "Branch sections" })}>
          {BRANCH_CORE_SECTIONS.map((item, i) => (
            <button key={item.id} type="button" className={section === item.id ? "is-active" : undefined} aria-current={section === item.id ? "step" : undefined} onClick={() => setSection(item.id)}>
              <b>{i + 1}</b>
              {t(item.title)}
            </button>
          ))}
        </nav>
      ) : null}

      {error ? (
        <p className="ce-notice is-danger" role="alert">
          {error}
        </p>
      ) : null}

      {bilingual ? (
        <div className="ce-clang">
          <span>{t({ uz: "Matnlar tili", ru: "Язык текстов", en: "Text language" })}</span>
          <div role="group">
            {(["ru", "en"] as const).map((code) => (
              <button key={code} type="button" className={clang === code ? "is-active" : undefined} aria-pressed={clang === code} onClick={() => setClang(code)}>
                {code === "ru" ? t({ uz: "Ruscha", ru: "Русский", en: "Russian" }) : t({ uz: "Inglizcha", ru: "Английский", en: "English" })}
              </button>
            ))}
          </div>
          <small>{t({ uz: "Inglizchasi boʻsh qolsa, ruscha matn koʻrsatiladi.", ru: "Если английский пуст, покажется русский текст.", en: "An empty English text shows the Russian one." })}</small>
        </div>
      ) : null}

      <div className={pane("basic")} data-pane="basic">
        <div className="ce-grid">
          <F label={t({ uz: "Filial nomi *", ru: "Название филиала *", en: "Branch name *" })} lang="ru">
            <input name="nameRu" required className="field" defaultValue={initial?.nameRu} disabled={locked} />
          </F>
          <F label={t({ uz: "Filial nomi", ru: "Название филиала", en: "Branch name" })} lang="en">
            <input name="nameEn" className="field" defaultValue={initial?.nameEn} disabled={locked} />
          </F>
          <F label={t({ uz: "Shahar *", ru: "Город *", en: "City *" })}>
            <input name="city" list="branch-city-options" required className="field" defaultValue={displayCity(initial?.city || "tashkent")} disabled={locked} />
            <datalist id="branch-city-options">
              {CITY_OPTIONS.map((city) => (
                <option key={city.value} value={city.label} />
              ))}
            </datalist>
          </F>
        </div>
        <div className="ws-field">
          <span className="ws-field-label">{t({ uz: "Filialning asosiy rasmi", ru: "Главное фото филиала", en: "Branch main photo" })}</span>
          <div className="ce-photo">
            <span className="ce-photo-preview is-wide">{coverUrl ? <img src={coverUrl} alt="" /> : null}</span>
            {!locked && onUpload ? (
              <div className="ce-photo-actions">
                <label className={`cab-btn${coverBusy ? " is-busy" : ""}`}>
                  {coverBusy ? t({ uz: "Yuklanmoqda…", ru: "Загружаем…", en: "Uploading…" }) : coverUrl ? t({ uz: "Boshqasini tanlash", ru: "Выбрать другое", en: "Choose another" }) : t({ uz: "Rasm tanlash", ru: "Выбрать фото", en: "Choose a photo" })}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={async (event) => {
                      const input = event.target;
                      const file = input.files?.[0];
                      if (!file) return;
                      setCoverBusy(true);
                      try {
                        setCoverUrl(await onUpload(file));
                      } catch {
                        setError(t({ uz: "Rasmni yuklab boʻlmadi", ru: "Не удалось загрузить фото", en: "Could not upload the photo" }));
                      } finally {
                        setCoverBusy(false);
                        input.value = "";
                      }
                    }}
                  />
                </label>
                {coverUrl ? (
                  <button type="button" className="ce-link is-danger" onClick={() => setCoverUrl("")}>
                    {t({ uz: "Olib tashlash", ru: "Убрать", en: "Remove" })}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
          <span className="ws-field-hint">{t({ uz: "«Saqlash»ni bosganda saqlanadi", ru: "Сохраняется кнопкой «Сохранить»", en: "Saved with the Save button" })}</span>
        </div>
        <F label={t({ uz: "Filial haqida", ru: "О филиале", en: "About the branch" })} lang="ru" wide>
          <textarea name="descriptionRu" rows={3} className="field" defaultValue={initial?.descriptionRu} disabled={locked} />
        </F>
        <F label={t({ uz: "Filial haqida", ru: "О филиале", en: "About the branch" })} lang="en" wide>
          <textarea name="descriptionEn" rows={3} className="field" defaultValue={initial?.descriptionEn} disabled={locked} />
        </F>
        <div className="ce-grid">
          <F label={t({ uz: "Afzalliklari", ru: "Преимущества", en: "Advantages" })} hint={t({ uz: "Har biri yangi qatordan", ru: "Каждое с новой строки", en: "One per line" })}>
            <textarea name="advantagesRu" rows={2} className="field" defaultValue={initial?.advantagesRu || ""} disabled={locked} />
          </F>
          <F label={t({ uz: "Xususiyatlari", ru: "Особенности", en: "Features" })} hint={t({ uz: "Masalan: avtoturargoh, lift", ru: "Например: парковка, лифт", en: "e.g. parking, lift" })}>
            <textarea name="featuresRu" rows={2} className="field" defaultValue={initial?.featuresRu || ""} disabled={locked} />
          </F>
        </div>
        <label className="ce-toggle">
          <input type="checkbox" checked={medicalTourism} disabled={locked} onChange={(event) => setMedicalTourism(event.target.checked)} />
          <span>
            <strong>{t({ uz: "Chet ellik bemorlarni qabul qiladi", ru: "Принимает иностранных пациентов", en: "Welcomes patients from abroad" })}</strong>
            <small>{t({ uz: "Tibbiy turizm", ru: "Медицинский туризм", en: "Medical tourism" })}</small>
          </span>
        </label>
        {medicalTourism ? (
          <F label={t({ uz: "Chet elliklar uchun nimalar bor", ru: "Что есть для иностранцев", en: "What you offer patients from abroad" })} wide>
            <textarea name="medicalTourismInfoRu" rows={3} className="field" defaultValue={initial?.medicalTourismInfoRu || ""} disabled={locked} />
          </F>
        ) : null}
        <details className="ce-more">
          <summary>
            {t({ uz: "Qoʻshimcha sozlamalar", ru: "Дополнительные настройки", en: "More settings" })}
            <CaretDown size={16} />
          </summary>
          <div className="ce-grid">
            <F label={t({ uz: "Sahifa manzili", ru: "Адрес страницы", en: "Page address" })} hint={t({ uz: "Boʻsh qolsa, oʻzi yaratiladi", ru: "Если пусто, создаётся сам", en: "Made automatically when empty" })}>
              <input name="slug" className="field" defaultValue={initial?.slug} disabled={locked} />
            </F>
          </div>
        </details>
      </div>

      <div className={pane("address")} data-pane="address">
        <div className="ce-grid">
          <F label={t({ uz: "Toʻliq manzil *", ru: "Полный адрес *", en: "Full address *" })} lang="ru" wide>
            <input
              name="addressRu"
              required
              className="field"
              value={addressRu}
              disabled={locked}
              onChange={(e) => {
                addressTouchedRef.current = true;
                setAddressRu(e.target.value);
              }}
            />
          </F>
          <F label={t({ uz: "Toʻliq manzil", ru: "Полный адрес", en: "Full address" })} lang="en" wide>
            <input name="addressEn" className="field" value={addressEn} disabled={locked} onChange={(e) => setAddressEn(e.target.value)} />
          </F>
          <F label={t({ uz: "Moʻljal", ru: "Ориентир", en: "Landmark" })} hint={t({ uz: "Masalan: metro yonida, 2-qavat", ru: "Например: у метро, 2 этаж", en: "e.g. next to the metro, 2nd floor" })} wide>
            <input name="addressExtra" className="field" defaultValue={initial?.addressExtra || ""} disabled={locked} />
          </F>
        </div>
        <div className="ce-card">
          <h3>{t({ uz: "Xaritadagi joyi", ru: "Место на карте", en: "Place on the map" })}</h3>
          <p className="ce-muted">{locked ? t({ uz: "Filialning xaritadagi joyi.", ru: "Место филиала на карте.", en: "The branch on the map." }) : t({ uz: "Xaritani bosing — belgi qoʻyiladi. Manzil boʻsh boʻlsa, oʻzi toʻladi.", ru: "Нажмите на карту — поставится метка. Пустой адрес заполнится сам.", en: "Click the map to set the pin. An empty address fills itself in." })}</p>
          <BranchMap
            mode={locked ? "view" : "pick"}
            lat={coords.lat}
            lng={coords.lng}
            onPick={({ lat, lng, addressRu: fromMap }) => {
              setCoords({ lat, lng });
              if (fromMap && !addressTouchedRef.current) setAddressRu(fromMap);
            }}
          />
        </div>
        <details className="ce-more">
          <summary>
            {t({ uz: "Manzil qismlari (ixtiyoriy)", ru: "Части адреса (необязательно)", en: "Address parts (optional)" })}
            <CaretDown size={16} />
          </summary>
          <div className="ce-grid">
            <F label={t({ uz: "Davlat", ru: "Страна", en: "Country" })}>
              <input name="country" className="field" defaultValue={initial?.country || "Uzbekistan"} disabled={locked} />
            </F>
            <F label={t({ uz: "Viloyat", ru: "Регион", en: "Region" })}>
              <input name="region" className="field" defaultValue={initial?.region || ""} disabled={locked} />
            </F>
            <F label={t({ uz: "Tuman", ru: "Район", en: "District" })}>
              <input name="district" className="field" defaultValue={initial?.district || ""} disabled={locked} />
            </F>
            <F label={t({ uz: "Koʻcha", ru: "Улица", en: "Street" })}>
              <input name="street" className="field" defaultValue={initial?.street || ""} disabled={locked} />
            </F>
            <F label={t({ uz: "Uy", ru: "Дом", en: "Building" })}>
              <input name="building" className="field" defaultValue={initial?.building || ""} disabled={locked} />
            </F>
          </div>
        </details>
      </div>

      <div className={pane("contacts")} data-pane="contacts">
        <div className="ce-grid">
          <F label={t({ uz: "Asosiy telefon *", ru: "Основной телефон *", en: "Main phone *" })}>
            <input name="phone" type="tel" required className="field" defaultValue={initial?.phone} disabled={locked} placeholder="+998 90 123 45 67" />
          </F>
          <F label={t({ uz: "Qoʻshimcha telefonlar", ru: "Другие телефоны", en: "Other phones" })} hint={t({ uz: "Vergul bilan ajrating", ru: "Через запятую", en: "Separated by commas" })}>
            <input className="field" disabled={locked} value={phones.join(", ")} onChange={(e) => setPhones(e.target.value.split(",").map((p) => p.trim()).filter(Boolean))} />
          </F>
          <F label="Email">
            <input name="email" type="email" className="field" defaultValue={initial?.email || ""} disabled={locked} />
          </F>
          <F label={t({ uz: "Sayt", ru: "Сайт", en: "Website" })}>
            <input name="website" className="field" defaultValue={initial?.website || ""} disabled={locked} placeholder="https://" />
          </F>
          <F label="WhatsApp">
            <span className="ce-icon-field">
              <WhatsappLogo size={20} weight="fill" className="is-wa" />
              <input name="whatsapp" className="field" defaultValue={initial?.whatsapp || ""} disabled={locked} />
            </span>
          </F>
          <F label="Telegram">
            <span className="ce-icon-field">
              <TelegramLogo size={20} weight="fill" className="is-tg" />
              <input name="telegram" className="field" defaultValue={initial?.telegram || ""} disabled={locked} />
            </span>
          </F>
          <F label="Instagram">
            <span className="ce-icon-field">
              <InstagramLogo size={20} />
              <input className="field" disabled={locked} value={instagram} onChange={(e) => setInstagram(e.target.value)} />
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

      <div className={pane("schedule")} data-pane="schedule">
        <p className="ce-lead">{t({ uz: "Ish kunini yoqing va soatlarini yozing. Dam olish kunini oʻchirib qoʻying.", ru: "Включите рабочие дни и укажите часы. Выходной — выключите.", en: "Switch on the working days and set the hours. Switch off days off." })}</p>
        <div className="ce-days">
          {DAYS.map((day) => {
            const value = schedule[day.key];
            const working = value != null;
            const allDay = Boolean(value?.roundTheClock);
            const hasBreak = Boolean(value?.breakStart && value?.breakEnd);
            const setDay = (next: BranchSchedule[keyof BranchSchedule]) => setSchedule((prev) => ({ ...prev, [day.key]: next }));
            return (
              <div key={day.key} className={`ce-day${working ? "" : " is-off"}`}>
                <button type="button" className="ce-day-switch" role="switch" aria-checked={working} disabled={locked} onClick={() => setDay(working ? null : { ...EMPTY_DAY })}>
                  <i aria-hidden="true" />
                  <strong>{t(day.label)}</strong>
                </button>
                {!working ? (
                  <span className="ce-day-off">{t({ uz: "Dam olish kuni", ru: "Выходной", en: "Day off" })}</span>
                ) : (
                  <div className="ce-day-hours">
                    {!allDay ? (
                      <>
                        <input type="time" className="field" value={value.open} disabled={locked} onChange={(e) => setDay({ ...value, open: e.target.value })} aria-label={t({ uz: "Ochiladi", ru: "Открытие", en: "Opens" })} />
                        <span>—</span>
                        <input type="time" className="field" value={value.close} disabled={locked} onChange={(e) => setDay({ ...value, close: e.target.value })} aria-label={t({ uz: "Yopiladi", ru: "Закрытие", en: "Closes" })} />
                      </>
                    ) : (
                      <span className="ce-day-allday">{t({ uz: "Kecha-kunduz", ru: "Круглосуточно", en: "Open 24 hours" })}</span>
                    )}
                    <label className="ce-mini-check">
                      <input type="checkbox" checked={allDay} disabled={locked} onChange={(e) => setDay({ ...value, roundTheClock: e.target.checked, breakStart: e.target.checked ? null : value.breakStart ?? null, breakEnd: e.target.checked ? null : value.breakEnd ?? null })} />
                      24/7
                    </label>
                    {!allDay ? (
                      <label className="ce-mini-check">
                        <input type="checkbox" checked={hasBreak} disabled={locked} onChange={(e) => setDay({ ...value, breakStart: e.target.checked ? "13:00" : null, breakEnd: e.target.checked ? "14:00" : null })} />
                        {t({ uz: "Tanaffus", ru: "Перерыв", en: "Break" })}
                      </label>
                    ) : null}
                    {!allDay && hasBreak ? (
                      <span className="ce-day-break">
                        <input type="time" className="field" value={value.breakStart || "13:00"} disabled={locked} onChange={(e) => setDay({ ...value, breakStart: e.target.value })} aria-label={t({ uz: "Tanaffus boshlanishi", ru: "Начало перерыва", en: "Break starts" })} />
                        <span>—</span>
                        <input type="time" className="field" value={value.breakEnd || "14:00"} disabled={locked} onChange={(e) => setDay({ ...value, breakEnd: e.target.value })} aria-label={t({ uz: "Tanaffus tugashi", ru: "Конец перерыва", en: "Break ends" })} />
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className={pane("directions")} data-pane="directions">
        {available.length === 0 ? (
          <p className="ce-empty">{t({ uz: "Avval klinika profilida yoʻnalishlarni tanlang.", ru: "Сначала выберите направления в профиле клиники.", en: "Choose the clinic's specialties in its profile first." })}</p>
        ) : (
          <>
            <p className="ce-lead">{t({ uz: "Shu filialda qaysi yoʻnalishlar boʻyicha qabul bor?", ru: "По каким направлениям принимает этот филиал?", en: "Which specialties does this branch see patients in?" })}</p>
            <div className="ce-specs">
              {available.map((item) => {
                const on = specialtyIds.includes(item.id);
                return (
                  <button key={item.id} type="button" className={`ce-spec${on ? " is-on" : ""}`} aria-pressed={on} disabled={locked} onClick={() => setSpecialtyIds((prev) => (on ? prev.filter((x) => x !== item.id) : [...prev, item.id]))}>
                    {on ? <CheckCircle size={20} weight="fill" /> : <Circle size={20} />}
                    {localText(lang, item, "name") || item.nameEn || item.nameRu}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {!locked && hideNav ? (
        // An existing branch: save all sections, or save and go on to the next one.
        <div className="wz-actions ce-bar">
          <span className="ce-bar-note">{t({ uz: "Barcha boʻlimlar birga saqlanadi", ru: "Все разделы сохраняются вместе", en: "All sections save together" })}</span>
          <button className="cab-btn" type="submit" disabled={loading}>
            {loading ? t({ uz: "Saqlanmoqda…", ru: "Сохраняем…", en: "Saving…" }) : submitLabel || t({ uz: "Saqlash", ru: "Сохранить", en: "Save" })}
          </button>
          {!isLast || onContinuePastEnd ? (
            <button type="submit" className="cab-btn is-ink" disabled={loading} onClick={() => (continueAfterSave.current = true)}>
              {t({ uz: "Keyingisi", ru: "Далее", en: "Next" })}
              <ArrowIcon size={15} />
            </button>
          ) : null}
        </div>
      ) : null}
      {!locked && !hideNav ? (
        // A new branch: step through the sections, and create it on the last one.
        <div className="wz-actions ce-bar">
          {index > 0 ? (
            <button type="button" className="cab-btn" onClick={() => setSection(BRANCH_CORE_SECTIONS[index - 1].id)}>
              <span className="inline-flex -scale-x-100">
                <ArrowIcon size={15} />
              </span>
              {t({ uz: "Orqaga", ru: "Назад", en: "Back" })}
            </button>
          ) : null}
          <span className="ce-bar-note">
            {t({ uz: "Qadam", ru: "Шаг", en: "Step" })} {index + 1} / {BRANCH_CORE_SECTIONS.length}
          </span>
          {isLast ? (
            <button className="cab-btn is-ink" type="submit" disabled={loading}>
              {loading ? t({ uz: "Saqlanmoqda…", ru: "Сохраняем…", en: "Saving…" }) : submitLabel || t({ uz: "Filialni yaratish", ru: "Создать филиал", en: "Create the branch" })}
            </button>
          ) : (
            <button type="button" className="cab-btn is-ink" onClick={() => setSection(BRANCH_CORE_SECTIONS[index + 1].id)}>
              {t({ uz: "Keyingisi", ru: "Далее", en: "Next" })}
              <ArrowIcon size={15} />
            </button>
          )}
        </div>
      ) : null}
    </form>
  );
}

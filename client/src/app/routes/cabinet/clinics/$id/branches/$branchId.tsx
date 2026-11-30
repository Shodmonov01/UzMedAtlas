import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState, useEffect, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowSquareOut,
  ArrowUp,
  ArrowsClockwise,
  Buildings,
  CalendarBlank,
  Certificate,
  Image as ImageIcon,
  MapPin,
  Phone,
  Star,
  Stethoscope,
  Trash,
  UploadSimple,
  UsersThree,
  ListChecks,
} from "@phosphor-icons/react";
import {
  addBranchPhoto,
  cabinetMe,
  deleteBranchPhoto,
  fetchCabinetBranch,
  fetchCabinetClinic,
  reorderBranchPhotos,
  replaceBranchPhoto,
  setBranchMainPhoto,
  updateCabinetBranch,
  uploadCabinetFile,
} from "@/shared/api/cabinet";
import { CITY_LABELS, fetchSpecialties } from "@/shared/api/client";
import { useLang, type Text } from "@/shared/i18n/lang";
import { ArrowIcon } from "@/shared/ui/ArrowIcon";
import { BranchDoctorsPanel } from "@/widgets/clinic-form/BranchDoctorsPanel";
import { BRANCH_CORE_SECTIONS, BranchEditorForm, type BranchCoreSectionId } from "@/widgets/clinic-form/BranchEditorForm";
import { BranchEquipmentPanel } from "@/widgets/clinic-form/BranchEquipmentPanel";
import { BranchServicesPanel } from "@/widgets/clinic-form/BranchServicesPanel";
import { F } from "@/widgets/clinic-form/EditorUi";
import { WsLoading, WsToast } from "@/widgets/workspace/Workspace";
import { useEditGate } from "@/widgets/cabinet/useEditGate";

export const Route = createFileRoute("/cabinet/clinics/$id/branches/$branchId")({
  validateSearch: (search: Record<string, unknown>) => ({
    section: typeof search.section === "string" ? search.section : undefined,
  }),
  component: EditBranchPage,
});

type Section = BranchCoreSectionId | "services" | "doctors" | "photos" | "equipment";

const ICONS: Record<Section, ReactNode> = {
  basic: <Buildings size={20} />,
  address: <MapPin size={20} />,
  contacts: <Phone size={20} />,
  schedule: <CalendarBlank size={20} />,
  directions: <Stethoscope size={20} />,
  services: <ListChecks size={20} />,
  doctors: <UsersThree size={20} />,
  photos: <ImageIcon size={20} />,
  equipment: <Certificate size={20} />,
};

const SECTIONS: { id: Section; title: Text; hint: Text }[] = [
  ...BRANCH_CORE_SECTIONS,
  { id: "services", title: { uz: "Xizmatlar va narxlar", ru: "Услуги и цены", en: "Services and prices" }, hint: { uz: "Nimalar qilinadi, necha pul", ru: "Что делаете и сколько стоит", en: "What you do and what it costs" } },
  { id: "doctors", title: { uz: "Shifokorlar", ru: "Врачи", en: "Doctors" }, hint: { uz: "Shu filialda kim qabul qiladi", ru: "Кто принимает здесь", en: "Who sees patients here" } },
  { id: "photos", title: { uz: "Rasmlar", ru: "Фото", en: "Photos" }, hint: { uz: "Kirish, xonalar", ru: "Вход, кабинеты", en: "Entrance, rooms" } },
  { id: "equipment", title: { uz: "Jihozlar", ru: "Оборудование", en: "Equipment" }, hint: { uz: "Shu filialdagi apparatlar", ru: "Аппараты филиала", en: "Machines here" } },
];
const CORE_IDS = new Set<string>(BRANCH_CORE_SECTIONS.map((s) => s.id));

const PHOTO_CATS: { value: string; label: Text }[] = [
  { value: "facade", label: { uz: "Bino tashqarisi", ru: "Фасад", en: "Facade" } },
  { value: "reception", label: { uz: "Qabulxona", ru: "Ресепшн", en: "Reception" } },
  { value: "hall", label: { uz: "Zal", ru: "Холл", en: "Lobby" } },
  { value: "rooms", label: { uz: "Xonalar", ru: "Кабинеты", en: "Rooms" } },
  { value: "or", label: { uz: "Operatsiya xonasi", ru: "Операционная", en: "Operating room" } },
  { value: "equipment", label: { uz: "Jihozlar", ru: "Оборудование", en: "Equipment" } },
  { value: "staff", label: { uz: "Xodimlar", ru: "Персонал", en: "Staff" } },
  { value: "other", label: { uz: "Boshqa", ru: "Другое", en: "Other" } },
];

/** One branch, edited like the clinic: its sections on the left (the first five saved together by one form, the
 *  rest save each change on their own), the section on the right. */
function EditBranchPage() {
  const { t } = useLang();
  const { id, branchId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [section, setSection] = useState<Section>(SECTIONS.some((item) => item.id === search.section) ? (search.section as Section) : "basic");
  const [clang, setClang] = useState<"ru" | "en">("ru");
  const [photoCat, setPhotoCat] = useState("facade");
  const [photoBusy, setPhotoBusy] = useState(false);
  const clearMessage = useCallback(() => {
    setMessage(null);
    setError(null);
  }, []);

  const auth = useQuery({ queryKey: ["cabinet-me"], queryFn: cabinetMe, retry: false });
  const clinic = useQuery({ queryKey: ["cabinet-clinic", id], queryFn: () => fetchCabinetClinic(id), enabled: auth.data === true });
  const branch = useQuery({ queryKey: ["cabinet-branch", id, branchId], queryFn: () => fetchCabinetBranch(id, branchId), enabled: auth.data === true });
  const specialties = useQuery({ queryKey: ["specialties"], queryFn: fetchSpecialties, enabled: auth.data === true });
  const gate = useEditGate(clinic.data);

  useEffect(() => {
    if (auth.isError || auth.data === false) void navigate({ to: "/cabinet/login", search: { redirect: window.location.pathname } });
  }, [auth.data, auth.isError, navigate]);

  if (!auth.data || clinic.isLoading || branch.isLoading) return <WsLoading label={t({ uz: "Yuklanmoqda…", ru: "Загружаем…", en: "Loading…" })} />;
  if (!clinic.data || !branch.data) {
    return (
      <div className="cab-empty">
        <h2>{t({ uz: "Filial topilmadi", ru: "Филиал не найден", en: "Branch not found" })}</h2>
      </div>
    );
  }

  const b = branch.data;
  const locked = gate.locked;
  const isCore = CORE_IDS.has(section);
  const index = Math.max(0, SECTIONS.findIndex((s) => s.id === section));
  const prev = SECTIONS[index - 1];
  const next = SECTIONS[index + 1];
  const current = SECTIONS[index];

  function pick(nextSection: Section) {
    setSection(nextSection);
    setMessage(null);
    setError(null);
    const top = document.querySelector(".ce");
    if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: "start" });
  }

  async function act(run: () => Promise<unknown>, done?: Text) {
    setError(null);
    try {
      await run();
      await branch.refetch();
      if (done) setMessage(t(done));
    } catch {
      setError(t({ uz: "Bajarib boʻlmadi. Qayta urinib koʻring.", ru: "Не получилось. Попробуйте ещё раз.", en: "That did not work. Please try again." }));
    }
  }

  const bilingualPanel = section === "services" || section === "equipment";

  return (
    <div className="ce-page">
      <WsToast message={message} error={error} onDone={clearMessage} />
      <Link to="/cabinet/clinics/$id/branches" params={{ id }} className="cab-back">
        <ArrowLeft size={18} weight="bold" />
        {t({ uz: "Filiallar", ru: "Филиалы", en: "Branches" })}
      </Link>
      <section className="ce-hero">
        <span className="ce-hero-pin">
          <MapPin size={30} weight="fill" />
        </span>
        <div className="min-w-0">
          <p className="ce-hero-kicker">{t({ uz: "Filial", ru: "Филиал", en: "Branch" })}</p>
          <h1>{b.nameRu || b.nameEn}</h1>
          <p className="ce-hero-meta">
            <span>{CITY_LABELS[b.city] || b.city}</span>
            {b.phone ? <span>{b.phone}</span> : null}
          </p>
        </div>
        {clinic.data.status === "published" && b.slug ? (
          <div className="ce-hero-actions">
            <Link to="/clinics/$slug/branches/$branchSlug" params={{ slug: clinic.data.slug, branchSlug: b.slug }} target="_blank" className="cab-btn">
              <ArrowSquareOut size={18} />
              {t({ uz: "Saytda koʻrish", ru: "Открыть на сайте", en: "View on the site" })}
            </Link>
          </div>
        ) : null}
      </section>
      {gate.notice}

      <div className="ce">
        <nav className="ce-nav" aria-label={t({ uz: "Filial boʻlimlari", ru: "Разделы филиала", en: "Branch sections" })}>
          <ol>
            {SECTIONS.map((item) => (
              <li key={item.id}>
                <button type="button" className={`ce-step${section === item.id ? " is-active" : ""}`} aria-current={section === item.id ? "step" : undefined} onClick={() => pick(item.id)}>
                  <span className="ce-step-icon">{ICONS[item.id]}</span>
                  <span className="ce-step-text">
                    <strong>{t(item.title)}</strong>
                    <small>{t(item.hint)}</small>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <div className="ce-panel" data-clang={bilingualPanel ? clang : undefined}>
          <header className="ce-panel-head">
            <span className="ce-panel-icon">{ICONS[section]}</span>
            <div className="min-w-0">
              <p className="ce-panel-step">
                {t({ uz: "Boʻlim", ru: "Раздел", en: "Section" })} {index + 1} / {SECTIONS.length}
              </p>
              <h2>{t(current.title)}</h2>
            </div>
          </header>

          {bilingualPanel ? (
            <div className="ce-clang">
              <span>{t({ uz: "Matnlar tili", ru: "Язык текстов", en: "Text language" })}</span>
              <div role="group">
                {(["ru", "en"] as const).map((code) => (
                  <button key={code} type="button" className={clang === code ? "is-active" : undefined} aria-pressed={clang === code} onClick={() => setClang(code)}>
                    {code === "ru" ? t({ uz: "Ruscha", ru: "Русский", en: "Russian" }) : t({ uz: "Inglizcha", ru: "Английский", en: "English" })}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {isCore && specialties.data ? (
            <BranchEditorForm
              key={`${b.id}-${locked ? "view" : "edit"}`}
              specialties={specialties.data}
              allowedSpecialtyIds={clinic.data.specialtyIds}
              onUpload={uploadCabinetFile}
              initial={b}
              locked={locked}
              hideNav
              activeSection={section as BranchCoreSectionId}
              onActiveSectionChange={(nextSection) => pick(nextSection)}
              onContinuePastEnd={() => pick("services")}
              onSubmit={async (payload) => {
                await updateCabinetBranch(id, branchId, payload);
                await qc.invalidateQueries({ queryKey: ["cabinet-branch", id, branchId] });
                await qc.invalidateQueries({ queryKey: ["cabinet-branches", id] });
                await qc.invalidateQueries({ queryKey: ["cabinet-clinic", id] });
                setMessage(t({ uz: "Filial saqlandi", ru: "Филиал сохранён", en: "Branch saved" }));
                await branch.refetch();
              }}
            />
          ) : null}

          {section === "services" ? (
            <BranchServicesPanel
              clinicId={id}
              branchId={branchId}
              services={b.services || []}
              specialties={(b.specialties || []).map((s) => ({ id: s.id, nameRu: s.nameRu, nameEn: s.nameEn, nameUz: (s as { nameUz?: string }).nameUz }))}
              locked={locked}
              onChanged={async () => {
                await branch.refetch();
                await qc.invalidateQueries({ queryKey: ["cabinet-branches", id] });
                await qc.invalidateQueries({ queryKey: ["cabinet-clinic", id] });
              }}
            />
          ) : null}

          {section === "doctors" ? (
            <BranchDoctorsPanel
              clinicId={id}
              branchId={branchId}
              clinicDoctors={clinic.data.doctors || []}
              branchDoctorIds={(b.doctors || []).map((d) => d.id)}
              specialtyIds={b.specialtyIds || []}
              specialtyOptions={clinic.data.specialties || []}
              onUpload={uploadCabinetFile}
              locked={locked}
              onChanged={async () => {
                await branch.refetch();
                await clinic.refetch();
                await qc.invalidateQueries({ queryKey: ["cabinet-branches", id] });
              }}
            />
          ) : null}

          {section === "photos" ? (
            <div className="ce-form">
              <p className="ce-lead">{t({ uz: "Birinchi rasm — filial sahifasining muqovasi. Kirish va xonalar rasmlari bemorga filialni topishga yordam beradi.", ru: "Первое фото — обложка страницы филиала. Фото входа и кабинетов помогают пациенту найти филиал.", en: "The first photo is the branch page cover. Photos of the entrance and rooms help patients find it." })}</p>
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
                            await addBranchPhoto(id, branchId, { url, category: photoCat });
                          }
                        }, { uz: "Rasm qoʻshildi", ru: "Фото добавлено", en: "Photo added" });
                        setPhotoBusy(false);
                        input.value = "";
                      }}
                    />
                  </label>
                </div>
              ) : null}
              {(b.photos || []).length ? (
                <div className="ce-photos">
                  {(b.photos || []).map((photo, i) => (
                    <figure key={photo.id} className="ce-photo-item">
                      <div className="ce-photo-img">
                        <img src={photo.url} alt="" loading="lazy" />
                        {i === 0 ? <b>{t({ uz: "Muqova", ru: "Обложка", en: "Cover" })}</b> : null}
                      </div>
                      <figcaption>{t(PHOTO_CATS.find((c) => c.value === photo.category)?.label ?? { uz: "Boshqa", ru: "Другое", en: "Other" })}</figcaption>
                      {!locked ? (
                        <div className="ce-photo-tools">
                          <button type="button" disabled={i === 0} aria-label={t({ uz: "Oldinga", ru: "Выше", en: "Move up" })} title={t({ uz: "Oldinga", ru: "Выше", en: "Move up" })} onClick={() => {
                            const ids = (b.photos || []).map((p) => p.id);
                            [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
                            void act(() => reorderBranchPhotos(id, branchId, ids));
                          }}>
                            <ArrowUp size={16} />
                          </button>
                          <button type="button" disabled={i >= (b.photos?.length || 0) - 1} aria-label={t({ uz: "Orqaga", ru: "Ниже", en: "Move down" })} title={t({ uz: "Orqaga", ru: "Ниже", en: "Move down" })} onClick={() => {
                            const ids = (b.photos || []).map((p) => p.id);
                            [ids[i], ids[i + 1]] = [ids[i + 1], ids[i]];
                            void act(() => reorderBranchPhotos(id, branchId, ids));
                          }}>
                            <ArrowDown size={16} />
                          </button>
                          {i !== 0 ? (
                            <button type="button" aria-label={t({ uz: "Muqova qilish", ru: "Сделать обложкой", en: "Make cover" })} title={t({ uz: "Muqova qilish", ru: "Сделать обложкой", en: "Make cover" })} onClick={() => void act(() => setBranchMainPhoto(id, branchId, photo.id), { uz: "Muqova yangilandi", ru: "Обложка обновлена", en: "Cover updated" })}>
                              <Star size={16} />
                            </button>
                          ) : null}
                          <label aria-label={t({ uz: "Almashtirish", ru: "Заменить", en: "Replace" })} title={t({ uz: "Almashtirish", ru: "Заменить", en: "Replace" })}>
                            <ArrowsClockwise size={16} />
                            <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                              const target = e.target;
                              const file = target.files?.[0];
                              if (!file) return;
                              await act(async () => replaceBranchPhoto(id, branchId, photo.id, { url: await uploadCabinetFile(file) }), { uz: "Rasm almashtirildi", ru: "Фото заменено", en: "Photo replaced" });
                              target.value = "";
                            }} />
                          </label>
                          <button type="button" className="is-danger" aria-label={t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" })} title={t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" })} onClick={() => {
                            if (!window.confirm(t({ uz: "Rasmni oʻchirasizmi?", ru: "Удалить фото?", en: "Delete this photo?" }))) return;
                            void act(() => deleteBranchPhoto(id, branchId, photo.id));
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
            </div>
          ) : null}

          {section === "equipment" ? (
            <BranchEquipmentPanel
              clinicId={id}
              branchId={branchId}
              equipment={b.equipment || []}
              locked={locked}
              onChanged={async () => {
                await branch.refetch();
                await qc.invalidateQueries({ queryKey: ["cabinet-clinic", id] });
              }}
            />
          ) : null}

          {!isCore ? (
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
              ) : (
                <Link to="/cabinet/clinics/$id/branches" params={{ id }} className="cab-btn is-ink">
                  {t({ uz: "Tayyor — filiallarga", ru: "Готово — к филиалам", en: "Done: back to branches" })}
                  <ArrowIcon size={15} />
                </Link>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

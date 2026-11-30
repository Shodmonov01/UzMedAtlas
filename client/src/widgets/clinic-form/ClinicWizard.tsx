import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ImageSquare, UploadSimple } from "@phosphor-icons/react";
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
  STATUS_LABELS,
  WIZARD_SECTIONS,
  type CabinetClinic,
  type AchievementItem,
  type ClinicFormPayload,
  type LeaderItem,
  type SocialItem,
  type WizardSectionId,
} from "@/shared/api/cabinet";
import { ClinicPreview } from "./ClinicPreview";
import { CITY_OPTIONS, displayCity, normalizeCity } from "@/shared/lib/cities";
import { BranchMap } from "@/shared/ui/BranchMap";
import { AddressMapSearchButton } from "@/shared/ui/AddressMapSearchButton";
import { BriefUpload } from "./BriefUpload";
import { Field, FormGroup } from "./FormField";
import { ArrowIcon } from "@/shared/ui/ArrowIcon";
import { WsIcon, WsToast } from "@/widgets/workspace/Workspace";

/** Steps that end in their own save buttons; the others get a back / next pager. */
const FORM_SECTIONS = new Set<string>(["basic", "about", "directions", "leadership", "contacts", "extra"]);

const LANGS = ["ru", "en", "uz", "kz", "tr", "ar"];
const PHOTO_CATS = [
  { value: "facade", label: "Facade" },
  { value: "reception", label: "Reception" },
  { value: "hall", label: "Lobby" },
  { value: "waiting", label: "Waiting area" },
  { value: "rooms", label: "Rooms" },
  { value: "or", label: "Operating room" },
  { value: "equipment", label: "Equipment" },
  { value: "staff", label: "Medical team" },
  { value: "leadership", label: "Leadership" },
  { value: "patients", label: "Patients / process" },
  { value: "team", label: "Staff" },
  { value: "other", label: "Other" },
];
const DOCTOR_CATEGORIES = [
  { value: "", label: "No category" },
  { value: "highest", label: "Highest" },
  { value: "first", label: "First" },
  { value: "second", label: "Second" },
  { value: "other", label: "Other" },
];

type Props = {
  clinic: CabinetClinic;
  specialties: Specialty[];
  locked?: boolean;
  onSaved: () => Promise<void>;
  initialSection?: WizardSectionId;
};

function photoCategoryLabel(value: string) {
  return PHOTO_CATS.find((cat) => cat.value === value)?.label || value;
}

function FormActions({
  locked,
  saving,
  onContinue,
  savedAt,
  children,
}: {
  locked?: boolean;
  saving: boolean;
  onContinue?: () => void;
  /** When the draft was last saved on its own while typing. */
  savedAt?: Date | null;
  /** Extra buttons after the save buttons (an upload, say). */
  children?: React.ReactNode;
}) {
  if (locked) return null;
  return (
    <div className="wz-actions">
      <button className="btn btn-primary" type="submit" disabled={saving} name="intent" value="save">
        {saving ? "Saving…" : "Save"}
      </button>
      {onContinue ? (
        <button className="btn btn-ghost" type="submit" disabled={saving} name="intent" value="continue" onClick={onContinue}>
          <span className="sm:hidden">Next</span>
          <span className="hidden sm:inline">Save and continue</span>
          <ArrowIcon size={15} />
        </button>
      ) : null}
      {children}
      <span className="wz-actions-note">
        {savedAt
          ? `Draft saved at ${savedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`
          : "The draft saves itself as you type"}
      </span>
    </div>
  );
}

export function ClinicWizard({ clinic, specialties, locked, onSaved, initialSection }: Props) {
  const editorRoot = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const [section, setSection] = useState<WizardSectionId>(initialSection || "basic");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [logoUrl, setLogoUrl] = useState(clinic.logoUrl || "");
  const [logoBusy, setLogoBusy] = useState(false);
  useEffect(() => setLogoUrl(clinic.logoUrl || ""), [clinic.logoUrl]);
  const [draftSavedAt, setDraftSavedAt] = useState<Date | null>(null);
  const [languages, setLanguages] = useState(clinic.languages?.length ? clinic.languages : ["ru", "en"]);
  const [specialtyIds, setSpecialtyIds] = useState(clinic.specialtyIds || []);
  const [addedSpecialties, setAddedSpecialties] = useState<Specialty[]>(
    (clinic.specialties || []).filter((item) => !specialties.some((listed) => listed.id === item.id)),
  );
  const [addingSpecialty, setAddingSpecialty] = useState(false);
  const [leaders, setLeaders] = useState<LeaderItem[]>(clinic.leaders || []);
  const [achievements, setAchievements] = useState<AchievementItem[]>(clinic.achievements || []);
  const [socials, setSocials] = useState<SocialItem[]>(clinic.socials || []);
  const [clinicAddressRu, setClinicAddressRu] = useState(clinic.addressRu || "");
  const [clinicCoords, setClinicCoords] = useState<{ lat: number | null; lng: number | null }>({
    lat: clinic.lat ?? null,
    lng: clinic.lng ?? null,
  });
  const continueAfterSave = useRef(false);
  const quietSave = useRef(false);
  const skipSpecialtyAutosave = useRef(true);
  const draftTimer = useRef<number | null>(null);

  function goNext() {
    const ids = WIZARD_SECTIONS.map((s) => s.id);
    const i = ids.indexOf(section);
    if (i >= 0 && i < ids.length - 1) {
      setSection(ids[i + 1]);
      setError(null);
      const wz = editorRoot.current?.querySelector(".wz");
      if (wz && wz.getBoundingClientRect().top < 0) wz.scrollIntoView({ block: "start" });
    }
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
      else setMessage("Saved");
      await onSaved();
      if (continueAfterSave.current) {
        continueAfterSave.current = false;
        goNext();
      }
    } catch {
      setMessage(null);
      setError("Could not save");
      continueAfterSave.current = false;
    } finally {
      setSaving(false);
    }
  }

  function markContinue() {
    continueAfterSave.current = true;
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

  // §5 autosave directions when specialty selection changes
  useEffect(() => {
    if (locked) return;
    if (skipSpecialtyAutosave.current) {
      skipSpecialtyAutosave.current = false;
      return;
    }
    const same =
      specialtyIds.length === (clinic.specialtyIds || []).length &&
      specialtyIds.every((id) => (clinic.specialtyIds || []).includes(id));
    if (same) return;
    const t = window.setTimeout(() => {
      quietSave.current = true;
      void save({ specialtyIds });
    }, 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specialtyIds, locked]);

  useEffect(() => {
    setLeaders(clinic.leaders || []);
    setAchievements(clinic.achievements || []);
    setSocials(clinic.socials || []);
  }, [clinic.id, clinic.updatedAt]);

  useEffect(() => {
    return () => {
      if (draftTimer.current) window.clearTimeout(draftTimer.current);
    };
  }, []);

  async function onUpload(file: File) {
    return uploadCabinetFile(file);
  }

  async function refresh() {
    await qc.invalidateQueries({ queryKey: ["cabinet-clinic", clinic.id] });
    await onSaved();
  }

  const stepIndex = Math.max(0, WIZARD_SECTIONS.findIndex((s) => s.id === section));
  const prevStep = WIZARD_SECTIONS[stepIndex - 1];
  const nextStep = WIZARD_SECTIONS[stepIndex + 1];
  const pickSection = (id: WizardSectionId) => {
    setSection(id);
    setMessage(null);
    setError(null);
    const wz = editorRoot.current?.querySelector(".wz");
    if (wz && wz.getBoundingClientRect().top < 0) wz.scrollIntoView({ block: "start" });
  };

  return (
    <div ref={editorRoot} className="ws-stack">
      <WsToast message={message} error={error} onDone={clearNotice} />
      {!locked && <BriefUpload onApply={async fields => {
        if (draftTimer.current) window.clearTimeout(draftTimer.current);
        await updateCabinetClinic(clinic.id, fields);
        if (fields.addressRu) setClinicAddressRu(fields.addressRu);
        await onSaved();
        editorRoot.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input[name], textarea[name]").forEach(element => {
          const value = fields[element.name];
          if (value !== undefined) element.value = element.name === "city" ? displayCity(value) : value;
        });
        setMessage("Brief data applied");
      }} />}
      <div className="wz">
      <nav className="wz-nav" aria-label="Profile steps">
        <div className="wz-progress">
          <p>
            Step <strong>{stepIndex + 1} of {WIZARD_SECTIONS.length}</strong>
          </p>
          <div className="wz-progress-bar">
            <span style={{ width: `${((stepIndex + 1) / WIZARD_SECTIONS.length) * 100}%` }} />
          </div>
        </div>
        <ol className="wz-steps">
          {WIZARD_SECTIONS.map((item, i) => (
            <li key={item.id}>
              <button
                type="button"
                className={`wz-step${section === item.id ? " is-active" : i < stepIndex ? " is-done" : ""}`}
                aria-current={section === item.id ? "step" : undefined}
                onClick={() => pickSection(item.id)}
              >
                <span>{String(i + 1).padStart(2, "0")}</span>
                {item.label}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="wz-body">

        {section === "basic" ? (
          <form
            className="soft-card space-y-4 rounded-[1.5rem] bg-white p-6"
            onInput={(e) => queueDraftAutosave(e.currentTarget)}
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              await save({
                nameRu: String(fd.get("nameRu")),
                nameEn: String(fd.get("nameEn")),
                shortName: String(fd.get("shortName") || "") || null,
                foundedYear: fd.get("foundedYear") ? Number(fd.get("foundedYear")) : null,
                slug: String(fd.get("slug") || "") || undefined,
                city: normalizeCity(String(fd.get("city"))),
                coverColor: String(fd.get("coverColor") || clinic.coverColor),
                logoUrl: String(fd.get("logoUrl") || "") || null,
                // keep required contacts/address from current clinic when patching basic
                addressRu: clinic.addressRu,
                addressEn: clinic.addressEn,
                descriptionRu: clinic.descriptionRu,
                descriptionEn: clinic.descriptionEn,
                phone: clinic.phone,
                email: clinic.email,
              });
            }}
          >
            <h2 className="text-xl font-extrabold">Basic information</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Name (RU)">
                <input name="nameRu" required className="field" defaultValue={clinic.nameRu} disabled={locked} />
              </Field>
              <Field label="Name (EN)">
                <input name="nameEn" required className="field" defaultValue={clinic.nameEn} disabled={locked} />
              </Field>
              <Field label="Short name">
                <input name="shortName" className="field" defaultValue={clinic.shortName || ""} disabled={locked} />
              </Field>
              <Field label="Year founded">
                <input
                  name="foundedYear"
                  type="number"
                  min={1800}
                  max={2100}
                  className="field"
                  defaultValue={clinic.foundedYear ?? ""}
                  disabled={locked}
                />
              </Field>
              <Field label="Page address" hint="uzmedguide.uz/clinics/… (Latin letters, digits and hyphens)">
                <input name="slug" className="field" defaultValue={clinic.slug} disabled={locked} />
              </Field>
              <Field label="City">
                <input name="city" list="clinic-city-options" required className="field" defaultValue={displayCity(clinic.city)} disabled={locked} />
                <datalist id="clinic-city-options">{CITY_OPTIONS.map((city) => <option key={city.value} value={city.label} />)}</datalist>
              </Field>
              <Field label="Cover colour">
                <input
                  name="coverColor"
                  type="color"
                  className="field h-12"
                  defaultValue={clinic.coverColor || "#1570ef"}
                  disabled={locked}
                />
              </Field>
              {/* The logo is picked as a file (PNG, JPG, WEBP or SVG) and saved at once; no link to type. */}
              <div className="ws-field">
                <span className="ws-field-label">Logo</span>
                <div className="wz-logo">
                  <span className="wz-logo-preview">
                    {logoUrl ? <img src={logoUrl} alt="" /> : <ImageSquare size={28} weight="duotone" />}
                  </span>
                  {!locked ? (
                    <div className="wz-logo-actions">
                      <label className={`btn btn-ghost cursor-pointer${logoBusy ? " pointer-events-none opacity-60" : ""}`}>
                        <UploadSimple size={17} weight="bold" />
                        {logoBusy ? "Uploading…" : logoUrl ? "Choose another file" : "Choose a file"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          className="hidden"
                          disabled={logoBusy}
                          onChange={async (e) => {
                            const input = e.target;
                            const file = input.files?.[0];
                            if (!file) return;
                            if (file.size > 2 * 1024 * 1024) {
                              setError("Logo: 2 MB at most");
                              input.value = "";
                              return;
                            }
                            setLogoBusy(true);
                            try {
                              const url = await uploadCabinetFile(file, "logo");
                              setLogoUrl(url);
                              await save({ logoUrl: url });
                            } catch {
                              setError("Upload failed");
                            } finally {
                              setLogoBusy(false);
                              input.value = "";
                            }
                          }}
                        />
                      </label>
                      {logoUrl && !logoBusy ? (
                        <button
                          type="button"
                          className="btn btn-ghost is-danger"
                          onClick={async () => {
                            setLogoUrl("");
                            await save({ logoUrl: null });
                          }}
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                <span className="ws-field-hint">PNG, JPG, WEBP or SVG, up to 2 MB. It is saved as soon as you pick it.</span>
                <input type="hidden" name="logoUrl" value={logoUrl} />
              </div>
            </div>
            {!locked ? <FormActions locked={locked} saving={saving} onContinue={markContinue} savedAt={draftSavedAt} /> : null}
          </form>
        ) : null}

        {section === "about" ? (
          <form
            className="soft-card space-y-4 rounded-[1.5rem] bg-white p-6"
            onInput={(e) => queueDraftAutosave(e.currentTarget)}
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              await save({
                descriptionRu: String(fd.get("descriptionRu")),
                descriptionEn: String(fd.get("descriptionEn")),
                historyRu: String(fd.get("historyRu") || "") || null,
                historyEn: String(fd.get("historyEn") || "") || null,
                missionRu: String(fd.get("missionRu") || "") || null,
                missionEn: String(fd.get("missionEn") || "") || null,
                advantagesRu: String(fd.get("advantagesRu") || "") || null,
                advantagesEn: String(fd.get("advantagesEn") || "") || null,
                founderName: String(fd.get("founderName") || "") || null,
                founderRoleRu: String(fd.get("founderRoleRu") || "") || null,
                founderRoleEn: String(fd.get("founderRoleEn") || "") || null,
                founderBioRu: String(fd.get("founderBioRu") || "") || null,
                founderBioEn: String(fd.get("founderBioEn") || "") || null,
                founderPhotoUrl: String(fd.get("founderPhotoUrl") || "") || null,
                achievements: achievements.filter((item) => item.titleRu.trim()),
              });
            }}
          >
            <h2 className="text-xl font-extrabold">About the clinic</h2>
            <Field label="Description (RU)">
              <textarea name="descriptionRu" required rows={4} className="field" defaultValue={clinic.descriptionRu} disabled={locked} />
            </Field>
            <Field label="Description (EN)">
              <textarea name="descriptionEn" required rows={4} className="field" defaultValue={clinic.descriptionEn} disabled={locked} />
            </Field>
            <Field label="History (RU)">
              <textarea name="historyRu" rows={3} className="field" defaultValue={clinic.historyRu || ""} disabled={locked} />
            </Field>
            <Field label="History (EN)">
              <textarea name="historyEn" rows={3} className="field" defaultValue={clinic.historyEn || ""} disabled={locked} />
            </Field>
            <Field label="Mission (RU)">
              <textarea name="missionRu" rows={2} className="field" defaultValue={clinic.missionRu || ""} disabled={locked} />
            </Field>
            <Field label="Mission (EN)">
              <textarea name="missionEn" rows={2} className="field" defaultValue={clinic.missionEn || ""} disabled={locked} />
            </Field>
            <Field label="Advantages (RU, one per line)">
              <textarea name="advantagesRu" rows={3} className="field" defaultValue={clinic.advantagesRu || ""} disabled={locked} />
            </Field>
            <Field label="Advantages (EN)">
              <textarea name="advantagesEn" rows={3} className="field" defaultValue={clinic.advantagesEn || ""} disabled={locked} />
            </Field>
            <h3 className="pt-2 text-lg font-extrabold">Founder</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Full name">
                <input name="founderName" className="field" defaultValue={clinic.founderName || ""} disabled={locked} />
              </Field>
              <Field label="Position (RU)">
                <input name="founderRoleRu" className="field" defaultValue={clinic.founderRoleRu || ""} disabled={locked} />
              </Field>
              <Field label="Position (EN)">
                <input name="founderRoleEn" className="field" defaultValue={clinic.founderRoleEn || ""} disabled={locked} />
              </Field>
              <Field label="Founder photo (link)" hint="Or upload a file with the button below">
                <input name="founderPhotoUrl" className="field" defaultValue={clinic.founderPhotoUrl || ""} disabled={locked} />
              </Field>
            </div>
            {!locked ? (
              <label className="btn btn-ghost inline-flex cursor-pointer text-sm">
                Upload founder photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const url = await onUpload(file);
                      const input = e.currentTarget.form?.elements.namedItem(
                        "founderPhotoUrl",
                      ) as HTMLInputElement | null;
                      if (input) input.value = url;
                      await save({ founderPhotoUrl: url });
                    } catch {
                      setError("Upload failed");
                    }
                    e.target.value = "";
                  }}
                />
              </label>
            ) : null}
            <Field label="Founder biography (RU)">
              <textarea name="founderBioRu" rows={2} className="field" defaultValue={clinic.founderBioRu || ""} disabled={locked} />
            </Field>
            <Field label="Founder biography (EN)">
              <textarea name="founderBioEn" rows={2} className="field" defaultValue={clinic.founderBioEn || ""} disabled={locked} />
            </Field>
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-bold">Achievements and advantages</h3>
                {!locked ? <button type="button" className="btn btn-ghost text-sm" onClick={() => setAchievements((items) => [...items, { titleRu: "", descriptionRu: "", year: null }])}>Add achievement</button> : null}
              </div>
              {achievements.map((item, index) => (
                <div key={item.id || index} className="grid gap-3 rounded-xl border border-line p-3 md:grid-cols-2">
                  <input className="field" value={item.titleRu} disabled={locked} placeholder="Name" onChange={(event) => setAchievements((items) => items.map((current, i) => i === index ? { ...current, titleRu: event.target.value } : current))} />
                  <input className="field" type="number" min={1800} max={2100} value={item.year ?? ""} disabled={locked} placeholder="Year (optional)" onChange={(event) => setAchievements((items) => items.map((current, i) => i === index ? { ...current, year: event.target.value ? Number(event.target.value) : null } : current))} />
                  <textarea className="field md:col-span-2" rows={2} value={item.descriptionRu || ""} disabled={locked} placeholder="Description" onChange={(event) => setAchievements((items) => items.map((current, i) => i === index ? { ...current, descriptionRu: event.target.value } : current))} />
                  {!locked ? <button type="button" className="justify-self-start text-sm font-bold text-danger" onClick={() => setAchievements((items) => items.filter((_, i) => i !== index))}>Remove</button> : null}
                </div>
              ))}
              {!achievements.length ? <p className="text-sm text-muted">No achievements added</p> : null}
            </div>
            <FormActions locked={locked} saving={saving} onContinue={markContinue} savedAt={draftSavedAt} />
          </form>
        ) : null}

        {section === "directions" ? (
          <div className="soft-card space-y-4 rounded-[1.5rem] bg-white p-6">
            <h2 className="text-xl font-extrabold">Specialties</h2>
            <div className="grid gap-2 md:grid-cols-2">
              {[...specialties, ...addedSpecialties.filter((added) => !specialties.some((item) => item.id === added.id))].map((item) => {
                const id = item.id || item.slug;
                return (
                  <label key={id} className="flex items-center gap-2 text-sm font-semibold">
                    <input
                      type="checkbox"
                      disabled={locked}
                      checked={specialtyIds.includes(id)}
                      onChange={(e) => {
                        setSpecialtyIds((prev) =>
                          e.target.checked ? [...prev, id] : prev.filter((x) => x !== id),
                        );
                      }}
                    />
                    {item.nameEn || item.nameRu}
                  </label>
                );
              })}
            </div>
            {!locked ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary" disabled={saving} onClick={() => save({ specialtyIds })}>
                  Save specialties
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={saving}
                  onClick={() => {
                    markContinue();
                    void save({ specialtyIds });
                  }}
                >
                  Save and continue
                  <ArrowIcon size={15} />
                </button>
                <span className="self-center text-sm font-semibold text-muted">Chosen: {specialtyIds.length}</span>
              </div>
            ) : null}
            {!locked ? (
              <form
                className="space-y-2 rounded-2xl border border-dashed border-line p-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (addingSpecialty) return;
                  const form = e.currentTarget;
                  const fd = new FormData(form);
                  const nameRu = String(fd.get("nameRu") || "").trim();
                  const nameEn = String(fd.get("nameEn") || "").trim();
                  setAddingSpecialty(true);
                  setError(null);
                  setMessage(null);
                  try {
                    const specialty = (await addClinicSpecialty(clinic.id, {
                      nameRu,
                      ...(nameEn ? { nameEn } : {}),
                    })) as Specialty;
                    setAddedSpecialties((prev) => [...prev.filter((item) => item.id !== specialty.id), specialty]);
                    setSpecialtyIds((prev) => (prev.includes(specialty.id) ? prev : [...prev, specialty.id]));
                    form.reset();
                    await refresh();
                    setMessage("Specialty added to the clinic");
                  } catch {
                    setError("Could not add the specialty. Check the name and try again.");
                  } finally {
                    setAddingSpecialty(false);
                  }
                }}
              >
                <div>
                  <p className="text-sm font-bold">Add your own specialty</p>
                  <p className="mt-1 text-xs text-muted">It appears in your clinic list right away.</p>
                </div>
                <input name="nameRu" required minLength={2} maxLength={120} className="field" placeholder="Name in Russian" />
                <input name="nameEn" minLength={2} maxLength={120} className="field" placeholder="Name in English (optional)" />
                <button className="btn btn-ghost text-sm" type="submit" disabled={addingSpecialty}>
                  {addingSpecialty ? "Adding…" : "Add specialty"}
                </button>
              </form>
            ) : null}
          </div>
        ) : null}

        {section === "leadership" ? (
          <form
            className="soft-card space-y-4 rounded-[1.5rem] bg-white p-6"
            onInput={(e) => queueDraftAutosave(e.currentTarget)}
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              await save({
                chiefDoctorName: String(fd.get("chiefDoctorName") || "") || null,
                chiefDoctorRoleRu: String(fd.get("chiefDoctorRoleRu") || "") || null,
                chiefDoctorRoleEn: String(fd.get("chiefDoctorRoleEn") || "") || null,
                chiefDoctorPhotoUrl: String(fd.get("chiefDoctorPhotoUrl") || "") || null,
                chiefDoctorBioRu: String(fd.get("chiefDoctorBioRu") || "") || null,
                chiefDoctorBioEn: String(fd.get("chiefDoctorBioEn") || "") || null,
                coordinatorName: String(fd.get("coordinatorName") || "") || null,
                coordinatorRoleRu: String(fd.get("coordinatorRoleRu") || "") || null,
                coordinatorRoleEn: String(fd.get("coordinatorRoleEn") || "") || null,
                leaders: leaders
                  .map((l) => ({
                    ...l,
                    name: l.name.trim(),
                  }))
                  .filter((l) => l.name),
              });
            }}
          >
            <h2 className="text-xl font-extrabold">Leadership</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Chief physician">
                <input name="chiefDoctorName" className="field" defaultValue={clinic.chiefDoctorName || ""} disabled={locked} />
              </Field>
              <Field label="Position (RU)">
                <input name="chiefDoctorRoleRu" className="field" defaultValue={clinic.chiefDoctorRoleRu || ""} disabled={locked} />
              </Field>
              <Field label="Position (EN)">
                <input name="chiefDoctorRoleEn" className="field" defaultValue={clinic.chiefDoctorRoleEn || ""} disabled={locked} />
              </Field>
              <Field label="Chief physician photo (link)" hint="Or upload a file with the button below">
                <input name="chiefDoctorPhotoUrl" className="field" defaultValue={clinic.chiefDoctorPhotoUrl || ""} disabled={locked} />
              </Field>
              <Field label="Coordinator">
                <input name="coordinatorName" className="field" defaultValue={clinic.coordinatorName || ""} disabled={locked} />
              </Field>
              <Field label="Coordinator role (RU)">
                <input name="coordinatorRoleRu" className="field" defaultValue={clinic.coordinatorRoleRu || ""} disabled={locked} />
              </Field>
              <Field label="Coordinator role (EN)">
                <input name="coordinatorRoleEn" className="field" defaultValue={clinic.coordinatorRoleEn || ""} disabled={locked} />
              </Field>
            </div>
            {!locked ? (
              <label className="btn btn-ghost w-fit cursor-pointer text-sm">
                Upload chief physician photo
                <input type="file" accept="image/*" className="hidden" onChange={async (event) => {
                  const input = event.currentTarget;
                  const file = input.files?.[0];
                  if (!file) return;
                  try {
                    const url = await onUpload(file);
                    const photoField = input.form?.elements.namedItem("chiefDoctorPhotoUrl") as HTMLInputElement | null;
                    if (photoField) photoField.value = url;
                    await save({ chiefDoctorPhotoUrl: url });
                  } catch {
                    setError("Could not upload the chief physician photo");
                  } finally {
                    input.value = "";
                  }
                }} />
              </label>
            ) : null}
            <Field label="About the chief physician (RU)">
              <textarea name="chiefDoctorBioRu" rows={2} className="field" defaultValue={clinic.chiefDoctorBioRu || ""} disabled={locked} />
            </Field>
            <Field label="About the chief physician (EN)">
              <textarea name="chiefDoctorBioEn" rows={2} className="field" defaultValue={clinic.chiefDoctorBioEn || ""} disabled={locked} />
            </Field>
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-extrabold">Other leaders</h3>
                {!locked ? (
                  <button
                    type="button"
                    className="btn btn-ghost text-sm"
                    onClick={() =>
                      setLeaders((prev) => [
                        ...prev,
                        { name: "", roleRu: "", roleEn: "", bioRu: "", photoUrl: null },
                      ])
                    }
                  >
                    + Add a leader
                  </button>
                ) : null}
              </div>
              {leaders.length === 0 ? (
                <p className="text-sm text-muted">No leaders added</p>
              ) : (
                leaders.map((leader, index) => (
                  <div key={leader.id || `leader-${index}`} className="grid gap-3 rounded-2xl border border-line p-4 md:grid-cols-2">
                    <Field label="Full name">
                      <input
                        className="field"
                        placeholder="e.g. Dilnoza Yusupova"
                        value={leader.name}
                        disabled={locked}
                        onChange={(e) =>
                          setLeaders((prev) =>
                            prev.map((item, i) => (i === index ? { ...item, name: e.target.value } : item)),
                          )
                        }
                      />
                    </Field>
                    <Field label="Position (RU)">
                      <input
                        className="field"
                        placeholder="e.g. медицинский директор"
                        value={leader.roleRu || ""}
                        disabled={locked}
                        onChange={(e) =>
                          setLeaders((prev) =>
                            prev.map((item, i) => (i === index ? { ...item, roleRu: e.target.value } : item)),
                          )
                        }
                      />
                    </Field>
                    <Field label="Position (EN)">
                      <input
                        className="field"
                        placeholder="For example, medical director"
                        value={leader.roleEn || ""}
                        disabled={locked}
                        onChange={(e) =>
                          setLeaders((prev) =>
                            prev.map((item, i) => (i === index ? { ...item, roleEn: e.target.value } : item)),
                          )
                        }
                      />
                    </Field>
                    <Field label="Photo (link)">
                      <input
                        className="field"
                        placeholder="https://… or the “Upload photo” button"
                        value={leader.photoUrl || ""}
                        disabled={locked}
                        onChange={(e) =>
                          setLeaders((prev) =>
                            prev.map((item, i) =>
                              i === index ? { ...item, photoUrl: e.target.value || null } : item,
                            ),
                          )
                        }
                      />
                    </Field>
                    <Field label="About the leader" wide>
                      <textarea
                        className="field"
                        rows={2}
                        placeholder="Experience, education, what they lead"
                        value={leader.bioRu || ""}
                        disabled={locked}
                        onChange={(e) =>
                          setLeaders((prev) =>
                            prev.map((item, i) => (i === index ? { ...item, bioRu: e.target.value } : item)),
                          )
                        }
                      />
                    </Field>
                    {!locked ? (
                      <div className="flex flex-wrap gap-2 md:col-span-2">
                        <label className="btn btn-ghost cursor-pointer text-sm">
                          Upload photo
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const url = await onUpload(file);
                              setLeaders((prev) =>
                                prev.map((item, i) => (i === index ? { ...item, photoUrl: url } : item)),
                              );
                              e.target.value = "";
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          className="text-sm font-bold text-danger"
                          onClick={() => setLeaders((prev) => prev.filter((_, i) => i !== index))}
                        >
                          Delete
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>
            <FormActions locked={locked} saving={saving} onContinue={markContinue} savedAt={draftSavedAt} />
          </form>
        ) : null}

        {section === "doctors" ? (
          <div className="space-y-4">
            <div className="soft-card rounded-[1.5rem] bg-white p-6">
              <h2 className="text-xl font-extrabold">Doctors</h2>
              <ul className="mt-4 space-y-3">
                {(clinic.doctors || []).map((d) => {
                  const branchNames = (clinic.branches || [])
                    .filter((b) => (d.branchIds || []).includes(b.id))
                    .map((b) => b.nameRu || b.nameEn);
                  return (
                    <li key={d.id} className="flex items-start justify-between gap-3 rounded-xl border border-line p-3">
                      <div className="flex gap-3">
                        {d.photoUrl ? (
                          <img src={d.photoUrl} alt="" className="h-12 w-12 rounded-xl object-cover" />
                        ) : (
                          <div className="grid h-12 w-12 place-items-center rounded-xl bg-sand text-sm font-extrabold text-muted">
                            {(d.nameRu || d.nameEn).slice(0, 1)}
                          </div>
                        )}
                        <div>
                          <p className="font-bold">{d.nameRu || d.nameEn}</p>
                          <p className="text-sm text-muted">{d.roleRu || d.roleEn}</p>
                          {d.category ? (
                            <p className="mt-1 text-xs font-semibold text-primary">
                              Category: {DOCTOR_CATEGORIES.find((c) => c.value === d.category)?.label || d.category}
                            </p>
                          ) : null}
                          {branchNames.length ? (
                            <p className="mt-1 text-xs text-muted">Branches: {branchNames.join(", ")}</p>
                          ) : (
                            <p className="mt-1 text-xs text-muted">No branches assigned</p>
                          )}
                        </div>
                      </div>
                      {!locked ? (
                        <button
                          type="button"
                          className="text-sm font-bold text-danger"
                          onClick={async () => {
                            await deleteClinicDoctor(clinic.id, d.id);
                            await refresh();
                          }}
                        >
                          Delete
                        </button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
            {!locked ? (
              <form
                className="soft-card space-y-3 rounded-[1.5rem] bg-white p-6"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const fd = new FormData(form);
                  const branchIds = fd.getAll("branchIds").map(String);
                  let photoUrl: string | null = String(fd.get("photoUrl") || "") || null;
                  const photoFile = (form.elements.namedItem("photoFile") as HTMLInputElement)?.files?.[0];
                  if (photoFile) {
                    photoUrl = await onUpload(photoFile);
                  }
                  await addClinicDoctor(clinic.id, {
                    nameRu: String(fd.get("nameRu")),
                    nameEn: String(fd.get("nameEn")),
                    roleRu: String(fd.get("roleRu") || ""),
                    roleEn: String(fd.get("roleEn") || ""),
                    category: String(fd.get("category") || "") || undefined,
                    certsRu: String(fd.get("certsRu") || "") || undefined,
                    certsEn: String(fd.get("certsEn") || "") || undefined,
                    continuingEducationRu: String(fd.get("continuingEducationRu") || "") || undefined,
                    internationalExperienceRu: String(fd.get("internationalExperienceRu") || "") || undefined,
                    researchActivityRu: String(fd.get("researchActivityRu") || "") || undefined,
                    awardsRu: String(fd.get("awardsRu") || "") || undefined,
                    achievementsRu: String(fd.get("achievementsRu") || "") || undefined,
                    photoUrl,
                    bioRu: String(fd.get("bioRu") || "") || undefined,
                    experienceYears: fd.get("experienceYears")
                      ? Number(fd.get("experienceYears"))
                      : null,
                    specialtyIds: [String(fd.get("doctorSpecialtyId") || "")].filter(Boolean),
                    branchIds,
                  });
                  form.reset();
                  await refresh();
                  setMessage("Doctor added");
                }}
              >
                <div>
                  <h3 className="font-extrabold">Add a doctor</h3>
                  <p className="mt-1 text-sm text-muted">Fields with an asterisk are required; the rest can be added later.</p>
                </div>
                <FormGroup title="Who">
                  <Field label="Full name (RU) *">
                    <input name="nameRu" required placeholder="e.g. Алишер Рахимов" className="field" />
                  </Field>
                  <Field label="Full name (EN) *">
                    <input name="nameEn" required placeholder="For example, Alisher Rakhimov" className="field" />
                  </Field>
                  <Field label="Position (RU)">
                    <input name="roleRu" placeholder="e.g. кардиолог" className="field" />
                  </Field>
                  <Field label="Position (EN)">
                    <input name="roleEn" placeholder="For example, cardiologist" className="field" />
                  </Field>
                  <Field label="Experience, years">
                    <input name="experienceYears" type="number" min={0} placeholder="10" className="field" />
                  </Field>
                  <Field label="Medical category">
                    <select name="category" className="field" defaultValue="">
                      {DOCTOR_CATEGORIES.map((c) => (
                        <option key={c.value || "none"} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Specialty" hint="From the clinic specialties">
                    <select name="doctorSpecialtyId" className="field" defaultValue={specialtyIds[0] || ""}>
                      <option value="">Not chosen</option>
                      {specialties.filter((item) => specialtyIds.includes(item.id)).map((item) => (
                        <option key={item.id} value={item.id}>{item.nameEn || item.nameRu}</option>
                      ))}
                    </select>
                  </Field>
                </FormGroup>
                <FormGroup title="Photo">
                  <Field label="Upload a file" hint="A portrait, square works best">
                    <input name="photoFile" type="file" accept="image/*" className="field" />
                  </Field>
                  <Field label="Or a photo link">
                    <input name="photoUrl" className="field" placeholder="https://…" />
                  </Field>
                </FormGroup>
                <FormGroup title="About the doctor">
                  <Field label="Short bio" wide>
                    <textarea name="bioRu" rows={2} className="field" placeholder="What they do and which cases they handle" />
                  </Field>
                  <Field label="Certificates and qualifications (RU)">
                    <textarea name="certsRu" rows={2} className="field" />
                  </Field>
                  <Field label="Certificates (EN)">
                    <textarea name="certsEn" rows={2} className="field" />
                  </Field>
                  <Field label="Further training">
                    <textarea name="continuingEducationRu" rows={2} className="field" />
                  </Field>
                  <Field label="International experience">
                    <textarea name="internationalExperienceRu" rows={2} className="field" />
                  </Field>
                  <Field label="Research">
                    <textarea name="researchActivityRu" rows={2} className="field" />
                  </Field>
                  <Field label="Awards">
                    <textarea name="awardsRu" rows={2} className="field" />
                  </Field>
                  <Field label="Achievements" wide>
                    <textarea name="achievementsRu" rows={2} className="field" />
                  </Field>
                </FormGroup>
                {(clinic.branches || []).length ? (
                  <fieldset>
                    <legend className="text-sm font-bold">Branches where they see patients</legend>
                    <div className="mt-2 grid gap-2 md:grid-cols-2">
                      {(clinic.branches || []).map((b) => (
                        <label key={b.id} className="flex items-center gap-2 text-sm font-semibold">
                          <input type="checkbox" name="branchIds" value={b.id} />
                          {b.nameRu || b.nameEn}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ) : (
                  <p className="text-sm text-muted">Add a branch first, then you can assign the doctor to it.</p>
                )}
                <button className="btn btn-primary text-sm" type="submit">
                  Add doctor
                </button>
              </form>
            ) : null}
          </div>
        ) : null}

        {section === "equipment" ? (
          <div className="space-y-4">
            <div className="soft-card space-y-4 rounded-[1.5rem] bg-white p-6">
              <h2 className="text-xl font-extrabold">Equipment and certificates</h2>
              <div>
                <h3 className="font-bold">Equipment</h3>
                <ul className="mt-2 space-y-2">
                  {(clinic.equipment || []).map((item) => (
                    <li key={item.id} className="flex justify-between gap-3 text-sm">
                      <span className="flex items-center gap-2">
                        {item.photoUrl ? (
                          <img src={item.photoUrl} alt="" className="h-8 w-8 rounded-lg object-cover" />
                        ) : null}
                        {item.nameRu || item.nameEn}
                        {item.manufacturer ? ` · ${item.manufacturer}` : ""}
                      </span>
                      {!locked ? (
                        <button
                          type="button"
                          className="font-bold text-danger"
                          onClick={async () => {
                            await deleteClinicEquipment(clinic.id, item.id);
                            await refresh();
                          }}
                        >
                          Delete
                        </button>
                      ) : null}
                    </li>
                  ))}
                  {!clinic.equipment?.length ? (
                    <li className="text-sm text-muted">No equipment added</li>
                  ) : null}
                </ul>
              </div>
              <div>
                <h3 className="font-bold">Technologies and methods</h3>
                <ul className="mt-2 space-y-2">
                  {(clinic.technologies || []).map((item) => (
                    <li key={item.id || item.nameRu} className="flex justify-between gap-3 text-sm">
                      <span>{item.nameRu || item.nameEn}</span>
                      {!locked ? (
                        <button
                          type="button"
                          className="font-bold text-danger"
                          onClick={async () => {
                            const next = (clinic.technologies || []).filter(
                              (t) => (t.id || t.nameRu) !== (item.id || item.nameRu),
                            );
                            await save({ technologies: next });
                          }}
                        >
                          Delete
                        </button>
                      ) : null}
                    </li>
                  ))}
                  {!clinic.technologies?.length ? (
                    <li className="text-sm text-muted">No technologies added</li>
                  ) : null}
                </ul>
              </div>
              <div>
                <h3 className="font-bold">Certificates</h3>
                <ul className="mt-2 space-y-2">
                  {(clinic.certificates || []).map((item) => (
                    <li key={item.id} className="flex justify-between gap-3 text-sm">
                      <span className="flex items-center gap-2">
                        {item.imageUrl ? (
                          <img src={item.imageUrl} alt="" className="h-8 w-8 rounded-lg object-cover" />
                        ) : null}
                        {item.nameRu || item.nameEn}
                        {item.year ? ` (${item.year})` : ""}
                        {item.validUntil ? ` · valid until ${item.validUntil}` : ""}
                        {item.fileUrl ? (
                          <>
                            {" "}
                            <a href={item.fileUrl} className="font-bold text-primary" target="_blank" rel="noreferrer">
                              file
                            </a>
                          </>
                        ) : null}
                      </span>
                      {!locked ? (
                        <button
                          type="button"
                          className="font-bold text-danger"
                          onClick={async () => {
                            await deleteClinicCertificate(clinic.id, item.id);
                            await refresh();
                          }}
                        >
                          Delete
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            {!locked ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <form
                  className="soft-card space-y-3 rounded-[1.5rem] bg-white p-5"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const fd = new FormData(form);
                    let photoUrl: string | null = String(fd.get("photoUrl") || "") || null;
                    const photoFile = (form.elements.namedItem("photoFile") as HTMLInputElement)?.files?.[0];
                    if (photoFile) photoUrl = await onUpload(photoFile);
                    await addClinicEquipment(clinic.id, {
                      nameRu: String(fd.get("nameRu")),
                      nameEn: String(fd.get("nameEn")),
                      manufacturer: String(fd.get("manufacturer") || ""),
                      descriptionRu: String(fd.get("descriptionRu") || ""),
                      photoUrl,
                    });
                    form.reset();
                    await refresh();
                  }}
                >
                  <div>
                    <h3 className="font-extrabold">Add equipment</h3>
                    <p className="mt-1 text-xs text-muted">Machines for diagnosis and treatment: MRI, CT, ultrasound and so on.</p>
                  </div>
                  <Field label="Name (RU) *">
                    <input name="nameRu" required className="field" placeholder="e.g. МРТ 3 Тесла" />
                  </Field>
                  <Field label="Name (EN) *">
                    <input name="nameEn" required className="field" placeholder="For example, 3T MRI" />
                  </Field>
                  <Field label="Manufacturer">
                    <input name="manufacturer" className="field" placeholder="Siemens, GE, Philips…" />
                  </Field>
                  <Field label="Description">
                    <input name="descriptionRu" className="field" placeholder="What it is used for" />
                  </Field>
                  <Field label="Equipment photo">
                    <input name="photoFile" type="file" accept="image/*" className="field" />
                  </Field>
                  <Field label="Or a photo link">
                    <input name="photoUrl" className="field" placeholder="https://…" />
                  </Field>
                  <button className="btn btn-primary text-sm" type="submit">
                    Add equipment
                  </button>
                </form>
                <form
                  className="soft-card space-y-3 rounded-[1.5rem] bg-white p-5"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    const nameRu = String(fd.get("nameRu") || "").trim();
                    if (!nameRu) return;
                    const next = [
                      ...(clinic.technologies || []),
                      {
                        nameRu,
                        nameEn: String(fd.get("nameEn") || "") || nameRu,
                        descriptionRu: String(fd.get("descriptionRu") || ""),
                        descriptionEn: String(fd.get("descriptionEn") || ""),
                      },
                    ];
                    await save({ technologies: next });
                    e.currentTarget.reset();
                  }}
                >
                  <div>
                    <h3 className="font-extrabold">Add a technology</h3>
                    <p className="mt-1 text-xs text-muted">Treatment methods and approaches the clinic is proud of.</p>
                  </div>
                  <Field label="Name (RU) *">
                    <input name="nameRu" required className="field" placeholder="e.g. лапароскопия" />
                  </Field>
                  <Field label="Name (EN)" hint="If empty, the Russian name is used">
                    <input name="nameEn" className="field" placeholder="For example, laparoscopy" />
                  </Field>
                  <Field label="Description">
                    <input name="descriptionRu" className="field" placeholder="In short, how it helps the patient" />
                  </Field>
                  <button className="btn btn-primary text-sm" type="submit">
                    Add technology
                  </button>
                </form>
                <form
                  className="soft-card space-y-3 rounded-[1.5rem] bg-white p-5"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const fd = new FormData(form);
                    let fileUrl: string | null = null;
                    let imageUrl: string | null = null;
                    const file = (form.elements.namedItem("file") as HTMLInputElement)?.files?.[0];
                    const logo = (form.elements.namedItem("logo") as HTMLInputElement)?.files?.[0];
                    if (file) fileUrl = await onUpload(file);
                    if (logo) imageUrl = await onUpload(logo);
                    await addClinicCertificate(clinic.id, {
                      nameRu: String(fd.get("nameRu")),
                      nameEn: String(fd.get("nameEn")),
                      issuerRu: String(fd.get("issuerRu") || ""),
                      year: fd.get("year") ? Number(fd.get("year")) : null,
                      receivedAt: String(fd.get("receivedAt") || "") || null,
                      validUntil: String(fd.get("validUntil") || "") || null,
                      fileUrl,
                      imageUrl,
                    });
                    form.reset();
                    await refresh();
                  }}
                >
                  <div>
                    <h3 className="font-extrabold">Add a certificate</h3>
                    <p className="mt-1 text-xs text-muted">Licences, accreditations and quality marks.</p>
                  </div>
                  <Field label="Name (RU) *">
                    <input name="nameRu" required className="field" placeholder="e.g. аккредитация JCI" />
                  </Field>
                  <Field label="Name (EN) *">
                    <input name="nameEn" required className="field" placeholder="For example, JCI accreditation" />
                  </Field>
                  <Field label="Issued by">
                    <input name="issuerRu" className="field" placeholder="Organisation" />
                  </Field>
                  <Field label="Date issued">
                    <input name="receivedAt" type="date" className="field" />
                  </Field>
                  <Field label="Valid until">
                    <input name="validUntil" type="date" className="field" />
                  </Field>
                  <Field label="Logo or mark" hint="An image shown next to the name">
                    <input name="logo" type="file" accept="image/*" className="field" />
                  </Field>
                  <Field label="Document scan" hint="PDF or photo that patients can open">
                    <input name="file" type="file" accept="image/*,application/pdf" className="field" />
                  </Field>
                  <button className="btn btn-primary text-sm" type="submit">
                    Add certificate
                  </button>
                </form>
              </div>
            ) : null}
          </div>
        ) : null}

        {section === "contacts" ? (
          <form
            className="soft-card space-y-4 rounded-[1.5rem] bg-white p-6"
            onInput={(e) => queueDraftAutosave(e.currentTarget)}
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              await save({
                addressRu: clinicAddressRu,
                addressEn: String(fd.get("addressEn")),
                lat: clinicCoords.lat,
                lng: clinicCoords.lng,
                phone: String(fd.get("phone")),
                email: String(fd.get("email")),
                website: String(fd.get("website") || "") || null,
                whatsapp: String(fd.get("whatsapp") || "") || null,
                telegram: String(fd.get("telegram") || "") || null,
                instagram: String(fd.get("instagram") || "") || null,
                youtube: String(fd.get("youtube") || "") || null,
                socials: socials.filter((item) => item.label.trim() && item.url.trim()),
                responseHours: Number(fd.get("responseHours") || 24),
                languages,
              });
            }}
          >
            <h2 className="text-xl font-extrabold">Contacts</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Address (RU)">
                <div className="space-y-1.5">
                  <input
                    name="addressRu"
                    required
                    className="field"
                    value={clinicAddressRu}
                    disabled={locked}
                    onChange={(event) => setClinicAddressRu(event.target.value)}
                  />
                  <AddressMapSearchButton
                    address={clinicAddressRu.trim() ? `${clinicAddressRu}, ${displayCity(clinic.city)}` : clinicAddressRu}
                    disabled={locked}
                    onFound={({ lat, lng }) => setClinicCoords({ lat, lng })}
                  />
                </div>
              </Field>
              <Field label="Address (EN)">
                <input name="addressEn" required className="field" defaultValue={clinic.addressEn} disabled={locked} />
              </Field>
              <div className="space-y-2 md:col-span-2">
                <p className="text-sm font-bold">Clinic location on the map <span className="font-medium text-muted">(optional)</span></p>
                <p className="text-sm text-muted">Click the map or drag the pin. Changes are saved with the “Save” button.</p>
                <BranchMap
                  mode={locked ? "view" : "pick"}
                  lat={clinicCoords.lat}
                  lng={clinicCoords.lng}
                  onPick={({ lat, lng }) => setClinicCoords({ lat, lng })}
                />
                <p className="text-xs text-muted">
                  {clinicCoords.lat != null && clinicCoords.lng != null
                    ? `Chosen: ${clinicCoords.lat.toFixed(6)}, ${clinicCoords.lng.toFixed(6)}`
                    : "No location chosen yet"}
                </p>
              </div>
              <Field label="Phone">
                <input name="phone" required className="field" defaultValue={clinic.phone} disabled={locked} />
              </Field>
              <Field label="Email">
                <input name="email" type="email" required className="field" defaultValue={clinic.email} disabled={locked} />
              </Field>
              <Field label="Website">
                <input name="website" className="field" defaultValue={clinic.website || ""} disabled={locked} />
              </Field>
              <Field label="WhatsApp">
                <input name="whatsapp" className="field" defaultValue={clinic.whatsapp || ""} disabled={locked} />
              </Field>
              <Field label="Telegram">
                <input name="telegram" className="field" defaultValue={clinic.telegram || ""} disabled={locked} />
              </Field>
              <Field label="Instagram">
                <input name="instagram" className="field" defaultValue={clinic.instagram || ""} disabled={locked} />
              </Field>
              <Field label="YouTube">
                <input name="youtube" className="field" defaultValue={clinic.youtube || ""} disabled={locked} />
              </Field>
              <div className="space-y-2 md:col-span-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-bold">Other social networks</span>
                  {!locked ? <button type="button" className="btn btn-ghost text-sm" onClick={() => setSocials((items) => [...items, { label: "", url: "" }])}>Add</button> : null}
                </div>
                {socials.map((item, index) => (
                  <div key={index} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]">
                    <input className="field" value={item.label} disabled={locked} aria-label="Social network name" placeholder="Name" onChange={(event) => setSocials((items) => items.map((current, i) => i === index ? { ...current, label: event.target.value } : current))} />
                    <input className="field" value={item.url} disabled={locked} aria-label="Social network link" placeholder="Link" onChange={(event) => setSocials((items) => items.map((current, i) => i === index ? { ...current, url: event.target.value } : current))} />
                    {!locked ? <button type="button" className="text-sm font-bold text-danger" aria-label="Remove social network" onClick={() => setSocials((items) => items.filter((_, i) => i !== index))}>Remove</button> : null}
                  </div>
                ))}
              </div>
              <Field label="Reply time (h)">
                <input
                  name="responseHours"
                  type="number"
                  min={1}
                  max={168}
                  className="field"
                  defaultValue={clinic.responseHours}
                  disabled={locked}
                />
              </Field>
            </div>
            <fieldset disabled={locked}>
              <legend className="text-sm font-bold">Languages</legend>
              <div className="mt-2 flex flex-wrap gap-3">
                {LANGS.map((code) => (
                  <label key={code} className="flex items-center gap-2 text-sm font-semibold">
                    <input
                      type="checkbox"
                      checked={languages.includes(code)}
                      onChange={(e) =>
                        setLanguages((prev) =>
                          e.target.checked ? [...prev, code] : prev.filter((x) => x !== code),
                        )
                      }
                    />
                    {code}
                  </label>
                ))}
              </div>
            </fieldset>
            <FormActions locked={locked} saving={saving} onContinue={markContinue} savedAt={draftSavedAt} />
          </form>
        ) : null}

        {section === "photos" ? (
          <div className="space-y-4">
            <div className="soft-card rounded-[1.5rem] bg-white p-6">
              <h2 className="text-xl font-extrabold">Photos</h2>
              <p className="mt-1 text-sm text-muted">
                The first photo is the cover of the public page. Reorder with the arrows or make
                any photo the cover.
              </p>
              {(clinic.photos || []).length ? (
              <div className="ws-photos mt-5">
                {(clinic.photos || []).map((photo, index) => (
                  <div key={photo.id} className="ws-photo">
                    <div className="ws-photo-img">
                      <img src={photo.url} alt={photo.altRu || ""} loading="lazy" />
                      {index === 0 ? <b>Cover</b> : null}
                    </div>
                    <div className="ws-photo-meta">
                      <span className="truncate">{photoCategoryLabel(photo.category)}</span>
                      <span className="text-xs font-semibold text-muted">#{index + 1}</span>
                    </div>
                    {!locked ? (
                      <div className="ws-photo-tools">
                        <button
                          type="button"
                          className="ws-mini"
                          disabled={index === 0}
                          title="Move up"
                          aria-label="Move up"
                          onClick={async () => {
                            const ids = (clinic.photos || []).map((p) => p.id);
                            const next = [...ids];
                            [next[index - 1], next[index]] = [next[index], next[index - 1]];
                            await reorderClinicPhotos(clinic.id, next);
                            await refresh();
                          }}
                        >
                          <WsIcon name="up" size={15} />
                        </button>
                        <button
                          type="button"
                          className="ws-mini"
                          disabled={index >= (clinic.photos?.length || 0) - 1}
                          title="Move down"
                          aria-label="Move down"
                          onClick={async () => {
                            const ids = (clinic.photos || []).map((p) => p.id);
                            const next = [...ids];
                            [next[index], next[index + 1]] = [next[index + 1], next[index]];
                            await reorderClinicPhotos(clinic.id, next);
                            await refresh();
                          }}
                        >
                          <WsIcon name="down" size={15} />
                        </button>
                        {index !== 0 ? (
                          <button
                            type="button"
                            className="ws-mini"
                            title="Make cover"
                            aria-label="Make cover"
                            onClick={async () => {
                              await setClinicMainPhoto(clinic.id, photo.id);
                              await refresh();
                              setMessage("Cover updated");
                            }}
                          >
                            <WsIcon name="star" size={15} />
                          </button>
                        ) : null}
                        <label className="ws-mini" title="Replace file" aria-label="Replace file">
                          <WsIcon name="swap" size={15} />
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const url = await onUpload(file);
                              await replaceClinicPhoto(clinic.id, photo.id, { url });
                              await refresh();
                              setMessage("Photo replaced");
                              e.target.value = "";
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          className="ws-mini is-danger ml-auto"
                          title="Delete photo"
                          aria-label="Delete photo"
                          onClick={async () => {
                            if (!window.confirm("Delete this photo?")) return;
                            await deleteClinicPhoto(clinic.id, photo.id);
                            await refresh();
                          }}
                        >
                          <WsIcon name="trash" size={15} />
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
              ) : (
                <p className="mt-4 rounded-2xl bg-paper px-4 py-3 text-sm text-muted">No photos yet. Add the facade, the lobby and the rooms: clinics with photos are chosen more often.</p>
              )}
            </div>
            {!locked ? (
              <form
                className="soft-card space-y-3 rounded-[1.5rem] bg-white p-6"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  const file = (e.currentTarget.elements.namedItem("file") as HTMLInputElement)
                    ?.files?.[0];
                  if (!file) return;
                  const url = await onUpload(file);
                  await addClinicPhoto(clinic.id, {
                    url,
                    category: String(fd.get("category") || "other"),
                    altRu: String(fd.get("altRu") || ""),
                  });
                  e.currentTarget.reset();
                  await refresh();
                  setMessage("Photo added");
                }}
              >
                <div>
                  <h3 className="font-extrabold">Add a photo</h3>
                  <p className="mt-1 text-sm text-muted">
                    Choose what the photo shows, add a caption and the file. A new photo goes to the end of the list; the star button makes it the cover.
                  </p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="What is in the photo">
                    <select name="category" className="field" defaultValue="other">
                      {PHOTO_CATS.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Caption" hint="Optional">
                    <input name="altRu" className="field" placeholder="e.g. вход в клинику" />
                  </Field>
                </div>
                <Field label="File" hint="JPG, PNG or WEBP. A landscape photo at least 1200 px wide works best.">
                  <input name="file" type="file" accept="image/*" required className="field" />
                </Field>
                <button className="btn btn-primary text-sm" type="submit">
                  Upload photo
                </button>
              </form>
            ) : null}
          </div>
        ) : null}

        {section === "extra" ? (
          <form
            className="soft-card space-y-4 rounded-[1.5rem] bg-white p-6"
            onInput={(e) => queueDraftAutosave(e.currentTarget)}
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              await save({
                whyChooseRu: String(fd.get("whyChooseRu") || "") || null,
                whyChooseEn: String(fd.get("whyChooseEn") || "") || null,
                popularServicesRu: String(fd.get("popularServicesRu") || "") || null,
                popularServicesEn: String(fd.get("popularServicesEn") || "") || null,
                developmentPlansRu: String(fd.get("developmentPlansRu") || "") || null,
                developmentPlansEn: String(fd.get("developmentPlansEn") || "") || null,
                medicalTourism: fd.get("medicalTourism") === "on",
                medicalTourismRu: String(fd.get("medicalTourismRu") || "") || null,
                medicalTourismEn: String(fd.get("medicalTourismEn") || "") || null,
              });
            }}
          >
            <h2 className="text-xl font-extrabold">Extra</h2>
            <Field label="Why patients choose it (RU)">
              <textarea name="whyChooseRu" rows={3} className="field" defaultValue={clinic.whyChooseRu || ""} disabled={locked} />
            </Field>
            <Field label="Why patients choose it (EN)">
              <textarea name="whyChooseEn" rows={3} className="field" defaultValue={clinic.whyChooseEn || ""} disabled={locked} />
            </Field>
            <Field label="Popular services (RU)">
              <textarea name="popularServicesRu" rows={2} className="field" defaultValue={clinic.popularServicesRu || ""} disabled={locked} />
            </Field>
            <Field label="Popular services (EN)">
              <textarea name="popularServicesEn" rows={2} className="field" defaultValue={clinic.popularServicesEn || ""} disabled={locked} />
            </Field>
            <Field label="Development plans (RU)">
              <textarea name="developmentPlansRu" rows={2} className="field" defaultValue={clinic.developmentPlansRu || ""} disabled={locked} />
            </Field>
            <Field label="Development plans (EN)">
              <textarea name="developmentPlansEn" rows={2} className="field" defaultValue={clinic.developmentPlansEn || ""} disabled={locked} />
            </Field>
            <label className="flex items-center gap-2 text-sm font-bold">
              <input
                type="checkbox"
                name="medicalTourism"
                defaultChecked={clinic.medicalTourism}
                disabled={locked}
              />
              Medical tourism
            </label>
            <Field label="Medical tourism description (RU)">
              <textarea name="medicalTourismRu" rows={2} className="field" defaultValue={clinic.medicalTourismRu || ""} disabled={locked} />
            </Field>
            <Field label="Medical tourism description (EN)">
              <textarea name="medicalTourismEn" rows={2} className="field" defaultValue={clinic.medicalTourismEn || ""} disabled={locked} />
            </Field>
            <FormActions locked={locked} saving={saving} onContinue={markContinue} savedAt={draftSavedAt} />
          </form>
        ) : null}

        {section === "preview" ? <ClinicPreview clinic={clinic} /> : null}

        {section === "branches" ? (
          <div className="soft-card space-y-4 rounded-[1.5rem] bg-white p-6">
            <h2 className="text-xl font-extrabold">Branches</h2>
            <p className="text-sm text-muted">
              Review needs at least one branch with an address and a phone.
            </p>
            {(clinic.branches || []).length === 0 ? (
              <p className="rounded-xl bg-warning-soft px-3 py-2 text-sm">No branches added yet.</p>
            ) : (
              <ul className="space-y-2">
                {clinic.branches!.map((b) => (
                  <li
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-extrabold">{b.nameRu || b.nameEn}</p>
                      <p className="text-muted">
                        {b.city}
                        {b.phone ? ` · ${b.phone}` : ""}
                        {b.addressRu ? ` · ${b.addressRu}` : ""}
                      </p>
                    </div>
                    <a
                      href={`/cabinet/clinics/${clinic.id}/branches/${b.id}`}
                      className="font-bold text-primary"
                    >
                      Edit
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <a
              href={`/cabinet/clinics/${clinic.id}/branches`}
              className="btn btn-primary inline-flex text-sm"
            >
              Manage branches
            </a>
          </div>
        ) : null}

        {section === "moderation" ? (
          <div className="soft-card space-y-4 rounded-[1.5rem] bg-white p-6">
            <h2 className="text-xl font-extrabold">Before review</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
              <li>Check the name, logo and description</li>
              <li>Choose the specialties</li>
              <li>Add at least one branch with an address and a phone</li>
              <li>Open “Preview” and compare it with the public page</li>
              <li>The “Send for review” button is at the top of the clinic page</li>
            </ul>
            {clinic.moderatorNote ? (
              <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
                Moderator comment: {clinic.moderatorNote}
              </p>
            ) : null}
            <p className="text-sm font-semibold text-muted">Current status: {STATUS_LABELS[clinic.status] || clinic.status}</p>
          </div>
        ) : null}

        {!FORM_SECTIONS.has(section) ? (
          <div className="wz-pager">
            {prevStep ? (
              <button type="button" className="ws-pill" onClick={() => pickSection(prevStep.id)}>
                <span className="inline-flex -scale-x-100"><ArrowIcon size={15} /></span>
                {prevStep.label}
              </button>
            ) : <span />}
            {nextStep ? (
              <button type="button" className="ws-pill is-ink" onClick={() => pickSection(nextStep.id)}>
                Next: {nextStep.label}
                <ArrowIcon size={15} />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      </div>
    </div>
  );
}

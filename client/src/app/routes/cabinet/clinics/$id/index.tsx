import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import axios from "axios";
import { ArrowSquareOut, CheckCircle, Info, PaperPlaneTilt, WarningCircle } from "@phosphor-icons/react";
import { cabinetMe, fetchCabinetClinic, submitCabinetClinic, type WizardSectionId } from "@/shared/api/cabinet";
import { fetchSpecialties } from "@/shared/api/client";
import { clinicName, useLang, type Text } from "@/shared/i18n/lang";
import { ClinicLogo } from "@/shared/ui/ClinicLogo";
import { ClinicWizard } from "@/widgets/clinic-form/ClinicWizard";
import { WsLoading } from "@/widgets/workspace/Workspace";
import { useEditGate } from "@/widgets/cabinet/useEditGate";

export const Route = createFileRoute("/cabinet/clinics/$id/")({
  component: EditClinicPage,
});

const STATUS_TEXT: Record<string, Text> = {
  published: { uz: "Saytda", ru: "На сайте", en: "On the site" },
  moderation: { uz: "Tekshiruvda", ru: "На проверке", en: "In review" },
  approved: { uz: "Tasdiqlangan", ru: "Одобрена", en: "Approved" },
  draft: { uz: "Qoralama", ru: "Черновик", en: "Draft" },
  needs_changes: { uz: "Tuzatish kerak", ru: "Нужны правки", en: "Needs changes" },
};

/** The clinic's profile: its card on top (status and the one next step), a plain note on what that status means,
 *  and the editor below. A clinic on the site is shown read-only until the clinic chooses to change it, because a
 *  saved change takes the page off the site until a moderator approves it again. */
function EditClinicPage() {
  const { t, lang } = useLang();
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [message, setMessage] = useState<string | null>(null);
  const [issues, setIssues] = useState<{ field: string; message: string }[]>([]);
  const [jumpSection, setJumpSection] = useState<WizardSectionId | undefined>();

  const auth = useQuery({ queryKey: ["cabinet-me"], queryFn: cabinetMe, retry: false });
  const clinic = useQuery({ queryKey: ["cabinet-clinic", id], queryFn: () => fetchCabinetClinic(id), enabled: auth.data === true });
  const specialties = useQuery({ queryKey: ["specialties"], queryFn: fetchSpecialties, enabled: auth.data === true });
  const gate = useEditGate(clinic.data);

  useEffect(() => {
    if (auth.isError || auth.data === false) void navigate({ to: "/cabinet/login", search: { redirect: window.location.pathname } });
  }, [auth.data, auth.isError, navigate]);

  if (!auth.data || clinic.isLoading) return <WsLoading label={t({ uz: "Yuklanmoqda…", ru: "Загружаем…", en: "Loading…" })} />;
  if (!clinic.data) {
    return (
      <div className="cab-empty">
        <h2>{t({ uz: "Klinika topilmadi", ru: "Клиника не найдена", en: "Clinic not found" })}</h2>
      </div>
    );
  }

  const c = clinic.data;
  const status = c.status;
  const published = status === "published";
  const locked = gate.locked;
  const canSubmit = status === "draft" || status === "needs_changes";
  const name = clinicName(c, lang);

  function sectionForField(field: string): WizardSectionId {
    if (field === "specialties") return "directions";
    if (field === "phone" || field === "email" || field === "address") return "contacts";
    if (field === "description") return "about";
    return "basic";
  }

  async function submit() {
    setMessage(null);
    setIssues([]);
    try {
      if (!window.confirm(t({ uz: "Profil moderatorga tekshiruvga yuboriladi. Davom etamizmi?", ru: "Профиль уйдёт модератору на проверку. Продолжить?", en: "The profile goes to a moderator for review. Continue?" }))) return;
      await submitCabinetClinic(id);
      await qc.invalidateQueries({ queryKey: ["cabinet-clinic", id] });
      await qc.invalidateQueries({ queryKey: ["cabinet-clinics"] });
      setMessage(t({ uz: "Yuborildi! Qaror kabinetga va Telegram'ga keladi.", ru: "Отправлено! Решение придёт в кабинет и в Telegram.", en: "Sent! The decision arrives in the cabinet and on Telegram." }));
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data?.issues) setIssues(err.response.data.issues as { field: string; message: string }[]);
      else setMessage(t({ uz: "Yuborib boʻlmadi. Qayta urinib koʻring.", ru: "Не удалось отправить. Попробуйте ещё раз.", en: "Could not send. Please try again." }));
    }
  }

  return (
    <div className="ce-page">
      <section className="ce-hero">
        <ClinicLogo src={c.logoUrl} name={name} className="ce-hero-logo" />
        <div className="min-w-0">
          <p className="ce-hero-kicker">{t({ uz: "Klinika profili", ru: "Профиль клиники", en: "Clinic profile" })}</p>
          <h1>{name}</h1>
          <p className="ce-hero-meta">
            <span className={`cab-state is-${status === "published" ? "contacted" : status === "needs_changes" ? "closed" : "new"}`}>{STATUS_TEXT[status] ? t(STATUS_TEXT[status]) : status}</span>
            <span>
              {t({ uz: "Filiallar", ru: "Филиалы", en: "Branches" })}: {c.branchCount ?? 0}
            </span>
            <span>
              {t({ uz: "Shifokorlar", ru: "Врачи", en: "Doctors" })}: {c.doctorCount ?? 0}
            </span>
          </p>
        </div>
        <div className="ce-hero-actions">
          {published ? (
            <Link to="/clinics/$slug" params={{ slug: c.slug }} target="_blank" className="cab-btn">
              <ArrowSquareOut size={18} />
              {t({ uz: "Saytda koʻrish", ru: "Открыть на сайте", en: "View on the site" })}
            </Link>
          ) : null}
          {canSubmit ? (
            <button type="button" className="cab-btn is-ink is-big" onClick={() => void submit()}>
              <PaperPlaneTilt size={18} weight="fill" />
              {t({ uz: "Tekshiruvga yuborish", ru: "Отправить на проверку", en: "Send for review" })}
            </button>
          ) : null}
        </div>
      </section>

      {gate.notice}
      {status === "draft" && !c.moderatorNote ? (
        <div className="ce-notice is-info">
          <Info size={22} weight="fill" />
          <div>
            <strong>{t({ uz: "Profil hali saytda emas", ru: "Профиль ещё не на сайте", en: "The profile is not on the site yet" })}</strong>
            <p>{t({ uz: "Boʻlimlarni toʻldiring va «Tekshiruvga yuborish»ni bosing. Moderator tasdiqlagach, klinika saytda chiqadi.", ru: "Заполните разделы и нажмите «Отправить на проверку». После одобрения клиника появится на сайте.", en: "Fill in the sections and press “Send for review”. Once approved, the clinic appears on the site." })}</p>
          </div>
        </div>
      ) : null}
      {c.moderatorNote ? (
        <div className="ce-notice is-danger">
          <WarningCircle size={22} weight="fill" />
          <div>
            <strong>{t({ uz: "Moderator izohi — tuzatib, qayta yuboring", ru: "Комментарий модератора — исправьте и отправьте снова", en: "Moderator's comment: fix it and send again" })}</strong>
            <p>{c.moderatorNote}</p>
          </div>
        </div>
      ) : null}
      {message ? (
        <div className="ce-notice is-success">
          <CheckCircle size={22} weight="fill" />
          <div>
            <p>{message}</p>
          </div>
        </div>
      ) : null}
      {issues.length ? (
        <div className="ce-notice is-warning">
          <WarningCircle size={22} weight="fill" />
          <div>
            <strong>{t({ uz: "Yuborish uchun quyidagilarni toʻldiring:", ru: "Чтобы отправить, заполните:", en: "To send it, fill in:" })}</strong>
            <ul>
              {issues.map((item) => (
                <li key={item.field + item.message}>
                  {item.field.startsWith("branches.") ? (
                    (() => {
                      const [, branchId, field] = item.field.split(".");
                      const section = field === "phone" ? "contacts" : field === "specialties" ? "directions" : field === "address" || field === "city" ? "address" : "basic";
                      return branchId && c.branches?.some((branch) => branch.id === branchId) ? (
                        <Link to="/cabinet/clinics/$id/branches/$branchId" params={{ id, branchId }} search={{ section }}>
                          {item.message} →
                        </Link>
                      ) : (
                        <Link to="/cabinet/clinics/$id/branches" params={{ id }}>
                          {item.message} →
                        </Link>
                      );
                    })()
                  ) : (
                    <button type="button" onClick={() => setJumpSection(sectionForField(item.field))}>
                      {item.message} →
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {specialties.data ? (
        <ClinicWizard
          key={`${id}-${jumpSection ?? ""}-${locked ? "view" : "edit"}`}
          clinic={c}
          specialties={specialties.data}
          locked={locked}
          initialSection={jumpSection}
          onSaved={async () => {
            await qc.invalidateQueries({ queryKey: ["cabinet-clinic", id] });
            await qc.invalidateQueries({ queryKey: ["cabinet-clinics"] });
            await clinic.refetch();
          }}
        />
      ) : null}
    </div>
  );
}

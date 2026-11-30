import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { CaretRight, MapPin, Tray } from "@phosphor-icons/react";
import { cabinetMe, fetchCabinetClinics } from "@/shared/api/cabinet";
import { CITY_LABELS } from "@/shared/api/client";
import { clinicName, useLang, type Text } from "@/shared/i18n/lang";
import { ClinicLogo } from "@/shared/ui/ClinicLogo";
import { WsLoading } from "@/widgets/workspace/Workspace";

export const Route = createFileRoute("/cabinet/")({
  component: CabinetHomePage,
});

const CLINIC_STATUS_TEXT: Record<string, Text> = {
  published: { uz: "Saytda", ru: "На сайте", en: "On the site" },
  moderation: { uz: "Tekshiruvda", ru: "На проверке", en: "In review" },
  approved: { uz: "Tasdiqlangan", ru: "Одобрена", en: "Approved" },
  draft: { uz: "Qoralama", ru: "Черновик", en: "Draft" },
  needs_changes: { uz: "Tuzatish kerak", ru: "Нужны правки", en: "Needs changes" },
};

/** The cabinet's start. A clinic account holds its one clinic, so it goes straight to the clinic's requests; an account
 *  with several clinics picks one here. Clinics are added by the association, so there is no "add a clinic". */
function CabinetHomePage() {
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const auth = useQuery({ queryKey: ["cabinet-me"], queryFn: cabinetMe, retry: false });
  const clinics = useQuery({ queryKey: ["cabinet-clinics"], queryFn: fetchCabinetClinics, enabled: auth.data === true });
  const list = clinics.data ?? [];
  const only = list.length === 1 ? list[0] : null;

  useEffect(() => {
    if (auth.isError || auth.data === false) void navigate({ to: "/cabinet/login", search: {} });
  }, [auth.data, auth.isError, navigate]);

  useEffect(() => {
    if (only) void navigate({ to: "/cabinet/clinics/$id/leads", params: { id: only.id }, search: {}, replace: true });
  }, [only, navigate]);

  if (auth.isLoading || !auth.data || clinics.isLoading || only) {
    return <WsLoading label={t({ uz: "Kabinet ochilmoqda…", ru: "Открываем кабинет…", en: "Opening the cabinet…" })} />;
  }

  if (!list.length) {
    return (
      <div className="cab-empty">
        <Tray size={44} weight="duotone" />
        <h2>
          {clinics.isError
            ? t({ uz: "Klinikani yuklab boʻlmadi", ru: "Не удалось загрузить клинику", en: "Could not load the clinic" })
            : t({ uz: "Klinika hali ulanmagan", ru: "Клиника ещё не привязана", en: "No clinic linked yet" })}
        </h2>
        <p>
          {clinics.isError
            ? t({ uz: "Bir daqiqadan keyin sahifani yangilang.", ru: "Обновите страницу через минуту.", en: "Refresh the page in a minute." })
            : t({
                uz: "Klinikangiz shu akkauntga ulanishi uchun assotsiatsiyadan taklif havolasini soʻrang va uni oching.",
                ru: "Чтобы клиника появилась в этом аккаунте, попросите у ассоциации ссылку-приглашение и откройте её.",
                en: "To link your clinic to this account, ask the association for its invitation link and open it.",
              })}
        </p>
      </div>
    );
  }

  return (
    <div className="cab-leads">
      <div className="cab-head">
        <div className="min-w-0">
          <h1>{t({ uz: "Klinikalar", ru: "Клиники", en: "Clinics" })}</h1>
          <p>{t({ uz: "Qaysi klinika bilan ishlaysiz?", ru: "С какой клиникой работаете?", en: "Which clinic are you working on?" })}</p>
        </div>
      </div>
      <div className="cab-picker">
        {list.map((clinic) => {
          const name = clinicName(clinic, lang);
          return (
            <Link key={clinic.id} to="/cabinet/clinics/$id/leads" params={{ id: clinic.id }} search={{}} className="cab-pick">
              <ClinicLogo src={clinic.logoUrl} name={name} className="cab-pick-logo" />
              <span className="cab-pick-body">
                <strong>{name}</strong>
                <span>
                  <MapPin size={14} />
                  {CITY_LABELS[clinic.city] || clinic.city}
                  <i>·</i>
                  {CLINIC_STATUS_TEXT[clinic.status] ? t(CLINIC_STATUS_TEXT[clinic.status]) : clinic.status}
                </span>
              </span>
              <CaretRight size={18} weight="bold" className="cab-pick-go" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}

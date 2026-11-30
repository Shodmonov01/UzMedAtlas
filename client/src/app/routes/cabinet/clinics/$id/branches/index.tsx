import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { CaretRight, MapPin, Phone, Plus, Stethoscope, Trash, UsersThree } from "@phosphor-icons/react";
import { cabinetMe, deleteCabinetBranch, fetchCabinetBranches, fetchCabinetClinic } from "@/shared/api/cabinet";
import { CITY_LABELS } from "@/shared/api/client";
import { useLang } from "@/shared/i18n/lang";
import { WsLoading } from "@/widgets/workspace/Workspace";
import { useEditGate } from "@/widgets/cabinet/useEditGate";

export const Route = createFileRoute("/cabinet/clinics/$id/branches/")({
  component: BranchesListPage,
});

/** The clinic's branches: one card each (city, phone, doctors, services) that opens its editor, and "Add a branch". */
function BranchesListPage() {
  const { t } = useLang();
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const auth = useQuery({ queryKey: ["cabinet-me"], queryFn: cabinetMe, retry: false });
  const clinic = useQuery({ queryKey: ["cabinet-clinic", id], queryFn: () => fetchCabinetClinic(id), enabled: auth.data === true });
  const branches = useQuery({ queryKey: ["cabinet-branches", id], queryFn: () => fetchCabinetBranches(id), enabled: auth.data === true });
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

  const locked = gate.locked;
  const list = (branches.data || []).filter(Boolean);
  const addButton = !locked ? (
    <Link to="/cabinet/clinics/$id/branches/new" params={{ id }} className="cab-btn is-ink is-big">
      <Plus size={18} weight="bold" />
      {t({ uz: "Filial qoʻshish", ru: "Добавить филиал", en: "Add a branch" })}
    </Link>
  ) : null;

  return (
    <div className="ce-page">
      <div className="cab-head">
        <div className="min-w-0">
          <h1>{t({ uz: "Filiallar", ru: "Филиалы", en: "Branches" })}</h1>
          <p>{t({ uz: "Har bir filialning katalogda oʻz sahifasi bor. Tekshiruvga kamida bitta manzil va telefonli filial kerak.", ru: "У каждого филиала своя страница в каталоге. Для проверки нужен хотя бы один филиал с адресом и телефоном.", en: "Each branch has its own page in the catalog. Review needs at least one branch with an address and a phone." })}</p>
        </div>
        {addButton}
      </div>
      {gate.notice}

      {branches.isLoading ? <WsLoading label={t({ uz: "Yuklanmoqda…", ru: "Загружаем…", en: "Loading…" })} inline /> : null}

      {list.length ? (
        <div className="cb-list">
          {list.map((branch) => (
            <article key={branch!.id} className="cb-card">
              <Link to="/cabinet/clinics/$id/branches/$branchId" params={{ id, branchId: branch!.id }} search={{ section: undefined }} className="cb-card-link">
                <span className="cb-card-icon">
                  <MapPin size={22} weight="fill" />
                </span>
                <span className="cb-card-body">
                  <strong>{branch!.nameRu || branch!.nameEn}</strong>
                  <span className="cb-card-meta">
                    <span>{CITY_LABELS[branch!.city] || branch!.city}</span>
                    {branch!.phone ? (
                      <span>
                        <Phone size={14} />
                        {branch!.phone}
                      </span>
                    ) : null}
                    <span>
                      <UsersThree size={14} />
                      {t({ uz: "Shifokorlar", ru: "Врачи", en: "Doctors" })}: {branch!.doctorCount ?? 0}
                    </span>
                    <span>
                      <Stethoscope size={14} />
                      {t({ uz: "Xizmatlar", ru: "Услуги", en: "Services" })}: {branch!.serviceCount ?? 0}
                    </span>
                  </span>
                </span>
                <CaretRight size={18} weight="bold" className="cb-card-go" />
              </Link>
              {!locked ? (
                <button
                  type="button"
                  className="ce-icon-btn is-danger"
                  aria-label={t({ uz: "Filialni oʻchirish", ru: "Удалить филиал", en: "Delete branch" })}
                  onClick={async () => {
                    if (!window.confirm(t({ uz: `«${branch!.nameRu || branch!.nameEn}» filialini oʻchirasizmi?`, ru: `Удалить филиал «${branch!.nameRu || branch!.nameEn}»?`, en: `Delete the branch “${branch!.nameRu || branch!.nameEn}”?` }))) return;
                    await deleteCabinetBranch(id, branch!.id);
                    await branches.refetch();
                  }}
                >
                  <Trash size={18} />
                </button>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}

      {!branches.isLoading && list.length === 0 ? (
        <div className="cab-empty">
          <MapPin size={44} weight="duotone" />
          <h2>{t({ uz: "Hali filial yoʻq", ru: "Филиалов пока нет", en: "No branches yet" })}</h2>
          <p>{t({ uz: "Manzil va telefoni bilan birinchi filialni qoʻshing — usiz klinikani tekshiruvga yuborib boʻlmaydi.", ru: "Добавьте первый филиал с адресом и телефоном — без него клинику не отправить на проверку.", en: "Add the first branch with an address and a phone: without it the clinic cannot be sent for review." })}</p>
          {addButton}
        </div>
      ) : null}
    </div>
  );
}

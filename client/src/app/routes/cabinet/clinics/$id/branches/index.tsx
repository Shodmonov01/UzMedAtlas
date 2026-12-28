import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { askConfirm } from "@/shared/ui/Modal";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { CaretRight, MapPin, Plus, Trash } from "@phosphor-icons/react";
import { cabinetMe, deleteCabinetBranch, fetchCabinetBranches, fetchCabinetClinic } from "@/shared/api/cabinet";
import { CITY_LABELS } from "@/shared/api/client";
import { clinicName, useLang } from "@/shared/i18n/lang";
import { WsLoading } from "@/widgets/workspace/Workspace";
import { useEditGate } from "@/widgets/cabinet/useEditGate";

export const Route = createFileRoute("/cabinet/clinics/$id/branches/")({
  component: BranchesListPage,
});

/** The clinic's branches, in the cabinet's dashboard look: a large title with "Add a branch", and a table (branch and
 *  city, phone, doctors, services) whose rows open the branch's editor. */
function BranchesListPage() {
  const { t, lang } = useLang();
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
  const list = (branches.data || []).flatMap((branch) => (branch ? [branch] : []));
  const addButton = !locked ? (
    <Link to="/cabinet/clinics/$id/branches/new" params={{ id }} className="cab-btn is-ink is-big">
      <Plus size={18} weight="bold" />
      {t({ uz: "Filial qoʻshish", ru: "Добавить филиал", en: "Add a branch" })}
    </Link>
  ) : null;
  const doctorsLabel = t({ uz: "Shifokorlar", ru: "Врачи", en: "Doctors" });
  const servicesLabel = t({ uz: "Xizmatlar", ru: "Услуги", en: "Services" });

  return (
    <div className="ce-page">
      <header className="lx-head">
        <div className="min-w-0">
          <p className="lx-eyebrow">{clinicName(clinic.data, lang)}</p>
          <h1>{t({ uz: "Filiallar", ru: "Филиалы", en: "Branches" })}</h1>
          <p className="lx-sub">{t({ uz: "Har bir filialning katalogda oʻz sahifasi bor. Tekshiruvga kamida bitta manzil va telefonli filial kerak.", ru: "У каждого филиала своя страница в каталоге. Для проверки нужен хотя бы один филиал с адресом и телефоном.", en: "Each branch has its own page in the catalog. Review needs at least one branch with an address and a phone." })}</p>
        </div>
        {addButton}
      </header>
      {gate.notice}

      {branches.isLoading ? <WsLoading label={t({ uz: "Yuklanmoqda…", ru: "Загружаем…", en: "Loading…" })} inline /> : null}

      {list.length ? (
        <section className="lx-card lx-board">
          <div className="lx-board-head">
            <h2>
              {t({ uz: "Barcha filiallar", ru: "Все филиалы", en: "All branches" })}
              <span>{list.length}</span>
            </h2>
          </div>
          <table className="lx-table is-branches">
            <thead>
              <tr>
                <th className="is-who">{t({ uz: "Filial", ru: "Филиал", en: "Branch" })}</th>
                <th className="is-phone">{t({ uz: "Telefon", ru: "Телефон", en: "Phone" })}</th>
                <th className="is-num">{doctorsLabel}</th>
                <th className="is-num">{servicesLabel}</th>
                <th className="is-act">
                  <span className="sr-only">{t({ uz: "Amallar", ru: "Действия", en: "Actions" })}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((branch) => {
                const name = branch.nameRu || branch.nameEn;
                return (
                  <tr key={branch.id} className="lx-row" onClick={() => void navigate({ to: "/cabinet/clinics/$id/branches/$branchId", params: { id, branchId: branch.id }, search: { section: undefined } })}>
                    <td className="is-who">
                      <Link to="/cabinet/clinics/$id/branches/$branchId" params={{ id, branchId: branch.id }} search={{ section: undefined }} className="lx-who" onClick={(e) => e.stopPropagation()}>
                        <span className="lx-avatar is-pin">
                          <MapPin size={19} />
                        </span>
                        <span className="lx-who-text">
                          <strong>{name}</strong>
                          <small>{CITY_LABELS[branch.city] || branch.city}</small>
                        </span>
                      </Link>
                    </td>
                    <td className="is-phone">{branch.phone || "—"}</td>
                    <td className="is-num" data-label={doctorsLabel}>
                      {branch.doctorCount ?? 0}
                    </td>
                    <td className="is-num" data-label={servicesLabel}>
                      {branch.serviceCount ?? 0}
                    </td>
                    <td className="is-act">
                      <span className="lx-round-row">
                        {!locked ? (
                          <button
                            type="button"
                            className="lx-round is-danger"
                            aria-label={t({ uz: "Filialni oʻchirish", ru: "Удалить филиал", en: "Delete branch" })}
                            title={t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" })}
                            onClick={async (e) => {
                              e.stopPropagation();
                              if (!(await askConfirm({ title: t({ uz: `«${name}» filialini oʻchirasizmi?`, ru: `Удалить филиал «${name}»?`, en: `Delete the branch “${name}”?` }), text: t({ uz: "Filialning rasmlari ham oʻchadi. Buni qaytarib boʻlmaydi.", ru: "Вместе с ним удалятся его фото. Вернуть будет нельзя.", en: "Its photos go with it. This cannot be undone." }), confirm: t({ uz: "Oʻchirish", ru: "Удалить", en: "Delete" }), tone: "danger" }))) return;
                              await deleteCabinetBranch(id, branch.id);
                              await branches.refetch();
                            }}
                          >
                            <Trash size={17} />
                          </button>
                        ) : null}
                        <span className="lx-round is-go" aria-hidden="true">
                          <CaretRight size={17} weight="bold" />
                        </span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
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

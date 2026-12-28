import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ConfirmHost } from "@/shared/ui/Modal";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowSquareOut, ChatsCircle, House, Lightning, MapPin, PencilSimple, ShieldCheck, SignOut, Tray } from "@phosphor-icons/react";
import { cabinetLogout, cabinetMeFull, fetchCabinetClinic, fetchCabinetLeads } from "@/shared/api/cabinet";
import { clinicName, useLang } from "@/shared/i18n/lang";
import { SITE_NAME, useSeo } from "@/shared/lib/seo";
import { ClinicLogo } from "@/shared/ui/ClinicLogo";
import { LanguageSwitch } from "@/shared/ui/LanguageSwitch";

/** The clinic cabinet's frame: a white bar on top (the clinic, its sections, the language and the account) and, on
 *  phones, a tab bar at the bottom like an app. The moderation desk keeps its own frame (widgets/workspace). */
export function CabinetShell({ children }: { children: ReactNode }) {
  const { t, lang } = useLang();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const match = pathname.match(/^\/cabinet\/clinics\/([^/]+)/);
  const clinicId = match && match[1] !== "new" ? match[1] : null;
  const clinic = useQuery({
    queryKey: ["cabinet-clinic", clinicId],
    queryFn: () => fetchCabinetClinic(clinicId!),
    enabled: Boolean(clinicId),
    retry: false,
  });
  // The same list as the requests page (one request for both); it also brings new requests in while the cabinet is open.
  const leads = useQuery({
    queryKey: ["cabinet-leads", clinicId],
    queryFn: () => fetchCabinetLeads(clinicId!),
    enabled: Boolean(clinicId),
    retry: false,
    refetchInterval: 60_000,
  });
  const fresh = leads.data?.filter((lead) => lead.status === "new").length ?? 0;
  const name = clinic.data ? clinicName(clinic.data, lang) : "";
  const base = clinicId ? `/cabinet/clinics/${clinicId}` : "";
  useSeo({ title: `${t({ uz: "Klinika kabineti", ru: "Кабинет клиники", en: "Clinic cabinet" })} | ${SITE_NAME}`, noindex: true });

  const onLeads = Boolean(clinicId) && pathname.startsWith(`${base}/leads`);
  const onProfile = Boolean(clinicId) && (pathname === base || pathname === `${base}/`);
  const onBranches = Boolean(clinicId) && pathname.startsWith(`${base}/branches`);
  const labels = {
    leads: t({ uz: "Soʻrovlar", ru: "Заявки", en: "Requests" }),
    profile: t({ uz: "Klinika", ru: "Клиника", en: "Clinic" }),
    branches: t({ uz: "Filiallar", ru: "Филиалы", en: "Branches" }),
    site: t({ uz: "Saytda", ru: "На сайте", en: "On the site" }),
  };

  // The clinic's sections, drawn twice: as tabs in the top bar on wide screens, as the bottom bar on phones.
  const sections = (kind: "tabs" | "bar") =>
    clinicId ? (
      <>
        <Link to="/cabinet/clinics/$id/leads" params={{ id: clinicId }} search={{}} className={onLeads ? "is-active" : undefined}>
          <Tray size={kind === "bar" ? 24 : 19} weight={onLeads ? "fill" : "regular"} />
          <span>{labels.leads}</span>
          {fresh ? <b>{fresh}</b> : null}
        </Link>
        <Link to="/cabinet/clinics/$id" params={{ id: clinicId }} className={onProfile ? "is-active" : undefined}>
          <PencilSimple size={kind === "bar" ? 24 : 19} weight={onProfile ? "fill" : "regular"} />
          <span>{labels.profile}</span>
        </Link>
        <Link to="/cabinet/clinics/$id/branches" params={{ id: clinicId }} className={onBranches ? "is-active" : undefined}>
          <MapPin size={kind === "bar" ? 24 : 19} weight={onBranches ? "fill" : "regular"} />
          <span>{labels.branches}</span>
        </Link>
        {clinic.data?.status === "published" ? (
          <Link to="/clinics/$slug" params={{ slug: clinic.data.slug }} target="_blank">
            <ArrowSquareOut size={kind === "bar" ? 24 : 19} />
            <span>{labels.site}</span>
          </Link>
        ) : null}
      </>
    ) : null;

  return (
    <div className={`cab${clinicId ? " has-bar" : ""}`}>
      <header className="cab-top">
        <div className="cab-top-inner">
          <Link to="/cabinet" className="cab-brand" aria-label={t({ uz: "Kabinet", ru: "Кабинет", en: "Cabinet" })}>
            <img src="/brand/logo.svg?v=2" alt="" width={34} height={34} />
          </Link>
          <div className="cab-who">
            {clinicId ? <ClinicLogo src={clinic.data?.logoUrl} name={name || "·"} className="cab-who-logo" /> : null}
            <div className="min-w-0">
              <strong>{name || "MEDGUIDE UZ"}</strong>
              <span>{t({ uz: "Klinika kabineti", ru: "Кабинет клиники", en: "Clinic cabinet" })}</span>
            </div>
          </div>
          {clinicId ? (
            <nav className="cab-tabs" aria-label={t({ uz: "Boʻlimlar", ru: "Разделы", en: "Sections" })}>
              {sections("tabs")}
            </nav>
          ) : null}
          <div className="cab-top-actions">
            <LanguageSwitch className="cab-lang" />
            <AccountMenu />
          </div>
        </div>
      </header>
      <main className="cab-main ws-main" id="main">
        <div className="cab-main-inner">{children}</div>
      </main>
      {clinicId ? (
        <nav className="cab-bar" aria-label={t({ uz: "Boʻlimlar", ru: "Разделы", en: "Sections" })}>
          {sections("bar")}
        </nav>
      ) : null}
      <ConfirmHost cancelLabel={t({ uz: "Bekor qilish", ru: "Отмена", en: "Cancel" })} closeLabel={t({ uz: "Yopish", ru: "Закрыть", en: "Close" })} />
    </div>
  );
}

/** The round account button: who is signed in, the way back to the site and signing out. */
function AccountMenu() {
  const { t } = useLang();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ["cabinet-me-full"], queryFn: cabinetMeFull, retry: false });
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const email = me.data?.owner?.email ?? "";

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className={`cab-account${open ? " is-open" : ""}`}>
      <button
        type="button"
        className="cab-account-trigger"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={t({ uz: "Akkaunt", ru: "Аккаунт", en: "Account" })}
        onClick={() => setOpen((v) => !v)}
      >
        {(email[0] || "·").toUpperCase()}
      </button>
      {open ? (
        <div className="cab-account-menu">
          {email ? <p className="cab-account-email">{email}</p> : null}
          <Link to="/" reloadDocument>
            <House size={18} />
            {t({ uz: "Saytga qaytish", ru: "На сайт", en: "To the site" })}
          </Link>
          <button
            type="button"
            className="is-danger"
            onClick={async () => {
              try {
                await cabinetLogout();
              } finally {
                qc.clear();
                void navigate({ to: "/cabinet/login", search: {} });
              }
            }}
          >
            <SignOut size={18} />
            {t({ uz: "Chiqish", ru: "Выйти", en: "Sign out" })}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** The clinic's sign-in and invitation pages: the cabinet's promise on an ink panel on the left, the form on the right
 *  (the panel is left out on phones). */
export function CabinetAuthLayout({
  title,
  subtitle,
  top,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Shown above the title (the clinic an invitation is for). */
  top?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useLang();
  useSeo({ title: `${t({ uz: "Klinika kabineti", ru: "Кабинет клиники", en: "Clinic cabinet" })} | ${SITE_NAME}`, noindex: true });
  const points = [
    { icon: <Lightning size={22} weight="fill" />, text: t({ uz: "Yangi soʻrov kelishi bilan Telegram'ga xabar keladi", ru: "О новой заявке сразу приходит сообщение в Telegram", en: "A Telegram message the moment a new request arrives" }) },
    { icon: <ChatsCircle size={22} weight="fill" />, text: t({ uz: "WhatsApp, Telegram yoki email orqali bir bosishda javob", ru: "Ответ в WhatsApp, Telegram или на email в одно касание", en: "Reply by WhatsApp, Telegram or email in one tap" }) },
    { icon: <ShieldCheck size={22} weight="fill" />, text: t({ uz: "Bemor maʼlumotlarini faqat sizning klinikangiz koʻradi", ru: "Данные пациентов видит только ваша клиника", en: "Only your clinic sees its patients' details" }) },
  ];
  return (
    <div className="cab-auth">
      <aside className="cab-auth-brand">
        <Link to="/" reloadDocument className="cab-auth-logo">
          <img src="/brand/logo.svg?v=2" alt="" width={40} height={40} />
          <span>
            <strong>MEDGUIDE UZ</strong>
            <span>{t({ uz: "Klinika kabineti", ru: "Кабинет клиники", en: "Clinic cabinet" })}</span>
          </span>
        </Link>
        <div className="cab-auth-pitch">
          <h2>{t({ uz: "Bemorlar soʻrovlari — bir joyda", ru: "Заявки пациентов — в одном месте", en: "Every patient request in one place" })}</h2>
          <ul>
            {points.map((point, i) => (
              <li key={i}>
                <span>{point.icon}</span>
                {point.text}
              </li>
            ))}
          </ul>
        </div>
        <p className="cab-auth-foot">{t({ uz: "Tibbiyot tashkilotlari assotsiatsiyasi", ru: "Ассоциация медицинских организаций", en: "Association of Medical Organizations" })}</p>
      </aside>
      <div className="cab-auth-main">
        <div className="cab-auth-bar">
          <Link to="/" reloadDocument className="cab-auth-mini">
            <img src="/brand/logo.svg?v=2" alt="" width={32} height={32} />
            <strong>MEDGUIDE UZ</strong>
          </Link>
          <LanguageSwitch className="cab-lang" />
        </div>
        <div className="cab-auth-box">
          {top}
          <h1>{title}</h1>
          {subtitle ? <p className="cab-auth-sub">{subtitle}</p> : null}
          {children}
        </div>
        <Link to="/" reloadDocument className="cab-auth-back">
          <House size={16} />
          {t({ uz: "Saytga qaytish", ru: "Вернуться на сайт", en: "Back to the site" })}
        </Link>
      </div>
    </div>
  );
}

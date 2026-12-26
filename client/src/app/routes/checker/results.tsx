import { SITE_NAME, useSeo } from "@/shared/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { useHealthChecker } from "@/widgets/health-checker/HealthCheckerContext";
import { useLang } from "@/shared/i18n/lang";

export const Route = createFileRoute("/checker/results")({
  component: CheckerResultsPage,
});

function CheckerResultsPage() {
  const { t } = useLang();
  useSeo({ title: `${t({ ru: "Результаты Health Checker", uz: "Health Checker natijalari", en: "Health Checker results" })} | ${SITE_NAME}`, noindex: true });
  const { open } = useHealthChecker();
  const navigate = Route.useNavigate();

  useEffect(() => {
    open();
    void navigate({ to: "/" });
  }, [navigate, open]);

  return <p className="text-muted">{t({ ru: "Открываем Health Checker…", uz: "Health Checker ochilmoqda…", en: "Opening Health Checker…" })}</p>;
}

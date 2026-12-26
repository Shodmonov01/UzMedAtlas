import { SITE_NAME, useSeo } from "@/shared/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { useHealthChecker } from "@/widgets/health-checker/HealthCheckerContext";
import { useLang } from "@/shared/i18n/lang";

export const Route = createFileRoute("/checker/")({
  component: CheckerPage,
});

function CheckerPage() {
  const { t } = useLang();
  useSeo({
    title: `${t({ ru: "Health Checker — какой врач мне нужен?", uz: "Health Checker — menga qaysi shifokor kerak?", en: "Health Checker — Which Doctor Do I Need?" })} | ${SITE_NAME}`,
    description: t({
      ru: "Опишите симптомы и узнайте, к какому специалисту обратиться и какие проверенные клиники Узбекистана подходят. Это не диагноз, а первый шаг к нужному врачу.",
      uz: "Alomatlaringizni yozing va qaysi mutaxassisga murojaat qilishni hamda Oʻzbekistondagi mos tekshirilgan klinikalarni biling. Bu tashxis emas, kerakli shifokor sari birinchi qadam.",
      en: "Describe your symptoms and get a suggestion of which specialist to see, with matching vetted clinics in Uzbekistan. Not a diagnosis: a first step to the right doctor.",
    }),
  });
  const { open } = useHealthChecker();
  const navigate = Route.useNavigate();

  useEffect(() => {
    open();
    void navigate({ to: "/" });
  }, [navigate, open]);

  return (
    <p className="text-muted">{t({ ru: "Открываем Health Checker…", uz: "Health Checker ochilmoqda…", en: "Opening Health Checker…" })}</p>
  );
}

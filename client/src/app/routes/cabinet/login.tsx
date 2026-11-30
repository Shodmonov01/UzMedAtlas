import { createFileRoute, useRouter } from "@tanstack/react-router";
import { isAxiosError } from "axios";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { cabinetLogin } from "@/shared/api/cabinet";
import { useLang } from "@/shared/i18n/lang";
import { ArrowIcon } from "@/shared/ui/ArrowIcon";
import { WsIcon } from "@/widgets/workspace/Workspace";
import { CabinetAuthLayout } from "@/widgets/cabinet/CabinetShell";
import { Field } from "@/widgets/clinic-form/FormField";

/** Where to go after signing in: only a page of the cabinet itself (never another site). */
export function safeCabinetPath(value: unknown) {
  return typeof value === "string" && /^\/cabinet(\/|$|\?)/.test(value) && !value.startsWith("//") ? value : undefined;
}

export const Route = createFileRoute("/cabinet/login")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({ redirect: safeCabinetPath(search.redirect) }),
  component: CabinetLoginPage,
});

/** The clinic sign-in. Accounts are made from the clinic's invitation link (the association sends it), so there is no
 *  sign-up here. After signing in the clinic goes back to the page it came for, such as a request from Telegram. */
function CabinetLoginPage() {
  const { t } = useLang();
  const router = useRouter();
  const { redirect } = Route.useSearch();
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await cabinetLogin(email, password);
      qc.clear();
      router.history.push(redirect || "/cabinet");
    } catch (err) {
      // Tell a lockout and a server problem apart from wrong credentials: the server answers 429 after 8 tries in
      // 15 minutes from one browser, and then even the right password is refused.
      const status = isAxiosError(err) ? err.response?.status : undefined;
      if (status === 429) setError(t({ uz: "Urinishlar juda koʻp. 15 daqiqadan keyin qayta urinib koʻring.", ru: "Слишком много попыток. Попробуйте через 15 минут.", en: "Too many attempts. Wait 15 minutes and try again." }));
      else if (status === undefined || status >= 500) setError(t({ uz: "Server javob bermayapti. Bir daqiqadan keyin qayta urinib koʻring.", ru: "Сервер не отвечает. Попробуйте через минуту.", en: "The server is not responding. Please try again in a minute." }));
      else setError(t({ uz: "Email yoki parol notoʻgʻri", ru: "Неверный email или пароль", en: "Wrong email or password" }));
    } finally {
      setLoading(false);
    }
  }

  return (
    <CabinetAuthLayout
      title={t({ uz: "Klinika kabinetiga kirish", ru: "Вход в кабинет клиники", en: "Clinic sign in" })}
      subtitle={
        redirect?.includes("/leads")
          ? t({ uz: "Kiring — bemor soʻrovi darhol ochiladi.", ru: "Войдите — заявка пациента откроется сразу.", en: "Sign in and the patient's request opens right away." })
          : t({ uz: "Bemorlar soʻrovlari va klinika sahifasi shu yerda.", ru: "Здесь заявки пациентов и страница клиники.", en: "Your patient requests and clinic page are here." })
      }
    >
      <form onSubmit={onSubmit} className="auth-form">
        <Field label="Email">
          <input type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus autoComplete="username" placeholder="clinic@example.uz" />
        </Field>
        <Field label={t({ uz: "Parol", ru: "Пароль", en: "Password" })}>
          <input type="password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </Field>
        {error ? (
          <p className="auth-error" role="alert">
            <WsIcon name="alert" />
            {error}
          </p>
        ) : null}
        <button className="pill-btn is-ink is-large" type="submit" disabled={loading}>
          {loading ? t({ uz: "Kuting…", ru: "Подождите…", en: "Please wait…" }) : t({ uz: "Kirish", ru: "Войти", en: "Sign in" })}
          <span className="pill-btn-icon">
            <ArrowIcon />
          </span>
        </button>
      </form>
      <p className="auth-hint">
        {t({
          uz: "Akkauntingiz yoʻqmi yoki parolni unutdingizmi? Assotsiatsiyadan klinikangiz uchun taklif havolasini soʻrang.",
          ru: "Нет аккаунта или забыли пароль? Попросите у ассоциации ссылку-приглашение для вашей клиники.",
          en: "No account yet or forgot the password? Ask the association for your clinic's invitation link.",
        })}
      </p>
    </CabinetAuthLayout>
  );
}

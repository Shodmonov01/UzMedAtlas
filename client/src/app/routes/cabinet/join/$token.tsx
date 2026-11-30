import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useState } from "react";
import { CheckCircle, TelegramLogo } from "@phosphor-icons/react";
import { acceptCabinetJoin, fetchCabinetJoin, type CabinetJoinClinic } from "@/shared/api/cabinet";
import { CITY_LABELS } from "@/shared/api/client";
import { ownerTelegramInvite, type Invite } from "@/shared/api/telegram";
import { clinicName, useLang } from "@/shared/i18n/lang";
import { ArrowIcon } from "@/shared/ui/ArrowIcon";
import { ClinicLogo } from "@/shared/ui/ClinicLogo";
import { WsIcon, WsLoading } from "@/widgets/workspace/Workspace";
import { CabinetAuthLayout } from "@/widgets/cabinet/CabinetShell";
import { Field } from "@/widgets/clinic-form/FormField";

export const Route = createFileRoute("/cabinet/join/$token")({
  component: CabinetJoinPage,
});

/** The page a clinic's invitation link opens: the clinic picks an email and a password (or gives those of an account it
 *  already has), the clinic moves into that account, and the next step offers Telegram and the requests. */
function CabinetJoinPage() {
  const { t, lang } = useLang();
  const { token } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const invite = useQuery({ queryKey: ["cabinet-join", token], queryFn: () => fetchCabinetJoin(token), retry: false, staleTime: Infinity });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<{ clinic: CabinetJoinClinic; telegram: Invite | null } | null>(null);

  // After joining, the link is used up (asking for it again would say so), so the clinic it was for is kept here.
  const joined = done?.clinic;
  if (invite.isLoading && !joined) return <WsLoading label={t({ uz: "Havola tekshirilmoqda…", ru: "Проверяем ссылку…", en: "Checking the link…" })} />;

  if (!invite.data && !joined) {
    return (
      <CabinetAuthLayout
        title={t({ uz: "Havola ishlamayapti", ru: "Ссылка не работает", en: "This link no longer works" })}
        subtitle={t({
          uz: "Havola muddati tugagan yoki u allaqachon ishlatilgan. Agar kabinetni oʻzingiz ochgan boʻlsangiz — shunchaki kiring. Boʻlmasa, assotsiatsiyadan yangi havola soʻrang.",
          ru: "Срок ссылки истёк или она уже использована. Если вы уже открыли кабинет — просто войдите. Иначе попросите у ассоциации новую ссылку.",
          en: "The link has expired or has already been used. If you already opened the cabinet, just sign in. Otherwise ask the association for a new link.",
        })}
      >
        <Link to="/cabinet/login" className="pill-btn is-ink is-large auth-wide-btn">
          {t({ uz: "Kabinetga kirish", ru: "Войти в кабинет", en: "Sign in" })}
          <span className="pill-btn-icon">
            <ArrowIcon />
          </span>
        </Link>
      </CabinetAuthLayout>
    );
  }

  const clinic = (joined ?? invite.data)!;
  const name = clinicName(clinic, lang);
  const clinicChip = (
    <div className="auth-clinic">
      <ClinicLogo src={clinic.logoUrl} name={name} className="h-12 w-12 rounded-2xl" />
      <div className="min-w-0">
        <strong>{name}</strong>
        <span>{CITY_LABELS[clinic.city] || clinic.city}</span>
      </div>
    </div>
  );

  if (done) {
    return (
      <CabinetAuthLayout
        top={clinicChip}
        title={t({ uz: "Tayyor! Kabinet sizniki", ru: "Готово! Кабинет ваш", en: "Done! The cabinet is yours" })}
        subtitle={t({
          uz: "Endi shu email va parol bilan kirasiz. Klinikangiz soʻrovlarini faqat siz koʻrasiz.",
          ru: "Теперь вы входите с этим email и паролем. Заявки вашей клиники видите только вы.",
          en: "From now on you sign in with this email and password. Only you see your clinic's requests.",
        })}
      >
        <ol className="auth-steps">
          <li className="is-done">
            <CheckCircle size={22} weight="fill" />
            <span>{t({ uz: "Kabinet ochildi", ru: "Кабинет открыт", en: "Cabinet opened" })}</span>
          </li>
          {done.telegram ? (
            <li>
              <TelegramLogo size={22} weight="fill" />
              <span>
                {t({
                  uz: "Yangi soʻrovlar Telegram'ga kelsin: tugmani bosing va botda «Start»ni bosing.",
                  ru: "Чтобы новые заявки приходили в Telegram: нажмите кнопку и в боте нажмите «Start».",
                  en: "Get new requests on Telegram: press the button, then press “Start” in the bot.",
                })}
              </span>
            </li>
          ) : null}
        </ol>
        <div className="auth-actions">
          {done.telegram ? (
            <a href={done.telegram.url} target="_blank" rel="noreferrer" className="pill-btn is-large auth-wide-btn is-telegram">
              {t({ uz: "Telegram'ni ulash", ru: "Подключить Telegram", en: "Connect Telegram" })}
              <span className="pill-btn-icon">
                <TelegramLogo size={20} weight="fill" />
              </span>
            </a>
          ) : null}
          <button
            type="button"
            className="pill-btn is-ink is-large auth-wide-btn"
            onClick={() => void navigate({ to: "/cabinet/clinics/$id/leads", params: { id: done.clinic.id }, search: {} })}
          >
            {t({ uz: "Soʻrovlarni ochish", ru: "Открыть заявки", en: "Open the requests" })}
            <span className="pill-btn-icon">
              <ArrowIcon />
            </span>
          </button>
        </div>
      </CabinetAuthLayout>
    );
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await acceptCabinetJoin(token, { email, password });
      // Drop what the browser knew about any other cabinet account, but keep this page as it is.
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "cabinet-join" });
      // The Telegram invitation is made right away, so the button below is a plain link (phones block pop-ups).
      let telegram: Invite | null = null;
      try {
        telegram = await ownerTelegramInvite(result.clinicId);
      } catch {
        telegram = null;
      }
      setDone({ clinic, telegram });
    } catch (err) {
      const status = isAxiosError(err) ? err.response?.status : undefined;
      const code = isAxiosError(err) ? (err.response?.data as { error?: string } | undefined)?.error : undefined;
      if (code === "wrong_password") setError(t({ uz: "Bu email bilan akkaunt bor. Oʻsha akkauntning parolini yozing.", ru: "С этим email уже есть аккаунт. Введите его пароль.", en: "An account with this email exists. Enter its password." }));
      else if (code === "weak_password") setError(t({ uz: "Parol kamida 8 ta belgidan iborat boʻlsin.", ru: "Пароль должен быть не короче 8 символов.", en: "The password needs at least 8 characters." }));
      else if (status === 410) setError(t({ uz: "Havola muddati tugagan yoki ishlatilgan. Yangisini soʻrang.", ru: "Ссылка истекла или уже использована. Попросите новую.", en: "The link has expired or was used. Ask for a new one." }));
      else if (status === 429) setError(t({ uz: "Urinishlar juda koʻp. 15 daqiqadan keyin qayta urinib koʻring.", ru: "Слишком много попыток. Попробуйте через 15 минут.", en: "Too many attempts. Wait 15 minutes and try again." }));
      else if (status === 400) setError(t({ uz: "Emailni toʻgʻri yozing.", ru: "Проверьте email.", en: "Check the email address." }));
      else setError(t({ uz: "Server javob bermayapti. Bir daqiqadan keyin qayta urinib koʻring.", ru: "Сервер не отвечает. Попробуйте через минуту.", en: "The server is not responding. Please try again in a minute." }));
    } finally {
      setLoading(false);
    }
  }

  return (
    <CabinetAuthLayout
      top={clinicChip}
      title={t({ uz: "Klinikangiz kabinetini oching", ru: "Откройте кабинет клиники", en: "Open your clinic's cabinet" })}
      subtitle={t({
        uz: "Email va parolni oʻzingiz tanlang. Klinika shu akkauntga avtomatik ulanadi va bemorlar soʻrovlari darhol ochiladi.",
        ru: "Придумайте email и пароль. Клиника сама привяжется к этому аккаунту, и заявки пациентов откроются сразу.",
        en: "Choose an email and a password. The clinic is linked to this account automatically and its patient requests open right away.",
      })}
    >
      <form onSubmit={onSubmit} className="auth-form">
        <Field label="Email">
          <input type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus autoComplete="username" placeholder="clinic@example.uz" />
        </Field>
        <Field
          label={t({ uz: "Parol", ru: "Пароль", en: "Password" })}
          hint={t({ uz: "Kamida 8 ta belgi. Akkauntingiz boʻlsa — oʻsha parol.", ru: "Не короче 8 символов. Если аккаунт уже есть — его пароль.", en: "At least 8 characters. Have an account? Use its password." })}
        >
          <input type="password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" />
        </Field>
        {error ? (
          <p className="auth-error" role="alert">
            <WsIcon name="alert" />
            {error}
          </p>
        ) : null}
        <button className="pill-btn is-ink is-large" type="submit" disabled={loading}>
          {loading ? t({ uz: "Kuting…", ru: "Подождите…", en: "Please wait…" }) : t({ uz: "Kabinetni ochish", ru: "Открыть кабинет", en: "Open the cabinet" })}
          <span className="pill-btn-icon">
            <ArrowIcon />
          </span>
        </button>
      </form>
    </CabinetAuthLayout>
  );
}

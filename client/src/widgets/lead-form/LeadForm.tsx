import { useEffect, useMemo, useRef, useState } from "react";
import { submitClinicLead, type LeadPayload } from "@/shared/api/client";
import { createId } from "@/shared/lib/id";
import { useLang, type Text } from "@/shared/i18n/lang";
import { ArrowIcon } from "@/shared/ui/ArrowIcon";
import { SelectField, type SelectOption } from "@/shared/ui/SelectField";

const COUNTRIES = [
  "Uzbekistan",
  "Kazakhstan",
  "Kyrgyzstan",
  "Tajikistan",
  "Turkmenistan",
  "Russia",
  "Turkey",
  "United Arab Emirates",
  "India",
  "China",
  "South Korea",
  "Germany",
  "United Kingdom",
  "United States",
  "Other",
];

const COUNTRY_OPTIONS: SelectOption[] = COUNTRIES.map((c) => ({ value: c, label: c }));
/** Picker options whose labels are written in every language. */
type TextOption = { value: string; label: Text };
const same = (label: string): Text => ({ ru: label, uz: label, en: label });
const CONTACT_OPTIONS: TextOption[] = [
  { value: "whatsapp", label: same("WhatsApp") },
  { value: "telegram", label: same("Telegram") },
  { value: "phone", label: { ru: "Звонок", uz: "Qoʻngʻiroq", en: "Phone call" } },
  { value: "email", label: same("Email") },
];
const ARRIVAL_OPTIONS: TextOption[] = [
  { value: "undecided", label: { ru: "Пока не решил", uz: "Hali hal qilmadim", en: "Not decided yet" } },
  { value: "approximate", label: { ru: "Примерно знаю", uz: "Taxminan bilaman", en: "Roughly known" } },
  { value: "exact", label: { ru: "Точные даты", uz: "Aniq sanalar", en: "Exact dates" } },
];
const HOURS_OPTIONS: TextOption[] = [
  { value: "anytime", label: { ru: "Любое", uz: "Istalgan", en: "Any time" } },
  { value: "morning", label: { ru: "Утро", uz: "Ertalab", en: "Morning" } },
  { value: "afternoon", label: { ru: "День", uz: "Kunduzi", en: "Afternoon" } },
  { value: "evening", label: { ru: "Вечер", uz: "Kechqurun", en: "Evening" } },
];

type CheckerMeta = {
  symptoms?: string;
  specialtySlug?: string;
  age?: number;
  gender?: "female" | "male" | "prefer_not";
  duration?: "few_days" | "few_weeks" | "few_months" | "more_than_year";
  forChild?: boolean;
};

type Props = {
  clinicSlug: string;
  clinicName: string;
  defaultSymptoms?: string;
  /** How fast the clinic usually replies, in hours. */
  responseHours?: number | null;
};

function readCheckerMeta(): CheckerMeta | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem("uma_checker_meta");
    if (!raw) {
      const symptoms = sessionStorage.getItem("uma_last_symptoms");
      return symptoms ? { symptoms } : null;
    }
    return JSON.parse(raw) as CheckerMeta;
  } catch {
    return null;
  }
}

/** The request form on clinic and branch pages: a white card with the fields on paper and the ink send pill.
 *  The request goes to this clinic (its cabinet and Telegram) and to the platform's moderators. */
export function LeadForm({ clinicSlug, clinicName, defaultSymptoms, responseHours }: Props) {
  const { t } = useLang();
  const localize = (options: TextOption[]): SelectOption[] => options.map((o) => ({ value: o.value, label: t(o.label) }));
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey] = useState(() => createId());
  // The pickers are the site's own (a card on wide screens, a compact sheet on phones) rather than the browser's
  // native select, whose phone dialog is big and plain; each writes its value into a hidden field of the form.
  const [country, setCountry] = useState("Uzbekistan");
  const [contactMethod, setContactMethod] = useState("whatsapp");
  // The Telegram number follows the phone until the patient changes it (their Telegram may use another number).
  const [phone, setPhone] = useState("+998");
  const [telegramPhone, setTelegramPhone] = useState<string | null>(null);
  const [arrivalType, setArrivalType] = useState("undecided");
  const [preferredHours, setPreferredHours] = useState("anytime");
  const checker = useMemo(() => readCheckerMeta(), []);
  const symptoms = defaultSymptoms || checker?.symptoms || "";
  const fromChecker = Boolean(symptoms || checker?.specialtySlug);
  const doneCard = useRef<HTMLDivElement>(null);

  // The short "sent" card takes the place of the tall form, so the page shrinks under the reader and the card ends up
  // above the screen: bring it back into view, clear of the site header (which shows again as the page moves up) and
  // the page's sticky section bar.
  useEffect(() => {
    const card = doneCard.current;
    if (!done || !card) return;
    const header = document.querySelector<HTMLElement>(".site-header")?.offsetHeight ?? 0;
    const bar = document.querySelector<HTMLElement>(".cp-bar")?.offsetHeight ?? 0;
    const offset = header + bar + 20;
    const { top, bottom } = card.getBoundingClientRect();
    if (top < offset || bottom > window.innerHeight) window.scrollTo({ top: window.scrollY + top - offset });
  }, [done]);

  if (done) {
    return (
      <div ref={doneCard} id="lead" className="cp-lead cp-lead-done" role="status">
        <span>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <h2>{t({ ru: "Заявка отправлена", uz: "Ariza yuborildi", en: "Request sent" })}</h2>
        <p>
          {t({
            ru: `Координатор клиники «${clinicName}» свяжется с вами выбранным способом. Это запрос на обратный звонок, а не запись к врачу.`,
            uz: `«${clinicName}» klinikasi koordinatori siz tanlagan usulda bogʻlanadi. Bu qayta qoʻngʻiroq soʻrovi, shifokorga yozilish emas.`,
            en: `A coordinator from ${clinicName} will contact you the way you chose. This is a call-back request, not a booking.`,
          })}
        </p>
      </div>
    );
  }

  return (
    <div id="lead" className="cp-lead">
      <div className="cp-lead-head">
        <h2>{t({ ru: "Оставить заявку", uz: "Ariza qoldirish", en: "Send a request" })}</h2>
        <p>
          {t({
            ru: "Заявка придёт координатору клиники — он перезвонит или напишет удобным способом.",
            uz: "Ariza klinika koordinatoriga boradi — u qulay usulda qoʻngʻiroq qiladi yoki yozadi.",
            en: "The request goes to the clinic's coordinator, who will call or message you the way you prefer.",
          })}
        </p>
      </div>
      {fromChecker ? (
        <p className="cp-lead-note">
          {t({ ru: "Заявка с учётом ваших ответов в Health Checker", uz: "Ariza Health Checker javoblaringiz bilan", en: "Includes your Health Checker answers" })}
        </p>
      ) : responseHours ? (
        <p className="cp-lead-note">
          {t({ ru: `Обычно отвечают за ${responseHours} ч`, uz: `Odatda ${responseHours} soatda javob berishadi`, en: `Usually replies within ${responseHours} h` })}
        </p>
      ) : null}

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setLoading(true);
          setError(null);
          const fd = new FormData(e.currentTarget);
          try {
            const payload: LeadPayload = {
              fullName: String(fd.get("fullName") || ""),
              country: String(fd.get("country") || "Other"),
              phone: String(fd.get("phone") || ""),
              email: String(fd.get("email") || "") || null,
              contactMethod: String(fd.get("contactMethod") || "whatsapp") as LeadPayload["contactMethod"],
              telegramUsername: contactMethod === "telegram" ? String(fd.get("telegramUsername") || "").trim() || null : null,
              telegramPhone: contactMethod === "telegram" ? String(fd.get("telegramPhone") || "").trim() || null : null,
              arrivalType: String(fd.get("arrivalType") || "undecided") as LeadPayload["arrivalType"],
              medicalNeed: String(fd.get("medicalNeed") || "") || null,
              symptoms: symptoms || null,
              preferredHours: String(fd.get("preferredHours") || "anytime") as NonNullable<LeadPayload["preferredHours"]>,
              consent: true,
              idempotencyKey,
              company: String(fd.get("company") || ""),
              source: fromChecker ? "checker" : "catalog",
              specialtySlug: checker?.specialtySlug || null,
              age: checker?.age ?? null,
              gender: checker?.gender ?? null,
              duration: checker?.duration ?? null,
              forChild: Boolean(checker?.forChild),
            };
            await submitClinicLead(clinicSlug, payload);
            setDone(true);
          } catch (err) {
            const code = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
            setError(
              code === "invalid_telegram"
                ? t({
                    ru: "Проверьте username в Telegram: латиница, цифры и _, например @ivan_petrov",
                    uz: "Telegram username'ni tekshiring: lotin harflari, raqam va _, masalan @aziz_karimov",
                    en: "Check the Telegram username: Latin letters, digits and _, e.g. @john_smith",
                  })
                : code === "invalid_telegram_phone"
                  ? t({
                      ru: "Проверьте номер Telegram в формате +998…",
                      uz: "Telegram raqamini +998… formatida tekshiring",
                      en: "Check the Telegram number, e.g. +998…",
                    })
                  : t({
                    ru: "Не удалось отправить. Проверьте телефон в формате +998…",
                    uz: "Yuborib boʻlmadi. Telefonni +998… formatida tekshiring",
                    en: "Could not send. Check the phone number, e.g. +998…",
                  }),
            );
          } finally {
            setLoading(false);
          }
        }}
      >
        {/* honeypot */}
        <input name="company" className="hidden" tabIndex={-1} autoComplete="off" />

        <label>
          {t({ ru: "Имя", uz: "Ism", en: "Name" })}
          <input name="fullName" required minLength={2} autoComplete="name" className="field" placeholder={t({ ru: "Как к вам обращаться", uz: "Sizga qanday murojaat qilaylik", en: "Your name" })} />
        </label>
        <label>
          {t({ ru: "Телефон с кодом страны", uz: "Telefon (mamlakat kodi bilan)", en: "Phone with country code" })}
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required className="field" placeholder="+998901234567" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </label>
        <div className="cp-lead-row">
          <label>
            {t({ ru: "Страна", uz: "Mamlakat", en: "Country" })}
            <SelectField compact name="country" title={t({ ru: "Страна", uz: "Mamlakat", en: "Country" })} value={country} options={COUNTRY_OPTIONS} onChange={setCountry} />
          </label>
          <label>
            {t({ ru: "Как связаться", uz: "Aloqa usuli", en: "Contact via" })}
            <SelectField compact name="contactMethod" title={t({ ru: "Как связаться", uz: "Aloqa usuli", en: "Contact via" })} value={contactMethod} options={localize(CONTACT_OPTIONS)} onChange={setContactMethod} />
          </label>
        </div>
        {contactMethod === "telegram" ? (
          <div className="cp-lead-tg">
            <div className="cp-lead-row">
              <label>
                {t({ ru: "Номер в Telegram", uz: "Telegram raqami", en: "Telegram number" })}
                <input
                  name="telegramPhone"
                  type="tel"
                  inputMode="tel"
                  required
                  className="field"
                  placeholder="+998901234567"
                  value={telegramPhone ?? phone}
                  onChange={(e) => setTelegramPhone(e.target.value)}
                />
              </label>
              <label>
                <span>
                  Username <span className="font-medium text-muted">{t({ ru: "· если есть", uz: "· boʻlsa", en: "· if you have one" })}</span>
                </span>
                <input
                  name="telegramUsername"
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  maxLength={60}
                  pattern="\s*(?:https?://)?(?:t\.me/)?@?[A-Za-z][A-Za-z0-9_]{3,31}\s*"
                  className="field"
                  placeholder="@username"
                  title={t({ ru: "Например: @ivan_petrov", uz: "Masalan: @aziz_karimov", en: "For example: @john_smith" })}
                />
              </label>
            </div>
            <p className="cp-lead-hint">
              {t({
                ru: "Номер, на который зарегистрирован ваш Telegram, и username — так клиника точно сможет вам написать.",
                uz: "Telegramingiz ochilgan raqam va username — shunda klinika sizga Telegramda aniq yoza oladi.",
                en: "The number your Telegram uses and your username, so the clinic can surely message you.",
              })}
            </p>
          </div>
        ) : null}
        <label>
          <span>
            Email <span className="font-medium text-muted">{t({ ru: "· необязательно", uz: "· ixtiyoriy", en: "· optional" })}</span>
          </span>
          <input name="email" type="email" autoComplete="email" className="field" placeholder="name@example.com" />
        </label>
        <div className="cp-lead-row">
          <label>
            {t({ ru: "Сроки приезда", uz: "Kelish muddati", en: "When you plan to come" })}
            <SelectField compact name="arrivalType" title={t({ ru: "Сроки приезда", uz: "Kelish muddati", en: "When you plan to come" })} value={arrivalType} options={localize(ARRIVAL_OPTIONS)} onChange={setArrivalType} />
          </label>
          <label>
            {t({ ru: "Удобное время", uz: "Qulay vaqt", en: "Best time" })}
            <SelectField compact name="preferredHours" title={t({ ru: "Удобное время", uz: "Qulay vaqt", en: "Best time" })} value={preferredHours} options={localize(HOURS_OPTIONS)} onChange={setPreferredHours} />
          </label>
        </div>
        <label>
          {t({ ru: "Что нужно", uz: "Nima kerak", en: "What you need" })}
          <textarea
            name="medicalNeed"
            rows={4}
            className="field"
            defaultValue={symptoms}
            placeholder={t({ ru: "Кратко опишите запрос: диагноз, обследование, операция…", uz: "Soʻrovni qisqacha yozing: tashxis, tekshiruv, operatsiya…", en: "Briefly describe your request: diagnosis, check-up, surgery…" })}
            required={!fromChecker}
          />
        </label>
        {error ? (
          <p className="cp-lead-error" role="alert">
            {error}
          </p>
        ) : null}
        <button className="pill-btn is-ink" type="submit" disabled={loading}>
          {loading ? t({ ru: "Отправляем…", uz: "Yuborilmoqda…", en: "Sending…" }) : t({ ru: "Отправить заявку", uz: "Arizani yuborish", en: "Send request" })}
          <span className="pill-btn-icon">
            <ArrowIcon />
          </span>
        </button>
        <p className="cp-lead-fine">
          {t({
            ru: "Это запрос на обратный звонок, а не запись к врачу. Данные увидят только клиника и модераторы платформы.",
            uz: "Bu qayta qoʻngʻiroq soʻrovi, shifokorga yozilish emas. Maʼlumotlarni faqat klinika va platforma moderatorlari koʻradi.",
            en: "This is a call-back request, not a booking. Only the clinic and the platform's moderators see your details.",
          })}
        </p>
      </form>
    </div>
  );
}

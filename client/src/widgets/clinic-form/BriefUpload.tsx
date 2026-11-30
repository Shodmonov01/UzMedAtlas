import { useState } from "react";
import { FileText } from "@phosphor-icons/react";
import { api } from "@/shared/api/client";
import { useLang, type Text } from "@/shared/i18n/lang";

type Result = { fields: Record<string, string>; notes: string[] };

const FIELD_TEXT: Record<string, Text> = {
  name: { uz: "Nomi", ru: "Название", en: "Name" },
  shortName: { uz: "Qisqa nomi", ru: "Короткое название", en: "Short name" },
  city: { uz: "Shahar", ru: "Город", en: "City" },
  address: { uz: "Manzil", ru: "Адрес", en: "Address" },
  description: { uz: "Tavsif", ru: "Описание", en: "Description" },
  phone: { uz: "Telefon", ru: "Телефон", en: "Phone" },
  email: { uz: "Email", ru: "Email", en: "Email" },
  website: { uz: "Sayt", ru: "Сайт", en: "Website" },
  whatsapp: { uz: "WhatsApp", ru: "WhatsApp", en: "WhatsApp" },
  telegram: { uz: "Telegram", ru: "Telegram", en: "Telegram" },
  instagram: { uz: "Instagram", ru: "Instagram", en: "Instagram" },
  youtube: { uz: "YouTube", ru: "YouTube", en: "YouTube" },
  history: { uz: "Tarixi", ru: "История", en: "History" },
  mission: { uz: "Missiyasi", ru: "Миссия", en: "Mission" },
  advantages: { uz: "Afzalliklari", ru: "Преимущества", en: "Advantages" },
  founderName: { uz: "Asoschi", ru: "Основатель", en: "Founder" },
  chiefDoctorName: { uz: "Bosh shifokor", ru: "Главный врач", en: "Chief physician" },
  coordinatorName: { uz: "Koordinator", ru: "Координатор", en: "Coordinator" },
  whyChoose: { uz: "Nega sizni tanlashadi", ru: "Почему выбирают клинику", en: "Why patients choose the clinic" },
  popularServices: { uz: "Mashhur xizmatlar", ru: "Популярные услуги", en: "Popular services" },
  developmentPlans: { uz: "Rivojlanish rejalari", ru: "Планы развития", en: "Development plans" },
  medicalTourism: { uz: "Tibbiy turizm", ru: "Медицинский туризм", en: "Medical tourism" },
};

/** Filling the profile from the clinic's presentation: upload a PDF, DOCX or TXT, check what was read, apply it. */
export function BriefUpload({ onApply, disabled }: { onApply: (fields: Record<string, string>) => Promise<void> | void; disabled?: boolean }) {
  const { t } = useLang();
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const messages: Record<string, Text> = {
    groq_not_configured: { uz: "Bu xizmat hozir serverda yoqilmagan.", ru: "Сервис сейчас не включён на сервере.", en: "The service is not switched on on the server." },
    empty_brief: { uz: "Faylda matn yoʻq. Skaner PDF matni tanilgan boʻlishi kerak.", ru: "В файле нет текста. Скан должен быть PDF с распознанным текстом.", en: "The file has no text. A scan needs to be a PDF with recognised text." },
    unreadable_brief: { uz: "Faylni oʻqib boʻlmadi. Matnli PDF, DOCX yoki TXT yuklang.", ru: "Не удалось прочитать файл. Загрузите PDF с текстом, DOCX или TXT.", en: "Could not read the file. Use a PDF with text, DOCX or TXT." },
    brief_too_long: { uz: "Fayl juda uzun: koʻpi bilan 80 000 belgi.", ru: "Файл слишком длинный: не больше 80 000 символов.", en: "The brief is too long: 80,000 characters at most." },
    rate_limit: { uz: "Bugungi limit tugadi. Keyinroq urinib koʻring.", ru: "Лимит исчерпан. Попробуйте позже.", en: "The limit is used up. Try again later." },
  };
  const label = (key: string) => {
    const suffix = key.endsWith("Ru") ? " (RU)" : key.endsWith("En") ? " (EN)" : "";
    const base = FIELD_TEXT[suffix ? key.slice(0, -2) : key];
    return (base ? t(base) : t({ uz: "Klinika maʼlumoti", ru: "Данные клиники", en: "Clinic details" })) + suffix;
  };
  return (
    <div className="ce-brief">
      <p className="ce-muted">
        {t({
          uz: "Klinika taqdimoti yoki maʼlumotnomasi bormi? PDF, DOCX yoki TXT (20 MB gacha) yuklang — maydonlar oʻzi toʻladi. Qoʻyishdan oldin tekshirib chiqing.",
          ru: "Есть презентация или справка о клинике? Загрузите PDF, DOCX или TXT (до 20 МБ) — поля заполнятся сами. Проверьте перед тем, как применить.",
          en: "Have a presentation or brief of the clinic? Upload a PDF, DOCX or TXT (up to 20 MB) and the fields fill in. Check them before applying.",
        })}
      </p>
      <label className={`ce-drop is-small${busy ? " is-busy" : ""}`}>
        <FileText size={24} />
        <strong>{busy ? t({ uz: "Oʻqilmoqda…", ru: "Читаем файл…", en: "Reading…" }) : t({ uz: "Faylni tanlash", ru: "Выбрать файл", en: "Choose a file" })}</strong>
        <input
          type="file"
          accept=".pdf,.docx,.txt,.md,.csv,.json"
          className="hidden"
          disabled={disabled || busy}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            if (file.size > 20 * 1024 * 1024) {
              setError(t({ uz: "Eng koʻpi 20 MB.", ru: "Не больше 20 МБ.", en: "20 MB at most." }));
              return;
            }
            setBusy(true);
            setError("");
            setResult(null);
            try {
              const form = new FormData();
              form.append("file", file);
              const { data } = await api.post<Result>("/api/cabinet/brief", form);
              setResult(data);
            } catch (err) {
              const code = (err as { response?: { data?: { error?: string } } }).response?.data?.error || "";
              setError(messages[code] ? t(messages[code]) : t({ uz: "Faylni oʻqib boʻlmadi. Qayta urinib koʻring.", ru: "Не удалось разобрать файл. Попробуйте ещё раз.", en: "Could not read the brief. Please try again." }));
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      {error ? (
        <p role="alert" className="ce-error">
          {error}
        </p>
      ) : null}
      {result ? (
        <div className="ce-brief-result">
          <p className="ce-muted">{t({ uz: "Qoʻysangiz, mos maydonlar almashtiriladi. Qolganlari oʻzgarmaydi.", ru: "При применении заменятся только эти поля. Остальное не изменится.", en: "Applying replaces only these fields. Everything else stays." })}</p>
          {Object.entries(result.fields).map(([key, value]) => (
            <label key={key} className="ws-field">
              <span className="ws-field-label">{label(key)}</span>
              <textarea className="field" rows={2} value={value} onChange={(e) => setResult({ ...result, fields: { ...result.fields, [key]: e.target.value } })} />
            </label>
          ))}
          {result.notes.length > 0 ? (
            <div>
              <strong className="ce-brief-notes">{t({ uz: "Qoʻlda toʻldirish kerak boʻlganlar", ru: "Что заполнить вручную", en: "To fill in by hand" })}</strong>
              <ul className="ce-brief-list">
                {result.notes.map((note, i) => (
                  <li key={i}>{note}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <button
            type="button"
            className="cab-btn is-ink"
            disabled={busy || disabled || !Object.keys(result.fields).length}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await onApply(result.fields);
                setResult(null);
              } catch {
                setError(t({ uz: "Qoʻyib boʻlmadi. Maydonlarni tekshiring.", ru: "Не удалось применить. Проверьте поля.", en: "Could not apply. Check the fields." }));
              } finally {
                setBusy(false);
              }
            }}
          >
            {t({ uz: "Maʼlumotlarni qoʻyish", ru: "Применить данные", en: "Apply the data" })}
          </button>
        </div>
      ) : null}
    </div>
  );
}

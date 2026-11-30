import type { Lang, Text } from "@/shared/i18n/lang";

/** The clinic cabinet's words for a patient request, in the three languages of the site. */

export const LEAD_STATUS_TEXT: Record<string, Text> = {
  new: { uz: "Yangi", ru: "Новая", en: "New" },
  contacted: { uz: "Bogʻlanildi", ru: "На связи", en: "In contact" },
  closed: { uz: "Yopilgan", ru: "Закрыта", en: "Closed" },
};

export const CONTACT_TEXT: Record<string, Text> = {
  whatsapp: { uz: "WhatsApp", ru: "WhatsApp", en: "WhatsApp" },
  telegram: { uz: "Telegram", ru: "Telegram", en: "Telegram" },
  phone: { uz: "Qoʻngʻiroq", ru: "Звонок", en: "Phone call" },
  email: { uz: "Email", ru: "Email", en: "Email" },
};

export const COUNTRY_TEXT: Record<string, Text> = {
  Uzbekistan: { uz: "Oʻzbekiston", ru: "Узбекистан", en: "Uzbekistan" },
  Kazakhstan: { uz: "Qozogʻiston", ru: "Казахстан", en: "Kazakhstan" },
  Kyrgyzstan: { uz: "Qirgʻiziston", ru: "Кыргызстан", en: "Kyrgyzstan" },
  Tajikistan: { uz: "Tojikiston", ru: "Таджикистан", en: "Tajikistan" },
  Turkmenistan: { uz: "Turkmaniston", ru: "Туркменистан", en: "Turkmenistan" },
  Russia: { uz: "Rossiya", ru: "Россия", en: "Russia" },
  Turkey: { uz: "Turkiya", ru: "Турция", en: "Turkey" },
  "United Arab Emirates": { uz: "BAA", ru: "ОАЭ", en: "UAE" },
  India: { uz: "Hindiston", ru: "Индия", en: "India" },
  China: { uz: "Xitoy", ru: "Китай", en: "China" },
  "South Korea": { uz: "Janubiy Koreya", ru: "Южная Корея", en: "South Korea" },
  Germany: { uz: "Germaniya", ru: "Германия", en: "Germany" },
  "United Kingdom": { uz: "Buyuk Britaniya", ru: "Великобритания", en: "United Kingdom" },
  "United States": { uz: "AQSH", ru: "США", en: "United States" },
  Other: { uz: "Boshqa davlat", ru: "Другая страна", en: "Other country" },
};

export const GENDER_TEXT: Record<string, Text> = {
  female: { uz: "Ayol", ru: "Женщина", en: "Female" },
  male: { uz: "Erkak", ru: "Мужчина", en: "Male" },
};

export const DURATION_TEXT: Record<string, Text> = {
  few_days: { uz: "Bir necha kundan beri", ru: "Несколько дней", en: "For a few days" },
  few_weeks: { uz: "Bir necha haftadan beri", ru: "Несколько недель", en: "For a few weeks" },
  few_months: { uz: "Bir necha oydan beri", ru: "Несколько месяцев", en: "For a few months" },
  more_than_year: { uz: "Bir yildan koʻproq", ru: "Больше года", en: "For over a year" },
};

export const HOURS_TEXT: Record<string, Text> = {
  morning: { uz: "Ertalab qulay", ru: "Удобно утром", en: "Best in the morning" },
  afternoon: { uz: "Kunduzi qulay", ru: "Удобно днём", en: "Best in the afternoon" },
  evening: { uz: "Kechqurun qulay", ru: "Удобно вечером", en: "Best in the evening" },
};

/** Dates in the cabinet's language. */
export const DATE_LOCALE: Record<Lang, string> = { uz: "uz-Latn-UZ", ru: "ru-RU", en: "en-GB" };

/** The language to write to a patient in, guessed from their country (the clinic can switch it). */
export function patientLanguage(country: string): Lang {
  if (country === "Uzbekistan") return "uz";
  if (["Kazakhstan", "Kyrgyzstan", "Tajikistan", "Turkmenistan", "Russia"].includes(country)) return "ru";
  return "en";
}

/** The ready-made first answer to a patient: greeting, who writes, what they asked for, and a question to go on. */
export function replyTemplate(lang: Lang, p: { fullName: string; clinic: string; need: string }) {
  const first = p.fullName.trim().split(/\s+/)[0] || p.fullName;
  const need = p.need.trim().replace(/\s+/g, " ");
  const short = need.length > 110 ? `${need.slice(0, 107).trimEnd()}…` : need;
  if (lang === "uz") {
    return `Assalomu alaykum, ${first}! Bu — ${p.clinic}. MEDGUIDE UZ orqali yuborgan soʻrovingizni oldik${short ? `: «${short}»` : ""}. Sizga qachon qoʻngʻiroq qilsak qulay boʻladi?`;
  }
  if (lang === "ru") {
    return `Здравствуйте, ${first}! Это ${p.clinic}. Мы получили вашу заявку на MEDGUIDE UZ${short ? `: «${short}»` : ""}. Когда вам удобно поговорить?`;
  }
  return `Hello ${first}! This is ${p.clinic}. We have received your request on MEDGUIDE UZ${short ? `: “${short}”` : ""}. When would be a good time to talk?`;
}

export const REPLY_SUBJECT: Text = {
  uz: "MEDGUIDE UZ orqali yuborgan soʻrovingiz",
  ru: "Ваша заявка на MEDGUIDE UZ",
  en: "Your request on MEDGUIDE UZ",
};

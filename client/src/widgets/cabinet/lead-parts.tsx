import { useState } from "react";
import { Check, Copy, Phone } from "@phosphor-icons/react";
import { FaTelegramPlane } from "react-icons/fa";
import { IoLogoWhatsapp, IoMail } from "react-icons/io5";
import type { Lang, Text } from "@/shared/i18n/lang";
import { DATE_LOCALE } from "@/widgets/cabinet/lead-text";

/* Small pieces of a patient request, shared by the clinic cabinet and the moderation desk. */

// Written out by hand: browsers often have no Uzbek date words and fall back to English.
const UZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];

/** "5 daqiqa oldin" / "kecha, 14:20" for the last week, then the date; and the full date and time. */
export function when(lang: Lang, iso: string) {
  const date = new Date(iso);
  const hm = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  const sameYear = date.getFullYear() === new Date().getFullYear();
  const full = lang === "uz" ? `${date.getDate()}-${UZ_MONTHS[date.getMonth()]}, ${date.getFullYear()}, ${hm}` : date.toLocaleString(DATE_LOCALE[lang], { dateStyle: "long", timeStyle: "short" });
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(minutes / 1440);
  const pick = (text: Text) => text[lang];
  let short: string;
  if (minutes < 1) short = pick({ uz: "hozirgina", ru: "только что", en: "just now" });
  else if (minutes < 60) short = pick({ uz: `${minutes} daq. oldin`, ru: `${minutes} мин назад`, en: `${minutes} min ago` });
  else if (hours < 24) short = pick({ uz: `${hours} soat oldin`, ru: `${hours} ч назад`, en: `${hours} h ago` });
  else if (days < 2) short = pick({ uz: `kecha, ${hm}`, ru: `вчера, ${hm}`, en: `yesterday, ${hm}` });
  else if (days < 7) short = pick({ uz: `${days} kun oldin`, ru: `${days} дн. назад`, en: `${days} days ago` });
  else if (lang === "uz") short = `${date.getDate()}-${UZ_MONTHS[date.getMonth()].slice(0, 3)}${sameYear ? "" : ` ${date.getFullYear()}`}`;
  else short = date.toLocaleDateString(DATE_LOCALE[lang], { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
  return { short, full };
}

/** +998 90 123 45 67 / +7 701 000 00 01; any other number as it was typed. */
export function prettyPhone(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("998") && d.length === 12) return `+998 ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10)}`;
  if (d.startsWith("7") && d.length === 11) return `+7 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}`;
  return phone;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

export type Brand = "whatsapp" | "telegram" | "email";
export const BRAND_MARK = { whatsapp: IoLogoWhatsapp, telegram: FaTelegramPlane, email: IoMail } as const;
const isBrand = (method: string): method is Brand => method === "whatsapp" || method === "telegram" || method === "email";

/** How to reach the patient. WhatsApp, Telegram and email are their own marks (react-icons): in "dot" a white mark on a
 *  circle of the app's colour, in "mark" the mark alone in that colour. The phone is a plain line glyph. */
export function WayIcon({ method, look }: { method: string; look: "mark" | "dot" }) {
  if (!isBrand(method)) return <Phone className="lx-way-phone" size={look === "dot" ? 18 : 16} weight={look === "dot" ? "fill" : "bold"} aria-hidden="true" />;
  const Mark = BRAND_MARK[method];
  return (
    <span className={`lx-brand is-${look} is-${method}`} aria-hidden="true">
      <Mark size={look === "dot" ? 17 : 16} />
    </span>
  );
}

/** A round button that copies a value and shows a tick for a moment. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={`lx-round${done ? " is-done" : ""}`}
      aria-label={label}
      title={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          window.setTimeout(() => setDone(false), 1500);
        } catch {
          setDone(false);
        }
      }}
    >
      {done ? <Check size={18} weight="bold" /> : <Copy size={18} />}
    </button>
  );
}

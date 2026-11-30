export const DUPLICATE_WINDOW_MS = 24 * 60 * 60 * 1000;

export function isRecentDuplicate(createdAt: Date, now = new Date(), windowMs = DUPLICATE_WINDOW_MS) {
  return now.getTime() - createdAt.getTime() < windowMs;
}

const USERNAME = /^[A-Za-z][A-Za-z0-9_]{3,31}$/;
const PHONE = /^\+[0-9]{8,16}$/;

/** A phone number as "+" and digits; null when it is not one. */
export function normalizePhone(raw: string | null | undefined) {
  const phone = (raw ?? "").replace(/[^\d+]/g, "");
  return PHONE.test(phone) ? phone : null;
}

/** A Telegram username as patients type it ("@name", "name", "t.me/name", "https://t.me/name"), without the "@";
 *  "" when nothing was typed, null when it cannot be a username. */
export function normalizeTelegramUsername(raw: string | null | undefined) {
  const value = (raw ?? "").trim().replace(/^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\//i, "").replace(/^@/, "");
  if (!value) return "";
  return USERNAME.test(value) ? value : null;
}

export type TelegramContact = { username: string | null; phone: string | null };

// The patient's Telegram (username and the number their Telegram uses) has no columns of its own: it is kept as the
// last line of the request text, "Telegram: @name, +998901234567", so moderators, e-mails and notifications show it
// as it is, and the clinic cabinet reads it back out with splitTelegramLine.
const TELEGRAM_LINE = /(?:^|\n+)Telegram: ([^\n]+?)\s*$/;

export function withTelegramLine(text: string | null | undefined, contact: TelegramContact) {
  const body = (text ?? "").trim();
  const parts = [contact.username ? `@${contact.username}` : null, contact.phone].filter(Boolean);
  return parts.length ? [body, `Telegram: ${parts.join(", ")}`].filter(Boolean).join("\n\n") : body || null;
}

/** The request text without its Telegram line, and the username and number from that line (or nulls). */
export function splitTelegramLine(text: string | null): { text: string | null } & TelegramContact {
  const none = { text, username: null, phone: null };
  const match = text ? TELEGRAM_LINE.exec(text) : null;
  if (!text || !match) return none;
  const contact: TelegramContact = { username: null, phone: null };
  for (const part of match[1]!.split(", ")) {
    if (part.startsWith("@") && USERNAME.test(part.slice(1)) && !contact.username) contact.username = part.slice(1);
    else if (PHONE.test(part) && !contact.phone) contact.phone = part;
    else return none;
  }
  return { text: text.slice(0, match.index).trim() || null, ...contact };
}

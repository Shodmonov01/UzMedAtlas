import { useSyncExternalStore } from "react";

/** The clinics a visitor saved with the heart, newest first, kept in this browser only (no account needed).
 *  Stored by page address (slug) so a comparison link can be built from them. */
const KEY = "uma_saved_clinics";
/** At most this many are kept; saving one more drops the oldest. */
const LIMIT = 30;
const EMPTY: string[] = [];

let current: string[] = load();
const listeners = new Set<() => void>();

function load(): string[] {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(KEY) || "[]");
    if (!Array.isArray(raw)) return EMPTY;
    return [...new Set(raw.filter((slug): slug is string => typeof slug === "string" && slug.length > 0))].slice(0, LIMIT);
  } catch {
    return EMPTY;
  }
}

function commit(next: string[]) {
  current = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode or a full storage: the list still works until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab saved or removed a clinic: follow it here too.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    current = load();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function toggleSavedClinic(slug: string) {
  commit(current.includes(slug) ? current.filter((s) => s !== slug) : [slug, ...current].slice(0, LIMIT));
}

export function removeSavedClinic(slug: string) {
  commit(current.filter((s) => s !== slug));
}

/** The saved clinics' slugs, newest first; the component updates when the list changes (in any tab). */
export function useSavedClinics() {
  return useSyncExternalStore(subscribe, () => current, () => EMPTY);
}

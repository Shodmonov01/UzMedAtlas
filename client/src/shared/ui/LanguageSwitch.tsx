import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useLang, type SiteLang } from "@/shared/i18n/lang";

/** Round flags drawn on a 24 x 24 square that the button clips to a circle. */
const FLAGS: { value: SiteLang; name: string; flag: ReactNode }[] = [
  {
    value: "uz",
    name: "Oʻzbekcha",
    flag: (
      <>
        <rect width="24" height="8" fill="#0099b5" />
        <rect y="8" width="24" height="8" fill="#ffffff" />
        <rect y="16" width="24" height="8" fill="#1eb53a" />
        <rect y="7.6" width="24" height=".8" fill="#ce1126" />
        <rect y="15.6" width="24" height=".8" fill="#ce1126" />
        <circle cx="6.4" cy="4" r="2.6" fill="#ffffff" />
        <circle cx="7.4" cy="4" r="2.2" fill="#0099b5" />
        <g fill="#ffffff">
          <circle cx="10.6" cy="2.4" r=".5" />
          <circle cx="12.6" cy="2.4" r=".5" />
          <circle cx="14.6" cy="2.4" r=".5" />
          <circle cx="10.6" cy="4.2" r=".5" />
          <circle cx="12.6" cy="4.2" r=".5" />
          <circle cx="14.6" cy="4.2" r=".5" />
          <circle cx="10.6" cy="6" r=".5" />
          <circle cx="12.6" cy="6" r=".5" />
          <circle cx="14.6" cy="6" r=".5" />
        </g>
      </>
    ),
  },
  {
    value: "ru",
    name: "Русский",
    flag: (
      <>
        <rect width="24" height="8" fill="#ffffff" />
        <rect y="8" width="24" height="8" fill="#0039a6" />
        <rect y="16" width="24" height="8" fill="#d52b1e" />
      </>
    ),
  },
  {
    value: "en",
    name: "English",
    flag: (
      <>
        <rect width="24" height="24" fill="#012169" />
        <path d="M0 0 24 24M24 0 0 24" stroke="#ffffff" strokeWidth="4.8" />
        <path d="M0 0 24 24M24 0 0 24" stroke="#c8102e" strokeWidth="1.6" />
        <path d="M12 0v24M0 12h24" stroke="#ffffff" strokeWidth="7" />
        <path d="M12 0v24M0 12h24" stroke="#c8102e" strokeWidth="4" />
      </>
    ),
  },
  {
    value: "kk",
    name: "Қазақша",
    flag: (
      <>
        <rect width="24" height="24" fill="#00afca" />
        <g stroke="#fec50c" strokeWidth="1.1" strokeLinecap="round">
          <path d="M12 3.4v2M12 13.6v2M5.9 9.5h2M16.1 9.5h2M7.7 5.2l1.4 1.4M14.9 12.4l1.4 1.4M16.3 5.2l-1.4 1.4M9.1 12.4l-1.4 1.4" />
        </g>
        <circle cx="12" cy="9.5" r="3" fill="#fec50c" />
        <path d="M4.6 14.2c2.2 3.6 4.8 4 7.4 5.6 2.600-1.600 5.200-2 7.400-5.600-2.200 1.700-4.900 1.900-7.400 3.300-2.500-1.400-5.200-1.600-7.400-3.300z" fill="#fec50c" />
      </>
    ),
  },
  {
    value: "tr",
    name: "Türkçe",
    flag: (
      <>
        <rect width="24" height="24" fill="#e30a17" />
        <circle cx="9.6" cy="12" r="5.4" fill="#ffffff" />
        <circle cx="11" cy="12" r="4.3" fill="#e30a17" />
        <path d="m13.600 12 4.700-1.530-2.900 4V9.530l2.900 4z" fill="#ffffff" />
      </>
    ),
  },
  {
    value: "de",
    name: "Deutsch",
    flag: (
      <>
        <rect width="24" height="8" fill="#000000" />
        <rect y="8" width="24" height="8" fill="#dd0000" />
        <rect y="16" width="24" height="8" fill="#ffce00" />
      </>
    ),
  },
  {
    value: "zh",
    name: "中文",
    flag: (
      <>
        <rect width="24" height="24" fill="#ee1c25" />
        <path d="m8.500 6.500 1.350 4.150h4.360l-3.530 2.560 1.350 4.150L8.500 14.800l-3.530 2.560 1.350-4.150-3.530-2.560h4.360z" fill="#ffff00" />
        <g fill="#ffff00">
          <circle cx="15" cy="5.600" r=".95" />
          <circle cx="17.700" cy="8.300" r=".95" />
          <circle cx="17.900" cy="12" r=".95" />
          <circle cx="15.800" cy="15" r=".95" />
        </g>
      </>
    ),
  },
];

/** The site language as a dropdown: the current language's round flag (no arrow) opens a small white list of
 *  the languages offered here (flag and name). It closes on a pick, on Escape, on a click anywhere else and when the page
 *  scrolls. */
export function LanguageSwitch({ className = "" }: { className?: string }) {
  const { lang, setLang, langs, t } = useLang();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = FLAGS.find((item) => item.value === lang) ?? FLAGS[0];

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    // Scrolling the page closes the list too (a few pixels of drift are allowed, so a trackpad tremor does not).
    const startY = window.scrollY;
    const onScroll = () => {
      if (Math.abs(window.scrollY - startY) > 8) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
    };
  }, [open]);

  return (
    <div ref={root} className={`lang-switch${open ? " is-open" : ""} ${className}`}>
      <button
        type="button"
        className="lang-switch-trigger"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`${t({ ru: "Язык сайта", uz: "Sayt tili", en: "Site language" })}: ${current.name}`}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="lang-flag">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {current.flag}
          </svg>
        </span>
      </button>
      <ul id={listId} className="lang-switch-menu" hidden={!open}>
        {FLAGS.filter((item) => langs.includes(item.value)).map((item) => (
          <li key={item.value}>
            <button
              type="button"
              lang={item.value}
              aria-pressed={lang === item.value}
              className={lang === item.value ? "is-active" : undefined}
              onClick={() => {
                setOpen(false);
                setLang(item.value);
              }}
            >
              <span className="lang-flag">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  {item.flag}
                </svg>
              </span>
              {item.name}
              <svg className="lang-switch-check" viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
                <path d="m5 12.5 4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

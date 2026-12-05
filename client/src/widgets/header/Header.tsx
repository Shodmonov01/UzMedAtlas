import { Link, useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { AirplaneTilt, Bed, Buildings, Heart, InstagramLogo, PaperPlaneTilt, UsersThree, type Icon as PhosphorIcon } from "@phosphor-icons/react";
import { ScrollTrigger, glideTo, gsap, useGSAP } from "@/shared/lib/gsap";
import { ArrowIcon } from "@/shared/ui/ArrowIcon";
import { LanguageSwitch } from "@/shared/ui/LanguageSwitch";
import { useLang, type Text } from "@/shared/i18n/lang";
import { useSavedClinics } from "@/shared/lib/saved-clinics";
import { CONTACTS } from "@/widgets/home/Contacts";

// Sections of the home page, in page order, linked from the nav.
const SECTIONS: { id: string; label: Text; icon: PhosphorIcon }[] = [
  { id: "medtourism", label: { ru: "Медтуризм", uz: "Tibbiy turizm", en: "Medical travel" }, icon: AirplaneTilt },
  { id: "catalog", label: { ru: "Каталог клиник", uz: "Klinikalar", en: "Clinics" }, icon: Buildings },
  { id: "hotels", label: { ru: "Отели", uz: "Mehmonxonalar", en: "Hotels" }, icon: Bed },
  { id: "team", label: { ru: "Команда", uz: "Jamoa", en: "Team" }, icon: UsersThree },
];
const FIND_CLINIC: Text = { ru: "Найти клинику", uz: "Klinika topish", en: "Find a clinic" };
const BRAND: { title: Text; sub: Text; full: Text } = {
  title: { ru: "Ассоциация", uz: "Tibbiyot tashkilotlari", en: "Association" },
  sub: { ru: "медицинских организаций", uz: "assotsiatsiyasi", en: "of Medical Organizations" },
  full: { ru: "Ассоциация медицинских организаций", uz: "Tibbiyot tashkilotlari assotsiatsiyasi", en: "Association of Medical Organizations" },
};
// The phone menu lists the nav's sections and then the questions and the contacts further down the home page.
const MENU: { id: string; label: Text }[] = [
  ...SECTIONS,
  { id: "faq", label: { ru: "Вопросы и ответы", uz: "Savol-javob", en: "FAQ" } },
  { id: "contacts", label: { ru: "Контакты", uz: "Kontaktlar", en: "Contacts" } },
];
// The association's contacts, the same as in the Contacts section.
const phone = CONTACTS.find((item) => item.href.startsWith("tel:"));
const email = CONTACTS.find((item) => item.href.startsWith("mailto:"));
const telegram = CONTACTS.find((item) => item.href.includes("t.me"));
const instagram = CONTACTS.find((item) => item.href.includes("instagram"));

/** On the home page a section link glides to its section and leaves the URL (and the catalog filters in it) alone.
 *  Elsewhere the click goes through and the router opens the home page at that section. */
function goToSection(event: MouseEvent<HTMLAnchorElement>, id: string) {
  if (glideTo(id)) event.preventDefault();
}

export function Header() {
  const { lang, t } = useLang();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // A solid white bar at the top. On the home page it is see-through over the hero only while the page is at its very
  // top; as soon as the reader scrolls it is white. It slides away while the reader scrolls down and comes back as soon
  // as they scroll up.
  const [scrolled, setScrolled] = useState(false);
  const [overFilm, setOverFilm] = useState(pathname === "/");
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const saved = useSavedClinics();
  // The section the reader is in, highlighted in the nav.
  const [active, setActive] = useState("");
  const navRef = useRef<HTMLElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);

  // The current link sits on a soft pill that glides to the next current link (instantly with reduced motion,
  // and in place the first time it appears); with no current link the pill fades out.
  const placePill = useCallback((animate: boolean) => {
    const nav = navRef.current;
    const pill = indicatorRef.current;
    if (!nav || !pill) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const link = nav.querySelector<HTMLElement>("a.is-active");
    if (!link) {
      gsap.to(pill, { autoAlpha: 0, duration: still ? 0 : 0.3, overwrite: true });
      return;
    }
    const target = { x: link.offsetLeft, width: link.offsetWidth, autoAlpha: 1 };
    const shown = Number(gsap.getProperty(pill, "opacity")) > 0.05;
    if (!animate || still || !shown) gsap.set(pill, { ...target, overwrite: true });
    else gsap.to(pill, { ...target, duration: 0.6, ease: "expo.out", overwrite: true });
  }, []);

  useEffect(() => placePill(true), [active, pathname, lang, placePill]);

  useEffect(() => {
    const pill = indicatorRef.current;
    const onResize = () => placePill(false);
    window.addEventListener("resize", onResize);
    void document.fonts?.ready.then(() => placePill(false));
    return () => {
      window.removeEventListener("resize", onResize);
      if (pill) gsap.killTweensOf(pill);
    };
  }, [placePill]);

  useGSAP(
    () => {
      const update = (y: number) => {
        setScrolled(y > 24);
        setOverFilm(pathname === "/" && y <= 24);
        // Near the top the bar is always shown; further down it hides on the way down and returns on the way up
        // (small jitters of a few pixels are ignored).
        const delta = y - lastY.current;
        if (y < 120) setHidden(false);
        else if (delta > 4) setHidden(true);
        else if (delta < -4) setHidden(false);
        if (y < 120 || Math.abs(delta) > 4) lastY.current = y;
        // The last section whose top has passed the upper third of the screen (the questions and the contacts count too,
        // so the phone menu marks them; the nav has no link for them and its pill simply fades).
        let current = "";
        for (const { id } of MENU) {
          const el = document.getElementById(id);
          if (el && el.getBoundingClientRect().top < window.innerHeight / 3) current = id;
        }
        setActive(current);
      };
      ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate: (self) => update(self.scroll()),
        onRefresh: (self) => update(self.scroll()),
      });
      update(window.scrollY);
    },
    { dependencies: [pathname], revertOnUpdate: true },
  );

  // Sticky bars under the header (the clinic page's section bar) move up into its place while it is away.
  const away = hidden && !menuOpen;
  useEffect(() => {
    document.documentElement.classList.toggle("is-header-hidden", away);
    return () => document.documentElement.classList.remove("is-header-hidden");
  }, [away]);

  // While the full-screen menu is open the page under it stays put; Esc or a wide screen closes it.
  useEffect(() => {
    if (!menuOpen) return;
    const root = document.documentElement;
    root.classList.add("is-menu-open");
    const close = () => setMenuOpen(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const wide = window.matchMedia("(min-width: 1180px)");
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", close);
    return () => {
      root.classList.remove("is-menu-open");
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", close);
    };
  }, [menuOpen]);

  // A menu link closes the menu and frees the page at once, so the glide to its section can start right away.
  const closeMenu = () => {
    document.documentElement.classList.remove("is-menu-open");
    setMenuOpen(false);
  };

  return (
    <header className={`site-header${scrolled ? " is-scrolled" : ""}${overFilm ? " is-over-film" : ""}${away ? " is-hidden" : ""}${menuOpen ? " is-open" : ""}`}>
      <div className="site-header-bar">
        <Link
          to="/"
          className="site-brand"
          // Always back to the very top of the home page: from another page it opens at the top, and on the home page
          // itself the page glides up smoothly instead of jumping.
          resetScroll
          onClick={(event) => {
            setMenuOpen(false);
            if (pathname === "/" && glideTo(0)) event.preventDefault();
          }}
        >
          <img src="/brand/logo.svg?v=2" alt="" width={40} height={40} className="site-logo-mark" />
          <span className="site-brand-text">
            <strong>{t(BRAND.title)}</strong>
            <span>{t(BRAND.sub)}</span>
          </span>
        </Link>
        <nav ref={navRef} className="site-nav" aria-label={t({ ru: "Разделы", uz: "Boʻlimlar", en: "Sections" })}>
          <span ref={indicatorRef} className="site-nav-indicator" aria-hidden="true" />
          {SECTIONS.map((section) => (
            <Link
              key={section.id}
              to="/"
              hash={section.id}
              className={active === section.id ? "is-active" : undefined}
              onClick={(event) => goToSection(event, section.id)}
            >
              {t(section.label)}
            </Link>
          ))}
        </nav>
        <div className="site-header-end">
          {/* The language comes first; the two buttons (saved, find a clinic) sit side by side after it. */}
          <LanguageSwitch className="site-header-lang" />
          {/* Only once something is saved: the heart with the count leads to the saved clinics and the comparison. */}
          {saved.length ? (
            <Link
              to="/saved"
              className={`site-saved${pathname === "/saved" || pathname === "/compare" ? " is-active" : ""}`}
              aria-label={t({ ru: `Сохранённые клиники: ${saved.length}`, uz: `Saqlangan klinikalar: ${saved.length}`, en: `Saved clinics: ${saved.length}` })}
              title={t({ ru: "Сохранённые", uz: "Saqlanganlar", en: "Saved" })}
              onClick={() => setMenuOpen(false)}
            >
              <Heart size={18} weight="fill" aria-hidden="true" />
              <span className="site-saved-label">{t({ ru: "Сохранённые", uz: "Saqlanganlar", en: "Saved" })}</span>
              <span key={saved.length} className="site-saved-count">
                {saved.length}
              </span>
            </Link>
          ) : null}
          {/* The main action opens the clinic catalog; the sign-in for clinics lives in the footer. */}
          <Link to="/" hash="catalog" className="site-header-action" onClick={(event) => goToSection(event, "catalog")}>
            {t(FIND_CLINIC)}
            <span className="site-header-action-icon">
              <ArrowIcon />
            </span>
          </Link>
          <button
            type="button"
            className="site-menu-button"
            aria-expanded={menuOpen}
            aria-controls="site-menu"
            aria-label={menuOpen ? t({ ru: "Закрыть меню", uz: "Menyuni yopish", en: "Close menu" }) : t({ ru: "Открыть меню", uz: "Menyuni ochish", en: "Open menu" })}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span />
            <span />
          </button>
        </div>
      </div>
      {/* Phones and tablets: the menu fills the screen in ink, as on uztta.uz. It opens downwards from the top, the
          sections rise one after another as large numbered words, and the contacts sit at the bottom. Over it the bar
          shows only the logo and the cross. */}
      <div id="site-menu" className="site-menu" inert={!menuOpen}>
        <div className="site-menu-inner">
          <nav aria-label={t({ ru: "Разделы", uz: "Boʻlimlar", en: "Sections" })}>
            <ol className="site-menu-list">
              {MENU.map((item, i) => (
                <li key={item.id} style={{ ["--i" as string]: i }}>
                  <Link
                    to="/"
                    hash={item.id}
                    className={active === item.id ? "is-active" : undefined}
                    onClick={(event) => {
                      closeMenu();
                      goToSection(event, item.id);
                    }}
                  >
                    <span className="site-menu-num">{String(i + 1).padStart(2, "0")}</span>
                    <span className="site-menu-word">{t(item.label)}</span>
                  </Link>
                </li>
              ))}
              {/* Phones keep the saved clinics in the menu (the bar has no room for them); wider bars show the heart. */}
              {saved.length ? (
                <li className="site-menu-saved" style={{ ["--i" as string]: MENU.length }}>
                  <Link to="/saved" className={pathname === "/saved" || pathname === "/compare" ? "is-active" : undefined} onClick={closeMenu}>
                    <span className="site-menu-num">{String(MENU.length + 1).padStart(2, "0")}</span>
                    <span className="site-menu-word">
                      {t({ ru: "Сохранённые", uz: "Saqlanganlar", en: "Saved" })}
                      <sup className="site-menu-count">{saved.length}</sup>
                    </span>
                  </Link>
                </li>
              ) : null}
            </ol>
          </nav>
          <div className="site-menu-foot">
            <p className="site-menu-label">{t({ ru: "Связаться", uz: "Bogʻlanish", en: "Get in touch" })}</p>
            {phone ? (
              <a href={phone.href} className="site-menu-phone">
                {t(phone.value)}
              </a>
            ) : null}
            {email ? (
              <a href={email.href} className="site-menu-mail">
                {t(email.value)}
              </a>
            ) : null}
            <div className="site-menu-social">
              {telegram ? (
                <a href={telegram.href} target="_blank" rel="noopener noreferrer">
                  <PaperPlaneTilt size={20} aria-hidden="true" />
                  Telegram
                </a>
              ) : null}
              {instagram ? (
                <a href={instagram.href} target="_blank" rel="noopener noreferrer">
                  <InstagramLogo size={20} aria-hidden="true" />
                  Instagram
                </a>
              ) : null}
            </div>
            <p className="site-menu-copy">
              © {new Date().getFullYear()} {t(BRAND.full)}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}

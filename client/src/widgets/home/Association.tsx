import { useRef } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import { MOTION_OK, ScrollTrigger, gsap, useGSAP } from "@/shared/lib/gsap";
import { useLang } from "@/shared/i18n/lang";

/** The association's site in the reader's language (its Uzbek version is at /oz/). */
const SITE: Record<"ru" | "uz" | "en", string> = {
  ru: "https://uztta.uz/",
  uz: "https://uztta.uz/oz/",
  en: "https://uztta.uz/en/",
};

type Corner = "tl" | "br";

/** The faint field of small dot marks in two corners of the card, the same as the MEDGUIDE UZ card on uztta.uz
 *  (its TileBackdrop, compact): a 5×4 grid thinned out away from the corner, each mark a little moved, turned and
 *  shrunk, with its own tone. A seeded random keeps the pattern the same on every visit. */
const COLS = 5;
const ROWS = 4;
const TONES = [0.22, 0.28, 0.34, 0.4];
const SCALES = [1, 0.9, 0.75];

function seeded(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tiles(corner: Corner, seed: number) {
  const rand = seeded(seed);
  const out: { row: number; col: number; tone: number; scale: number; turn: number; dx: number; dy: number; phase: number }[] = [];
  for (let row = 1; row <= ROWS; row++) {
    for (let col = 1; col <= COLS; col++) {
      const dx = corner === "tl" ? (col - 1) / (COLS - 1) : (COLS - col) / (COLS - 1);
      const dy = corner === "tl" ? (row - 1) / (ROWS - 1) : (ROWS - row) / (ROWS - 1);
      if (rand() > 0.95 - Math.hypot(dx, dy) * 0.45) continue;
      out.push({
        row,
        col,
        tone: TONES[Math.floor(rand() * TONES.length)],
        scale: SCALES[Math.floor(rand() * SCALES.length)],
        turn: Math.floor(rand() * 4) * 11.25,
        dx: (rand() - 0.5) * 0.9,
        dy: (rand() - 0.5) * 0.9,
        phase: -(1 - Math.hypot(dx, dy) / Math.SQRT2) * 6 - rand() * 0.8,
      });
    }
  }
  return out;
}

const PATCHES: { corner: Corner; tiles: ReturnType<typeof tiles> }[] = [
  { corner: "tl", tiles: tiles("tl", 41) },
  { corner: "br", tiles: tiles("br", 43) },
];

/** Home page, after visa-free entry and before the FAQ: the card that leads to the association's site, uztta.uz.
 *  Built like the MEDGUIDE UZ card on uztta.uz that leads here: centred dot mark, the name in large type, one line,
 *  an ink button and the address under it; the whole card is the link. */
export function Association() {
  const { lang, t } = useLang();
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.from(".assoc-card", { y: 32, autoAlpha: 0, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ".assoc-card", start: "top 85%", once: true } });
        // The corner marks breathe only while the card is on screen.
        ScrollTrigger.create({ trigger: ".assoc-card", toggleClass: "is-onscreen" });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="association" className="assoc" aria-label={t({ ru: "Ассоциация медицинских организаций Узбекистана", uz: "Oʻzbekiston tibbiyot tashkilotlari assotsiatsiyasi", en: "Association of Medical Organizations of Uzbekistan" })}>
      <div className="wrap">
        <a className="assoc-card" href={SITE[lang]} target="_blank" rel="noopener" aria-label={t({ ru: "Перейти на uztta.uz", uz: "uztta.uz saytiga oʻtish", en: "Visit uztta.uz" })}>
          <span className="assoc-tiles" aria-hidden="true">
            {PATCHES.map(({ corner, tiles: patch }) => (
              <span key={corner} className={`assoc-patch is-${corner}`}>
                {patch.map((tile) => (
                  <img
                    key={`${tile.row}-${tile.col}`}
                    src="/brand/logo.svg?v=2"
                    alt=""
                    decoding="async"
                    draggable={false}
                    style={{
                      gridRow: tile.row,
                      gridColumn: tile.col,
                      translate: `calc(var(--tile) * ${tile.dx.toFixed(2)}) calc(var(--tile) * ${tile.dy.toFixed(2)})`,
                      rotate: `${tile.turn}deg`,
                      scale: String(tile.scale),
                      opacity: tile.tone,
                      ["--tone" as string]: tile.tone,
                      animationDelay: `${tile.phase.toFixed(2)}s`,
                    }}
                  />
                ))}
              </span>
            ))}
          </span>

          <img className="assoc-mark" src="/brand/logo.svg?v=2" alt="" width={64} height={64} />

          <span className="assoc-name">
            {lang === "uz" ? (
              <>
                <em>Oʻzbekiston</em> tibbiyot tashkilotlari assotsiatsiyasi
              </>
            ) : lang === "ru" ? (
              <>
                Ассоциация медицинских организаций <em>Узбекистана</em>
              </>
            ) : (
              <>
                Association of Medical Organizations of <em>Uzbekistan</em>
              </>
            )}
          </span>

          <span className="assoc-lead">
            {t({
              ru: "Профессиональное объединение государственных и частных медицинских учреждений страны.",
              uz: "Mamlakatdagi davlat va xususiy tibbiyot muassasalarining kasbiy birlashmasi.",
              en: "A professional union of the country’s public and private medical institutions.",
            })}
          </span>

          <span className="assoc-button">
            {t({ ru: "Перейти на сайт", uz: "Saytga oʻtish", en: "Visit the website" })}
            <span className="assoc-button-arrow">
              <ArrowUpRight size={18} weight="bold" />
            </span>
          </span>
          <span className="assoc-domain">uztta.uz</span>
        </a>
      </div>
    </section>
  );
}

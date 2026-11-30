import { useMemo, useRef, useState } from "react";
import { Baby, Bone, Brain, Dna, Drop, Eye, FirstAidKit, GenderFemale, Heartbeat, PersonSimpleWalk, Pill, Scan, Stethoscope, Tooth, type Icon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { countWord, localText, useLang } from "@/shared/i18n/lang";
import { ArrowIcon } from "@/shared/ui/ArrowIcon";
import { fetchSpecialties, type Specialty } from "@/shared/api/client";
import { MOTION_OK, ScrollTrigger, gsap, useGSAP } from "@/shared/lib/gsap";

type Props = { onPick: (slug: string) => void };

// Each row repeats its directions so it stays wider than the screen while it loops.
const COPIES = 4;
// Drift speed in px per millisecond (about 45 px a second), and the most a fast scroll adds on top.
const DRIFT = 0.045;
const MAX_BOOST = 0.6;
// Phones show this many direction cards before "Show all".
const CARDS = 8;
// An icon for each direction of treatment; others get the stethoscope.
const ICONS: Record<string, Icon> = {
  cardiology: Heartbeat,
  neurology: Brain,
  orthopedics: Bone,
  ophthalmology: Eye,
  dentistry: Tooth,
  urology: Drop,
  gynecology: GenderFemale,
  pediatrics: Baby,
  surgery: FirstAidKit,
  oncology: Dna,
  gastroenterology: Pill,
  diagnostics: Scan,
  rehabilitation: PersonSimpleWalk,
};

/** Every direction of treatment, as two full-width rows of large words that drift on their own in opposite
 *  directions, without end: the first row (ink) to the left, the second (muted) to the right, a small logo mark
 *  between the words. Scrolling speeds them up for a moment, then they settle back to their drift; they only move
 *  while the section is on screen. Each word opens the catalog filtered to its direction (no hover effect).
 *  With reduced motion the rows stand still and wrap, each direction shown once. Phones get the directions as cards
 *  instead (DirectionCards), so the rows only move on wider screens. */
export function Directions({ onPick }: Props) {
  const { lang } = useLang();
  const root = useRef<HTMLElement>(null);
  const specialties = useQuery({ queryKey: ["specialties"], queryFn: fetchSpecialties });
  const items = specialties.data || [];
  const half = Math.ceil(items.length / 2);
  const rows = [items.slice(0, half), items.slice(half)].filter((row) => row.length);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(`${MOTION_OK} and (min-width: 768px)`, () => {
        // Each row loops over the width of one copy of its words, so the wrap from one end to the other is seamless.
        const lanes = gsap.utils.toArray<HTMLElement>(".directions-row").map((row, i) => ({
          row,
          dir: i % 2 === 0 ? -1 : 1,
          x: 0,
          span: 0,
          set: gsap.quickSetter(row, "x", "px"),
        }));
        const measure = () => {
          lanes.forEach((lane, i) => {
            const words = lane.row.children as HTMLCollectionOf<HTMLElement>;
            const perCopy = Number(lane.row.dataset.count) || 0;
            lane.span = perCopy && words[perCopy] ? words[perCopy].offsetLeft - words[0].offsetLeft : 0;
            // The second row starts half a copy in, so the two rows never line up.
            if (i % 2 === 1 && lane.x === 0) lane.x = -lane.span / 2;
          });
        };
        measure();

        // The boost a scroll asks for (`wanted`) and the one the words move with (`boost`), which eases toward it: a
        // phone's scroll velocity jumps from frame to frame, and taken as is it would jerk the words. Both are frame-rate
        // independent (60 or 120 Hz screens).
        let wanted = 0;
        let boost = 0;
        const watch = ScrollTrigger.create({
          trigger: root.current,
          start: "top bottom",
          end: "bottom top",
          onUpdate: (self) => {
            wanted = Math.min(Math.abs(self.getVelocity()) / 4000, MAX_BOOST);
          },
          onRefresh: measure,
        });
        const tick = (_time: number, delta: number) => {
          const frames = Math.min(delta, 50) / (1000 / 60);
          boost += (wanted - boost) * Math.min(1, 0.1 * frames);
          wanted *= Math.pow(0.92, frames);
          if (!watch.isActive) return;
          const step = (DRIFT + boost) * Math.min(delta, 50);
          lanes.forEach((lane) => {
            if (!lane.span) return;
            lane.x = gsap.utils.wrap(-lane.span, 0, lane.x + lane.dir * step);
            lane.set(lane.x);
          });
        };
        gsap.ticker.add(tick);
        return () => gsap.ticker.remove(tick);
      });
    },
    { scope: root, dependencies: [items.length], revertOnUpdate: true },
  );

  if (specialties.isError) return null;

  return (
    <section ref={root} className="directions" aria-labelledby="directions-title">
      <div className="directions-head wrap">
        <h2 id="directions-title" className="section-title">
          {lang === "uz" ? (
            <>
              Davolash <em>yoʻnalishlari</em>
            </>
          ) : lang === "en" ? (
            <>
              Treatment <em>specialties</em>
            </>
          ) : (
            <>
              Направления <em>лечения</em>
            </>
          )}
        </h2>
        <p className="section-lead">
          {lang === "uz"
            ? "Yoʻnalishni tanlang, biz u bilan ishlaydigan klinikalarni koʻrsatamiz."
            : lang === "en"
              ? "Pick a specialty and we will show the clinics that work in it."
              : "Выберите направление, и мы покажем клиники, которые с ним работают."}
        </p>
      </div>

      <div className="directions-rows">
        {rows.length ? (
          rows.map((row, i) => <DirectionsRow key={i} items={row} muted={i % 2 === 1} onPick={onPick} />)
        ) : (
          <div className="directions-row" aria-hidden="true">
            {[220, 300, 260, 320, 240].map((width, i) => (
              <span key={i} className="direction-skeleton" style={{ width }} />
            ))}
          </div>
        )}
      </div>

      {items.length ? <DirectionCards items={items} onPick={onPick} /> : null}
    </section>
  );
}

/** A long one-word name ("Gastroenterologiya") may break before its "-logy" ending, with a hyphen, instead of anywhere
 *  inside the word: a half-width card on a small phone is narrower than the word. */
function softBreak(name: string) {
  return name.length > 12 && !name.includes(" ") ? name.replace(/(logiya|логия|logy)$/i, "\u00AD$1") : name;
}

/** Phones: the directions as cards, two to a row, the ones with the most clinics first. */
function DirectionCards({ items, onPick }: { items: Specialty[]; onPick: (slug: string) => void }) {
  const { lang, t } = useLang();
  const [all, setAll] = useState(false);
  const sorted = useMemo(() => [...items].sort((a, b) => (b.clinicCount ?? 0) - (a.clinicCount ?? 0)), [items]);
  const shown = all ? sorted : sorted.slice(0, CARDS);
  return (
    <div className="directions-grid wrap">
      <ul className="directions-cards">
        {shown.map((item) => {
          const Glyph = ICONS[item.slug] ?? Stethoscope;
          const count = item.clinicCount ?? 0;
          return (
            <li key={item.slug}>
              <button type="button" className="direction-card" onClick={() => onPick(item.slug)}>
                <span className="direction-card-icon" aria-hidden="true">
                  <Glyph size={24} weight="duotone" />
                </span>
                <span className="direction-card-arrow" aria-hidden="true">
                  <ArrowIcon size={13} />
                </span>
                <span className="direction-card-text">
                  <span className="direction-card-name">{softBreak(localText(lang, item, "name"))}</span>
                  {count ? (
                    <span className="direction-card-count">
                      {count} {countWord(lang, count, { ru: ["клиника", "клиники", "клиник"], uz: "ta klinika", en: ["clinic", "clinics"] })}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {sorted.length > CARDS ? (
        <div className="directions-more">
          <button type="button" className="pill-btn is-outline" aria-expanded={all} onClick={() => setAll((open) => !open)}>
            {all
              ? t({ ru: "Свернуть", uz: "Yigʻish", en: "Show less" })
              : t({ ru: `Показать все (${sorted.length})`, uz: `Barchasini koʻrsatish (${sorted.length})`, en: `Show all (${sorted.length})` })}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** One row: the directions, then repeats that only fill the row (hidden from assistive tech and the keyboard). */
function DirectionsRow({ items, muted, onPick }: { items: Specialty[]; muted: boolean; onPick: (slug: string) => void }) {
  const { lang } = useLang();
  return (
    <ul className={`directions-row${muted ? " is-muted" : ""}`} data-count={items.length}>
      {Array.from({ length: COPIES }, (_, copy) =>
        items.map((item) => (
          <li key={`${copy}-${item.slug}`} className={copy ? "is-repeat" : undefined} aria-hidden={copy ? true : undefined}>
            <button
              type="button"
              className="direction-link"
              tabIndex={copy ? -1 : undefined}
              title={localText(lang, item, "description") || undefined}
              onClick={() => onPick(item.slug)}
            >
              {localText(lang, item, "name")}
            </button>
          </li>
        )),
      )}
    </ul>
  );
}

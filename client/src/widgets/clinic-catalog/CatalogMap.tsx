import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { MapPin, X } from "@phosphor-icons/react";
import type { ClinicListItem } from "@/shared/api/client";
import { cityName } from "@/shared/lib/cities";
import { distanceKm, formatDistance, placed, type LatLng, type PlacedPoint } from "@/shared/lib/geo";
import { TASHKENT, loadYandexMaps, type YMapsApi, type YMapsClusterer, type YMapsMap, type YMapsPlacemark } from "@/shared/lib/yandex-maps";
import { clinicName, localText, useLang } from "@/shared/i18n/lang";
import { ArrowIcon } from "@/shared/ui/ArrowIcon";
import { FitImage } from "@/shared/ui/FitImage";

/** One pin: a clinic's branch with its place. */
type Spot = { key: string; clinic: ClinicListItem; point: PlacedPoint };

const PIN = "#369265";
const PIN_SELECTED = "#0187c5";

/** The catalog as a map: a pin for every branch of the clinics found (pins close together gather into a numbered
 *  circle that opens as you zoom in), the visitor's own place when they asked for the nearest clinics. A pin opens a
 *  small card at the bottom of the map with the clinic and a way to its page. The wheel scrolls the page, not the map. */
export function CatalogMap({ clinics, here }: { clinics: ClinicListItem[]; here: LatLng | null }) {
  const { lang, t } = useLang();
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<{ ymaps: YMapsApi; map: YMapsMap; clusterer: YMapsClusterer } | null>(null);
  const marks = useRef(new Map<string, YMapsPlacemark>());
  const hereMark = useRef<YMapsPlacemark | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<Spot | null>(null);

  // A clinic's branches in one building share a single pin.
  const spots = useMemo(() => {
    const list: Spot[] = [];
    for (const clinic of clinics) {
      const seen = new Set<string>();
      for (const point of placed(clinic.points)) {
        const at = `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`;
        if (seen.has(at)) continue;
        seen.add(at);
        list.push({ key: `${clinic.id}:${point.id}`, clinic, point });
      }
    }
    return list;
  }, [clinics]);

  // The map itself, once.
  useEffect(() => {
    let cancelled = false;
    const pins = marks.current;
    loadYandexMaps()
      .then((ymaps) => {
        if (cancelled || !box.current) return;
        const map = new ymaps.Map(box.current, { center: TASHKENT, zoom: 11, controls: ["zoomControl"] }, { suppressMapOpenBlock: true });
        map.behaviors.disable("scrollZoom");
        const clusterer = new ymaps.Clusterer({ preset: "islands#invertedGreenClusterIcons", clusterIconColor: PIN, hasBalloon: false, hasHint: false, gridSize: 72 });
        map.geoObjects.add(clusterer);
        map.events.add("click", () => setSelected(null));
        api.current = { ymaps, map, clusterer };
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      api.current?.map.destroy();
      api.current = null;
      pins.clear();
      hereMark.current = null;
    };
  }, []);

  // The pins, again whenever the search changes; the view fits them (or the visitor and their nearest clinic).
  useEffect(() => {
    if (!ready || !api.current) return;
    const { ymaps, map, clusterer } = api.current;
    clusterer.removeAll();
    marks.current.clear();
    const pins = spots.map((spot) => {
      const mark = new ymaps.Placemark([spot.point.lat, spot.point.lng], { hintContent: clinicName(spot.clinic, lang) }, { preset: "islands#dotIcon", iconColor: PIN });
      mark.events.add("click", () => setSelected(spot));
      marks.current.set(spot.key, mark);
      return mark;
    });
    clusterer.add(pins);
    setSelected((current) => (current && marks.current.has(current.key) ? current : null));

    if (hereMark.current) map.geoObjects.remove(hereMark.current);
    hereMark.current = null;
    if (here) {
      hereMark.current = new ymaps.Placemark([here.lat, here.lng], { hintContent: t({ ru: "Вы здесь", uz: "Siz shu yerdasiz", en: "You are here" }) }, { preset: "islands#blueCircleDotIcon", zIndex: 1000 });
      map.geoObjects.add(hereMark.current);
    }

    const nearest = here ? spots.reduce<Spot | null>((best, spot) => (!best || distanceKm(here, spot.point) < distanceKm(here, best.point) ? spot : best), null) : null;
    const corners: [number, number][] = nearest && here ? [[here.lat, here.lng], [nearest.point.lat, nearest.point.lng]] : spots.map((s) => [s.point.lat, s.point.lng]);
    if (corners.length === 1) map.setCenter(corners[0]!, 15);
    else if (corners.length > 1) {
      const lats = corners.map((c) => c[0]);
      const lngs = corners.map((c) => c[1]);
      void map.setBounds(
        [
          [Math.min(...lats), Math.min(...lngs)],
          [Math.max(...lats), Math.max(...lngs)],
        ],
        { checkZoomRange: true, zoomMargin: 56 },
      );
    }
    // Only the clinics found and the visitor's place move the view, not the language.
  }, [ready, spots, here]);

  // The chosen pin turns blue.
  useEffect(() => {
    marks.current.forEach((mark, key) => mark.options.set("iconColor", key === selected?.key ? PIN_SELECTED : PIN));
  }, [selected]);

  const photo = selected?.clinic.photos?.find((p) => !p.url.toLowerCase().endsWith(".svg"))?.url;
  const several = (selected?.clinic.branchCount ?? 0) > 1;

  return (
    <div className="cmap">
      <div ref={box} className="cmap-canvas" aria-label={t({ ru: "Клиники на карте", uz: "Klinikalar xaritada", en: "Clinics on the map" })} role="region" />
      {failed ? (
        <p className="cmap-note">{t({ ru: "Не удалось загрузить карту. Обновите страницу.", uz: "Xaritani yuklab boʻlmadi. Sahifani yangilang.", en: "The map could not be loaded. Please reload the page." })}</p>
      ) : null}

      {selected ? (
        <div className="cmap-card">
          <button type="button" className="cmap-card-close" aria-label={t({ ru: "Закрыть", uz: "Yopish", en: "Close" })} onClick={() => setSelected(null)}>
            <X size={16} weight="bold" aria-hidden="true" />
          </button>
          <div className="cmap-card-photo">{photo ? <FitImage src={photo} className="cmap-card-img" /> : <img src="/brand/logo.svg?v=2" alt="" width={40} height={40} />}</div>
          <div className="cmap-card-text">
            <p className="cmap-card-name">{clinicName(selected.clinic, lang)}</p>
            <p className="cmap-card-meta">
              <MapPin size={14} weight="fill" aria-hidden="true" />
              <span>
                {several ? `${localText(lang, selected.point, "name")} · ` : ""}
                {cityName(lang, selected.point.city)}
                {here ? ` · ${formatDistance(distanceKm(here, selected.point), lang)}` : ""}
              </span>
            </p>
            {several ? (
              <Link to="/clinics/$slug/branches/$branchSlug" params={{ slug: selected.clinic.slug, branchSlug: selected.point.slug }} className="pill-btn is-ink cmap-card-go">
                {t({ ru: "Открыть", uz: "Ochish", en: "Open" })}
                <span className="pill-btn-icon">
                  <ArrowIcon />
                </span>
              </Link>
            ) : (
              <Link to="/clinics/$slug" params={{ slug: selected.clinic.slug }} className="pill-btn is-ink cmap-card-go">
                {t({ ru: "Открыть", uz: "Ochish", en: "Open" })}
                <span className="pill-btn-icon">
                  <ArrowIcon />
                </span>
              </Link>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

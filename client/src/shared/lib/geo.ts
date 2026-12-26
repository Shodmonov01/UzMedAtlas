import type { ClinicPoint } from "@/shared/api/client";
import { textIn, type SiteLang, type Text } from "@/shared/i18n/lang";

export type LatLng = { lat: number; lng: number };

/** A branch point that has a place on the map. */
export type PlacedPoint = ClinicPoint & LatLng;

export function placed(points: ClinicPoint[] | undefined): PlacedPoint[] {
  return (points ?? []).filter((p): p is PlacedPoint => Number.isFinite(p.lat) && Number.isFinite(p.lng));
}

/** Distance along the earth's surface, in kilometres. */
export function distanceKm(a: LatLng, b: LatLng) {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** The clinic's branch closest to `here`, with its distance; null when no branch has a place. */
export function nearestPoint(points: ClinicPoint[] | undefined, here: LatLng) {
  let best: { point: PlacedPoint; km: number } | null = null;
  for (const point of placed(points)) {
    const km = distanceKm(here, point);
    if (!best || km < best.km) best = { point, km };
  }
  return best;
}

const LOCALES: Record<SiteLang, string> = { ru: "ru-RU", uz: "uz-UZ", en: "en-US", kk: "kk-KZ", zh: "zh-CN", de: "de-DE", tr: "tr-TR" };
const KM: Text = { ru: "км", uz: "km", en: "km" };
const M: Text = { ru: "м", uz: "m", en: "m" };

/** "850 m", "2.4 km", "38 km", in the site language. */
export function formatDistance(km: number, lang: SiteLang) {
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} ${textIn(lang, M)}`;
  const value = km.toLocaleString(LOCALES[lang], { maximumFractionDigits: km < 10 ? 1 : 0 });
  return `${value} ${textIn(lang, KM)}`;
}

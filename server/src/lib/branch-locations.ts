import fs from "node:fs";
import { fileURLToPath } from "node:url";

/** Map points for branches that have none in the database, from src/data/branch-locations.json (each one checked
 *  by hand against the branch address). The public clinic pages show their map only when a branch has a point. */
type Point = { lat: number; lng: number };

let table: Map<string, Point> | null = null;

/** The points, read once. The file sits in src/data both when the server runs from src (tsx) and from dist. */
function points(): Map<string, Point> {
  if (table) return table;
  const candidates = [
    new URL("../data/branch-locations.json", import.meta.url),
    new URL("../../src/data/branch-locations.json", import.meta.url),
  ];
  for (const url of candidates) {
    try {
      const data = JSON.parse(fs.readFileSync(fileURLToPath(url), "utf8")) as { branches?: Record<string, Point> };
      table = new Map(
        Object.entries(data.branches ?? {}).filter(([, p]) => Number.isFinite(p?.lat) && Number.isFinite(p?.lng)),
      );
      return table;
    } catch {
      // Not at this path; try the next one.
    }
  }
  table = new Map();
  return table;
}

/** For tests: use these points instead of the file. */
export function setBranchLocations(entries: Record<string, Point> | null) {
  table = entries ? new Map(Object.entries(entries)) : null;
}

function addPoints(value: unknown, entries: Map<string, Point>) {
  if (Array.isArray(value)) {
    for (const item of value) addPoints(item, entries);
    return;
  }
  if (!value || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  const point = typeof record.id === "string" ? entries.get(record.id) : undefined;
  // Only an object that carries lat/lng of its own (a branch) gets one, and only while the clinic has set none.
  if (point && "lat" in record && "lng" in record && (record.lat == null || record.lng == null)) {
    record.lat = point.lat;
    record.lng = point.lng;
  }
  for (const item of Object.values(record)) {
    if (item && typeof item === "object") addPoints(item, entries);
  }
}

/** Fills the missing map point of every known branch in an API answer, at any depth. */
export function withBranchLocations<T>(payload: T): T {
  const entries = points();
  if (entries.size) addPoints(payload, entries);
  return payload;
}

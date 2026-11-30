import { prisma } from "./db";
import { normalizeText } from "./checker";
import { CANONICAL_SERVICES } from "./canonical";
import { parseLanguages } from "./format";

export type CatalogFiltersInput = {
  q?: string;
  city?: string;
  specialty?: string;
  service?: string;
  sort?: string;
  lang?: string;
  priceMin?: string;
  priceMax?: string;
  responseMax?: string;
  medicalTourism?: string;
};

export type CatalogClinicLike = {
  nameEn: string;
  nameRu: string;
  city: string;
  descriptionEn: string;
  descriptionRu: string;
  languages: string;
  responseHours: number;
  medicalTourism?: boolean;
  specialties: { specialty: { nameEn: string; nameRu: string; slug: string } }[];
  services: {
    nameEn: string;
    nameRu: string;
    canonicalSlug: string | null;
    priceUsd: number | null;
  }[];
};

export function clinicMatchesFilters(clinic: CatalogClinicLike, filters: CatalogFiltersInput) {
  if (filters.lang && !parseLanguages(clinic.languages).includes(filters.lang)) {
    return false;
  }

  const service = filters.service ? normalizeText(filters.service) : "";
  if (service) {
    const canonical = CANONICAL_SERVICES.find(
      (item) =>
        item.slug === filters.service ||
        normalizeText(item.nameEn) === service ||
        normalizeText(item.nameRu) === service,
    );
    const serviceMatch = clinic.services.some((item) => {
      const blob = normalizeText(`${item.nameEn} ${item.nameRu} ${item.canonicalSlug ?? ""}`);
      if (canonical) {
        return (
          item.canonicalSlug === canonical.slug ||
          blob.includes(canonical.slug) ||
          canonical.aliases.some((alias) => blob.includes(normalizeText(alias)))
        );
      }
      return blob.includes(service);
    });
    if (!serviceMatch) return false;
  }

  const q = filters.q ? normalizeText(filters.q) : "";
  if (!q) return true;
  const blob = normalizeText(
    [
      clinic.nameEn,
      clinic.nameRu,
      clinic.city,
      clinic.descriptionEn,
      clinic.descriptionRu,
      ...clinic.specialties.flatMap((item) => [
        item.specialty.nameEn,
        item.specialty.nameRu,
        item.specialty.slug,
      ]),
      ...clinic.services.flatMap((item) => [item.nameEn, item.nameRu, item.canonicalSlug ?? ""]),
    ].join(" "),
  );
  return q.split(" ").filter(Boolean).every((token) => blob.includes(token));
}

export function withFromPrice<T extends { services: { priceUsd: number | null }[] }>(clinic: T) {
  return {
    ...clinic,
    fromPrice:
      clinic.services
        .map((item) => item.priceUsd)
        .filter((value): value is number => value != null)
        .sort((a, b) => a - b)[0] ?? null,
  };
}

export function sortCatalogClinics<
  T extends { nameEn: string; nameRu: string; city: string; responseHours: number; fromPrice: number | null },
>(clinics: T[], sort?: string) {
  // A–Z by the name the catalog shows (English, falling back to Russian), in English collation.
  const byName = (a: T, b: T) =>
    (a.nameEn || a.nameRu).localeCompare(b.nameEn || b.nameRu, "en", { sensitivity: "base" });
  return [...clinics].sort((a, b) => {
    if (sort === "city") return a.city.localeCompare(b.city) || byName(a, b);
    if (sort === "price") {
      if (a.fromPrice == null) return 1;
      if (b.fromPrice == null) return -1;
      return a.fromPrice - b.fromPrice;
    }
    if (sort === "response") return a.responseHours - b.responseHours;
    return byName(a, b);
  });
}

function applyExtraFilters<
  T extends {
    fromPrice: number | null;
    responseHours: number;
    medicalTourism?: boolean;
  },
>(clinics: T[], filters: CatalogFiltersInput) {
  let next = clinics;
  const priceMin = filters.priceMin ? Number(filters.priceMin) : NaN;
  const priceMax = filters.priceMax ? Number(filters.priceMax) : NaN;
  const responseMax = filters.responseMax ? Number(filters.responseMax) : NaN;

  if (Number.isFinite(priceMin)) {
    next = next.filter((c) => c.fromPrice != null && c.fromPrice >= priceMin);
  }
  if (Number.isFinite(priceMax)) {
    next = next.filter((c) => c.fromPrice != null && c.fromPrice <= priceMax);
  }
  if (Number.isFinite(responseMax)) {
    next = next.filter((c) => c.responseHours <= responseMax);
  }
  if (filters.medicalTourism === "1" || filters.medicalTourism === "true") {
    next = next.filter((c) => Boolean(c.medicalTourism));
  }
  return next;
}

export async function queryClinics(filters: CatalogFiltersInput) {
  const clinics = await prisma.clinic.findMany({
    where: {
      OR: [{ status: "published" }, { published: true }],
      ...(filters.city ? { city: filters.city } : {}),
      ...(filters.specialty
        ? { specialties: { some: { specialty: { slug: filters.specialty } } } }
        : {}),
    },
    include: {
      photos: { orderBy: { sortOrder: "asc" } },
      specialties: { include: { specialty: true } },
      services: true,
      // The branches' map points, for the catalog map and "nearest to me" (just what the map needs).
      branches: { select: { id: true, slug: true, nameEn: true, nameRu: true, city: true, lat: true, lng: true }, orderBy: { sortOrder: "asc" } },
      _count: { select: { branches: true } },
    },
  });

  const filtered = applyExtraFilters(
    clinics.filter((clinic) => clinicMatchesFilters(clinic, filters)).map(withFromPrice),
    filters,
  );
  return sortCatalogClinics(filtered, filters.sort);
}

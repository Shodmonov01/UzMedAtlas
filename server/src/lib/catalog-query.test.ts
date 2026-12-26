import { describe, expect, it } from "vitest";
import { clinicMatchesFilters, type CatalogClinicLike } from "./catalog-query";

const clinic: CatalogClinicLike = {
  nameEn: "Tashkent Family Clinic",
  nameRu: "Семейная клиника Ташкента",
  city: "tashkent",
  descriptionEn: "",
  descriptionRu: "",
  languages: "[]",
  responseHours: 24,
  specialties: [{ specialty: { nameEn: "Dentistry", nameRu: "Стоматология", slug: "dentistry" } }],
  services: [],
};

describe("clinicMatchesFilters", () => {
  it.each(["Dentistry", "Стоматология", "Stomatologiya", "Zahnmedizin", "口腔科", "塔什干", "Taşkent", "taskent", "Taschkent", "Toshkent"])("finds a clinic by %s", (q) => {
    expect(clinicMatchesFilters(clinic, { q })).toBe(true);
  });

  it.each(["心脏科", "жүрек", "Kardiologie", "göz"])("leaves out a clinic that does not match %s", (q) => {
    expect(clinicMatchesFilters(clinic, { q })).toBe(false);
  });
});

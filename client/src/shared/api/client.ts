import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "",
  withCredentials: true,
});

export type Specialty = {
  id: string;
  slug: string;
  nameEn: string;
  nameRu: string;
  descriptionEn?: string;
  descriptionRu?: string;
  explanationEn?: string;
  explanationRu?: string;
  /** Published clinics working in this specialty (the specialties list only). */
  clinicCount?: number;
};

export type ClinicListItem = {
  id: string;
  slug: string;
  nameEn: string;
  nameRu: string;
  city: string;
  addressEn: string;
  addressRu: string;
  descriptionEn: string;
  descriptionRu: string;
  phone: string;
  email: string;
  languages: string[];
  logoUrl: string | null;
  coverColor: string;
  responseHours: number;
  medicalTourism?: boolean;
  fromPrice: number | null;
  specialties: Specialty[];
  photos?: { id: string; url: string }[];
  branchCount?: number;
  /** The branches with their place on the map (lat/lng null when not known). */
  points?: ClinicPoint[];
};

export type ClinicPoint = {
  id: string;
  slug: string;
  nameEn: string;
  nameRu: string;
  nameUz?: string;
  city: string;
  lat: number | null;
  lng: number | null;
};

export type BranchSummary = {
  id: string;
  clinicId: string;
  slug: string;
  nameEn: string;
  nameRu: string;
  city: string;
  addressEn: string;
  addressRu: string;
  lat: number | null;
  lng: number | null;
  phone: string;
  email: string | null;
  descriptionEn: string;
  descriptionRu: string;
  coverUrl: string | null;
  sortOrder: number;
  schedule: Record<
    string,
    {
      open: string;
      close: string;
      roundTheClock?: boolean;
      breakStart?: string | null;
      breakEnd?: string | null;
    } | null
  >;
  specialties: Specialty[];
  photoCount: number;
  doctorCount: number;
  serviceCount: number;
};

export async function fetchClinics(params?: Record<string, string | undefined>) {
  const { data } = await api.get<{ items: ClinicListItem[] }>("/api/clinics", { params });
  return data.items;
}

export async function fetchClinic(slug: string) {
  const { data } = await api.get(`/api/clinics/${slug}`);
  return data;
}

export async function fetchClinicBranches(slug: string) {
  const { data } = await api.get<{ items: BranchSummary[] }>(`/api/clinics/${slug}/branches`);
  return data.items;
}

export async function fetchClinicBranch(slug: string, branchSlug: string) {
  const { data } = await api.get(`/api/clinics/${slug}/branches/${branchSlug}`);
  return data;
}

export async function fetchSpecialties() {
  const { data } = await api.get<{ items: Specialty[] }>("/api/specialties");
  return data.items;
}

export async function analyzeChecker(payload: {
  symptoms: string;
  age: number;
  gender: "female" | "male" | "prefer_not";
  duration: "few_days" | "few_weeks" | "few_months" | "more_than_year";
  forChild?: boolean;
}) {
  const { data } = await api.post("/api/checker/analyze", payload);
  return data;
}

export type LeadPayload = {
  fullName: string;
  country: string;
  phone: string;
  email?: string | null;
  contactMethod: "whatsapp" | "telegram" | "phone" | "email";
  telegramUsername?: string | null;
  telegramPhone?: string | null;
  arrivalType?: "exact" | "approximate" | "undecided";
  arrivalDate?: string | null;
  medicalNeed?: string | null;
  symptoms?: string | null;
  preferredHours?: "anytime" | "morning" | "afternoon" | "evening";
  consent: true;
  idempotencyKey?: string;
  company?: string;
  source?: "catalog" | "checker";
  specialtySlug?: string | null;
  age?: number | null;
  gender?: "female" | "male" | "prefer_not" | null;
  duration?: "few_days" | "few_weeks" | "few_months" | "more_than_year" | null;
  forChild?: boolean;
};

export async function submitClinicLead(slug: string, payload: LeadPayload) {
  const { data } = await api.post<{ ok: boolean; id: string; duplicate?: boolean }>(
    `/api/clinics/${slug}/leads`,
    payload,
  );
  return data;
}

export { CITY_LABELS } from "../lib/cities";

// ============================================================================
// Hospital directory loader — now fetches from /api/hospitals
// (database-driven; previously loaded from static JSON)
// ============================================================================

import type { BeneficiaryType, HospitalRecord } from "@/lib/types";
import { fetchHospitals } from "./api";

// Cache for the lifetime of the page (avoid refetching on every render)
const cache = new Map<string, HospitalRecord[]>();

/**
 * Fetch hospitals filtered by beneficiary type from the API.
 * Cached per beneficiary type for the page lifetime.
 */
export async function getHospitalsForBeneficiary(
  beneficiaryType: BeneficiaryType,
): Promise<HospitalRecord[]> {
  const cacheKey = `bt:${beneficiaryType}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey)!;

  const records = await fetchHospitals(beneficiaryType);
  const mapped: HospitalRecord[] = records.map((r) => ({
    id: r.id,
    governorate: r.governorate,
    city: r.city,
    hospitalName: r.nameAr,
    address: r.address,
    googleMapsLink: r.googleMapsLink,
    latitude: r.latitude,
    longitude: r.longitude,
    serviceType: r.serviceType,
    active: r.isActive,
    displayOrder: r.displayOrder,
  }));
  cache.set(cacheKey, mapped);
  return mapped;
}

/**
 * Fetch all active hospitals.
 */
export async function getAllHospitals(): Promise<HospitalRecord[]> {
  if (cache.has("all")) return cache.get("all")!;
  const records = await fetchHospitals();
  const mapped: HospitalRecord[] = records.map((r) => ({
    id: r.id,
    governorate: r.governorate,
    city: r.city,
    hospitalName: r.nameAr,
    address: r.address,
    googleMapsLink: r.googleMapsLink,
    latitude: r.latitude,
    longitude: r.longitude,
    serviceType: r.serviceType,
    active: r.isActive,
    displayOrder: r.displayOrder,
  }));
  cache.set("all", mapped);
  return mapped;
}

/**
 * Group hospitals by governorate (preserves order).
 */
export function groupHospitalsByGovernorate(
  list: HospitalRecord[],
): { governorate: string; hospitals: HospitalRecord[] }[] {
  const groups: { governorate: string; hospitals: HospitalRecord[] }[] = [];
  for (const h of list) {
    const gov = h.governorate || "—";
    let g = groups.find((x) => x.governorate === gov);
    if (!g) {
      g = { governorate: gov, hospitals: [] };
      groups.push(g);
    }
    g.hospitals.push(h);
  }
  return groups;
}

/**
 * Look up the governorate for a given hospital name (client-side cache).
 */
export function getGovernorateForHospital(
  hospitalName: string,
): string {
  if (!hospitalName || hospitalName === "أخرى") return "";
  // Search both caches
  for (const list of cache.values()) {
    const found = list.find((h) => h.hospitalName === hospitalName);
    if (found) return found.governorate;
  }
  return "";
}

/**
 * All distinct governorates (used for admin filters).
 */
export function getAllGovernorates(): string[] {
  const set = new Set<string>();
  for (const list of cache.values()) {
    for (const h of list) {
      if (h.governorate) set.add(h.governorate);
    }
  }
  return Array.from(set).sort();
}

/**
 * The "other" sentinel value used by the hospital dropdown.
 */
export const HOSPITAL_OTHER = "أخرى";

// ============================================================================
// Auto-seed — populates the JSON store on first request.
// Idempotent — safe to call multiple times.
// ============================================================================

import { findAll, replaceAll, insert, findOne, type WithId } from "./store";
import { BENEFICIARY_TYPES } from "./constants";
import { hashPassword } from "./auth";
import { readFileSync } from "fs";
import { resolve } from "path";

// ---------------------------------------------------------------------------
// Lookup data (single source of truth — matches the constants.ts tree)
// ---------------------------------------------------------------------------
export interface StatusRow extends WithId {
  code: string; labelAr: string; emoji: string;
  badgeClass: string; dotClass: string; sortOrder: number; isActive: boolean;
}

export interface SourceRow extends WithId {
  code: string; labelAr: string; emoji: string;
  badgeClass: string; sortOrder: number; isActive: boolean;
}

export interface BeneficiaryTypeRow extends WithId {
  code: string; labelAr: string; emoji: string;
  sortOrder: number; isActive: boolean;
}

export interface GroupRow extends WithId {
  code: string; labelAr: string; emoji: string;
  sortOrder: number; isActive: boolean;
  beneficiaryTypeCodes: string[];
}

export interface TypeRow extends WithId {
  code: string; labelAr: string;
  groupCode: string; sortOrder: number; isActive: boolean;
}

export interface HospitalRow extends WithId {
  code: string; nameAr: string; governorate: string; city: string;
  address: string; googleMapsLink: string;
  latitude: number | null; longitude: number | null;
  serviceType: string; isActive: boolean; displayOrder: number;
}

export interface UserRow extends WithId {
  username: string; passwordHash: string; displayName: string;
  role: string; isActive: boolean;
  lastLoginAt: string | null; createdAt: string; updatedAt: string;
}

const STATUSES: Omit<StatusRow, "id">[] = [
  { code: "new",          labelAr: "جديد",         emoji: "🔵", badgeClass: "bg-blue-50 text-blue-700 border-blue-200",         dotClass: "bg-blue-500",     sortOrder: 1, isActive: true },
  { code: "under_review", labelAr: "قيد المراجعة", emoji: "🟡", badgeClass: "bg-yellow-50 text-yellow-700 border-yellow-200",   dotClass: "bg-yellow-500",    sortOrder: 2, isActive: true },
  { code: "in_progress",  labelAr: "قيد المعالجة", emoji: "🟠", badgeClass: "bg-orange-50 text-orange-700 border-orange-200",   dotClass: "bg-orange-500",    sortOrder: 3, isActive: true },
  { code: "resolved",     labelAr: "تم الحل",      emoji: "🟢", badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200", dotClass: "bg-emerald-500",  sortOrder: 4, isActive: true },
  { code: "closed",       labelAr: "مغلق",         emoji: "⚫", badgeClass: "bg-slate-100 text-slate-700 border-slate-300",     dotClass: "bg-slate-700",     sortOrder: 5, isActive: true },
];

const SOURCES: Omit<SourceRow, "id">[] = [
  { code: "app",           labelAr: "التطبيق الإلكتروني",   emoji: "📱", badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200", sortOrder: 1, isActive: true },
  { code: "phone",         labelAr: "اتصال هاتفي",           emoji: "📞", badgeClass: "bg-blue-50 text-blue-700 border-blue-200",         sortOrder: 2, isActive: true },
  { code: "whatsapp",      labelAr: "واتساب",                 emoji: "💬", badgeClass: "bg-green-50 text-green-700 border-green-200",     sortOrder: 3, isActive: true },
  { code: "in_person",     labelAr: "حضور شخصي",             emoji: "🏢", badgeClass: "bg-purple-50 text-purple-700 border-purple-200",   sortOrder: 4, isActive: true },
  { code: "hospital_ref",  labelAr: "إحالة من المستشفى",     emoji: "🏥", badgeClass: "bg-cyan-50 text-cyan-700 border-cyan-200",         sortOrder: 5, isActive: true },
  { code: "other_source",  labelAr: "جهة أخرى",               emoji: "📄", badgeClass: "bg-slate-50 text-slate-700 border-slate-200",     sortOrder: 6, isActive: true },
];

// Beneficiary types + complaint groups + types — driven by constants.ts
function buildBeneficiaryTypesGroupsTypes(): {
  beneficiaryTypes: Omit<BeneficiaryTypeRow, "id">[];
  groups: Omit<GroupRow, "id">[];
  types: Omit<TypeRow, "id">[];
} {
  const beneficiaryTypes: Omit<BeneficiaryTypeRow, "id">[] = [];
  const groupsMap = new Map<string, Omit<GroupRow, "id">>();
  const types: Omit<TypeRow, "id">[] = [];

  for (let i = 0; i < BENEFICIARY_TYPES.length; i++) {
    const bt = BENEFICIARY_TYPES[i];
    beneficiaryTypes.push({
      code: bt.value,
      labelAr: bt.label,
      emoji: bt.emoji,
      sortOrder: i + 1,
      isActive: true,
    });

    for (let j = 0; j < bt.groups.length; j++) {
      const g = bt.groups[j];
      if (!groupsMap.has(g.key)) {
        groupsMap.set(g.key, {
          code: g.key,
          labelAr: g.label,
          emoji: g.icon || "📋",
          sortOrder: j + 1,
          isActive: true,
          beneficiaryTypeCodes: [bt.value],
        });
      } else {
        const existing = groupsMap.get(g.key)!;
        if (!existing.beneficiaryTypeCodes.includes(bt.value)) {
          existing.beneficiaryTypeCodes.push(bt.value);
        }
      }

      for (let k = 0; k < g.types.length; k++) {
        const t = g.types[k];
        const code = `${g.key}__${t.label}`.replace(/\s+/g, "_").toLowerCase();
        types.push({
          code,
          labelAr: t.label,
          groupCode: g.key,
          sortOrder: k + 1,
          isActive: true,
        });
      }
    }
  }

  return {
    beneficiaryTypes,
    groups: Array.from(groupsMap.values()),
    types,
  };
}

function loadHospitals(): Omit<HospitalRow, "id">[] {
  const jsonPath = resolve(process.cwd(), "src/data/hospital_directory.json");
  const raw = readFileSync(jsonPath, "utf-8");
  const hospitals = JSON.parse(raw) as Array<{
    governorate: string; city: string; hospitalName: string;
    address?: string; googleMapsLink?: string;
    latitude?: number | null; longitude?: number | null;
    serviceType?: string; active?: boolean;
  }>;
  let order = 0;
  return hospitals.map((h) => ({
    code: h.hospitalName.trim().replace(/\s+/g, "-").replace(/[^\u0600-\u06FF\w-]/g, "").toLowerCase(),
    nameAr: h.hospitalName,
    governorate: h.governorate || "",
    city: h.city || "",
    address: h.address || "",
    googleMapsLink: h.googleMapsLink || "",
    latitude: h.latitude ?? null,
    longitude: h.longitude ?? null,
    serviceType: h.serviceType || "all",
    isActive: h.active !== false,
    displayOrder: ++order,
  }));
}

// ---------------------------------------------------------------------------
// Seed — idempotent (uses replaceAll which overwrites)
// ---------------------------------------------------------------------------
let seedVerified = false;

export async function ensureSeed(): Promise<void> {
  if (seedVerified) return;

  try {
    const existingStatuses = await findAll<StatusRow>("statuses");
    if (existingStatuses.length > 0) {
      seedVerified = true;
      return;
    }

    console.log("[auto-seed] Store is empty — seeding initial data...");

    const { beneficiaryTypes, groups, types } = buildBeneficiaryTypesGroupsTypes();

    // Insert all collections with auto-incrementing IDs
    const statusesWithIds: StatusRow[] = STATUSES.map((s, i) => ({ ...s, id: i + 1 }));
    const sourcesWithIds: SourceRow[] = SOURCES.map((s, i) => ({ ...s, id: i + 1 }));
    const btWithIds: BeneficiaryTypeRow[] = beneficiaryTypes.map((b, i) => ({ ...b, id: i + 1 }));
    const groupsWithIds: GroupRow[] = groups.map((g, i) => ({ ...g, id: i + 1 }));
    const typesWithIds: TypeRow[] = types.map((t, i) => ({ ...t, id: i + 1 }));
    const hospitalsWithIds: HospitalRow[] = loadHospitals().map((h, i) => ({ ...h, id: i + 1 }));

    const now = new Date().toISOString();
    const adminUser: UserRow = {
      id: 1,
      username: "admin",
      passwordHash: hashPassword("ksk-admin-2026"),
      displayName: "موظف افتراضي",
      role: "admin",
      isActive: true,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    };

    await replaceAll("statuses", statusesWithIds);
    await replaceAll("sources", sourcesWithIds);
    await replaceAll("beneficiary_types", btWithIds);
    await replaceAll("complaint_groups", groupsWithIds);
    await replaceAll("complaint_types", typesWithIds);
    await replaceAll("hospitals", hospitalsWithIds);
    await replaceAll("users", [adminUser]);

    console.log("[auto-seed] ✅ Seed complete — app is ready");
    console.log(`[auto-seed]   ${statusesWithIds.length} statuses, ${sourcesWithIds.length} sources, ${btWithIds.length} beneficiary types, ${groupsWithIds.length} groups, ${typesWithIds.length} types, ${hospitalsWithIds.length} hospitals, 1 admin user`);
    seedVerified = true;
  } catch (err) {
    console.error("[auto-seed] failed:", err);
  }
}

// ---------------------------------------------------------------------------
// Convenience helpers — lookup by code
// ---------------------------------------------------------------------------
export async function getStatusByCode(code: string): Promise<StatusRow | null> {
  return findOne<StatusRow>("statuses", (s) => s.code === code);
}

export async function getSourceByCode(code: string): Promise<SourceRow | null> {
  return findOne<SourceRow>("sources", (s) => s.code === code);
}

export async function getBeneficiaryTypeByCode(code: string): Promise<BeneficiaryTypeRow | null> {
  return findOne<BeneficiaryTypeRow>("beneficiary_types", (b) => b.code === code);
}

export async function getGroupByCode(code: string): Promise<GroupRow | null> {
  return findOne<GroupRow>("complaint_groups", (g) => g.code === code);
}

export async function getTypeByCodeOrLabel(
  groupCode: string,
  typeCode?: string,
  typeLabel?: string,
): Promise<TypeRow | null> {
  const types = await findAll<TypeRow>("complaint_types");
  if (typeCode) {
    return types.find((t) => t.code === typeCode && t.groupCode === groupCode) || null;
  }
  if (typeLabel) {
    return types.find((t) => t.labelAr === typeLabel && t.groupCode === groupCode) || null;
  }
  return null;
}

export async function getHospitalByCode(code: string): Promise<HospitalRow | null> {
  return findOne<HospitalRow>("hospitals", (h) => h.code === code);
}

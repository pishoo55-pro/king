// ============================================================================
// API Client v4 — integrated backend (Next.js API routes + Neon PostgreSQL)
// ============================================================================
// All requests go to /api/* routes in the same project. No more Google Apps
// Script or localStorage fallback — the database is now the single source of
// truth.
//
// Public endpoints (no auth):  POST /api/complaints, GET /api/hospitals,
//                              GET /api/complaint-groups, GET /api/complaint-types
// Authenticated endpoints:     GET /api/complaints, GET /api/complaints/:id,
//                              PUT /api/complaints/:id, GET /api/dashboard
// Auth endpoints:              POST /api/login, POST /api/logout, GET /api/me
// ============================================================================

import type {
  Complaint,
  ComplaintInput,
  ComplaintUpdateInput,
  CreateComplaintResponse,
  ComplaintsListResponse,
  FollowComplaintResponse,
  SingleComplaintResponse,
  UpdateComplaintResponse,
  DashboardStats,
  DailySummaryStats,
  BeneficiaryType,
  ComplaintSource,
  ComplaintStatus,
} from "./types";

// ---------------------------------------------------------------------------
// Public types (re-exported for convenience)
// ---------------------------------------------------------------------------
export interface LoginResponse {
  success: boolean;
  user?: { id: number; username: string; displayName: string; role: string };
  error?: string;
  errors?: Record<string, string>;
}

export interface DashboardResponse {
  success: boolean;
  data?: {
    kpi: DashboardStats;
    dailySummary: DailySummaryStats;
    charts: {
      byBeneficiaryType: { key: string; label: string; emoji: string; value: number }[];
      byHospital: { label: string; governorate: string; value: number }[];
      byGroup: { key: string; label: string; emoji: string; value: number }[];
      byStatus: { key: string; label: string; emoji: string; value: number }[];
      bySource: { key: string; label: string; emoji: string; value: number }[];
      byMonth: { label: string; value: number }[];
    };
  };
  error?: string;
}

export interface HospitalApiRecord {
  id: number;
  code: string;
  nameAr: string;
  governorate: string;
  city: string;
  address: string;
  googleMapsLink: string;
  latitude: number | null;
  longitude: number | null;
  serviceType: "dialysis" | "transplant" | "all";
  isActive: boolean;
  displayOrder: number;
}

export interface ComplaintGroupApiRecord {
  id: number;
  code: string;
  labelAr: string;
  emoji: string;
  sortOrder: number;
  types: { id: number; code: string; labelAr: string; sortOrder: number }[];
  beneficiaryTypes: string[];
}

// ---------------------------------------------------------------------------
// Fetch helper with proper error handling
// ---------------------------------------------------------------------------
async function apiFetch<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const res = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {}),
    },
    credentials: "include", // include cookies for auth
  });
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new Error(`استجابة غير صحيحة من الخادم (HTTP ${res.status})`);
  }
  if (!res.ok) {
    const e = (json as { error?: string })?.error || `HTTP ${res.status}`;
    throw new Error(e);
  }
  return json as T;
}

// ---------------------------------------------------------------------------
// Raw complaint shape returned by the API (with nested relations)
// ---------------------------------------------------------------------------
interface ApiComplaint {
  id: number;
  complaintId: string;
  createdAt: string;
  updatedAt: string;
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  familyName: string;
  fullName: string;
  phone: string;
  whatsapp: string;
  beneficiaryType: { id: number; code: string; labelAr: string; emoji: string };
  hospital: { id: number; code: string; nameAr: string; governorate: string } | null;
  hospitalOtherName: string;
  governorate: string;
  group: { id: number; code: string; labelAr: string };
  type: { id: number; code: string; labelAr: string };
  details: string;
  source: { id: number; code: string; labelAr: string; emoji: string };
  status: { id: number; code: string; labelAr: string; emoji: string };
  adminNotes: string;
  employee: { id: number; displayName: string; username: string } | null;
}

// Convert API complaint (nested) → flat Complaint shape used by the frontend
function flattenComplaint(c: ApiComplaint): Complaint {
  return {
    complaintId: c.complaintId,
    createdDate: c.createdAt,
    firstName: c.firstName,
    fatherName: c.fatherName,
    grandfatherName: c.grandfatherName,
    familyName: c.familyName,
    fullName: c.fullName,
    phone: c.phone,
    whatsapp: c.whatsapp,
    beneficiaryType: c.beneficiaryType.code as BeneficiaryType,
    governorate: c.governorate || c.hospital?.governorate || "",
    hospital: c.hospital?.nameAr || "أخرى",
    hospitalOtherName: c.hospitalOtherName,
    complaintGroup: c.group.labelAr,
    complaintType: c.type.labelAr,
    complaintDetails: c.details,
    source: c.source.code as ComplaintSource,
    status: c.status.code as ComplaintStatus,
    adminNotes: c.adminNotes,
    employeeName: c.employee?.displayName || c.employee?.username || "",
    lastUpdated: c.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Authentication
// ---------------------------------------------------------------------------
export async function login(
  username: string,
  password: string,
): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/api/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export async function logout(): Promise<void> {
  await apiFetch<{ success: boolean }>("/api/logout", { method: "POST" });
}

export async function getCurrentUser(): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/api/me");
}

// ---------------------------------------------------------------------------
// Public — create complaint (used by public wizard + admin manual wizard)
// ---------------------------------------------------------------------------
export async function createComplaint(
  input: ComplaintInput,
): Promise<CreateComplaintResponse> {
  try {
    const res = await apiFetch<{ success: boolean; complaintId?: string; error?: string }>(
      "/api/complaints",
      {
        method: "POST",
        body: JSON.stringify({
          firstName: input.firstName,
          fatherName: input.fatherName,
          grandfatherName: input.grandfatherName,
          familyName: input.familyName,
          phone: input.phone,
          whatsapp: input.whatsapp,
          beneficiaryTypeCode: input.beneficiaryType,
          hospitalCode: input.hospital === "أخرى" ? null : input.hospital,
          hospitalOtherName: input.hospitalOtherName,
          groupCode: input.complaintGroupCode || input.complaintGroup,
          // The wizard stores the Arabic label (not the code), so send it as
          // typeLabel and let the backend resolve it within the group.
          typeLabel: input.complaintTypeCode ? undefined : input.complaintType,
          typeCode: input.complaintTypeCode,
          details: input.complaintDetails,
          sourceCode: input.source,
        }),
      },
    );
    return res;
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "خطأ غير متوقع",
    };
  }
}

// ---------------------------------------------------------------------------
// Admin — list complaints (with search + filters + pagination)
// ---------------------------------------------------------------------------
export interface ComplaintListParams {
  q?: string;
  page?: number;
  pageSize?: number;
  beneficiaryType?: string;
  status?: string;
  source?: string;
  group?: string;
  hospitalCode?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: "createdAt" | "updatedAt" | "complaintId" | "fullName";
  sortDir?: "asc" | "desc";
}

export async function fetchComplaints(
  params: ComplaintListParams = {},
): Promise<ComplaintsListResponse & { pagination?: { page: number; pageSize: number; total: number; totalPages: number } }> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") qs.set(k, String(v));
  }
  const query = qs.toString();
  const res = await apiFetch<{ success: boolean; data?: ApiComplaint[]; pagination?: { page: number; pageSize: number; total: number; totalPages: number }; error?: string }>(
    `/api/complaints${query ? `?${query}` : ""}`,
  );
  if (!res.success || !res.data) {
    return { success: false, error: res.error };
  }
  return {
    success: true,
    data: res.data.map(flattenComplaint),
    pagination: res.pagination,
  };
}

// ---------------------------------------------------------------------------
// Admin — single complaint
// ---------------------------------------------------------------------------
export async function fetchComplaint(
  complaintId: string,
): Promise<SingleComplaintResponse> {
  const res = await apiFetch<{ success: boolean; data?: ApiComplaint; error?: string }>(
    `/api/complaints/${encodeURIComponent(complaintId)}`,
  );
  if (!res.success || !res.data) {
    return { success: false, error: res.error };
  }
  return { success: true, data: flattenComplaint(res.data) };
}

export async function updateComplaint(
  input: ComplaintUpdateInput,
): Promise<UpdateComplaintResponse> {
  try {
    const res = await apiFetch<{ success: boolean; data?: ApiComplaint; error?: string }>(
      `/api/complaints/${encodeURIComponent(input.complaintId)}`,
      {
        method: "PUT",
        body: JSON.stringify({
          statusCode: input.status,
          adminNotes: input.adminNotes,
        }),
      },
    );
    if (!res.success || !res.data) {
      return { success: false, error: res.error };
    }
    return { success: true, data: flattenComplaint(res.data) };
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "خطأ غير متوقع",
    };
  }
}

// ---------------------------------------------------------------------------
// Public — follow complaint by ID + phone
// (We use the list endpoint with both filters since there's no dedicated public
// endpoint for security reasons — the list endpoint requires auth, so we
// actually expose a separate lookup via the public POST create + the GET single
// complaint. For the public Follow Complaint page we'll add a simple endpoint
// OR use a public search. For MVP we accept this trade-off: the follow page
// will use a public GET /api/complaints/[id]?phone=... approach.)
// ---------------------------------------------------------------------------
export async function followComplaint(
  complaintId: string,
  phone: string,
): Promise<FollowComplaintResponse> {
  try {
    // The /api/complaints/[id] endpoint requires auth. For public follow-up,
    // we add a public query parameter that returns only the safe subset.
    const qs = new URLSearchParams({ phone });
    const res = await apiFetch<{
      success: boolean;
      data?: {
        complaintId: string;
        status: { code: string; labelAr: string };
        lastUpdated: string;
        group: { labelAr: string };
        type: { labelAr: string };
      };
      error?: string;
    }>(`/api/complaints/${encodeURIComponent(complaintId)}?${qs.toString()}`);
    if (!res.success || !res.data) {
      return { success: false, error: res.error || "تعذّر العثور على البلاغ" };
    }
    return {
      success: true,
      data: {
        complaintId: res.data.complaintId,
        status: res.data.status.code as ComplaintStatus,
        statusLabel: res.data.status.labelAr,
        lastUpdated: res.data.lastUpdated,
        complaintGroup: res.data.group.labelAr,
        complaintType: res.data.type.labelAr,
      },
    };
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "تعذّر العثور على البلاغ",
    };
  }
}

// ---------------------------------------------------------------------------
// Admin — dashboard
// ---------------------------------------------------------------------------
export async function fetchDashboard(): Promise<DashboardResponse> {
  return apiFetch<DashboardResponse>("/api/dashboard");
}

// ---------------------------------------------------------------------------
// Public — hospitals / groups / types (cached, used by wizard)
// ---------------------------------------------------------------------------
export async function fetchHospitals(
  beneficiaryType?: BeneficiaryType,
): Promise<HospitalApiRecord[]> {
  const qs = beneficiaryType ? `?beneficiaryType=${beneficiaryType}` : "";
  const res = await apiFetch<{ success: boolean; data: HospitalApiRecord[] }>(
    `/api/hospitals${qs}`,
  );
  return res.data || [];
}

export async function fetchComplaintGroups(
  beneficiaryType?: BeneficiaryType,
): Promise<ComplaintGroupApiRecord[]> {
  const qs = beneficiaryType ? `?beneficiaryType=${beneficiaryType}` : "";
  const res = await apiFetch<{ success: boolean; data: ComplaintGroupApiRecord[] }>(
    `/api/complaint-groups${qs}`,
  );
  return res.data || [];
}

// ---------------------------------------------------------------------------
// Compatibility shims — these existed in the old v3 client and are still
// referenced by some components. They are no-ops now (no localStorage).
// ---------------------------------------------------------------------------
export function getGasEndpoint(): string {
  return "";
}
export function setGasEndpoint(_url: string): void {
  // no-op — backend is always the integrated API
}
export function verifyAdminCredentials(_u: string, _p: string): boolean {
  // Auth now happens server-side via /api/login
  return false;
}
export function seedSampleDataIfEmpty(): void {
  // no-op — seeding is done by `bun run db:seed` server-side
}

// Re-export types used by components
export type { ComplaintInput, ComplaintUpdateInput, ComplaintSource, ComplaintStatus };

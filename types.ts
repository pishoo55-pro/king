// ============================================================================
// Domain Types — Complaint & Incident Management System v3
// مشروع رعاية مرضى القصور الكلوي السودانيين بجمهورية مصر العربية
// ============================================================================

export type BeneficiaryType = "dialysis" | "transplant";

// Complaint source — how the complaint was received (app, phone, etc.)
export type ComplaintSource =
  | "app"            // 📱 التطبيق الإلكتروني
  | "phone"          // 📞 اتصال هاتفي
  | "whatsapp"       // 💬 واتساب
  | "in_person"      // 🏢 حضور شخصي
  | "hospital_ref"   // 🏥 إحالة من المستشفى
  | "other_source";  // 📄 جهة أخرى

// Simplified 5-status workflow (per spec — no "waiting_beneficiary")
export type ComplaintStatus =
  | "new"             // 🔵 جديد
  | "under_review"    // 🟡 قيد المراجعة
  | "in_progress"     // 🟠 قيد المعالجة
  | "resolved"        // 🟢 تم الحل
  | "closed";         // ⚫ مغلق

// ---------------------------------------------------------------------------
// Hospital directory record (generated from the project's official Excel)
// ---------------------------------------------------------------------------
export interface HospitalRecord {
  id: string | number | null;
  governorate: string;
  city: string;
  hospitalName: string;
  address?: string;
  googleMapsLink?: string;
  latitude?: number | null;
  longitude?: number | null;
  serviceType: "dialysis" | "transplant" | "all";
  active: boolean;
  displayOrder?: string | number | null;
}

// ---------------------------------------------------------------------------
// Complaint record (matches the Google Sheet columns 1:1)
// ---------------------------------------------------------------------------
export interface Complaint {
  complaintId: string;
  createdDate: string; // ISO string
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  familyName: string;
  fullName: string; // computed
  phone: string;
  whatsapp?: string;
  beneficiaryType: BeneficiaryType;
  governorate: string;
  hospital: string;
  hospitalOtherName?: string;
  complaintGroup: string;
  complaintType: string;
  complaintDetails?: string;
  source: ComplaintSource;
  status: ComplaintStatus;
  adminNotes?: string;
  employeeName?: string; // who last updated
  lastUpdated?: string; // ISO string
}

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------
export interface ComplaintInput {
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  familyName: string;
  phone: string;
  whatsapp?: string;
  beneficiaryType: BeneficiaryType;
  hospital: string;
  hospitalOtherName?: string;
  governorate: string;
  // Label-based (used by the public ComplaintWizard which uses Arabic labels
  // for display) — converted to codes before sending to the API.
  complaintGroup: string;
  complaintType: string;
  // Code-based (added in v4 so the API client can pass them directly)
  complaintGroupCode?: string;
  complaintTypeCode?: string;
  complaintDetails?: string;
  source: ComplaintSource;
  employeeName?: string;
}

export interface ComplaintUpdateInput {
  complaintId: string;
  status: ComplaintStatus;
  adminNotes?: string;
  employeeName?: string;
}

// ---------------------------------------------------------------------------
// API response shapes
// ---------------------------------------------------------------------------
export interface CreateComplaintResponse {
  success: boolean;
  complaintId?: string;
  error?: string;
}

export interface ComplaintsListResponse {
  success: boolean;
  data?: Complaint[];
  error?: string;
}

export interface SingleComplaintResponse {
  success: boolean;
  data?: Complaint;
  error?: string;
}

export interface UpdateComplaintResponse {
  success: boolean;
  data?: Complaint;
  error?: string;
}

export interface FollowComplaintResponse {
  success: boolean;
  data?: Pick<
    Complaint,
    "complaintId" | "status" | "lastUpdated" | "complaintGroup" | "complaintType"
  > & { statusLabel: string };
  error?: string;
}

export interface DashboardStats {
  total: number;
  new: number;
  underReview: number;
  inProgress: number;
  resolved: number;
  closed: number;
}

// Daily summary block
export interface DailySummaryStats {
  today: number;
  thisWeek: number;
  thisMonth: number;
  hospitalsWithComplaints: number;
}

// ---------------------------------------------------------------------------
// Complaint tree configuration (drives the wizard)
// ---------------------------------------------------------------------------
export interface ComplaintTypeOption {
  label: string;
}

export interface ComplaintGroupOption {
  key: string;
  label: string;
  icon?: string;
  types: ComplaintTypeOption[];
}

export interface BeneficiaryTypeOption {
  value: BeneficiaryType;
  label: string;
  emoji: string;
  groups: ComplaintGroupOption[];
}

// ---------------------------------------------------------------------------
// Hospital statistics row (admin hospitals page)
// ---------------------------------------------------------------------------
export interface HospitalStatRow {
  hospitalName: string;
  governorate: string;
  totalComplaints: number;
  lastComplaintDate?: string;
  lastComplaintId?: string;
  // General status = worst open status for this hospital
  generalStatus: ComplaintStatus | "all_resolved";
  generalStatusLabel: string;
}

// ============================================================================
// Domain Constants & Lookup Tables (v3 — Operations Center)
// ============================================================================

import type {
  BeneficiaryType,
  BeneficiaryTypeOption,
  ComplaintSource,
  ComplaintStatus,
  ComplaintUpdateInput,
} from "./types";

// ---------------------------------------------------------------------------
// Beneficiary types + their full complaint group trees
// ---------------------------------------------------------------------------
export const BENEFICIARY_TYPES: BeneficiaryTypeOption[] = [
  {
    value: "dialysis",
    label: "مريض غسيل كلوي",
    emoji: "🩺",
    groups: [
      {
        key: "registration",
        label: "التسجيل بالبرنامج",
        icon: "📋",
        types: [
          { label: "لا أستطيع التسجيل" },
          { label: "طلبي قيد المراجعة" },
          { label: "تم رفض طلبي" },
          { label: "أريد تحديث بياناتي" },
          { label: "أخرى" },
        ],
      },
      {
        key: "examinations",
        label: "الفحوصات",
        icon: "🔬",
        types: [
          { label: "لم يتم تحديد موعد الفحص" },
          { label: "لم تصلني نتيجة الفحص" },
          { label: "أحتاج إعادة الفحص" },
          { label: "أخرى" },
        ],
      },
      {
        key: "hospital_assignment",
        label: "التوزيع على المستشفى",
        icon: "🏥",
        types: [
          { label: "لم يتم توزيعي" },
          { label: "تأخر التوزيع" },
          { label: "المستشفى بعيدة" },
          { label: "أريد تغيير المستشفى" },
          { label: "أخرى" },
        ],
      },
      {
        key: "dialysis_sessions",
        label: "جلسات الغسيل",
        icon: "💧",
        types: [
          { label: "لم أبدأ جلسات الغسيل" },
          { label: "تم إلغاء جلسة" },
          { label: "تأخر موعد الجلسة" },
          { label: "تغيير موعد الجلسة" },
          { label: "مشكلة أثناء جلسة الغسيل" },
          { label: "مشكلة في الوجبة الغذائية المقدمة" },
          { label: "أخرى" },
        ],
      },
      {
        key: "hospital",
        label: "المستشفى",
        icon: "🏬",
        types: [
          { label: "رفض استقبالي" },
          { label: "سوء معاملة" },
          { label: "مشكلة مع الطبيب" },
          { label: "مشكلة مع التمريض" },
          { label: "مشكلة بالنظافة" },
          { label: "أخرى" },
        ],
      },
      {
        key: "communication",
        label: "التواصل",
        icon: "📞",
        types: [
          { label: "لا يوجد رد على واتساب" },
          { label: "لا يوجد رد على الهاتف" },
          { label: "أحتاج الاستفسار" },
          { label: "أخرى" },
        ],
      },
      {
        key: "suggestion",
        label: "اقتراح أو ملاحظة",
        icon: "💡",
        types: [
          { label: "اقتراح" },
          { label: "ملاحظة" },
          { label: "شكر" },
          { label: "أخرى" },
        ],
      },
    ],
  },
  {
    value: "transplant",
    label: "مريض زراعة كلى",
    emoji: "🌱",
    groups: [
      {
        key: "registration",
        label: "التسجيل بالبرنامج",
        icon: "📋",
        types: [
          { label: "لا أستطيع التسجيل" },
          { label: "طلبي قيد المراجعة" },
          { label: "تم رفض طلبي" },
          { label: "أريد تحديث بياناتي" },
          { label: "أخرى" },
        ],
      },
      {
        key: "medication_dispensing",
        label: "صرف الأدوية",
        icon: "💊",
        types: [
          { label: "لم أستلم الأدوية" },
          { label: "تأخر صرف الأدوية" },
          { label: "الدواء غير متوفر" },
          { label: "استلمت كمية غير مكتملة" },
          { label: "استلمت دواء مختلفاً" },
          { label: "أخرى" },
        ],
      },
      {
        key: "medication_delivery",
        label: "توصيل الأدوية",
        icon: "🚚",
        types: [
          { label: "تأخر التوصيل" },
          { label: "لم يصل مندوب التوصيل" },
          { label: "مشكلة في العنوان" },
          { label: "أخرى" },
        ],
      },
      {
        key: "medical_followup",
        label: "المتابعة الطبية",
        icon: "🩺",
        types: [
          { label: "لم يتم تحديد موعد" },
          { label: "أحتاج مراجعة طبية" },
          { label: "مشكلة في المتابعة" },
          { label: "أخرى" },
        ],
      },
      {
        key: "examinations",
        label: "الفحوصات",
        icon: "🔬",
        types: [
          { label: "لم يتم تحديد موعد التحليل" },
          { label: "لم تصل النتيجة" },
          { label: "أحتاج إعادة التحليل" },
          { label: "أخرى" },
        ],
      },
      {
        key: "hospital",
        label: "المستشفى",
        icon: "🏬",
        types: [
          { label: "رفض استقبالي" },
          { label: "سوء معاملة" },
          { label: "مشكلة في الإجراءات" },
          { label: "أخرى" },
        ],
      },
      {
        key: "communication",
        label: "التواصل",
        icon: "📞",
        types: [
          { label: "لا يوجد رد على واتساب" },
          { label: "لا يوجد رد على الهاتف" },
          { label: "أحتاج الاستفسار" },
          { label: "أخرى" },
        ],
      },
      {
        key: "suggestion",
        label: "اقتراح أو ملاحظة",
        icon: "💡",
        types: [
          { label: "اقتراح" },
          { label: "ملاحظة" },
          { label: "شكر" },
          { label: "أخرى" },
        ],
      },
    ],
  },
];

export const BENEFICIARY_TYPE_LABELS: Record<BeneficiaryType, string> = {
  dialysis: "مريض غسيل كلوي",
  transplant: "مريض زراعة كلى",
};

export function findBeneficiaryType(
  value: BeneficiaryType,
): BeneficiaryTypeOption | undefined {
  return BENEFICIARY_TYPES.find((b) => b.value === value);
}

// All complaint groups from both beneficiary types (used for filters + charts)
export const ALL_COMPLAINT_GROUPS: string[] = Array.from(
  new Set(BENEFICIARY_TYPES.flatMap((b) => b.groups.map((g) => g.label))),
);

// All complaint types across all groups (used for filters + charts)
export const ALL_COMPLAINT_TYPES: string[] = Array.from(
  new Set(
    BENEFICIARY_TYPES.flatMap((b) =>
      b.groups.flatMap((g) => g.types.map((t) => t.label)),
    ),
  ),
);

// ---------------------------------------------------------------------------
// Statuses — simplified 5-status workflow
// ---------------------------------------------------------------------------
export const COMPLAINT_STATUSES: { value: ComplaintStatus; label: string; emoji: string }[] = [
  { value: "new", label: "جديد", emoji: "🔵" },
  { value: "under_review", label: "قيد المراجعة", emoji: "🟡" },
  { value: "in_progress", label: "قيد المعالجة", emoji: "🟠" },
  { value: "resolved", label: "تم الحل", emoji: "🟢" },
  { value: "closed", label: "مغلق", emoji: "⚫" },
];

export const STATUS_LABELS: Record<ComplaintStatus, string> = Object.fromEntries(
  COMPLAINT_STATUSES.map((s) => [s.value, s.label]),
) as Record<ComplaintStatus, string>;

// Color system per spec
export const STATUS_BADGE_CLASSES: Record<ComplaintStatus, string> = {
  new: "bg-blue-50 text-blue-700 border-blue-200",
  under_review: "bg-yellow-50 text-yellow-700 border-yellow-200",
  in_progress: "bg-orange-50 text-orange-700 border-orange-200",
  resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  closed: "bg-slate-100 text-slate-700 border-slate-300",
};

// Status dot color (for KPI cards / status pills)
export const STATUS_DOT_CLASSES: Record<ComplaintStatus, string> = {
  new: "bg-blue-500",
  under_review: "bg-yellow-500",
  in_progress: "bg-orange-500",
  resolved: "bg-emerald-500",
  closed: "bg-slate-700",
};

// ---------------------------------------------------------------------------
// Complaint sources — how the complaint was received
// ---------------------------------------------------------------------------
export const COMPLAINT_SOURCES: {
  value: ComplaintSource;
  label: string;
  emoji: string;
  badgeClass: string;
}[] = [
  { value: "app", label: "التطبيق الإلكتروني", emoji: "📱", badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { value: "phone", label: "اتصال هاتفي", emoji: "📞", badgeClass: "bg-blue-50 text-blue-700 border-blue-200" },
  { value: "whatsapp", label: "واتساب", emoji: "💬", badgeClass: "bg-green-50 text-green-700 border-green-200" },
  { value: "in_person", label: "حضور شخصي", emoji: "🏢", badgeClass: "bg-purple-50 text-purple-700 border-purple-200" },
  { value: "hospital_ref", label: "إحالة من المستشفى", emoji: "🏥", badgeClass: "bg-cyan-50 text-cyan-700 border-cyan-200" },
  { value: "other_source", label: "جهة أخرى", emoji: "📄", badgeClass: "bg-slate-50 text-slate-700 border-slate-200" },
];

export const SOURCE_LABELS: Record<ComplaintSource, string> = Object.fromEntries(
  COMPLAINT_SOURCES.map((s) => [s.value, s.label]),
) as Record<ComplaintSource, string>;

export const SOURCE_EMOJIS: Record<ComplaintSource, string> = Object.fromEntries(
  COMPLAINT_SOURCES.map((s) => [s.value, s.emoji]),
) as Record<ComplaintSource, string>;

export const SOURCE_BADGE_CLASSES: Record<ComplaintSource, string> = Object.fromEntries(
  COMPLAINT_SOURCES.map((s) => [s.value, s.badgeClass]),
) as Record<ComplaintSource, string>;

// ---------------------------------------------------------------------------
// Coordinator contact info (used by "اتصل بنا" cards on public site)
// ---------------------------------------------------------------------------
export const COORDINATORS = [
  {
    key: "dialysis",
    beneficiaryType: "dialysis" as BeneficiaryType,
    title: "منسق مرضى الغسيل الكلوي",
    emoji: "🩺",
    phone: "01505576586",
    whatsapp: "https://wa.me/201505576586",
    tel: "tel:+201505576586",
  },
  {
    key: "transplant",
    beneficiaryType: "transplant" as BeneficiaryType,
    title: "منسق أدوية مرضى زراعة الكلى",
    emoji: "🌱",
    phone: "01505576587",
    whatsapp: "https://wa.me/201505576587",
    tel: "tel:+201505576587",
  },
];

// ---------------------------------------------------------------------------
// Admin credentials — MVP demo only.
// In production, replace with server-side check or Google OAuth.
// ---------------------------------------------------------------------------
export const ADMIN_USERNAME = "admin";
export const ADMIN_PASSWORD = "ksk-admin-2026";
export const ADMIN_PASSWORD_STORAGE_KEY = "ksk_admin_auth_v3";
export const ADMIN_USER_STORAGE_KEY = "ksk_admin_user_v3";

// ---------------------------------------------------------------------------
// Google Apps Script endpoint configuration
// ---------------------------------------------------------------------------
export const GAS_ENDPOINT_KEY = "ksk_gas_endpoint_v3";

// ---------------------------------------------------------------------------
// Complaint ID generation: KSK-YYYY-NNNNNN
// ---------------------------------------------------------------------------
export function generateComplaintId(
  seq: number,
  year = new Date().getFullYear(),
): string {
  return `KSK-${year}-${String(seq).padStart(6, "0")}`;
}

// ---------------------------------------------------------------------------
// Beneficiary name field labels
// ---------------------------------------------------------------------------
export const NAME_FIELDS = [
  { key: "firstName" as const, label: "الاسم الأول" },
  { key: "fatherName" as const, label: "الاسم الثاني" },
  { key: "grandfatherName" as const, label: "الاسم الثالث" },
  { key: "familyName" as const, label: "الاسم الرابع" },
];

// ---------------------------------------------------------------------------
// Convenience: full name builder
// ---------------------------------------------------------------------------
export function buildFullName(parts: {
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  familyName: string;
}): string {
  return [parts.firstName, parts.fatherName, parts.grandfatherName, parts.familyName]
    .map((s) => (s || "").trim())
    .filter(Boolean)
    .join(" ");
}

// Re-export the update input type for convenience
export type { ComplaintUpdateInput };

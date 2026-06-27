// ============================================================================
// Request validation helpers
// ============================================================================

import { NextRequest } from "next/server";

// Egyptian mobile: 11 digits starting with 01
const EGYPT_PHONE_REGEX = /^01\d{9}$/;

export interface ValidationResult<T> {
  ok: boolean;
  data?: T;
  errors: Record<string, string>;
}

// ---------------------------------------------------------------------------
// Validate create-complaint payload
// ---------------------------------------------------------------------------
export interface CreateComplaintPayload {
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  familyName: string;
  phone: string;
  whatsapp?: string;
  beneficiaryTypeCode: string; // "dialysis" | "transplant"
  hospitalCode?: string | null; // hospital.code or null for "أخرى"
  hospitalOtherName?: string;
  groupCode: string;
  // Either typeCode OR typeLabel must be provided. typeLabel is matched
  // against ComplaintType.labelAr within the given group.
  typeCode?: string;
  typeLabel?: string;
  details?: string;
  sourceCode: string;
}

export function validateCreateComplaint(body: unknown): ValidationResult<CreateComplaintPayload> {
  const errors: Record<string, string> = {};
  const b = (body || {}) as Record<string, unknown>;

  const firstName = String(b.firstName || "").trim();
  const fatherName = String(b.fatherName || "").trim();
  const grandfatherName = String(b.grandfatherName || "").trim();
  const familyName = String(b.familyName || "").trim();
  const phone = String(b.phone || "").replace(/[^\d]/g, "");
  const whatsapp = b.whatsapp ? String(b.whatsapp).replace(/[^\d]/g, "") : "";

  if (!firstName) errors.firstName = "الاسم الأول مطلوب";
  if (!fatherName) errors.fatherName = "الاسم الثاني مطلوب";
  if (!grandfatherName) errors.grandfatherName = "الاسم الثالث مطلوب";
  if (!familyName) errors.familyName = "الاسم الرابع مطلوب";
  if (!phone) errors.phone = "رقم الهاتف مطلوب";
  else if (!EGYPT_PHONE_REGEX.test(phone)) errors.phone = "رقم الهاتف غير صحيح (مثال: 01012345678)";
  if (whatsapp && !EGYPT_PHONE_REGEX.test(whatsapp)) errors.whatsapp = "رقم الواتساب غير صحيح";

  const beneficiaryTypeCode = String(b.beneficiaryTypeCode || "").trim();
  if (!beneficiaryTypeCode) errors.beneficiaryTypeCode = "نوع المستفيد مطلوب";

  const groupCode = String(b.groupCode || "").trim();
  if (!groupCode) errors.groupCode = "مجموعة الشكوى مطلوبة";

  const typeCode = b.typeCode ? String(b.typeCode).trim() : "";
  const typeLabel = b.typeLabel ? String(b.typeLabel).trim() : "";
  if (!typeCode && !typeLabel) {
    errors.typeCode = "نوع الشكوى مطلوب";
  }

  const sourceCode = String(b.sourceCode || "").trim();
  if (!sourceCode) errors.sourceCode = "مصدر البلاغ مطلوب";

  // If hospitalCode is null/empty, hospitalOtherName must be set
  const hospitalCode = b.hospitalCode ? String(b.hospitalCode) : null;
  const hospitalOtherName = String(b.hospitalOtherName || "").trim();
  if (!hospitalCode && !hospitalOtherName) {
    errors.hospitalOtherName = "اسم المستشفى مطلوب عند اختيار 'أخرى'";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    data: {
      firstName, fatherName, grandfatherName, familyName,
      phone, whatsapp: whatsapp || undefined,
      beneficiaryTypeCode,
      hospitalCode,
      hospitalOtherName: hospitalOtherName || undefined,
      groupCode, typeCode: typeCode || undefined, typeLabel: typeLabel || undefined,
      sourceCode,
      details: b.details ? String(b.details).trim() : undefined,
    },
  };
}

// ---------------------------------------------------------------------------
// Validate update-complaint payload
// ---------------------------------------------------------------------------
export interface UpdateComplaintPayload {
  statusCode?: string;
  adminNotes?: string;
}

export function validateUpdateComplaint(body: unknown): ValidationResult<UpdateComplaintPayload> {
  const errors: Record<string, string> = {};
  const b = (body || {}) as Record<string, unknown>;

  const data: UpdateComplaintPayload = {};

  if (b.statusCode !== undefined) {
    const statusCode = String(b.statusCode).trim();
    if (!statusCode) errors.statusCode = "رمز الحالة مطلوب";
    else data.statusCode = statusCode;
  }

  if (b.adminNotes !== undefined) {
    data.adminNotes = String(b.adminNotes).slice(0, 5000);
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, errors: {}, data };
}

// ---------------------------------------------------------------------------
// Validate login payload
// ---------------------------------------------------------------------------
export interface LoginPayload {
  username: string;
  password: string;
}

export function validateLogin(body: unknown): ValidationResult<LoginPayload> {
  const errors: Record<string, string> = {};
  const b = (body || {}) as Record<string, unknown>;

  const username = String(b.username || "").trim();
  const password = String(b.password || "");

  if (!username) errors.username = "اسم المستخدم مطلوب";
  if (!password) errors.password = "كلمة المرور مطلوبة";

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, errors: {}, data: { username, password } };
}

// ---------------------------------------------------------------------------
// Parse JSON body from request (size-limited to 100KB)
// ---------------------------------------------------------------------------
export async function parseJsonBody(req: NextRequest, maxBytes = 100 * 1024): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) {
    throw new Error("حجم الطلب كبير جداً");
  }
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("صيغة JSON غير صحيحة");
  }
}

// ---------------------------------------------------------------------------
// Helper: get client IP from request
// ---------------------------------------------------------------------------
export function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  const xri = req.headers.get("x-real-ip");
  if (xri) return xri.trim();
  return "";
}

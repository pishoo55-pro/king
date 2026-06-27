// ============================================================================
// Utilities v3 — Operations Center analytics + export
// ============================================================================

import {
  BENEFICIARY_TYPE_LABELS,
  SOURCE_LABELS,
  STATUS_LABELS,
} from "./constants";
import type {
  BeneficiaryType,
  Complaint,
  ComplaintSource,
  ComplaintStatus,
  DailySummaryStats,
  DashboardStats,
  HospitalStatRow,
} from "./types";

// ---------------------------------------------------------------------------
// Date formatting
// ---------------------------------------------------------------------------
export function formatArabicDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("ar-EG", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(d);
  } catch {
    return d.toLocaleString();
  }
}

export function formatArabicDateShort(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("ar-EG", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}

export function formatArabicDateOnly(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("ar-EG", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}

// ---------------------------------------------------------------------------
// Analytics — KPIs
// ---------------------------------------------------------------------------
export function computeStats(list: Complaint[]): DashboardStats {
  return {
    total: list.length,
    new: list.filter((c) => c.status === "new").length,
    underReview: list.filter((c) => c.status === "under_review").length,
    inProgress: list.filter((c) => c.status === "in_progress").length,
    resolved: list.filter((c) => c.status === "resolved").length,
    closed: list.filter((c) => c.status === "closed").length,
  };
}

// Daily / weekly / monthly counts
export function computeDailySummary(list: Complaint[]): DailySummaryStats {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayMs = 24 * 60 * 60 * 1000;
  // Week starts 7 days ago at midnight
  const startOfWeek = startOfToday - 7 * dayMs;
  // Month = current calendar month
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  const hospitalsSet = new Set<string>();
  let today = 0;
  let thisWeek = 0;
  let thisMonth = 0;

  for (const c of list) {
    const t = new Date(c.createdDate).getTime();
    if (t >= startOfToday) today++;
    if (t >= startOfWeek) thisWeek++;
    if (t >= startOfMonth) thisMonth++;
    const h = c.hospital === "أخرى" && c.hospitalOtherName ? c.hospitalOtherName : c.hospital;
    if (h) hospitalsSet.add(h);
  }

  return {
    today,
    thisWeek,
    thisMonth,
    hospitalsWithComplaints: hospitalsSet.size,
  };
}

// ---------------------------------------------------------------------------
// Analytics — group-by helpers (for charts)
// ---------------------------------------------------------------------------
export function countByComplaintType(
  list: Complaint[],
): { label: string; value: number }[] {
  const map = new Map<string, number>();
  for (const c of list) {
    map.set(c.complaintType, (map.get(c.complaintType) || 0) + 1);
  }
  return Array.from(map.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

export function countByComplaintGroup(
  list: Complaint[],
): { label: string; value: number }[] {
  const map = new Map<string, number>();
  for (const c of list) {
    map.set(c.complaintGroup, (map.get(c.complaintGroup) || 0) + 1);
  }
  return Array.from(map.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

export function countByHospital(
  list: Complaint[],
): { label: string; value: number }[] {
  const map = new Map<string, number>();
  for (const c of list) {
    const label =
      c.hospital === "أخرى" && c.hospitalOtherName
        ? c.hospitalOtherName
        : c.hospital || "—";
    map.set(label, (map.get(label) || 0) + 1);
  }
  return Array.from(map.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

export function countByBeneficiaryType(
  list: Complaint[],
): { label: string; value: number; key: BeneficiaryType }[] {
  const map = new Map<BeneficiaryType, number>();
  for (const c of list) {
    map.set(c.beneficiaryType, (map.get(c.beneficiaryType) || 0) + 1);
  }
  return Array.from(map.entries()).map(([key, value]) => ({
    key,
    value,
    label: BENEFICIARY_TYPE_LABELS[key],
  }));
}

export function countByStatus(
  list: Complaint[],
): { label: string; value: number; key: ComplaintStatus }[] {
  const map = new Map<ComplaintStatus, number>();
  for (const c of list) {
    map.set(c.status, (map.get(c.status) || 0) + 1);
  }
  const order: ComplaintStatus[] = [
    "new",
    "under_review",
    "in_progress",
    "resolved",
    "closed",
  ];
  return order
    .filter((k) => map.has(k))
    .map((k) => ({ key: k, value: map.get(k) || 0, label: STATUS_LABELS[k] }));
}

export function countBySource(
  list: Complaint[],
): { label: string; value: number; key: ComplaintSource }[] {
  const map = new Map<ComplaintSource, number>();
  for (const c of list) {
    map.set(c.source, (map.get(c.source) || 0) + 1);
  }
  const order: ComplaintSource[] = [
    "app",
    "phone",
    "whatsapp",
    "in_person",
    "hospital_ref",
    "other_source",
  ];
  return order
    .filter((k) => map.has(k))
    .map((k) => ({ key: k, value: map.get(k) || 0, label: SOURCE_LABELS[k] }));
}

// ---------------------------------------------------------------------------
// Hospital statistics (admin hospitals page)
// ---------------------------------------------------------------------------
export function computeHospitalStats(list: Complaint[]): HospitalStatRow[] {
  const map = new Map<string, HospitalStatRow>();

  for (const c of list) {
    const name =
      c.hospital === "أخرى" && c.hospitalOtherName
        ? c.hospitalOtherName
        : c.hospital || "—";
    if (!map.has(name)) {
      map.set(name, {
        hospitalName: name,
        governorate: c.governorate || "",
        totalComplaints: 0,
        generalStatus: "all_resolved",
        generalStatusLabel: "لا توجد بلاغات مفتوحة",
      });
    }
    const row = map.get(name)!;
    row.totalComplaints++;
    if (!row.lastComplaintDate || new Date(c.createdDate).getTime() > new Date(row.lastComplaintDate).getTime()) {
      row.lastComplaintDate = c.createdDate;
      row.lastComplaintId = c.complaintId;
    }
  }

  // Determine "general status" per hospital = worst open status (priority order)
  const priority: Record<ComplaintStatus, number> = {
    new: 5,
    in_progress: 4,
    under_review: 3,
    resolved: 2,
    closed: 1,
  };

  for (const [name, row] of map) {
    const hospitalComplaints = list.filter(
      (c) =>
        (c.hospital === "أخرى" && c.hospitalOtherName
          ? c.hospitalOtherName
          : c.hospital || "—") === name,
    );
    const openOnes = hospitalComplaints.filter((c) => c.status !== "closed");
    if (openOnes.length === 0) {
      row.generalStatus = "all_resolved";
      row.generalStatusLabel = "لا توجد بلاغات مفتوحة";
    } else {
      // Worst (highest priority) open status
      const worst = openOnes.reduce((acc, c) =>
        priority[c.status] > priority[acc.status] ? c : acc,
      );
      row.generalStatus = worst.status;
      row.generalStatusLabel = STATUS_LABELS[worst.status];
    }
  }

  return Array.from(map.values()).sort((a, b) => b.totalComplaints - a.totalComplaints);
}

// ---------------------------------------------------------------------------
// CSV / Excel export
// ---------------------------------------------------------------------------
function escapeCsvCell(v: string): string {
  const s = String(v ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportComplaintsCsv(list: Complaint[]): void {
  const headers = [
    "رقم البلاغ",
    "تاريخ البلاغ",
    "الاسم الأول",
    "الاسم الثاني",
    "الاسم الثالث",
    "الاسم الرابع",
    "الاسم الكامل",
    "الهاتف",
    "واتساب",
    "نوع المستفيد",
    "المحافظة",
    "المستشفى",
    "مجموعة الشكوى",
    "نوع الشكوى",
    "تفاصيل البلاغ",
    "مصدر البلاغ",
    "الحالة",
    "ملاحظات الموظف",
    "اسم الموظف",
    "آخر تحديث",
  ];

  const rows = list.map((c) =>
    [
      c.complaintId,
      formatArabicDate(c.createdDate),
      c.firstName,
      c.fatherName,
      c.grandfatherName,
      c.familyName,
      c.fullName,
      c.phone,
      c.whatsapp || "",
      BENEFICIARY_TYPE_LABELS[c.beneficiaryType],
      c.governorate || "",
      c.hospital === "أخرى" && c.hospitalOtherName
        ? `أخرى - ${c.hospitalOtherName}`
        : c.hospital || "",
      c.complaintGroup,
      c.complaintType,
      c.complaintDetails || "",
      SOURCE_LABELS[c.source],
      STATUS_LABELS[c.status],
      c.adminNotes || "",
      c.employeeName || "",
      formatArabicDate(c.lastUpdated),
    ]
      .map(escapeCsvCell)
      .join(","),
  );

  const csv = "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `complaints-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// PDF export
// ---------------------------------------------------------------------------
export async function exportComplaintsPdf(list: Complaint[]): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;

  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  doc.setR2L(true);

  doc.setFontSize(14);
  doc.text("Complaints Report - KSK Project", 40, 40);
  doc.setFontSize(10);
  doc.text(`Generated: ${new Date().toLocaleString("en-GB")}`, 40, 56);
  doc.text(`Total: ${list.length}`, 40, 70);

  const head = [
    ["ID", "Date", "Name", "Phone", "Beneficiary", "Hospital", "Group", "Type", "Source", "Status"],
  ];
  const body = list.map((c) => [
    c.complaintId,
    formatArabicDateOnly(c.createdDate),
    c.fullName,
    c.phone,
    BENEFICIARY_TYPE_LABELS[c.beneficiaryType],
    c.hospital === "أخرى" && c.hospitalOtherName
      ? c.hospitalOtherName
      : c.hospital || "",
    c.complaintGroup,
    c.complaintType,
    SOURCE_LABELS[c.source],
    STATUS_LABELS[c.status],
  ]);

  autoTable(doc, {
    head,
    body,
    startY: 90,
    styles: { font: "helvetica", fontSize: 7.5, cellPadding: 3, halign: "right" },
    headStyles: { fillColor: [15, 122, 90], textColor: 255, halign: "right" },
    alternateRowStyles: { fillColor: [245, 247, 246] },
    columnStyles: { 0: { cellWidth: 70 } },
  });

  doc.save(`complaints-${new Date().toISOString().slice(0, 10)}.pdf`);
}

// ---------------------------------------------------------------------------
// Time-ago helper (Arabic)
// ---------------------------------------------------------------------------
export function timeAgoArabic(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso).getTime();
  const now = Date.now();
  const diff = Math.max(0, now - d);
  const min = Math.floor(diff / 60000);
  if (min < 1) return "الآن";
  if (min < 60) return `قبل ${min} دقيقة`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `قبل ${hr} ساعة`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `قبل ${day} يوم`;
  const mo = Math.floor(day / 30);
  return `قبل ${mo} شهر`;
}

// ---------------------------------------------------------------------------
// Phone validation
// ---------------------------------------------------------------------------
export const EGYPT_PHONE_REGEX = /^01\d{9}$/;

export function normalizePhone(s: string): string {
  return s.replace(/[^\d]/g, "");
}

export function isValidEgyptPhone(s: string): boolean {
  return EGYPT_PHONE_REGEX.test(normalizePhone(s));
}

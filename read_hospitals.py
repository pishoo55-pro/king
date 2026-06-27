"""Read hospital directory from Excel and emit a JSON file the Next.js
frontend can import. Run with: python /home/z/my-project/scripts/read_hospitals.py
"""
import json
import sys
from pathlib import Path
from openpyxl import load_workbook

EXCEL_PATH = Path("/home/z/my-project/upload/Hospital_Locations_Directory_Corrected.xlsx")
OUT_PATH = Path("/home/z/my-project/src/data/hospital_directory.json")


def main():
    if not EXCEL_PATH.exists():
        print(f"ERROR: file not found: {EXCEL_PATH}", file=sys.stderr)
        sys.exit(1)

    wb = load_workbook(EXCEL_PATH, data_only=True)
    print(f"Sheets: {wb.sheetnames}", file=sys.stderr)

    ws = wb.active
    print(f"Active sheet: {ws.title} ({ws.max_row} rows × {ws.max_column} cols)", file=sys.stderr)

    # Dump first 5 rows for inspection
    for r in range(1, min(6, ws.max_row + 1)):
        row = [ws.cell(row=r, column=c).value for c in range(1, ws.max_column + 1)]
        print(f"  row {r}: {row}", file=sys.stderr)

    # Detect header row by scanning first 3 rows for known field names
    HEADER_HINTS = {
        "governorate", "city", "hospital", "name", "google", "map", "lat", "lon",
        "service", "active", "display", "id", "order",
    }
    header_row_idx = None
    headers = []
    for r in range(1, min(4, ws.max_row + 1)):
        row = [ws.cell(row=r, column=c).value for c in range(1, ws.max_column + 1)]
        normalized = [str(v).strip().lower() if v is not None else "" for v in row]
        hits = sum(1 for v in normalized if any(h in v for h in HEADER_HINTS))
        if hits >= 3:
            header_row_idx = r
            headers = normalized
            break

    if header_row_idx is None:
        print("Could not detect header row, assuming row 1", file=sys.stderr)
        header_row_idx = 1
        headers = [str(ws.cell(row=1, column=c).value or "").strip().lower()
                   for c in range(1, ws.max_column + 1)]

    print(f"Header row {header_row_idx}: {headers}", file=sys.stderr)

    # Build column index map
    def find_col(*keywords):
        for i, h in enumerate(headers):
            if any(k in h for k in keywords):
                return i + 1  # openpyxl is 1-indexed
        return None

    col_governorate = find_col("governorate", "محافظة")
    col_city = find_col("city", "مدينة", "منطقة", "حي")
    col_hospital = find_col("hospital", "name", "مستشفى", "اسم", "منشأة")
    col_maps_link = find_col("google", "map", "link", "رابط")
    col_address = find_col("address", "عنوان")
    col_lat = find_col("lat", "خط العرض")
    col_lon = find_col("lon", "lng", "long", "خط الطول")
    col_service = find_col("service", "خدمة", "نوع")
    col_active = find_col("active", "نشط", "حالة")
    col_id = find_col("id", "رقم", "كود")
    col_order = find_col("order", "ترتيب")

    print(f"Columns: gov={col_governorate}, city={col_city}, hospital={col_hospital}, "
          f"maps={col_maps_link}, address={col_address}, lat={col_lat}, lon={col_lon}, "
          f"service={col_service}, active={col_active}, id={col_id}, order={col_order}",
          file=sys.stderr)

    hospitals = []
    for r in range(header_row_idx + 1, ws.max_row + 1):
        def cell(col):
            if col is None:
                return None
            v = ws.cell(row=r, column=col).value
            if v is None:
                return None
            if isinstance(v, str):
                return v.strip()
            return v

        hospital_name = cell(col_hospital)
        if not hospital_name:
            continue
        # Skip blank rows
        if not str(hospital_name).strip():
            continue

        def normalize_service(v):
            if v is None:
                return "all"
            s = str(v).strip().lower()
            if "dialysis" in s or "غسيل" in s:
                return "dialysis"
            if "transplant" in s or "زراعة" in s:
                return "transplant"
            if "all" in s or "both" in s or "الكل" in s:
                return "all"
            return "all"

        def normalize_active(v):
            if v is None:
                return True
            if isinstance(v, bool):
                return v
            s = str(v).strip().lower()
            if s in ("false", "0", "no", "inactive", "غير نشط", "لا"):
                return False
            return True

        def to_float(v):
            if v is None:
                return None
            try:
                f = float(str(v).replace(",", "").strip())
                return f
            except (ValueError, TypeError):
                return None

        hospitals.append({
            "id": cell(col_id) if col_id else None,
            "governorate": cell(col_governorate) or "",
            "city": cell(col_city) or "",
            "hospitalName": str(hospital_name),
            "address": cell(col_address) or "",
            "googleMapsLink": cell(col_maps_link) or "",
            "latitude": to_float(cell(col_lat)) if col_lat else None,
            "longitude": to_float(cell(col_lon)) if col_lon else None,
            "serviceType": normalize_service(cell(col_service)) if col_service else "all",
            "active": normalize_active(cell(col_active)) if col_active else True,
            "displayOrder": cell(col_order) if col_order else None,
        })

    # Sort: by governorate (alphabetical) then by displayOrder if present, then by name
    def sort_key(h):
        return (h["governorate"] or "—", h["displayOrder"] or 9999, h["hospitalName"])

    hospitals.sort(key=sort_key)

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUT_PATH.open("w", encoding="utf-8") as f:
        json.dump(hospitals, f, ensure_ascii=False, indent=2)

    print(f"\n✓ Wrote {len(hospitals)} hospitals to {OUT_PATH}", file=sys.stderr)

    # Group summary
    by_gov = {}
    by_service = {"dialysis": 0, "transplant": 0, "all": 0}
    for h in hospitals:
        by_gov[h["governorate"] or "—"] = by_gov.get(h["governorate"] or "—", 0) + 1
        by_service[h["serviceType"]] = by_service.get(h["serviceType"], 0) + 1
    print(f"\nBy governorate:", file=sys.stderr)
    for k, v in sorted(by_gov.items()):
        print(f"  {k}: {v}", file=sys.stderr)
    print(f"\nBy service type:", file=sys.stderr)
    for k, v in by_service.items():
        print(f"  {k}: {v}", file=sys.stderr)


if __name__ == "__main__":
    main()

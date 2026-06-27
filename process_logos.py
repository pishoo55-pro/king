"""Process the official partner logos + generate favicon sizes (v3 — enhanced).

Improvements:
1. Crop all logos to a centered square (smart square crop)
2. Apply mild sharpening + auto-contrast for cleaner edges
3. Composite on pure white background (no transparency, consistent look)
4. Standardize output to 1024×1024 (high resolution, equal sizes)
5. Preserve official colors + aspect ratio within the square (object-contain)
6. PNG optimized with PIL's optimize=True + compress_level=9
7. SVG support via cairosvg (rasterize at 2× output size for crisp downscaling)

Run with: python /home/z/my-project/scripts/process_logos.py
"""
import json
import os
from pathlib import Path
from PIL import Image, ImageEnhance, ImageFilter

UPLOAD_DIR = Path("/home/z/my-project/upload")
LOGOS_DIR = Path("/home/z/my-project/public/logos")
PUBLIC_DIR = Path("/home/z/my-project/public")

LOGO_MAP = [
    {
        # Updated source: السفارة1.png (498×498 RGBA, official Sudan Embassy logo)
        "src": "السفارة1.png",
        "out": "sudan-embassy.png",
        "label": "سفارة جمهورية السودان بالقاهرة",
    },
    {
        # Updated source: وزارة الصحة.svg (official Egyptian MoH logo, vector)
        "src": "وزارة الصحة.svg",
        "out": "egypt-moh.png",
        "label": "وزارة الصحة والسكان المصرية",
        "is_svg": True,
    },
    {
        "src": "c249bc1739e91737552d07c0953b7b91.png",
        "out": "who.png",
        "label": "منظمة الصحة العالمية",
    },
    {
        "src": "سلمان للاغاثة.png",
        "out": "ksrelief.png",
        "label": "مركز الملك سلمان للإغاثة",
    },
]

# Standard high-resolution output size
LOGO_OUTPUT_SIZE = 1024

# SVG rasterization scale — render at 2× then downscale for crispness
SVG_RENDER_SCALE = 2

# Favicon sizes
FAVICON_SIZES = [
    (16, 16, "favicon-16x16.png"),
    (32, 32, "favicon-32x32.png"),
    (48, 48, "favicon-48x48.png"),
    (180, 180, "apple-touch-icon.png"),
    (192, 192, "android-chrome-192x192.png"),
    (192, 192, "icon-192.png"),
    (512, 512, "android-chrome-512x512.png"),
    (512, 512, "icon-512.png"),
]


def load_source_image(entry: dict) -> Image.Image:
    """Load a source image — supports PNG/JPG directly and SVG via cairosvg."""
    src = UPLOAD_DIR / entry["src"]
    if not src.exists():
        raise FileNotFoundError(f"Missing: {src}")

    if entry.get("is_svg"):
        try:
            import cairosvg
        except ImportError as e:
            raise RuntimeError("cairosvg not installed — run: pip install cairosvg") from e
        # Rasterize SVG at 2× the target size for crisp downscaling
        render_size = LOGO_OUTPUT_SIZE * SVG_RENDER_SCALE
        png_bytes = cairosvg.svg2png(
            url=str(src),
            output_width=render_size,
            output_height=render_size,
            background_color="white",
        )
        from io import BytesIO
        return Image.open(BytesIO(png_bytes)).convert("RGBA")

    return Image.open(src)


def composite_on_white(img: Image.Image) -> Image.Image:
    """Composite a (possibly transparent) image on a pure white background."""
    rgba = img.convert("RGBA")
    bg = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
    return Image.alpha_composite(bg, rgba)


def smart_square_crop(img: Image.Image) -> Image.Image:
    """Crop to a centered square (preserve aspect ratio inside the square)."""
    w, h = img.size
    if w == h:
        return img
    side = min(w, h)
    left = (w - side) // 2
    top = (h - side) // 2
    return img.crop((left, top, left + side, top + side))


def enhance_logo(img: Image.Image) -> Image.Image:
    """Apply mild sharpening + contrast/colour boost for a cleaner look."""
    img = img.convert("RGB")
    img = img.filter(ImageFilter.UnsharpMask(radius=1.5, percent=120, threshold=2))
    try:
        from PIL import ImageOps
        img = ImageOps.autocontrast(img, cutoff=0.5)
    except Exception:
        pass
    img = ImageEnhance.Color(img).enhance(1.08)
    return img


def fit_into_square(img: Image.Image, size: int) -> Image.Image:
    """Resize the image to fit inside a `size`×`size` square (preserve aspect,
    add white padding)."""
    img.thumbnail((size, size), Image.LANCZOS)
    canvas = Image.new("RGB", (size, size), (255, 255, 255))
    x = (size - img.size[0]) // 2
    y = (size - img.size[1]) // 2
    canvas.paste(img, (x, y))
    return canvas


def process_partner_logos() -> None:
    LOGOS_DIR.mkdir(parents=True, exist_ok=True)

    # Remove old SVG placeholders if any
    for old in ["sudan-embassy.svg", "egypt-moh.svg", "who.svg", "ksrelief.svg"]:
        old_path = LOGOS_DIR / old
        if old_path.exists():
            old_path.unlink()

    for entry in LOGO_MAP:
        try:
            img = load_source_image(entry)
        except FileNotFoundError as e:
            print(f"  !! {e}")
            continue

        original_size = img.size
        composited = composite_on_white(img)
        enhanced = enhance_logo(composited)
        final = fit_into_square(enhanced, LOGO_OUTPUT_SIZE)
        out_path = LOGOS_DIR / entry["out"]
        final.save(out_path, format="PNG", optimize=True, compress_level=9)

        print(f"  ✓ {entry['label']}: {original_size} → {final.size} ({out_path.name})")


def generate_favicons() -> None:
    """Use the Sudan Embassy logo (already enhanced) as the favicon source."""
    src = LOGOS_DIR / "sudan-embassy.png"
    if not src.exists():
        print("  !! sudan-embassy.png not found, skipping favicons")
        return

    img = Image.open(src).convert("RGB")

    for w, h, name in FAVICON_SIZES:
        resized = img.resize((w, h), Image.LANCZOS)
        if w <= 48:
            resized = resized.filter(ImageFilter.UnsharpMask(radius=0.8, percent=150, threshold=1))
        resized.save(PUBLIC_DIR / name, format="PNG", optimize=True, compress_level=9)
        print(f"  ✓ {name} ({w}×{h})")

    ico_img = img.resize((48, 48), Image.LANCZOS)
    ico_img.save(
        PUBLIC_DIR / "favicon.ico",
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48)],
    )
    print(f"  ✓ favicon.ico (multi-res [(16,16),(32,32),(48,48)])")


def write_manifest() -> None:
    manifest = {
        "name": "نظام البلاغات والشكاوى | مشروع رعاية مرضى القصور الكلوي",
        "short_name": "نظام البلاغات",
        "description": "نظام البلاغات والشكاوى لمشروع رعاية مرضى القصور الكلوي السودانيين بجمهورية مصر العربية",
        "lang": "ar",
        "dir": "rtl",
        "start_url": "/",
        "display": "standalone",
        "background_color": "#FFFFFF",
        "theme_color": "#0F7A5A",
        "orientation": "portrait",
        "icons": [
            {"src": "/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable"},
            {"src": "/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"},
            {"src": "/android-chrome-192x192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "/android-chrome-512x512.png", "sizes": "512x512", "type": "image/png"},
            {"src": "/apple-touch-icon.png", "sizes": "180x180", "type": "image/png"},
        ],
    }
    out = PUBLIC_DIR / "site.webmanifest"
    out.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"  ✓ {out.name}")


def main() -> None:
    print("=== Processing partner logos (enhanced v3) ===")
    process_partner_logos()
    print("\n=== Generating favicon sizes (enhanced) ===")
    generate_favicons()
    print("\n=== Writing PWA manifest ===")
    write_manifest()
    print("\n✅ Done")


if __name__ == "__main__":
    main()


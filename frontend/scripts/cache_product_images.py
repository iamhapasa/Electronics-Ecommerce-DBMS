import argparse
import json
import os
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC_DIR = ROOT / "public"
IMAGE_DIR = PUBLIC_DIR / "product-images"
MANIFEST_PATH = PUBLIC_DIR / "data" / "image-manifest.json"
API_URL = "http://localhost:5000/products?page=1&limit=3000&sort=price_desc"


def slugify(value: str) -> str:
    text = re.sub(r"[^a-zA-Z0-9]+", "-", value).strip("-").lower()
    return text or "product"


def read_json_from_url(url: str):
    with urllib.request.urlopen(url, timeout=30) as response:
        return json.loads(response.read().decode("utf-8"))


def download_file(url: str, target: Path):
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(request, timeout=45) as response, open(target, "wb") as handle:
        handle.write(response.read())


def choose_products(products, limit: int, category: str | None, min_price: float | None):
    selected = []
    for product in products:
        if category and str(product.get("category", "")).lower() != category.lower():
            continue
        price = float(product.get("price") or 0)
        if min_price is not None and price < min_price:
            continue
        image_url = str(product.get("image_url") or "")
        if not image_url.startswith("http"):
            continue
        selected.append(product)
        if len(selected) >= limit:
            break
    return selected


def main():
    parser = argparse.ArgumentParser(description="Cache product images locally for the frontend.")
    parser.add_argument("--limit", type=int, default=50, help="How many products to cache")
    parser.add_argument("--category", type=str, default=None, help="Optional category filter")
    parser.add_argument("--min-price", type=float, default=None, help="Optional minimum price filter")
    args = parser.parse_args()

    IMAGE_DIR.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)

    if MANIFEST_PATH.exists():
        manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8") or "{}")
    else:
        manifest = {}

    data = read_json_from_url(API_URL)
    products = data.get("products", [])
    chosen = choose_products(products, args.limit, args.category, args.min_price)

    updated = 0
    skipped = 0

    for product in chosen:
        pid = str(product["product_id"])
        image_url = str(product.get("image_url") or "")
        if not image_url.startswith("http"):
            skipped += 1
            continue

        ext = os.path.splitext(image_url.split("?")[0])[1].lower()
        if ext not in {".jpg", ".jpeg", ".png", ".webp"}:
            ext = ".jpg"

        filename = f"{pid}-{slugify(product.get('name', 'product'))[:60]}{ext}"
        target = IMAGE_DIR / filename

        try:
            download_file(image_url, target)
            manifest[pid] = f"/product-images/{filename}"
            updated += 1
            print(f"Cached #{pid}: {product.get('name')}")
        except Exception as error:
            skipped += 1
            print(f"Failed #{pid}: {product.get('name')} -> {error}")

    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"\nUpdated {updated} images. Skipped {skipped}.")
    print(f"Manifest saved to: {MANIFEST_PATH}")


if __name__ == "__main__":
    main()

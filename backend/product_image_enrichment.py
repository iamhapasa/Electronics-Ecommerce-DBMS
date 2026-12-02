"""
Populate product image_url values using image search results.

Recommended usage:
1. Get a SerpApi key
2. Set SERPAPI_KEY in your environment
3. Run:
   python product_image_enrichment.py --limit 50

Notes:
- This script updates products.image_url in ecommerce_db.
- It prefers product-name-specific search queries over category placeholders.
- It is intended for placeholder/demo enrichment, not long-term licensed asset management.
"""

from __future__ import annotations

import argparse
import json
import os
import socket
import time
import urllib.parse
import urllib.request
from urllib.error import HTTPError, URLError

import pymysql


DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "user": os.getenv("DB_USER", "root"),
    "password": os.getenv("DB_PASS", ""),
    "database": os.getenv("DB_NAME", "ecommerce_db"),
    "cursorclass": pymysql.cursors.DictCursor,
    "charset": "utf8mb4",
}

SERPAPI_KEY = os.getenv("SERPAPI_KEY", "")

PLACEHOLDER_PREFIXES = (
    "/images/",
    "https://images.unsplash.com/",
)


def db():
    return pymysql.connect(**DB_CONFIG)


def needs_enrichment(image_url: str | None) -> bool:
    if not image_url:
        return True
    return image_url.startswith(PLACEHOLDER_PREFIXES)


def build_query(row: dict) -> str:
    parts = [
        row.get("brand", ""),
        row.get("name", ""),
        row.get("category", ""),
        "product photo",
    ]
    return " ".join(part.strip() for part in parts if part and str(part).strip())


def serpapi_image_search(query: str, timeout: float = 45) -> str | None:
    params = urllib.parse.urlencode(
        {
            "engine": "google_images",
            "q": query,
            "safe": "active",
            "ijn": 0,
            "api_key": SERPAPI_KEY,
        }
    )
    url = f"https://serpapi.com/search.json?{params}"
    with urllib.request.urlopen(url, timeout=timeout) as response:
        payload = json.loads(response.read().decode("utf-8"))

    for image in payload.get("images_results", []):
        original = image.get("original")
        if isinstance(original, str) and original.startswith("http"):
            return original
    return None


def fetch_target_products(
    limit: int | None, product_ids: set[int] | None = None
) -> list[dict]:
    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT p.product_id, p.name, p.category, p.image_url, pd.brand
                FROM products p
                LEFT JOIN product_details pd ON p.product_id = pd.product_id
                ORDER BY p.product_id ASC
                """
            )
            rows = cur.fetchall()
    finally:
        conn.close()

    candidates = [row for row in rows if needs_enrichment(row.get("image_url"))]
    if product_ids:
        candidates = [row for row in candidates if row["product_id"] in product_ids]
    return candidates[:limit] if limit else candidates


def update_image(product_id: int, image_url: str) -> None:
    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE products SET image_url=%s WHERE product_id=%s",
                (image_url, product_id),
            )
        conn.commit()
    finally:
        conn.close()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=25, help="Max products to update")
    parser.add_argument(
        "--product-ids",
        type=str,
        default="",
        help="Comma-separated product IDs to retry/update",
    )
    parser.add_argument(
        "--sleep",
        type=float,
        default=1.0,
        help="Delay between requests in seconds",
    )
    parser.add_argument(
        "--retries",
        type=int,
        default=3,
        help="Retries for timeout/transient network failures",
    )
    args = parser.parse_args()

    if not SERPAPI_KEY:
        raise SystemExit("Missing SERPAPI_KEY environment variable")

    product_ids = {
        int(part.strip())
        for part in args.product_ids.split(",")
        if part.strip().isdigit()
    } or None

    products = fetch_target_products(args.limit, product_ids)
    if not products:
        print("No products need enrichment")
        return

    updated = 0
    for row in products:
        query = build_query(row)
        last_error = None
        for attempt in range(1, args.retries + 1):
            try:
                image_url = serpapi_image_search(query)
                if image_url:
                    update_image(row["product_id"], image_url)
                    updated += 1
                    print(f"Updated #{row['product_id']}: {row['name']}")
                else:
                    print(f"No image found for #{row['product_id']}: {row['name']}")
                last_error = None
                break
            except (TimeoutError, socket.timeout) as exc:
                last_error = exc
            except HTTPError as exc:
                last_error = exc
                if exc.code not in {408, 429, 500, 502, 503, 504, 522, 524}:
                    break
            except URLError as exc:
                last_error = exc
            except Exception as exc:
                last_error = exc
                break

            if attempt < args.retries:
                time.sleep(max(args.sleep, 1.0) * attempt)

        if last_error is not None:
            print(f"Failed #{row['product_id']}: {row['name']} -> {last_error}")
        time.sleep(args.sleep)

    print(f"Done. Updated {updated} product images.")


if __name__ == "__main__":
    main()

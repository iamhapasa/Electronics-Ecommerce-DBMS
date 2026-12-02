"""
Mini E-Commerce Electronics Store — Flask Backend (Final)
pip install flask flask-cors pymysql && python app.py
"""
from flask import Flask, request, jsonify
from flask_cors import CORS
import pymysql, os
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime, timedelta
import secrets

app = Flask(__name__)
CORS(app)

DB_CONFIG = {
    "host":      os.getenv("DB_HOST", "localhost"),
    "user":      os.getenv("DB_USER", "root"),
    "password":  os.getenv("DB_PASS", ""),
    "database":  os.getenv("DB_NAME", "ecommerce_db"),
    "cursorclass": pymysql.cursors.DictCursor,
    "charset":   "utf8mb4",
}

def db(): return pymysql.connect(**DB_CONFIG)

ADMIN_USER = "HARSH"
ADMIN_PASSWORD = "HARSH"
COUPON_CODES = {
    "DP12B": 12,
    "RRP11": 11,
    "ASH9": 9,
}
GST_TAX_PERCENT = 18


def month_start(dt):
    return dt.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def next_month(dt):
    if dt.month == 12:
        return dt.replace(year=dt.year + 1, month=1, day=1)
    return dt.replace(month=dt.month + 1, day=1)


def build_admin_scope(period, selected_date="", selected_month="", selected_year=""):
    now = datetime.now()
    period = (period or "all").strip().lower()

    if period == "date" and selected_date:
        start = datetime.strptime(selected_date, "%Y-%m-%d")
        end = start + timedelta(days=1)
        return {
            "period": "date",
            "label": start.strftime("%d %b %Y"),
            "start": start,
            "end": end,
            "granularity": "hour",
        }

    if period == "month_custom" and selected_month:
        month_dt = datetime.strptime(f"{selected_month}-01", "%Y-%m-%d")
        start = month_start(month_dt)
        end = next_month(start)
        return {
            "period": "month_custom",
            "label": start.strftime("%B %Y"),
            "start": start,
            "end": end,
            "granularity": "day",
        }

    if period == "year_custom" and selected_year:
        year = int(selected_year)
        start = datetime(year, 1, 1)
        end = datetime(year + 1, 1, 1)
        return {
            "period": "year_custom",
            "label": str(year),
            "start": start,
            "end": end,
            "granularity": "month",
        }

    if period == "today":
        start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        end = start + timedelta(days=1)
        return {"period": "today", "label": "Today", "start": start, "end": end, "granularity": "hour"}

    if period == "week":
        start = (now - timedelta(days=now.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
        end = start + timedelta(days=7)
        return {"period": "week", "label": "This Week", "start": start, "end": end, "granularity": "day"}

    if period == "month":
        start = month_start(now)
        end = next_month(start)
        return {"period": "month", "label": now.strftime("%B %Y"), "start": start, "end": end, "granularity": "day"}

    if period == "year":
        start = datetime(now.year, 1, 1)
        end = datetime(now.year + 1, 1, 1)
        return {"period": "year", "label": str(now.year), "start": start, "end": end, "granularity": "month"}

    return {"period": "all", "label": "All Time", "start": None, "end": None, "granularity": "year"}


def build_where_clause(scope, alias="o"):
    if scope["start"] is None or scope["end"] is None:
        return "1=1", []
    return f"{alias}.created_at >= %s AND {alias}.created_at < %s", [scope["start"], scope["end"]]


def build_previous_scope(scope):
    if scope["start"] is None or scope["end"] is None:
        return None
    delta = scope["end"] - scope["start"]
    return {
        "start": scope["start"] - delta,
        "end": scope["start"],
    }


def growth_percent(current, previous):
    current = float(current or 0)
    previous = float(previous or 0)
    if previous == 0:
        return None if current == 0 else 100.0
    return round(((current - previous) / previous) * 100, 2)

def ensure_support_tables():
    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                CREATE TABLE IF NOT EXISTS reviews (
                    review_id      INT PRIMARY KEY AUTO_INCREMENT,
                    product_id     INT NOT NULL,
                    order_id       INT NOT NULL,
                    reviewer_name  VARCHAR(100),
                    rating         TINYINT NOT NULL,
                    review_text    VARCHAR(500) NOT NULL,
                    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    CONSTRAINT chk_review_rating CHECK (rating BETWEEN 1 AND 5),
                    CONSTRAINT uq_review_order_product UNIQUE (product_id, order_id),
                    FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE,
                    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE
                )
            """)
            cur.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    user_id         INT PRIMARY KEY AUTO_INCREMENT,
                    first_name      VARCHAR(100) NOT NULL,
                    last_name       VARCHAR(100) NOT NULL,
                    email           VARCHAR(150) NULL,
                    country_code    VARCHAR(10)  NULL,
                    phone_number    VARCHAR(15)  NULL,
                    password_hash   VARCHAR(255) NOT NULL,
                    is_guest        TINYINT(1)   NOT NULL DEFAULT 0,
                    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    CONSTRAINT uq_user_email UNIQUE (email),
                    CONSTRAINT uq_user_phone UNIQUE (country_code, phone_number)
                )
            """)
            cur.execute("SHOW COLUMNS FROM orders LIKE 'user_id'")
            order_user_col = cur.fetchone()
            if not order_user_col:
                cur.execute("ALTER TABLE orders ADD COLUMN user_id INT NULL AFTER status")
            cur.execute("SHOW COLUMNS FROM orders LIKE 'coupon_code'")
            if not cur.fetchone():
                cur.execute("ALTER TABLE orders ADD COLUMN coupon_code VARCHAR(20) NULL AFTER total_amount")
            cur.execute("SHOW COLUMNS FROM orders LIKE 'discount_percent'")
            if not cur.fetchone():
                cur.execute("ALTER TABLE orders ADD COLUMN discount_percent DECIMAL(5,2) NOT NULL DEFAULT 0 AFTER coupon_code")
            cur.execute("SHOW COLUMNS FROM orders LIKE 'discount_amount'")
            if not cur.fetchone():
                cur.execute("ALTER TABLE orders ADD COLUMN discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER discount_percent")
            cur.execute("SHOW COLUMNS FROM orders LIKE 'tax_percent'")
            if not cur.fetchone():
                cur.execute("ALTER TABLE orders ADD COLUMN tax_percent DECIMAL(5,2) NOT NULL DEFAULT 0 AFTER discount_amount")
            cur.execute("SHOW COLUMNS FROM orders LIKE 'tax_amount'")
            if not cur.fetchone():
                cur.execute("ALTER TABLE orders ADD COLUMN tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER tax_percent")

            cur.execute("SHOW INDEX FROM orders WHERE Key_name='idx_orders_user'")
            if not cur.fetchone():
                cur.execute("CREATE INDEX idx_orders_user ON orders(user_id)")

            cur.execute("""
                SELECT CONSTRAINT_NAME
                FROM information_schema.KEY_COLUMN_USAGE
                WHERE TABLE_SCHEMA = DATABASE()
                  AND TABLE_NAME = 'orders'
                  AND COLUMN_NAME = 'user_id'
                  AND REFERENCED_TABLE_NAME = 'users'
                LIMIT 1
            """)
            if not cur.fetchone():
                cur.execute("""
                    ALTER TABLE orders
                    ADD CONSTRAINT fk_orders_user
                    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
                """)
            # Backfill older schemas so dummy users can have email only, phone only, or both.
            cur.execute("SHOW COLUMNS FROM users LIKE 'email'")
            email_col = cur.fetchone()
            if email_col and str(email_col.get("Null", "")).upper() != "YES":
                cur.execute("ALTER TABLE users MODIFY email VARCHAR(150) NULL")

            cur.execute("SHOW COLUMNS FROM users LIKE 'country_code'")
            code_col = cur.fetchone()
            if code_col and str(code_col.get("Null", "")).upper() != "YES":
                cur.execute("ALTER TABLE users MODIFY country_code VARCHAR(10) NULL")

            cur.execute("SHOW COLUMNS FROM users LIKE 'phone_number'")
            phone_col = cur.fetchone()
            if phone_col and str(phone_col.get("Null", "")).upper() != "YES":
                cur.execute("ALTER TABLE users MODIFY phone_number VARCHAR(15) NULL")

            cur.execute("SHOW COLUMNS FROM users LIKE 'is_guest'")
            guest_col = cur.fetchone()
            if not guest_col:
                cur.execute("ALTER TABLE users ADD COLUMN is_guest TINYINT(1) NOT NULL DEFAULT 0 AFTER password_hash")

            cur.execute("""
                UPDATE orders o
                JOIN users u
                  ON LOWER(TRIM(u.email)) = LOWER(TRIM(o.customer_email))
                SET o.user_id = u.user_id
                WHERE o.user_id IS NULL
                  AND o.customer_email IS NOT NULL
                  AND o.customer_email <> ''
                  AND u.email IS NOT NULL
                  AND u.email <> ''
            """)

            cur.execute("""
                UPDATE orders o
                JOIN users u
                  ON REPLACE(REPLACE(REPLACE(o.customer_mobile, ' ', ''), '-', ''), '+', '') LIKE CONCAT('%', u.phone_number)
                SET o.user_id = u.user_id
                WHERE o.user_id IS NULL
                  AND u.phone_number IS NOT NULL
                  AND u.phone_number <> ''
            """)

        conn.commit()
    finally:
        conn.close()

ensure_support_tables()

# ── GET / ────────────────────────────────────────────────────
@app.route("/")
def home():
    return jsonify({
        "message": "VoltStore backend is running",
        "status": "ok",
        "endpoints": [
            "/products",
            "/categories",
            "/inventory",
            "/recommendations",
            "/orders/<id>",
            "/orders/track",
            "/auth/signup",
            "/auth/login",
            "/admin/login",
            "/admin/dashboard",
            "/products/<id>/reviews",
            "/search?q=asus",
        ],
    })

# ── GET /products ────────────────────────────────────────────
@app.route("/products")
def get_products():
    category   = request.args.get("category", "")
    search     = request.args.get("search", "")
    min_price  = request.args.get("min_price", type=float)
    max_price  = request.args.get("max_price", type=float)
    sort       = request.args.get("sort", "product_id")  # price_asc, price_desc, name
    page       = int(request.args.get("page", 1))
    limit      = int(request.args.get("limit", 24))
    offset     = (page - 1) * limit

    where, params = [], []
    if category:  where.append("p.category=%s");        params.append(category)
    if search:    where.append("p.name LIKE %s");       params.append(f"%{search}%")
    if min_price: where.append("p.price >= %s");        params.append(min_price)
    if max_price: where.append("p.price <= %s");        params.append(max_price)

    wc = ("WHERE " + " AND ".join(where)) if where else ""

    order_map = {
        "price_asc":  "p.price ASC",
        "price_desc": "p.price DESC",
        "name":       "p.name ASC",
        "newest":     "p.created_at DESC",
    }
    order_clause = order_map.get(sort, "p.product_id ASC")

    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute(f"""
                SELECT p.*, pd.brand, pd.cpu, pd.ram, pd.storage, pd.gpu, pd.screen
                FROM products p
                LEFT JOIN product_details pd ON p.product_id = pd.product_id
                {wc} ORDER BY {order_clause} LIMIT %s OFFSET %s
            """, params + [limit, offset])
            rows = cur.fetchall()
            cur.execute(f"SELECT COUNT(*) AS total FROM products p {wc}", params)
            total = cur.fetchone()["total"]
        return jsonify({"products": rows, "total": total, "page": page, "limit": limit})
    finally:
        conn.close()

# ── GET /products/<id> ───────────────────────────────────────
@app.route("/products/<int:pid>")
def get_product(pid):
    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT p.*, pd.brand, pd.cpu, pd.ram, pd.storage, pd.gpu, pd.screen
                FROM products p
                LEFT JOIN product_details pd ON p.product_id = pd.product_id
                WHERE p.product_id=%s
            """, (pid,))
            row = cur.fetchone()
        return jsonify(row) if row else (jsonify({"error": "Not found"}), 404)
    finally:
        conn.close()

# ── GET /products/<id>/reviews ──────────────────────────────
@app.route("/products/<int:pid>/reviews")
def get_product_reviews(pid):
    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT review_id, product_id, order_id, reviewer_name,
                       rating, review_text, created_at
                FROM reviews
                WHERE product_id=%s
                ORDER BY created_at DESC, review_id DESC
            """, (pid,))
            rows = cur.fetchall()
        return jsonify(rows)
    finally:
        conn.close()

# ── POST /products/<id>/reviews ─────────────────────────────
@app.route("/products/<int:pid>/reviews", methods=["POST"])
def create_product_review(pid):
    body = request.get_json() or {}
    order_id = body.get("order_id")
    user_id = body.get("user_id")
    reviewer_name = (body.get("reviewer_name") or "").strip()
    review_text = " ".join(str(body.get("review_text", "")).split())

    try:
        order_id = int(order_id)
    except (TypeError, ValueError):
        return jsonify({"error": "Valid order_id is required"}), 400
    try:
        user_id = int(user_id) if user_id is not None else None
    except (TypeError, ValueError):
        return jsonify({"error": "Valid user_id is required"}), 400

    try:
        rating = int(body.get("rating"))
    except (TypeError, ValueError):
        return jsonify({"error": "Rating must be between 1 and 5"}), 400

    if rating < 1 or rating > 5:
        return jsonify({"error": "Rating must be between 1 and 5"}), 400

    if not review_text:
        return jsonify({"error": "Review text is required"}), 400

    if len(review_text.split()) > 50:
        return jsonify({"error": "Review must be 50 words or fewer"}), 400

    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT o.order_id, o.customer_name, o.user_id, o.status
                FROM orders o
                JOIN order_items oi ON oi.order_id = o.order_id
                WHERE o.order_id=%s AND oi.product_id=%s
                LIMIT 1
            """, (order_id, pid))
            order = cur.fetchone()
            if not order:
                return jsonify({"error": "This order ID does not contain the selected product"}), 400
            if str(order.get("status", "")).strip().upper() != "DELIVERED":
                return jsonify({"error": "Review allowed only after order is marked DELIVERED"}), 400
            if user_id is not None and int(order.get("user_id") or 0) != user_id:
                return jsonify({"error": "You can review only products from your own delivered orders"}), 403

            cur.execute("""
                INSERT INTO reviews (product_id, order_id, reviewer_name, rating, review_text)
                VALUES (%s, %s, %s, %s, %s)
            """, (
                pid,
                order_id,
                reviewer_name or order.get("customer_name") or "Verified Buyer",
                rating,
                review_text,
            ))
            review_id = cur.lastrowid

            cur.execute("""
                SELECT review_id, product_id, order_id, reviewer_name,
                       rating, review_text, created_at
                FROM reviews
                WHERE review_id=%s
            """, (review_id,))
            review = cur.fetchone()
        conn.commit()
        return jsonify({"success": True, "review": review}), 201
    except pymysql.err.IntegrityError:
        conn.rollback()
        return jsonify({"error": "A review for this product and order already exists"}), 409
    finally:
        conn.close()

# ── GET /categories ──────────────────────────────────────────
@app.route("/categories")
def get_categories():
    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT category, COUNT(*) AS count,
                       MIN(price) AS min_price, MAX(price) AS max_price
                FROM products GROUP BY category ORDER BY count DESC
            """)
            return jsonify(cur.fetchall())
    finally:
        conn.close()

# ── GET /recommendations?product_id= ────────────────────────
@app.route("/recommendations")
def get_recommendations():
    pid   = request.args.get("product_id", type=int)
    limit = request.args.get("limit", 6, type=int)
    if not pid:
        return jsonify({"error": "product_id required"}), 400

    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT r.recommended_product_id AS product_id,
                       r.confidence, r.lift, r.support,
                       p.name, p.category, p.price, p.stock, p.image_url,
                       pd.brand
                FROM recommendations r
                JOIN products p ON r.recommended_product_id = p.product_id
                LEFT JOIN product_details pd ON p.product_id = pd.product_id
                WHERE r.product_id=%s ORDER BY r.confidence DESC LIMIT %s
            """, (pid, limit))
            recs = cur.fetchall()

            if not recs:   # Fallback: same-category
                cur.execute("""
                    SELECT p.product_id, p.name, p.category, p.price, p.stock,
                           p.image_url, pd.brand,
                           0.5 AS confidence, 1.0 AS lift
                    FROM products p
                    LEFT JOIN product_details pd ON p.product_id = pd.product_id
                    WHERE p.category=(SELECT category FROM products WHERE product_id=%s)
                      AND p.product_id!=%s
                    ORDER BY p.price DESC LIMIT %s
                """, (pid, pid, limit))
                recs = cur.fetchall()

        return jsonify(recs)
    finally:
        conn.close()

# ── GET /recommendations/cart?ids=1,2,3 ─────────────────────
@app.route("/recommendations/cart")
def cart_recommendations():
    """Get recommendations for all items in cart combined."""
    ids_raw = request.args.get("ids", "")
    limit   = request.args.get("limit", 8, type=int)
    if not ids_raw:
        return jsonify([])

    try:
        ids = [int(i) for i in ids_raw.split(",") if i.strip()]
    except ValueError:
        return jsonify([])

    conn = db()
    try:
        with conn.cursor() as cur:
            placeholders = ",".join(["%s"] * len(ids))
            cur.execute(f"""
                SELECT r.recommended_product_id AS product_id,
                       AVG(r.confidence) AS confidence,
                       AVG(r.lift) AS lift,
                       p.name, p.category, p.price, p.stock, p.image_url,
                       pd.brand
                FROM recommendations r
                JOIN products p ON r.recommended_product_id = p.product_id
                LEFT JOIN product_details pd ON p.product_id = pd.product_id
                WHERE r.product_id IN ({placeholders})
                  AND r.recommended_product_id NOT IN ({placeholders})
                GROUP BY r.recommended_product_id
                ORDER BY confidence DESC
                LIMIT %s
            """, ids + ids + [limit])
            recs = cur.fetchall()

            # Fallback if empty
            if not recs:
                cur.execute(f"""
                    SELECT DISTINCT p.product_id, p.name, p.category, p.price,
                           p.stock, p.image_url, pd.brand,
                           0.5 AS confidence, 1.0 AS lift
                    FROM products p
                    LEFT JOIN product_details pd ON p.product_id=pd.product_id
                    WHERE p.product_id NOT IN ({placeholders})
                    ORDER BY RAND() LIMIT %s
                """, ids + [limit])
                recs = cur.fetchall()

        return jsonify(recs)
    finally:
        conn.close()

# ── GET /inventory ───────────────────────────────────────────
@app.route("/inventory")
def get_inventory():
    category = request.args.get("category", "")
    stock_status = request.args.get("stock_status", "")
    search = request.args.get("search", "")

    where, params = [], []
    if category:
        where.append("category=%s")
        params.append(category)
    if stock_status:
        where.append("stock_status=%s")
        params.append(stock_status.upper())
    if search:
        where.append("(name LIKE %s OR brand LIKE %s)")
        params.extend([f"%{search}%", f"%{search}%"])

    wc = ("WHERE " + " AND ".join(where)) if where else ""

    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute(f"""
                SELECT product_id, name, category, price,
                       stock, brand, stock_status, image_url
                FROM inventory_status_view
                {wc}
                ORDER BY stock ASC, name ASC
            """, params)
            rows = cur.fetchall()
            cur.execute("""
                SELECT category,
                       COUNT(*) as total_products,
                       SUM(stock) as total_stock,
                       AVG(price) as avg_price
                FROM products GROUP BY category ORDER BY total_products DESC
            """)
            cats = cur.fetchall()
        return jsonify({"products": rows, "categories": cats})
    finally:
        conn.close()

def sanitize_phone(value):
    return "".join(ch for ch in str(value or "") if ch.isdigit())


def split_name(full_name):
    parts = [part for part in str(full_name or "").split() if part.strip()]
    if not parts:
        return "Guest", "Customer"
    if len(parts) == 1:
        return parts[0], "Customer"
    return parts[0], " ".join(parts[1:])


def normalize_country_code(value):
    code = str(value or "").strip()
    if not code:
        return "+91"
    return code if code.startswith("+") else f"+{code}"


def save_guest_checkout_user(cur, customer):
    email = str(customer.get("email") or "").strip().lower() or None
    phone_number = sanitize_phone(customer.get("mobile"))
    country_code = normalize_country_code(customer.get("country_code")) if phone_number else None
    if not email and not phone_number:
        return

    first_name, last_name = split_name(customer.get("name"))
    where = []
    params = []
    if email:
        where.append("LOWER(TRIM(email)) = LOWER(TRIM(%s))")
        params.append(email)
    if phone_number:
        where.append("(country_code=%s AND phone_number=%s)")
        params.extend([country_code, phone_number])

    cur.execute(f"""
        SELECT user_id, email, country_code, phone_number, is_guest
        FROM users
        WHERE {" OR ".join(where)}
        ORDER BY user_id ASC
        LIMIT 1
    """, params)
    existing = cur.fetchone()

    if existing:
        updates = []
        update_params = []
        if existing.get("is_guest"):
            updates.extend(["first_name=%s", "last_name=%s"])
            update_params.extend([first_name, last_name])
        if email and not existing.get("email"):
            updates.append("email=%s")
            update_params.append(email)
        if phone_number and not existing.get("phone_number"):
            updates.append("country_code=%s")
            updates.append("phone_number=%s")
            update_params.extend([country_code, phone_number])
        if updates:
            cur.execute(f"UPDATE users SET {', '.join(updates)} WHERE user_id=%s", update_params + [existing["user_id"]])
        return

    cur.execute("""
        INSERT INTO users (first_name, last_name, email, country_code, phone_number, password_hash, is_guest)
        VALUES (%s, %s, %s, %s, %s, %s, 1)
    """, (
        first_name,
        last_name,
        email,
        country_code,
        phone_number or None,
        generate_password_hash(f"guest-{secrets.token_hex(8)}"),
    ))


def resolve_checkout_user_id(cur, customer, explicit_user_id=None):
    if explicit_user_id:
        cur.execute("SELECT user_id FROM users WHERE user_id=%s", (explicit_user_id,))
        existing_user = cur.fetchone()
        if existing_user:
            return existing_user["user_id"]

    email = str(customer.get("email") or "").strip().lower() or None
    phone_number = sanitize_phone(customer.get("mobile"))
    country_code = normalize_country_code(customer.get("country_code")) if phone_number else None

    clauses = []
    params = []
    if email:
        clauses.append("LOWER(TRIM(email)) = LOWER(TRIM(%s))")
        params.append(email)
    if phone_number:
        clauses.append("(country_code=%s AND phone_number=%s)")
        params.extend([country_code, phone_number])

    if clauses:
        cur.execute(f"""
            SELECT user_id
            FROM users
            WHERE {" OR ".join(clauses)}
            ORDER BY is_guest ASC, user_id ASC
            LIMIT 1
        """, params)
        existing = cur.fetchone()
        if existing:
            return existing["user_id"]

    save_guest_checkout_user(cur, customer)

    if clauses:
        cur.execute(f"""
            SELECT user_id
            FROM users
            WHERE {" OR ".join(clauses)}
            ORDER BY is_guest ASC, user_id ASC
            LIMIT 1
        """, params)
        existing = cur.fetchone()
        if existing:
            return existing["user_id"]
    return None

# ── POST /auth/signup ────────────────────────────────────────
@app.route("/auth/signup", methods=["POST"])
def signup():
    body = request.get_json() or {}
    first_name = " ".join(str(body.get("first_name", "")).split()).strip()
    last_name = " ".join(str(body.get("last_name", "")).split()).strip()
    email = str(body.get("email", "")).strip().lower()
    country_code = str(body.get("country_code", "")).strip()
    phone_number = sanitize_phone(body.get("phone_number"))
    password = str(body.get("password", ""))

    if not first_name or not last_name:
        return jsonify({"error": "First name and last name are required"}), 400
    if not email and not phone_number:
        return jsonify({"error": "Provide at least an email or a phone number"}), 400
    if email and ("@" not in email or "." not in email):
        return jsonify({"error": "Valid email is required"}), 400
    if phone_number:
        if not country_code.startswith("+"):
            return jsonify({"error": "Valid country code is required"}), 400
        if len(phone_number) != 10:
            return jsonify({"error": "Phone number must be 10 digits"}), 400
    if len(password) < 4:
        return jsonify({"error": "Password must be at least 4 characters"}), 400

    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT user_id, is_guest, email, country_code, phone_number
                FROM users
                WHERE (%s IS NOT NULL AND LOWER(TRIM(email)) = LOWER(TRIM(%s)))
                   OR (%s IS NOT NULL AND country_code=%s AND phone_number=%s)
                ORDER BY user_id ASC
                LIMIT 1
            """, (
                email or None, email or None,
                phone_number or None, country_code or None, phone_number or None,
            ))
            existing = cur.fetchone()

            if existing:
                if not existing.get("is_guest"):
                    if email and existing.get("email") == email:
                        return jsonify({"error": "Email already registered"}), 409
                    return jsonify({"error": "Phone number already registered"}), 409

                cur.execute("""
                    UPDATE users
                    SET first_name=%s,
                        last_name=%s,
                        email=%s,
                        country_code=%s,
                        phone_number=%s,
                        password_hash=%s,
                        is_guest=0
                    WHERE user_id=%s
                """, (
                    first_name,
                    last_name,
                    email or None,
                    country_code or None,
                    phone_number or None,
                    generate_password_hash(password),
                    existing["user_id"],
                ))
                user_id = existing["user_id"]
            else:
                cur.execute("""
                    INSERT INTO users (first_name, last_name, email, country_code, phone_number, password_hash, is_guest)
                    VALUES (%s, %s, %s, %s, %s, %s, 0)
                """, (
                    first_name,
                    last_name,
                    email or None,
                    country_code or None,
                    phone_number or None,
                    generate_password_hash(password),
                ))
                user_id = cur.lastrowid
            cur.execute("""
                SELECT user_id, first_name, last_name, email, country_code, phone_number, created_at
                FROM users WHERE user_id=%s
            """, (user_id,))
            user = cur.fetchone()
        conn.commit()
        return jsonify({"success": True, "user": user}), 201
    except pymysql.err.IntegrityError as exc:
        conn.rollback()
        message = str(exc).lower()
        if "uq_user_email" in message or "email" in message:
            return jsonify({"error": "Email already registered"}), 409
        return jsonify({"error": "Phone number already registered"}), 409
    finally:
        conn.close()

# ── POST /auth/login ─────────────────────────────────────────
@app.route("/auth/login", methods=["POST"])
def login():
    body = request.get_json() or {}
    mode = str(body.get("mode", "email")).strip().lower()
    password = str(body.get("password", ""))

    conn = db()
    try:
        with conn.cursor() as cur:
            if mode == "phone":
                country_code = str(body.get("country_code", "")).strip()
                phone_number = sanitize_phone(body.get("phone_number"))
                if not country_code.startswith("+") or len(phone_number) != 10:
                    return jsonify({"error": "Valid country code and 10-digit phone number are required"}), 400
                cur.execute("""
                    SELECT user_id, first_name, last_name, email, country_code, phone_number, password_hash, created_at
                    FROM users WHERE country_code=%s AND phone_number=%s
                """, (country_code, phone_number))
            else:
                email = str(body.get("email", "")).strip().lower()
                if not email:
                    return jsonify({"error": "Email is required"}), 400
                cur.execute("""
                    SELECT user_id, first_name, last_name, email, country_code, phone_number, password_hash, created_at
                    FROM users WHERE email=%s
                """, (email,))
            user = cur.fetchone()

        if not user:
            return jsonify({"error": "You have not signed up yet. Please sign up first"}), 404

        if not check_password_hash(user["password_hash"], password):
            return jsonify({"error": "Invalid credentials"}), 401

        user.pop("password_hash", None)
        return jsonify({"success": True, "user": user})
    finally:
        conn.close()

# ── GET /users/<id>/orders ───────────────────────────────────
@app.route("/users/<int:user_id>/orders")
def get_user_orders(user_id):
    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT user_id, first_name, last_name, email, country_code, phone_number
                FROM users WHERE user_id=%s
            """, (user_id,))
            user = cur.fetchone()
            if not user:
                return jsonify({"error": "User not found"}), 404

            cur.execute("""
                SELECT o.order_id, o.date, o.created_at, o.total_amount, o.status,
                       o.coupon_code, o.discount_percent, o.discount_amount, o.tax_percent, o.tax_amount,
                       o.customer_name, o.customer_mobile, o.customer_email,
                       o.customer_address, o.customer_pincode
                FROM orders o
                WHERE o.user_id=%s
                ORDER BY o.created_at DESC, o.order_id DESC
            """, (user_id,))
            orders = cur.fetchall()

            for order in orders:
                cur.execute("""
                    SELECT oi.item_id, oi.product_id, oi.quantity,
                           p.name, p.category, p.price, p.image_url,
                           pd.brand, pd.cpu, pd.ram, pd.storage, pd.gpu, pd.screen
                    FROM order_items oi
                    JOIN products p ON oi.product_id = p.product_id
                    LEFT JOIN product_details pd ON p.product_id = pd.product_id
                    WHERE oi.order_id=%s
                    ORDER BY oi.item_id ASC
                """, (order["order_id"],))
                order["items"] = cur.fetchall()

        return jsonify({"user": user, "orders": orders})
    finally:
        conn.close()

# ── POST /admin/login ────────────────────────────────────────
@app.route("/admin/login", methods=["POST"])
def admin_login():
    body = request.get_json() or {}
    username = str(body.get("username", "")).strip()
    password = str(body.get("password", "")).strip()

    if username == ADMIN_USER and password == ADMIN_PASSWORD:
        return jsonify({"success": True, "admin": {"name": ADMIN_USER}})
    return jsonify({"error": "Invalid admin credentials"}), 401


# ── POST /admin/orders/<id>/deliver ─────────────────────────
@app.route("/admin/orders/<int:oid>/deliver", methods=["POST"])
def admin_mark_delivered(oid):
    body = request.get_json() or {}
    username = str(body.get("username", "")).strip()
    password = str(body.get("password", "")).strip()

    if username != ADMIN_USER or password != ADMIN_PASSWORD:
        return jsonify({"error": "Unauthorized"}), 401

    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT order_id, status FROM orders WHERE order_id=%s", (oid,))
            row = cur.fetchone()
            if not row:
                return jsonify({"error": "Order not found"}), 404

            current_status = str(row.get("status") or "").strip().upper()
            if current_status == "DELIVERED":
                return jsonify({"success": True, "order_id": oid, "status": "DELIVERED", "message": "Order already delivered"})

            cur.execute("UPDATE orders SET status='DELIVERED' WHERE order_id=%s", (oid,))
        conn.commit()
        return jsonify({"success": True, "order_id": oid, "status": "DELIVERED"})
    finally:
        conn.close()


# ── POST /admin/orders/<id>/cancel ──────────────────────────
@app.route("/admin/orders/<int:oid>/cancel", methods=["POST"])
def admin_mark_cancelled(oid):
    body = request.get_json() or {}
    username = str(body.get("username", "")).strip()
    password = str(body.get("password", "")).strip()

    if username != ADMIN_USER or password != ADMIN_PASSWORD:
        return jsonify({"error": "Unauthorized"}), 401

    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT order_id, status FROM orders WHERE order_id=%s", (oid,))
            row = cur.fetchone()
            if not row:
                return jsonify({"error": "Order not found"}), 404

            current_status = str(row.get("status") or "").strip().upper()
            if current_status == "CANCELLED":
                return jsonify({"success": True, "order_id": oid, "status": "CANCELLED", "message": "Order already cancelled"})
            if current_status == "DELIVERED":
                return jsonify({"error": "Delivered order cannot be cancelled"}), 400

            cur.execute("UPDATE orders SET status='CANCELLED' WHERE order_id=%s", (oid,))
        conn.commit()
        return jsonify({"success": True, "order_id": oid, "status": "CANCELLED"})
    finally:
        conn.close()


# ── POST /admin/products/<id>/stock/increment ───────────────
@app.route("/admin/products/<int:pid>/stock/increment", methods=["POST"])
def admin_increment_stock(pid):
    body = request.get_json() or {}
    username = str(body.get("username", "")).strip()
    password = str(body.get("password", "")).strip()

    if username != ADMIN_USER or password != ADMIN_PASSWORD:
        return jsonify({"error": "Unauthorized"}), 401

    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT product_id, stock FROM products WHERE product_id=%s", (pid,))
            row = cur.fetchone()
            if not row:
                return jsonify({"error": "Product not found"}), 404

            cur.execute("UPDATE products SET stock = stock + 1 WHERE product_id=%s", (pid,))
            cur.execute("SELECT stock FROM products WHERE product_id=%s", (pid,))
            updated = cur.fetchone()
        conn.commit()
        return jsonify({"success": True, "product_id": pid, "stock": int(updated.get('stock') or 0)})
    finally:
        conn.close()

# ── GET /admin/dashboard ─────────────────────────────────────
@app.route("/admin/dashboard")
def admin_dashboard():
    username = request.args.get("username", "").strip()
    password = request.args.get("password", "").strip()
    period = request.args.get("period", "all").strip().lower()
    selected_date = request.args.get("selected_date", "").strip()
    selected_month = request.args.get("selected_month", "").strip()
    selected_year = request.args.get("selected_year", "").strip()
    if username != ADMIN_USER or password != ADMIN_PASSWORD:
        return jsonify({"error": "Unauthorized"}), 401

    try:
        scope = build_admin_scope(period, selected_date, selected_month, selected_year)
    except ValueError:
        return jsonify({"error": "Invalid date, month, or year selection"}), 400

    date_condition, date_params = build_where_clause(scope, alias="o")
    previous_scope = build_previous_scope(scope)
    previous_condition, previous_params = build_where_clause(previous_scope or {"start": None, "end": None}, alias="o")

    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute(f"""
                SELECT o.order_id, o.date, o.total_amount, o.status,
                       o.customer_name, o.customer_mobile, o.customer_email,
                       o.customer_address, o.customer_pincode, o.created_at,
                       COUNT(oi.item_id) AS item_count
                FROM orders o
                LEFT JOIN order_items oi ON o.order_id = oi.order_id
                WHERE {date_condition}
                GROUP BY o.order_id
                HAVING item_count > 0
                ORDER BY o.created_at DESC, o.order_id DESC
                LIMIT 100
            """, date_params)
            orders = cur.fetchall()

            cur.execute("""
                SELECT product_id, name, category, price, stock,
                       image_url, created_at
                FROM products
                ORDER BY stock ASC, product_id ASC
                LIMIT 300
            """)
            inventory = cur.fetchall()

            cur.execute(f"""
                SELECT p.category, SUM(oi.quantity) AS units_sold,
                       ROUND(SUM(oi.quantity * p.price), 2) AS revenue
                FROM order_items oi
                JOIN orders o ON oi.order_id = o.order_id
                JOIN products p ON oi.product_id = p.product_id
                WHERE {date_condition}
                GROUP BY p.category
                ORDER BY units_sold DESC, revenue DESC
                LIMIT 6
            """, date_params)
            category_sales = cur.fetchall()

            cur.execute(f"""
                SELECT p.product_id, p.name, p.category,
                       SUM(oi.quantity) AS units_sold,
                       ROUND(SUM(oi.quantity * p.price), 2) AS revenue
                FROM order_items oi
                JOIN orders o ON oi.order_id = o.order_id
                JOIN products p ON oi.product_id = p.product_id
                WHERE {date_condition}
                GROUP BY p.product_id, p.name, p.category
                ORDER BY units_sold DESC, revenue DESC
                LIMIT 8
            """, date_params)
            top_products = cur.fetchall()

            cur.execute("""
                SELECT p.name AS product_name,
                       rp.name AS recommended_name,
                       r.confidence, r.lift, r.support
                FROM recommendations r
                JOIN products p ON r.product_id = p.product_id
                JOIN products rp ON r.recommended_product_id = rp.product_id
                ORDER BY r.confidence DESC, r.lift DESC
                LIMIT 6
            """)
            apriori_rules = cur.fetchall()

            cur.execute("""
                SELECT
                    SUM(CASE WHEN stock = 0 THEN 1 ELSE 0 END) AS out_of_stock,
                    SUM(CASE WHEN stock BETWEEN 1 AND 3 THEN 1 ELSE 0 END) AS low_stock,
                    SUM(CASE WHEN stock > 3 THEN 1 ELSE 0 END) AS healthy_stock
                FROM products
            """)
            stock_health = cur.fetchone()

            cur.execute(f"""
                SELECT COALESCE(SUM(oi.quantity), 0) AS total_units_sold,
                       COALESCE(ROUND(SUM(oi.quantity * p.price), 2), 0) AS total_revenue,
                       COUNT(DISTINCT o.order_id) AS total_orders
                FROM order_items oi
                JOIN orders o ON oi.order_id = o.order_id
                JOIN products p ON oi.product_id = p.product_id
                WHERE {date_condition}
            """, date_params)
            sales_summary = cur.fetchone()

            cur.execute(f"""
                SELECT COALESCE(SUM(oi.quantity), 0) AS total_units_sold,
                       COALESCE(ROUND(SUM(oi.quantity * p.price), 2), 0) AS total_revenue,
                       COUNT(DISTINCT o.order_id) AS total_orders
                FROM order_items oi
                JOIN orders o ON oi.order_id = o.order_id
                JOIN products p ON oi.product_id = p.product_id
                WHERE {previous_condition}
            """, previous_params)
            previous_summary = cur.fetchone()

            if scope["granularity"] == "hour":
                label_expr = "DATE_FORMAT(o.created_at, '%%H:00')"
                sort_expr = "HOUR(o.created_at)"
            elif scope["granularity"] == "day":
                label_expr = "DATE_FORMAT(o.created_at, '%%d %%b')"
                sort_expr = "DATE(o.created_at)"
            elif scope["granularity"] == "month":
                label_expr = "DATE_FORMAT(o.created_at, '%%b')"
                sort_expr = "DATE_FORMAT(o.created_at, '%%Y-%%m')"
            else:
                label_expr = "DATE_FORMAT(o.created_at, '%%Y')"
                sort_expr = "YEAR(o.created_at)"

            cur.execute(f"""
                SELECT {label_expr} AS label,
                       {sort_expr} AS sort_key,
                       COALESCE(SUM(oi.quantity), 0) AS units_sold,
                       COALESCE(ROUND(SUM(oi.quantity * p.price), 2), 0) AS revenue
                FROM order_items oi
                JOIN orders o ON oi.order_id = o.order_id
                JOIN products p ON oi.product_id = p.product_id
                WHERE {date_condition}
                GROUP BY label, sort_key
                ORDER BY sort_key ASC
            """, date_params)
            time_series = cur.fetchall()

        return jsonify({
            "orders": orders,
            "inventory": inventory,
            "analytics": {
                "period": scope["period"],
                "period_label": scope["label"],
                "sales_summary": sales_summary,
                "previous_summary": previous_summary,
                "growth": {
                    "units_pct": growth_percent(sales_summary.get("total_units_sold"), previous_summary.get("total_units_sold")),
                    "revenue_pct": growth_percent(sales_summary.get("total_revenue"), previous_summary.get("total_revenue")),
                },
                "category_sales": category_sales,
                "top_products": top_products,
                "apriori_rules": apriori_rules,
                "stock_health": stock_health,
                "time_series": time_series,
            },
        })
    finally:
        conn.close()

# ── POST /order ──────────────────────────────────────────────
@app.route("/order", methods=["POST"])
def place_order():
    body  = request.get_json()
    items = body.get("items", [])
    cust  = body.get("customer", {})
    coupon_code = str(body.get("coupon_code", "")).strip().upper()
    explicit_user_id = body.get("user_id")

    if not items:
        return jsonify({"error": "No items in order"}), 400

    required = ["name", "mobile", "address", "pincode"]
    for f in required:
        if not cust.get(f):
            return jsonify({"error": f"Customer {f} is required"}), 400
    country_code = normalize_country_code(cust.get("country_code"))

    conn = db()
    try:
        with conn.cursor() as cur:
            linked_user_id = resolve_checkout_user_id(cur, cust, explicit_user_id)
            cur.execute("""
                INSERT INTO orders (date, status, user_id, customer_name, customer_mobile,
                                    customer_email, customer_address, customer_pincode)
                VALUES (CURDATE(), 'PLACED', %s, %s, %s, %s, %s, %s)
            """, (linked_user_id, cust.get("name"), cust.get("mobile"), cust.get("email",""),
                  cust.get("address"), cust.get("pincode")))
            order_id = cur.lastrowid

            total = 0.0
            for item in items:
                pid = item["product_id"]
                qty = item.get("quantity", 1)

                cur.execute("SELECT stock, price FROM products WHERE product_id=%s FOR UPDATE", (pid,))
                row = cur.fetchone()
                if not row or row["stock"] < qty:
                    conn.rollback()
                    return jsonify({"error": f"Insufficient stock for product {pid}"}), 409

                cur.execute(
                    "INSERT INTO order_items (order_id, product_id, quantity) VALUES (%s,%s,%s)",
                    (order_id, pid, qty)
                )
                total += float(row["price"]) * qty

            # Update total (trigger handles stock)
            discount_percent = COUPON_CODES.get(coupon_code, 0)
            discount_amount = round(total * (discount_percent / 100.0), 2)
            discounted_total = round(total - discount_amount, 2)
            tax_percent = GST_TAX_PERCENT
            tax_amount = round(discounted_total * (tax_percent / 100.0), 2)
            final_total = round(discounted_total + tax_amount, 2)
            cur.execute("""
                UPDATE orders
                SET total_amount=%s,
                    coupon_code=%s,
                    discount_percent=%s,
                    discount_amount=%s,
                    tax_percent=%s,
                    tax_amount=%s
                WHERE order_id=%s
            """, (
                final_total,
                coupon_code if discount_percent else None,
                discount_percent,
                discount_amount,
                tax_percent,
                tax_amount,
                order_id,
            ))

        conn.commit()
        return jsonify({
            "success": True,
            "order_id": order_id,
            "user_id": linked_user_id,
            "subtotal": round(total, 2),
            "discount_percent": discount_percent,
            "discount_amount": discount_amount,
            "tax_percent": tax_percent,
            "tax_amount": tax_amount,
            "total": final_total,
            "coupon_code": coupon_code if discount_percent else "",
            "country_code": country_code,
        }), 201
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()

# ── GET /orders ──────────────────────────────────────────────
@app.route("/orders/<int:oid>")
def get_order(oid):
    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM orders WHERE order_id=%s", (oid,))
            order = cur.fetchone()
            if not order:
                return jsonify({"error": "Not found"}), 404
            cur.execute("""
                SELECT oi.*, p.name, p.category, p.price, p.image_url,
                       pd.brand, pd.cpu, pd.ram, pd.storage, pd.gpu, pd.screen
                FROM order_items oi
                JOIN products p ON oi.product_id=p.product_id
                LEFT JOIN product_details pd ON p.product_id = pd.product_id
                WHERE oi.order_id=%s
            """, (oid,))
            order["items"] = cur.fetchall()
        return jsonify(order)
    finally:
        conn.close()

# ── POST /orders/track ───────────────────────────────────────
@app.route("/orders/track", methods=["POST"])
def track_order():
    body = request.get_json() or {}
    name = " ".join(str(body.get("name", "")).split()).strip()
    mobile = "".join(ch for ch in str(body.get("mobile", "")) if ch.isdigit())

    try:
        order_id = int(body.get("order_id"))
    except (TypeError, ValueError):
        return jsonify({"error": "Valid order ID is required"}), 400

    if not name:
        return jsonify({"error": "Name is required"}), 400
    if len(mobile) != 10:
        return jsonify({"error": "Valid 10-digit phone number is required"}), 400

    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT *
                FROM orders
                WHERE order_id=%s
                  AND LOWER(TRIM(customer_name)) = LOWER(TRIM(%s))
                  AND REPLACE(REPLACE(REPLACE(customer_mobile, ' ', ''), '-', ''), '+', '') LIKE %s
            """, (order_id, name, f"%{mobile}"))
            order = cur.fetchone()
            if not order:
                return jsonify({"error": "No matching order found for the provided details"}), 404

            cur.execute("""
                SELECT oi.item_id, oi.order_id, oi.product_id, oi.quantity,
                       p.name, p.category, p.price, p.image_url,
                       pd.brand, pd.cpu, pd.ram, pd.storage, pd.gpu, pd.screen
                FROM order_items oi
                JOIN products p ON oi.product_id = p.product_id
                LEFT JOIN product_details pd ON p.product_id = pd.product_id
                WHERE oi.order_id=%s
                ORDER BY oi.item_id ASC
            """, (order_id,))
            order["items"] = cur.fetchall()

        return jsonify(order)
    finally:
        conn.close()

# ── GET /search ──────────────────────────────────────────────
@app.route("/search")
def search():
    q = request.args.get("q", "")
    if not q: return jsonify([])
    conn = db()
    try:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT p.product_id, p.name, p.category, p.price, p.image_url, pd.brand
                FROM products p
                LEFT JOIN product_details pd ON p.product_id = pd.product_id
                WHERE p.name LIKE %s OR pd.brand LIKE %s OR p.category LIKE %s
                ORDER BY p.price DESC
                LIMIT 8
            """, (f"%{q}%", f"%{q}%", f"%{q}%"))
            return jsonify(cur.fetchall())
    finally:
        conn.close()

if __name__ == "__main__":
    app.run(debug=True, port=5000)

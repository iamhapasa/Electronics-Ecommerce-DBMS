import os
import random
from collections import defaultdict
from datetime import datetime, timedelta

import pymysql
from werkzeug.security import generate_password_hash


DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "user": os.getenv("DB_USER", "root"),
    "password": os.getenv("DB_PASS", ""),
    "database": os.getenv("DB_NAME", "ecommerce_db"),
    "cursorclass": pymysql.cursors.DictCursor,
    "charset": "utf8mb4",
    "autocommit": False,
}

TARGET_TOTAL_USERS = 650
TARGET_TOTAL_ORDERS = 10000
TARGET_LAST_2Y_ORDERS = 10000
DEFAULT_PASSWORD = "Demo@123"
SEED = 20260408
EMAIL_DOMAINS = ["gmail.com", "outlook.com", "yahoo.com", "hotmail.com"]

FIRST_NAMES = [
    "Aarav", "Aditi", "Aisha", "Akash", "Anaya", "Arjun", "Bhavya", "Charu",
    "Dev", "Diya", "Farhan", "Gauri", "Harshit", "Ishaan", "Jiya", "Kabir",
    "Kartik", "Kiara", "Krishna", "Laksh", "Mahi", "Manav", "Meera", "Naina",
    "Nikhil", "Parth", "Prisha", "Raghav", "Riya", "Rohan", "Saanvi", "Samar",
    "Shaurya", "Siya", "Tanvi", "Utkarsh", "Vansh", "Vihaan", "Yash", "Zara",
]

LAST_NAMES = [
    "Agarwal", "Bansal", "Chopra", "Das", "Gupta", "Iyer", "Jain", "Joshi",
    "Kapoor", "Khan", "Malhotra", "Mehta", "Mishra", "Nair", "Patel", "Rao",
    "Reddy", "Shah", "Sharma", "Singh", "Suri", "Verma",
]

STREETS = [
    "MG Road", "Link Road", "Lake View Avenue", "Station Road", "Park Street",
    "Mall Road", "Temple Street", "Sector 12", "Ring Road", "Civil Lines",
]

CITIES = [
    ("Delhi", "1100"),
    ("Mumbai", "4000"),
    ("Bengaluru", "5600"),
    ("Hyderabad", "5000"),
    ("Pune", "4110"),
    ("Jaipur", "3020"),
    ("Ahmedabad", "3800"),
    ("Kolkata", "7000"),
    ("Lucknow", "2260"),
    ("Chandigarh", "1600"),
]

STATUS_CHOICES = [
    ("DELIVERED", 0.7),
    ("SHIPPED", 0.12),
    ("OUT FOR DELIVERY", 0.08),
    ("PLACED", 0.07),
    ("CANCELLED", 0.03),
]

CATEGORY_CROSS_SELL = {
    "Laptop": [("Keyboard", 0.6), ("Mouse", 0.4), ("Headphones", 0.25), ("Monitor", 0.18), ("Speaker", 0.12)],
    "Mobile Phone": [("Headphones", 0.35), ("Speaker", 0.18), ("Storage", 0.15)],
    "Camera": [("Storage", 0.45), ("Headphones", 0.1)],
    "Printer": [("Scanner", 0.25), ("Storage", 0.1)],
    "Monitor": [("Keyboard", 0.25), ("Mouse", 0.25), ("Speaker", 0.12)],
    "Headphones": [("Mobile Phone", 0.18), ("Laptop", 0.1)],
    "Speaker": [("Mobile Phone", 0.15), ("Laptop", 0.08)],
    "Audio Receiver / Tuner": [("Speaker", 0.5), ("Home Entertainment System", 0.25)],
}


def db():
    return pymysql.connect(**DB_CONFIG)


def weighted_choice(options):
    labels = [item[0] for item in options]
    weights = [item[1] for item in options]
    return random.choices(labels, weights=weights, k=1)[0]


def random_date_within_last_two_years():
    now = datetime.now()
    start = now - timedelta(days=730)
    delta = now - start
    return start + timedelta(seconds=random.randint(0, int(delta.total_seconds())))


def random_address():
    city, prefix = random.choice(CITIES)
    block = random.randint(1, 199)
    street = random.choice(STREETS)
    pincode = f"{prefix}{random.randint(10, 99)}"
    return f"House {block}, {street}, {city}", city, pincode


def random_status():
    return weighted_choice(STATUS_CHOICES)


def random_user_row(index):
    first = random.choice(FIRST_NAMES)
    last = random.choice(LAST_NAMES)
    slug = f"{first}.{last}.{index}".lower()
    country_code = random.choices(["+91", "+1", "+44", "+61"], weights=[0.74, 0.12, 0.08, 0.06], k=1)[0]
    phone = f"{random.randint(6000000000, 9999999999)}"
    mode = random.choices(["both", "email_only", "phone_only"], weights=[0.48, 0.27, 0.25], k=1)[0]

    email_domain = random.choice(EMAIL_DOMAINS)
    email = f"{slug}@{email_domain}" if mode in ("both", "email_only") else None
    phone_number = phone if mode in ("both", "phone_only") else None
    code = country_code if phone_number else None
    return {
        "first_name": first,
        "last_name": last,
        "email": email,
        "country_code": code,
        "phone_number": phone_number,
        "password_hash": generate_password_hash(DEFAULT_PASSWORD),
    }


def ensure_user_schema(cur):
    cur.execute("""
        CREATE TABLE IF NOT EXISTS users (
            user_id         INT PRIMARY KEY AUTO_INCREMENT,
            first_name      VARCHAR(100) NOT NULL,
            last_name       VARCHAR(100) NOT NULL,
            email           VARCHAR(150) NULL,
            country_code    VARCHAR(10)  NULL,
            phone_number    VARCHAR(15)  NULL,
            password_hash   VARCHAR(255) NOT NULL,
            created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT uq_user_email UNIQUE (email),
            CONSTRAINT uq_user_phone UNIQUE (country_code, phone_number)
        )
    """)
    cur.execute("ALTER TABLE users MODIFY email VARCHAR(150) NULL")
    cur.execute("ALTER TABLE users MODIFY country_code VARCHAR(10) NULL")
    cur.execute("ALTER TABLE users MODIFY phone_number VARCHAR(15) NULL")


def fetch_products(cur):
    cur.execute("""
        SELECT p.product_id, p.name, p.category, p.price, p.stock, pd.brand
        FROM products p
        LEFT JOIN product_details pd ON pd.product_id = p.product_id
        ORDER BY p.product_id ASC
    """)
    rows = cur.fetchall()
    by_category = defaultdict(list)
    all_rows = []
    for row in rows:
        item = {
            "product_id": row["product_id"],
            "name": row["name"],
            "category": row["category"],
            "price": float(row["price"] or 0),
            "brand": row.get("brand"),
        }
        by_category[item["category"]].append(item)
        all_rows.append(item)
    return all_rows, by_category


def top_picks(items, limit=180):
    if not items:
        return []
    return sorted(items, key=lambda x: x["price"], reverse=True)[:limit]


def pick_from_category(by_category, category, limit=180):
    items = top_picks(by_category.get(category, []), limit=limit)
    if not items:
        return None
    weights = [max(item["price"], 1.0) for item in items]
    return random.choices(items, weights=weights, k=1)[0]


def build_basket(by_category, all_products):
    primary_category = weighted_choice([
        ("Laptop", 0.58),
        ("Mobile Phone", 0.08),
        ("Camera", 0.05),
        ("Headphones", 0.06),
        ("Speaker", 0.05),
        ("Printer", 0.05),
        ("Monitor", 0.04),
        ("Audio Receiver / Tuner", 0.03),
        ("Electronics", 0.03),
        ("Keyboard", 0.03),
    ])

    basket = []
    seen = set()

    def add_item(item):
        if not item or item["product_id"] in seen:
            return
        seen.add(item["product_id"])
        basket.append({"product": item, "quantity": 1 if random.random() < 0.88 else 2})

    primary = pick_from_category(by_category, primary_category) or random.choice(all_products)
    add_item(primary)

    for category, chance in CATEGORY_CROSS_SELL.get(primary["category"], []):
        if random.random() < chance:
            add_item(pick_from_category(by_category, category, limit=120))

    target_size = random.choices([1, 2, 3, 4], weights=[0.45, 0.33, 0.16, 0.06], k=1)[0]
    while len(basket) < target_size:
        if random.random() < 0.6:
            category_options = list(by_category.keys())
            candidate = pick_from_category(by_category, random.choice(category_options), limit=100)
        else:
            candidate = random.choice(all_products)
        add_item(candidate)

    return basket


def insert_seed_users(cur):
    cur.execute("SELECT COUNT(*) AS c FROM users")
    existing = cur.fetchone()["c"]
    needed = max(0, TARGET_TOTAL_USERS - existing)
    if needed == 0:
        return existing, 0

    data = [random_user_row(existing + i + 1) for i in range(needed)]
    cur.executemany("""
        INSERT INTO users (first_name, last_name, email, country_code, phone_number, password_hash)
        VALUES (%s, %s, %s, %s, %s, %s)
    """, [
        (
            row["first_name"], row["last_name"], row["email"],
            row["country_code"], row["phone_number"], row["password_hash"]
        )
        for row in data
    ])
    return existing + needed, needed


def fetch_users(cur):
    cur.execute("""
        SELECT user_id, first_name, last_name, email, country_code, phone_number
        FROM users
        ORDER BY user_id ASC
    """)
    return cur.fetchall()


def replenish_stock(cur, all_products):
    for product in all_products:
        baseline = random.randint(4500, 7000)
        cur.execute("UPDATE products SET stock=%s WHERE product_id=%s", (baseline, product["product_id"]))


def seed_orders(conn, cur, users, all_products, by_category):
    cur.execute("SELECT COUNT(*) AS c FROM orders")
    existing_orders = cur.fetchone()["c"]
    cur.execute("""
        SELECT COUNT(*) AS c
        FROM orders
        WHERE date >= DATE_SUB(CURDATE(), INTERVAL 2 YEAR)
    """)
    recent_orders = cur.fetchone()["c"]
    needed_orders = max(
        0,
        TARGET_TOTAL_ORDERS - existing_orders,
        TARGET_LAST_2Y_ORDERS - recent_orders,
    )
    if needed_orders == 0:
        return existing_orders, 0

    created_orders = 0
    for index in range(needed_orders):
        user = random.choice(users)
        created_dt = random_date_within_last_two_years()
        order_date = created_dt.date()
        address, city, pincode = random_address()
        customer_name = f"{user['first_name']} {user['last_name']}"
        customer_mobile = f"{user['country_code'] or ''}{user['phone_number'] or ''}".strip() or None
        customer_email = user["email"]
        status = random_status()

        cur.execute("""
            INSERT INTO orders (
                date, total_amount, status, user_id, customer_name, customer_mobile,
                customer_email, customer_address, customer_pincode, created_at
            )
            VALUES (%s, 0, %s, %s, %s, %s, %s, %s, %s, %s)
        """, (
            order_date, status, user["user_id"], customer_name, customer_mobile,
            customer_email, f"{address}, {city}", pincode, created_dt,
        ))
        order_id = cur.lastrowid

        basket = build_basket(by_category, all_products)
        total_amount = 0.0
        for line in basket:
            item = line["product"]
            qty = line["quantity"]
            total_amount += item["price"] * qty
            cur.execute(
                "INSERT INTO order_items (order_id, product_id, quantity) VALUES (%s, %s, %s)",
                (order_id, item["product_id"], qty),
            )

        cur.execute("UPDATE orders SET total_amount=%s WHERE order_id=%s", (round(total_amount, 2), order_id))
        created_orders += 1

        if (index + 1) % 250 == 0:
            conn.commit()
        if (index + 1) % 500 == 0:
            print(f"Seeded {index + 1} / {needed_orders} orders...")

    return existing_orders + created_orders, created_orders


def rebalance_stock(cur, all_products):
    for product in all_products:
        if random.random() < 0.03:
            stock = 0
        elif random.random() < 0.08:
            stock = random.randint(1, 3)
        else:
            stock = random.randint(4, 120)
        cur.execute("UPDATE products SET stock=%s WHERE product_id=%s", (stock, product["product_id"]))


def main():
    random.seed(SEED)
    conn = db()
    try:
        with conn.cursor() as cur:
            ensure_user_schema(cur)
            all_products, by_category = fetch_products(cur)
            if not all_products:
                raise RuntimeError("No products found. Load the catalog before seeding dummy orders.")

            replenish_stock(cur, all_products)
            conn.commit()
            total_users, added_users = insert_seed_users(cur)
            conn.commit()
            users = fetch_users(cur)
            total_orders, added_orders = seed_orders(conn, cur, users, all_products, by_category)
            rebalance_stock(cur, all_products)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

    print("Dummy data seeding complete")
    print(f"Seeded users added: {added_users}")
    print(f"Total users now: {total_users}")
    print(f"Seeded orders added: {added_orders}")
    print(f"Total orders now: {total_orders}")
    print(f"Default password for seeded accounts: {DEFAULT_PASSWORD}")


if __name__ == "__main__":
    main()

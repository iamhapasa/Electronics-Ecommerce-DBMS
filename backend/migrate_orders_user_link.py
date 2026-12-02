import pymysql


DB_CONFIG = {
    "host": "localhost",
    "user": "root",
    "password": "",
    "database": "ecommerce_db",
    "charset": "utf8mb4",
    "cursorclass": pymysql.cursors.DictCursor,
    "autocommit": False,
}


def main():
    conn = pymysql.connect(**DB_CONFIG)
    try:
        with conn.cursor() as cur:
            cur.execute("SHOW COLUMNS FROM orders LIKE 'user_id'")
            if not cur.fetchone():
                cur.execute("ALTER TABLE orders ADD COLUMN user_id INT NULL AFTER status")

            cur.execute("SHOW INDEX FROM orders WHERE Key_name='idx_orders_user'")
            if not cur.fetchone():
                cur.execute("CREATE INDEX idx_orders_user ON orders(user_id)")

            cur.execute(
                """
                SELECT CONSTRAINT_NAME
                FROM information_schema.KEY_COLUMN_USAGE
                WHERE TABLE_SCHEMA = DATABASE()
                  AND TABLE_NAME = 'orders'
                  AND COLUMN_NAME = 'user_id'
                  AND REFERENCED_TABLE_NAME = 'users'
                LIMIT 1
                """
            )
            if not cur.fetchone():
                cur.execute(
                    """
                    ALTER TABLE orders
                    ADD CONSTRAINT fk_orders_user
                    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
                    """
                )

            cur.execute(
                """
                UPDATE orders o
                JOIN users u
                  ON LOWER(TRIM(u.email)) = LOWER(TRIM(o.customer_email))
                SET o.user_id = u.user_id
                WHERE o.user_id IS NULL
                  AND o.customer_email IS NOT NULL
                  AND o.customer_email <> ''
                  AND u.email IS NOT NULL
                  AND u.email <> ''
                """
            )
            email_backfilled = cur.rowcount

            cur.execute(
                """
                UPDATE orders o
                JOIN users u
                  ON REPLACE(REPLACE(REPLACE(o.customer_mobile, ' ', ''), '-', ''), '+', '') LIKE CONCAT('%', u.phone_number)
                SET o.user_id = u.user_id
                WHERE o.user_id IS NULL
                  AND u.phone_number IS NOT NULL
                  AND u.phone_number <> ''
                """
            )
            phone_backfilled = cur.rowcount

            conn.commit()

            cur.execute("SELECT COUNT(*) AS linked_orders FROM orders WHERE user_id IS NOT NULL")
            linked_orders = cur.fetchone()["linked_orders"]
            cur.execute("SELECT COUNT(*) AS total_orders FROM orders")
            total_orders = cur.fetchone()["total_orders"]
            print(
                {
                    "email_backfilled": email_backfilled,
                    "phone_backfilled": phone_backfilled,
                    "linked_orders": linked_orders,
                    "total_orders": total_orders,
                }
            )
    finally:
        conn.close()


if __name__ == "__main__":
    main()

import pymysql


conn = pymysql.connect(
    host="localhost",
    user="root",
    password="",
    database="ecommerce_db",
    charset="utf8mb4",
    cursorclass=pymysql.cursors.DictCursor,
    autocommit=False,
)

try:
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE orders o
            JOIN users u ON o.user_id = u.user_id
            SET
                o.customer_name = CASE
                    WHEN o.customer_name IS NULL OR o.customer_name = ''
                    THEN CONCAT(u.first_name, ' ', u.last_name)
                    ELSE o.customer_name
                END,
                o.customer_mobile = CASE
                    WHEN (o.customer_mobile IS NULL OR o.customer_mobile = '')
                         AND u.phone_number IS NOT NULL AND u.phone_number <> ''
                    THEN CONCAT(COALESCE(u.country_code, ''), u.phone_number)
                    ELSE o.customer_mobile
                END,
                o.customer_email = CASE
                    WHEN o.customer_email IS NULL OR o.customer_email = ''
                    THEN u.email
                    ELSE o.customer_email
                END
            WHERE o.user_id IS NOT NULL
            """
        )
        backfilled_customer_fields = cur.rowcount

        cur.execute(
            """
            UPDATE orders o
            JOIN (
                SELECT oi.order_id, ROUND(SUM(oi.quantity * p.price), 2) AS computed_total
                FROM order_items oi
                JOIN products p ON p.product_id = oi.product_id
                GROUP BY oi.order_id
            ) totals ON totals.order_id = o.order_id
            SET o.total_amount = totals.computed_total
            WHERE o.total_amount IS NULL OR o.total_amount = 0
            """
        )
        repaired_totals = cur.rowcount

        cur.execute(
            """
            DELETE o
            FROM orders o
            LEFT JOIN order_items oi ON o.order_id = oi.order_id
            WHERE oi.item_id IS NULL
              AND (o.total_amount IS NULL OR o.total_amount = 0)
              AND (o.customer_name IS NULL OR o.customer_name = '' OR o.customer_mobile IS NULL OR o.customer_mobile = '')
            """
        )
        deleted_empty_orders = cur.rowcount

        conn.commit()

        cur.execute(
            """
            SELECT COUNT(*) AS bad_orders
            FROM orders
            WHERE total_amount IS NULL
               OR total_amount = 0
               OR customer_name IS NULL
               OR customer_name = ''
               OR customer_mobile IS NULL
               OR customer_mobile = ''
            """
        )
        remaining_bad_orders = cur.fetchone()["bad_orders"]

        print(
            {
                "backfilled_customer_fields": backfilled_customer_fields,
                "repaired_totals": repaired_totals,
                "deleted_empty_orders": deleted_empty_orders,
                "remaining_bad_orders": remaining_bad_orders,
            }
        )
finally:
    conn.close()

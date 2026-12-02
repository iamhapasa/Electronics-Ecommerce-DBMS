import pymysql


conn = pymysql.connect(
    host="localhost",
    user="root",
    password="",
    database="ecommerce_db",
    charset="utf8mb4",
    cursorclass=pymysql.cursors.DictCursor,
)

try:
    with conn.cursor() as cur:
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
        print({"bad_orders": cur.fetchone()["bad_orders"]})

        cur.execute(
            """
            SELECT COUNT(*) AS no_items
            FROM orders o
            LEFT JOIN order_items oi ON o.order_id = oi.order_id
            WHERE oi.item_id IS NULL
            """
        )
        print({"no_items": cur.fetchone()["no_items"]})

        cur.execute(
            """
            SELECT order_id, user_id, customer_name, customer_mobile, total_amount, status, created_at
            FROM orders
            WHERE total_amount IS NULL
               OR total_amount = 0
               OR customer_name IS NULL
               OR customer_name = ''
               OR customer_mobile IS NULL
               OR customer_mobile = ''
            ORDER BY order_id DESC
            LIMIT 25
            """
        )
        print({"sample_bad_orders": cur.fetchall()})

        cur.execute(
            """
            SELECT o.order_id,
                   COUNT(oi.item_id) AS item_count,
                   ROUND(COALESCE(SUM(oi.quantity * p.price), 0), 2) AS calc_total
            FROM orders o
            LEFT JOIN order_items oi ON o.order_id = oi.order_id
            LEFT JOIN products p ON oi.product_id = p.product_id
            WHERE o.total_amount IS NULL OR o.total_amount = 0
            GROUP BY o.order_id
            ORDER BY o.order_id DESC
            LIMIT 25
            """
        )
        print({"zero_total_diagnostics": cur.fetchall()})
finally:
    conn.close()

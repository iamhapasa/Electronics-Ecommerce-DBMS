import pymysql


GST_PERCENT = 18.0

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
        for column_sql in [
            "ALTER TABLE orders ADD COLUMN coupon_code VARCHAR(20) NULL AFTER total_amount",
            "ALTER TABLE orders ADD COLUMN discount_percent DECIMAL(5,2) NOT NULL DEFAULT 0 AFTER coupon_code",
            "ALTER TABLE orders ADD COLUMN discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER discount_percent",
            "ALTER TABLE orders ADD COLUMN tax_percent DECIMAL(5,2) NOT NULL DEFAULT 0 AFTER discount_amount",
            "ALTER TABLE orders ADD COLUMN tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER tax_percent",
        ]:
            try:
                cur.execute(column_sql)
            except Exception:
                pass

        cur.execute(
            """
            UPDATE orders o
            JOIN (
                SELECT oi.order_id, ROUND(SUM(oi.quantity * p.price), 2) AS subtotal
                FROM order_items oi
                JOIN products p ON p.product_id = oi.product_id
                GROUP BY oi.order_id
            ) totals ON totals.order_id = o.order_id
            SET
                o.tax_percent = %s,
                o.tax_amount = ROUND(GREATEST(totals.subtotal - COALESCE(o.discount_amount, 0), 0) * (%s / 100), 2),
                o.total_amount = ROUND(
                    GREATEST(totals.subtotal - COALESCE(o.discount_amount, 0), 0)
                    + (GREATEST(totals.subtotal - COALESCE(o.discount_amount, 0), 0) * (%s / 100)),
                    2
                )
            """
        , (GST_PERCENT, GST_PERCENT, GST_PERCENT))
        updated_orders = cur.rowcount

        conn.commit()
        print({"updated_orders": updated_orders, "gst_percent": GST_PERCENT})
finally:
    conn.close()

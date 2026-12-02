import math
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
            cur.execute("SELECT COUNT(*) AS total FROM users")
            total = int(cur.fetchone()["total"])
            target = math.ceil(total * 0.70)

            cur.execute(
                """
                UPDATE users u
                SET u.country_code = '+91'
                WHERE (u.country_code IS NULL OR u.country_code = '')
                  AND NOT EXISTS (
                    SELECT 1
                    FROM users x
                    WHERE x.user_id <> u.user_id
                      AND x.country_code = '+91'
                      AND (
                        x.phone_number = u.phone_number
                        OR (x.phone_number IS NULL AND u.phone_number IS NULL)
                      )
                  )
                """
            )
            converted_nulls = cur.rowcount

            cur.execute("SELECT COUNT(*) AS count_plus91 FROM users WHERE country_code = '+91'")
            current_plus91 = int(cur.fetchone()["count_plus91"])
            needed = max(0, target - current_plus91)

            converted_non_indian = 0
            if needed:
                cur.execute(
                    """
                    SELECT u.user_id
                    FROM users u
                    WHERE u.country_code IS NOT NULL
                      AND u.country_code <> '+91'
                      AND NOT EXISTS (
                        SELECT 1
                        FROM users x
                        WHERE x.user_id <> u.user_id
                          AND x.country_code = '+91'
                          AND x.phone_number = u.phone_number
                      )
                    ORDER BY CASE WHEN u.phone_number IS NULL THEN 0 ELSE 1 END, u.user_id ASC
                    """
                )
                user_ids = [row["user_id"] for row in cur.fetchall()[:needed]]
                for user_id in user_ids:
                    cur.execute("UPDATE users SET country_code = '+91' WHERE user_id = %s", (user_id,))
                converted_non_indian = len(user_ids)

            conn.commit()

            cur.execute("SELECT country_code, COUNT(*) AS count_users FROM users GROUP BY country_code ORDER BY count_users DESC")
            print(
                {
                    "total_users": total,
                    "target_plus91": target,
                    "converted_nulls": converted_nulls,
                    "converted_non_indian": converted_non_indian,
                    "distribution": cur.fetchall(),
                }
            )
    finally:
        conn.close()


if __name__ == "__main__":
    main()

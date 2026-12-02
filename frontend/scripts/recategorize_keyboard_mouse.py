import pymysql


DB = {
    "host": "localhost",
    "user": "root",
    "password": "",
    "database": "ecommerce_db",
    "charset": "utf8mb4",
    "cursorclass": pymysql.cursors.DictCursor,
    "autocommit": False,
}


KEYBOARD_MOUSE_CATEGORY = "Keyboard / Mouse"


def main():
    conn = pymysql.connect(**DB)
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE products
                SET category = %s
                WHERE LOWER(name) LIKE '%%keyboard%%'
                   OR LOWER(name) LIKE '%%mouse%%'
                   OR LOWER(name) LIKE '%%trackball%%'
                   OR LOWER(name) LIKE '%%wireless desktop%%'
                   OR LOWER(name) LIKE '%%desktop set%%'
                """,
                (KEYBOARD_MOUSE_CATEGORY,),
            )
            keyboard_mouse_updates = cur.rowcount

            audio_reassignments = [
                (
                    "Speaker",
                    """
                    UPDATE products
                    SET category = %s
                    WHERE category = 'Audio Receiver / Tuner'
                      AND (
                        LOWER(name) LIKE '%%speaker%%'
                        OR LOWER(name) LIKE '%%subwoofer%%'
                      )
                    """,
                ),
                (
                    "AV Switcher / Mount",
                    """
                    UPDATE products
                    SET category = %s
                    WHERE category = 'Audio Receiver / Tuner'
                      AND (
                        LOWER(name) LIKE '%%remote%%'
                        OR LOWER(name) LIKE '%%adapter%%'
                        OR LOWER(name) LIKE '%%antenna%%'
                      )
                    """,
                ),
                (
                    "Media Player",
                    """
                    UPDATE products
                    SET category = %s
                    WHERE category = 'Audio Receiver / Tuner'
                      AND (
                        LOWER(name) LIKE '%%satellite radio%%'
                        OR LOWER(name) LIKE '%%xm%%'
                        OR LOWER(name) LIKE '%%sirius%%'
                        OR LOWER(name) LIKE '%%radio%%'
                      )
                    """,
                ),
                (
                    "Home Entertainment System",
                    """
                    UPDATE products
                    SET category = %s
                    WHERE category = 'Audio Receiver / Tuner'
                    """,
                ),
            ]

            audio_counts = {}
            for target, query in audio_reassignments:
                cur.execute(query, (target,))
                audio_counts[target] = cur.rowcount

            cur.execute(
                """
                SELECT category, COUNT(*) AS total
                FROM products
                WHERE category IN (%s, 'Audio Receiver / Tuner', 'Keyboard', 'Mouse')
                GROUP BY category
                ORDER BY category
                """,
                (KEYBOARD_MOUSE_CATEGORY,),
            )
            summary_rows = cur.fetchall()

        conn.commit()
        print(
            {
                "keyboard_mouse_updates": keyboard_mouse_updates,
                "audio_reassignments": audio_counts,
                "summary": summary_rows,
            }
        )
    finally:
        conn.close()


if __name__ == "__main__":
    main()

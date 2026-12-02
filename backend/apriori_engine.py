import pymysql
import pandas as pd
from mlxtend.frequent_patterns import apriori, association_rules
from mlxtend.preprocessing import TransactionEncoder
import os

DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "user": os.getenv("DB_USER", "root"),
    "password": os.getenv("DB_PASS", ""),
    "database": os.getenv("DB_NAME", "ecommerce_db"),
    "cursorclass": pymysql.cursors.DictCursor,
}

def run_apriori():
    conn = pymysql.connect(**DB_CONFIG)

    # LOAD DATA
    with conn.cursor() as cur:
        cur.execute("SELECT order_id, product_id FROM order_items")
        rows = cur.fetchall()

    df = pd.DataFrame(rows)
    if df.empty:
        print("No data found")
        return

    # BUILD BASKETS
    baskets = df.groupby('order_id')['product_id'].apply(list).tolist()

    # ENCODE
    te = TransactionEncoder()
    basket_df = pd.DataFrame(te.fit_transform(baskets), columns=te.columns_)

    # APRIORI
    frequent_itemsets = apriori(
        basket_df,
        min_support=0.001,
        use_colnames=True,
        max_len=2
    )

    if frequent_itemsets.empty:
        print("No patterns found")
        return

    # RULES
    rules = association_rules(
        frequent_itemsets,
        metric="confidence",
        min_threshold=0.05
    )

    rules = rules[rules['lift'] > 1.0]
    rules = rules[rules['antecedents'].apply(len) == 1]

    if rules.empty:
        print("No recommendation rules found after filtering")
        conn.close()
        return

    # SORT
    rules = rules.sort_values(['confidence', 'lift'], ascending=False)

    # KEEP TOP 5 PER PRODUCT
    final_rules = []
    grouped = rules.groupby(rules['antecedents'])

    for _, group in grouped:
        final_rules.append(group.head(5))

    if not final_rules:
        print("No grouped recommendation rules found")
        conn.close()
        return

    rules = pd.concat(final_rules)

    # STORE
    with conn.cursor() as cur:
        cur.execute("DELETE FROM recommendations")

        data = []
        for _, row in rules.iterrows():
            ant = int(list(row['antecedents'])[0])
            con = int(list(row['consequents'])[0])

            if ant == con:
                continue

            data.append((
                ant, con,
                float(row['confidence']),
                float(row['support']),
                float(row['lift'])
            ))

        cur.executemany("""
            INSERT INTO recommendations
            (product_id, recommended_product_id, confidence, support, lift)
            VALUES (%s,%s,%s,%s,%s)
        """, data)

    conn.commit()
    conn.close()

    print(f"Stored {len(data)} recommendations")

if __name__ == "__main__":
    run_apriori()

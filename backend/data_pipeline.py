"""
Data Pipeline — Clean → Merge → Load into MySQL
Place this file in the same folder as laptops.csv and keyboard.csv
Run: pip install pandas pymysql && python data_pipeline.py
"""
import pandas as pd
import numpy as np
import pymysql, os, random
from pathlib import Path

random.seed(42)
np.random.seed(42)

EUR_TO_INR = 90
USD_TO_INR = 83

# ─── UPDATE THESE ──────────────────────────────────────────────
LAPTOPS_CSV  = os.getenv("LAPTOPS_CSV", "laptop.csv")
LEGACY_LAPTOPS_CSV = "laptops.csv"
KEYBOARD_CSV = "keyboard.csv"
BASE_DIR = Path(__file__).resolve().parent

DB_CONFIG = {
    "host":      os.getenv("DB_HOST", "localhost"),
    "user":      os.getenv("DB_USER", "root"),
    "password":  os.getenv("DB_PASS", ""),
    "database":  os.getenv("DB_NAME", "ecommerce_db"),
    "cursorclass": pymysql.cursors.DictCursor,
    "charset":   "utf8mb4",
}

CATEGORY_RULES = [
    ('Media Player', ['ipod', 'mp3 player', 'portable media player', 'digital media player']),
    ('Printer Accessory', ['ink cartridge', 'ink tank cartridge', 'photo ink cartridge', 'photo ink', 'ink tank', 'printer ribbon', 'printer paper']),
    ('All-In-One Desktop Computer', ['all in one desktop', 'all-in-one desktop', 'all in one pc', 'all-in-one pc', 'aio desktop', 'aio pc']),
    ('Desktop Computer', ['desktop computer', 'desktop pc', 'gaming desktop', 'mini pc', 'mac mini', 'tower pc', 'workstation desktop', 'core 2 duo computer']),
    ('Projector', ['projector', 'home theater projector', 'home theatre projector', 'dlp projector', 'lcd projector']),
    ('Home Entertainment System', ['home entertainment system', 'home theater system', 'home theatre system', 'surround sound system', 'speaker system', 'theater system']),
    ('DVD / Blu-ray Player', ['blu ray player', 'blu-ray player', 'dvd player', 'dvd recorder', 'blu ray disc', 'blu-ray disc']),
    ('CD Player / Changer', ['cd player', 'cd changer', 'disc changer', '5 disc', '5-disc', 'mega storage cd', 'megastorage cd']),
    ('Turntable', ['turntable', 'record player', 'phono']),
    ('AV Switcher / Mount', ['switcher', 'speaker mount', 'wall mount', 'av selector', 'a/v switch']),
    ('Telephone', ['telephone', 'speakerphone', 'caller id', 'integrated telephone', 'telephone system', 'cordless phone', 'handset']),
    ('Kitchen Appliance', ['breadmaker', 'bread maker', 'toaster', 'broiler', 'oven', 'kettle', 'pasta roller', 'pasta cutter', 'dishwasher', 'coffee maker', 'mixer']),
    ('Laptop', ['laptop', 'notebook', 'macbook', 'chromebook']),
    ('Tablet', ['tablet', 'ipad', 'kindle']),
    ('Keyboard / Mouse', ['keyboard', 'mouse', 'trackball', 'wireless desktop', 'desktop set']),
    ('Monitor', ['monitor', 'computer display']),
    ('TV', ['television', 'smart tv', 'oled tv', 'qled tv', 'plasma tv', 'lcd tv', 'lcd hdtv', 'led tv', 'hdtv']),
    ('Headphones', ['headphone', 'headset', 'earphone', 'earbud', 'in-ear', 'hands-free headset']),
    ('Speaker', ['speaker', 'soundbar', 'subwoofer', 'bookshelf speaker']),
    ('Camera', ['camera', 'dslr', 'camcorder', 'webcam']),
    ('Mobile Phone', ['smartphone', 'cell phone', 'cellphone', 'iphone', 'android phone', 'mobile phone']),
    ('Printer', ['printer', 'all-in-one printer', 'multifunction printer']),
    ('Scanner', ['scanner']),
    ('Storage', ['hard drive', 'external drive', 'hdd', 'ssd', 'flash drive', 'memory card', 'usb drive', 'nas']),
    ('Networking', ['router', 'modem', 'wifi', 'linksys', 'access point', 'wireless router', 'network switch']),
    ('Gaming Console', ['portable gaming system', 'handheld console', 'gaming console', 'portable console']),
    ('Gaming Accessory', ['gaming', 'joystick', 'controller', 'gamepad', 'steering wheel']),
]

EXCLUDED_PRODUCT_KEYWORDS = [
    'coffee machine', 'coffeemaker', 'coffee maker',
    'grill', 'deep fryer', 'vacuum',
    'tomtom', 'garmin nuvi', 'gps navigation system', 'gps mount', 'gps carrying case', 'remote gps antenna',
    'folio', 'carrying case', 'case -', ' case ', 'cover',
    'tv stand',
    'protection plan',
    'clock radio',
    'speaker phone',
    'dock and play universal vehicle kit',
    'plug and play universal home kit',
    'digital voice recorder',
    'software',
    'vmware fusion',
]

def infer_category(name, description=""):
    text = f"{name} {description}".lower()
    text = " ".join(text.split())
    for category, keywords in CATEGORY_RULES:
        if any(keyword in text for keyword in keywords):
            return category
    return 'Electronics'


def should_exclude_product(name, description=""):
    text = f"{name} {description}".lower()
    text = " ".join(text.split())
    return any(keyword in text for keyword in EXCLUDED_PRODUCT_KEYWORDS)

def gen_stock(price):
    if price > 120000: return random.randint(5, 15)
    elif price > 60000: return random.randint(10, 25)
    elif price > 30000: return random.randint(15, 35)
    else:               return random.randint(20, 60)


def resolve_csv_path(preferred_name, fallbacks=None):
    candidates = [preferred_name] + (fallbacks or [])
    for candidate in candidates:
        candidate_path = Path(candidate)
        if not candidate_path.is_absolute():
            candidate_path = BASE_DIR / candidate_path
        if candidate_path.exists():
            return candidate_path
    raise FileNotFoundError(f"Could not find any of: {', '.join(candidates)}")


def build_storage(ssd_value, hdd_value):
    parts = []
    if pd.notna(ssd_value) and float(ssd_value) > 0:
        parts.append(f"{int(float(ssd_value))} GB SSD")
    if pd.notna(hdd_value) and float(hdd_value) > 0:
        parts.append(f"{int(float(hdd_value))} GB HDD")
    return " + ".join(parts) if parts else None


def adjust_laptop_price(price, name="", cpu="", gpu="", source="legacy"):
    text = f"{name} {cpu} {gpu}".lower()
    cap = 79990
    if source == "india":
        factor = 0.94
        if any(keyword in text for keyword in ['rtx', 'gtx', 'gaming', 'radeon rx']):
            factor = 0.96
            cap = 149990
        elif any(keyword in text for keyword in ['i7', 'i9', 'ryzen 7', 'ryzen 9', 'oled', 'creator', 'zenbook', 'macbook']):
            factor = 0.95
            cap = 119990
    else:
        factor = 0.82
        if any(keyword in text for keyword in ['rtx', 'gtx', 'gaming', 'radeon rx']):
            factor = 0.86
            cap = 149990
        elif any(keyword in text for keyword in ['i7', 'i9', 'ryzen 7', 'ryzen 9', 'oled', 'creator', 'zenbook', 'macbook']):
            factor = 0.84
            cap = 119990
    if 'macbook' in text:
        cap = 169990
    adjusted = float(price) * factor
    return round(min(adjusted, cap), 2)

# ─────────────────────────────────────────────────────────────
def clean_laptops():
    csv_path = resolve_csv_path(LAPTOPS_CSV, [LEGACY_LAPTOPS_CSV])
    df = pd.read_csv(csv_path)
    df.columns = df.columns.str.strip()

    if {'Laptop', 'Final Price', 'Brand', 'CPU'}.issubset(df.columns):
        df = df.dropna(subset=['Final Price']).copy()
        df['price']    = (pd.to_numeric(df['Final Price'], errors='coerce') * EUR_TO_INR).round(2)
        df['price']    = df.apply(lambda row: adjust_laptop_price(row['price'], row.get('Laptop', ''), row.get('CPU', ''), row.get('GPU', ''), source="legacy"), axis=1)
        df['stock']    = df['price'].apply(gen_stock)
        df['category'] = 'Laptop'
        df['image_url']= '/images/laptop.png'
        df['name']     = df['Laptop'].astype(str).str.strip().str[:300]
        df['brand']    = df['Brand']
        df['cpu']      = df['CPU']
        df['ram']      = df['RAM'].astype(str) + ' GB'
        df['storage']  = df['Storage'].astype(str) + ' GB ' + df['Storage type'].fillna('')
        df['gpu']      = df['GPU'].fillna('Integrated')
        df['screen']   = df['Screen'].fillna('').astype(str)
    elif {'model_name', 'brand', 'processor_name', 'price'}.issubset(df.columns):
        df = df.dropna(subset=['model_name', 'price']).copy()
        df['price']    = pd.to_numeric(df['price'], errors='coerce').round(2)
        df = df[df['price'] > 0].copy()
        df['price']    = df.apply(lambda row: adjust_laptop_price(row['price'], row.get('model_name', ''), row.get('processor_name', ''), row.get('graphics', ''), source="india"), axis=1)
        df['stock']    = df['price'].apply(gen_stock)
        df['category'] = 'Laptop'
        df['image_url']= '/images/laptop.png'
        df['name']     = df['model_name'].astype(str).str.strip().str[:300]
        df['brand']    = df['brand'].fillna('Laptop')
        df['cpu']      = df['processor_name'].fillna('')
        df['ram']      = df['ram(GB)'].apply(lambda value: f"{int(float(value))} GB" if pd.notna(value) else None)
        df['storage']  = df.apply(lambda row: build_storage(row.get('ssd(GB)'), row.get('Hard Disk(GB)')), axis=1)
        df['gpu']      = df['graphics'].replace({'Missing': 'Integrated'}).fillna('Integrated')
        df['screen']   = df.apply(
            lambda row: f"{row['screen_size(inches)']} inch {row['resolution (pixels)']}".strip()
            if pd.notna(row.get('screen_size(inches)')) or pd.notna(row.get('resolution (pixels)'))
            else None,
            axis=1
        )
    else:
        raise ValueError(f"Unsupported laptop CSV schema in {csv_path}")

    df = df.dropna(subset=['name', 'price']).copy()
    print(f"  Laptops: {len(df)} products")
    return df


def clean_all_laptops():
    laptop_frames = []
    seen_paths = set()

    for candidate in [LAPTOPS_CSV, LEGACY_LAPTOPS_CSV]:
        try:
            csv_path = resolve_csv_path(candidate)
        except FileNotFoundError:
            continue

        normalized_path = str(csv_path.resolve())
        if normalized_path in seen_paths:
            continue
        seen_paths.add(normalized_path)

        df = pd.read_csv(csv_path)
        df.columns = df.columns.str.strip()

        if {'Laptop', 'Final Price', 'Brand', 'CPU'}.issubset(df.columns):
            df = df.dropna(subset=['Final Price']).copy()
            df['price']    = (pd.to_numeric(df['Final Price'], errors='coerce') * EUR_TO_INR).round(2)
            df['price']    = df.apply(lambda row: adjust_laptop_price(row['price'], row.get('Laptop', ''), row.get('CPU', ''), row.get('GPU', ''), source="legacy"), axis=1)
            df['stock']    = df['price'].apply(gen_stock)
            df['category'] = 'Laptop'
            df['image_url']= '/images/laptop.png'
            df['name']     = df['Laptop'].astype(str).str.strip().str[:300]
            df['brand']    = df['Brand']
            df['cpu']      = df['CPU']
            df['ram']      = df['RAM'].astype(str) + ' GB'
            df['storage']  = df['Storage'].astype(str) + ' GB ' + df['Storage type'].fillna('')
            df['gpu']      = df['GPU'].fillna('Integrated')
            df['screen']   = df['Screen'].fillna('').astype(str)
        elif {'model_name', 'brand', 'processor_name', 'price'}.issubset(df.columns):
            df = df.dropna(subset=['model_name', 'price']).copy()
            df['price']    = pd.to_numeric(df['price'], errors='coerce').round(2)
            df = df[df['price'] > 0].copy()
            df['price']    = df.apply(lambda row: adjust_laptop_price(row['price'], row.get('model_name', ''), row.get('processor_name', ''), row.get('graphics', ''), source="india"), axis=1)
            df['stock']    = df['price'].apply(gen_stock)
            df['category'] = 'Laptop'
            df['image_url']= '/images/laptop.png'
            df['name']     = df['model_name'].astype(str).str.strip().str[:300]
            df['brand']    = df['brand'].fillna('Laptop')
            df['cpu']      = df['processor_name'].fillna('')
            df['ram']      = df['ram(GB)'].apply(lambda value: f"{int(float(value))} GB" if pd.notna(value) else None)
            df['storage']  = df.apply(lambda row: build_storage(row.get('ssd(GB)'), row.get('Hard Disk(GB)')), axis=1)
            df['gpu']      = df['graphics'].replace({'Missing': 'Integrated'}).fillna('Integrated')
            df['screen']   = df.apply(
                lambda row: f"{row['screen_size(inches)']} inch {row['resolution (pixels)']}".strip()
                if pd.notna(row.get('screen_size(inches)')) or pd.notna(row.get('resolution (pixels)'))
                else None,
                axis=1
            )
        else:
            raise ValueError(f"Unsupported laptop CSV schema in {csv_path}")

        df = df.dropna(subset=['name', 'price']).copy()
        laptop_frames.append(df)
        print(f"  Loaded {len(df)} laptops from {csv_path.name}")

    if not laptop_frames:
        raise FileNotFoundError("No laptop CSV files were found")

    combined = pd.concat(laptop_frames, ignore_index=True)
    combined['name_key'] = combined['name'].str.lower().str.replace(r'\s+', ' ', regex=True).str.strip()
    combined = combined.sort_values(by=['price', 'name'], ascending=[False, True])
    combined = combined.drop_duplicates(subset=['name_key'], keep='first').drop(columns=['name_key'])
    print(f"  Combined laptops after dedupe: {len(combined)} products")
    return combined

def clean_electronics():
    df = pd.read_csv(KEYBOARD_CSV, encoding='latin-1', on_bad_lines='skip')
    df = df.dropna(subset=['price']).copy()
    df['price'] = df['price'].str.replace(r'[$,]', '', regex=True).astype(float)
    df = df[df['price'] > 0]
    df = df[~df.apply(lambda row: should_exclude_product(row['name'], row.get('description', '')), axis=1)].copy()
    df['price']     = (df['price'] * USD_TO_INR).round(2)
    df['category']  = df.apply(lambda row: infer_category(row['name'], row.get('description', '')), axis=1)
    df = df[df['category'] != 'Electronics'].copy()
    df['stock']     = df['price'].apply(gen_stock)
    df['image_url'] = df['category'].apply(lambda c: f'/images/{c.lower()}.png')
    df['name']      = df['name'].str.strip().str[:300]
    df = df.drop_duplicates(subset=['name'])
    print(f"  Electronics: {len(df)} products")
    print(f"  Categories: {df['category'].value_counts().to_dict()}")
    return df

def generate_orders(products_df, n=1500):
    prod_by_cat = {cat: g['product_id'].tolist() for cat, g in products_df.groupby('category')}
    COMBOS = [
        ('Laptop','Keyboard / Mouse'),('Laptop','Monitor'),
        ('Laptop','Headphones'),('Laptop','Storage'),
        ('Phone','Headphones'),('Camera','Storage'),('Camera','Printer'),
        ('TV','Speaker'),('Monitor','Keyboard / Mouse'),
        ('Gaming','Headphones'),('Gaming','Keyboard / Mouse'),
        ('Speaker','Audio'),
    ]
    valid = [(a,b) for a,b in COMBOS if a in prod_by_cat and b in prod_by_cat]
    orders, items = [], []
    for oid in range(1, n+1):
        a, b = random.choice(valid)
        pids = list({random.choice(prod_by_cat[a]), random.choice(prod_by_cat[b])})
        if random.random() < 0.25:
            ec = random.choice(list(prod_by_cat))
            pids = list(set(pids + [random.choice(prod_by_cat[ec])]))
        orders.append({'order_id': oid, 'date': f'2024-{random.randint(1,12):02d}-{random.randint(1,28):02d}', 'status': 'PLACED'})
        for pid in pids:
            items.append({'order_id': oid, 'product_id': pid, 'quantity': random.randint(1,2)})
    print(f"  Orders: {len(orders)}, Items: {len(items)}")
    return pd.DataFrame(orders), pd.DataFrame(items)

def rebalance_stock_for_generated_orders(products_df, items_df):
    demand = items_df.groupby('product_id', as_index=False)['quantity'].sum()
    demand = demand.rename(columns={'quantity': 'required_stock'})
    merged = products_df.merge(demand, on='product_id', how='left')
    merged['required_stock'] = merged['required_stock'].fillna(0).astype(int)
    merged['stock'] = merged.apply(
        lambda row: max(int(row['stock']), int(row['required_stock']) + random.randint(4, 12)),
        axis=1
    )
    return merged.drop(columns=['required_stock'])

def load_to_db(products, details, orders, items):
    def sql_safe(value):
        return None if pd.isna(value) else value

    conn = pymysql.connect(**DB_CONFIG)
    try:
        with conn.cursor() as cur:
            print("  Inserting products...")
            cur.executemany("""
                INSERT INTO products (product_id, name, category, price, stock, image_url)
                VALUES (%s,%s,%s,%s,%s,%s)
                ON DUPLICATE KEY UPDATE
                    category=VALUES(category),
                    price=VALUES(price),
                    stock=VALUES(stock),
                    image_url=CASE
                        WHEN products.image_url IS NULL
                             OR products.image_url = ''
                             OR products.image_url LIKE '/images/%'
                             OR products.image_url LIKE 'https://images.unsplash.com/%'
                        THEN VALUES(image_url)
                        ELSE products.image_url
                    END
            """, [(r.product_id,r['name'],r.category,r.price,r.stock,r.image_url)
                  for _,r in products.iterrows()])

            print("  Inserting product details...")
            cur.executemany("""
                INSERT IGNORE INTO product_details (product_id,brand,cpu,ram,storage,gpu,screen)
                VALUES (%s,%s,%s,%s,%s,%s,%s)
            """, [(int(r.product_id), sql_safe(r.get('brand')), sql_safe(r.get('cpu')), sql_safe(r.get('ram')),
                   sql_safe(r.get('storage')), sql_safe(r.get('gpu')), sql_safe(r.get('screen')))
                  for _,r in details.iterrows()])

            print("  Inserting orders...")
            cur.executemany("""
                INSERT IGNORE INTO orders (order_id, date, status) VALUES (%s,%s,%s)
            """, [(r.order_id,r.date,r.status) for _,r in orders.iterrows()])

            print("  Inserting order items...")
            cur.executemany("""
                INSERT IGNORE INTO order_items (order_id, product_id, quantity) VALUES (%s,%s,%s)
            """, [(int(r.order_id),int(r.product_id),int(r.quantity)) for _,r in items.iterrows()])

        conn.commit()
        print("All data loaded successfully!")
    finally:
        conn.close()

if __name__ == "__main__":
    print("-- Cleaning data --")
    laps = clean_all_laptops()
    elec = clean_electronics()

    lap_prods  = laps[['name','category','price','stock','image_url']]
    elec_prods = elec[['name','category','price','stock','image_url']]
    all_prods  = pd.concat([lap_prods, elec_prods], ignore_index=True)
    all_prods  = all_prods.drop_duplicates(subset=['name']).reset_index(drop=True)
    all_prods['product_id'] = range(1, len(all_prods)+1)
    all_prods  = all_prods[['product_id','name','category','price','stock','image_url']]
    print(f"  Total products: {len(all_prods)}")

    lap_details = laps[['name','brand','cpu','ram','storage','gpu','screen']].copy()
    lap_details = lap_details.merge(all_prods[['product_id','name']], on='name', how='inner')

    print("-- Generating orders --")
    orders_df, items_df = generate_orders(all_prods)
    all_prods = rebalance_stock_for_generated_orders(all_prods, items_df)

    print("-- Loading into MySQL --")
    load_to_db(all_prods, lap_details, orders_df, items_df)

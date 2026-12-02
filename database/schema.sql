-- ============================================================
-- Mini E-Commerce Electronics Store — Final Schema
-- ============================================================

CREATE DATABASE IF NOT EXISTS ecommerce_db;
USE ecommerce_db;

-- ─── 1. PRODUCTS ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS products (
    product_id   INT PRIMARY KEY AUTO_INCREMENT,
    name         VARCHAR(300)  NOT NULL,
    category     VARCHAR(50)   NOT NULL,
    price        DECIMAL(12,2) NOT NULL,
    stock        INT           NOT NULL DEFAULT 0,
    image_url    VARCHAR(300)  DEFAULT '/images/electronics.png',
    created_at   TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_product_name UNIQUE (name),
    CONSTRAINT chk_stock       CHECK  (stock >= 0)
);

-- ─── 2. PRODUCT DETAILS (1:1) ───────────────────────────────
CREATE TABLE IF NOT EXISTS product_details (
    detail_id   INT PRIMARY KEY AUTO_INCREMENT,
    product_id  INT NOT NULL UNIQUE,
    brand       VARCHAR(100),
    cpu         VARCHAR(100),
    ram         VARCHAR(50),
    storage     VARCHAR(100),
    gpu         VARCHAR(100),
    screen      VARCHAR(50),
    FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
);

-- ─── 3. USERS ──────────────────────────────────────────────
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
);

-- ─── 4. ORDERS ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS orders (
    order_id        INT PRIMARY KEY AUTO_INCREMENT,
    date            DATE        NOT NULL,
    total_amount    DECIMAL(12,2),
    status          VARCHAR(20) DEFAULT 'PLACED',
    user_id         INT NULL,
    customer_name   VARCHAR(100),
    customer_mobile VARCHAR(15),
    customer_email  VARCHAR(150),
    customer_address TEXT,
    customer_pincode VARCHAR(10),
    created_at      TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
);

-- ─── 5. ORDER ITEMS ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS order_items (
    item_id    INT PRIMARY KEY AUTO_INCREMENT,
    order_id   INT NOT NULL,
    product_id INT NOT NULL,
    quantity   INT NOT NULL DEFAULT 1,
    FOREIGN KEY (order_id)   REFERENCES orders(order_id)   ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
);

-- ─── 6. RECOMMENDATIONS ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS recommendations (
    rec_id                 INT PRIMARY KEY AUTO_INCREMENT,
    product_id             INT NOT NULL,
    recommended_product_id INT NOT NULL,
    confidence             DECIMAL(5,4) NOT NULL,
    support                DECIMAL(5,4),
    lift                   DECIMAL(8,4),
    created_at             TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id)             REFERENCES products(product_id) ON DELETE CASCADE,
    FOREIGN KEY (recommended_product_id) REFERENCES products(product_id) ON DELETE CASCADE,
    UNIQUE KEY uq_rec (product_id, recommended_product_id)
);

-- ─── 7. REVIEWS ────────────────────────────────────────────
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
);

-- ─── INDEXES ────────────────────────────────────────────────
CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_price    ON products(price);
CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_order_items_prod  ON order_items(product_id);
CREATE INDEX idx_orders_user       ON orders(user_id);
CREATE INDEX idx_rec_product       ON recommendations(product_id);
CREATE INDEX idx_reviews_product   ON reviews(product_id);
CREATE INDEX idx_reviews_order     ON reviews(order_id);
CREATE INDEX idx_users_email       ON users(email);
CREATE INDEX idx_users_phone       ON users(country_code, phone_number);

-- ─── INVENTORY VIEW ─────────────────────────────────────────
CREATE OR REPLACE VIEW inventory_status_view AS
SELECT
    p.product_id,
    p.name,
    p.category,
    pd.brand,
    p.price,
    p.stock,
    CASE
        WHEN p.stock = 0 THEN 'OUT'
        WHEN p.stock < 10 THEN 'LOW'
        ELSE 'OK'
    END AS stock_status,
    p.image_url,
    p.created_at
FROM products p
LEFT JOIN product_details pd ON p.product_id = pd.product_id;

-- ─── TRIGGER: Auto-reduce stock on order ────────────────────
DELIMITER $$

CREATE TRIGGER reduce_stock_after_order
AFTER INSERT ON order_items
FOR EACH ROW
BEGIN
    UPDATE products
    SET stock = stock - NEW.quantity
    WHERE product_id = NEW.product_id;
END$$

DELIMITER ;

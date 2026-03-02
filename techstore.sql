CREATE DATABASE IF NOT EXISTS techstore
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE techstore;

-- ─── 1. USERS ────────────────────────────────────────────────
CREATE TABLE users (
    id         INT PRIMARY KEY AUTO_INCREMENT,
    name       VARCHAR(100)  NOT NULL,
    email      VARCHAR(150)  UNIQUE NOT NULL,
    password   VARCHAR(255)  NOT NULL,
    role       ENUM('customer','admin') DEFAULT 'customer',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL
);

-- ─── 2. CATEGORIES ───────────────────────────────────────────
CREATE TABLE categories (
    id         INT PRIMARY KEY AUTO_INCREMENT,
    name       VARCHAR(100) NOT NULL,
    slug       VARCHAR(120) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL
);

-- ─── 3. PRODUCTS ─────────────────────────────────────────────
CREATE TABLE products (
    id          INT PRIMARY KEY AUTO_INCREMENT,
    name        VARCHAR(150)   NOT NULL,
    slug        VARCHAR(180)   UNIQUE NOT NULL,
    price       DECIMAL(12,2)  NOT NULL CHECK (price >= 0),
    description TEXT,
    category_id INT            NOT NULL,
    brand       VARCHAR(100),
    stock       INT            DEFAULT 0 CHECK (stock >= 0),
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at  TIMESTAMP NULL,
    CONSTRAINT fk_product_category
        FOREIGN KEY (category_id) REFERENCES categories(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
);

-- ─── 4. PRODUCT IMAGES ───────────────────────────────────────
CREATE TABLE product_images (
    id          INT PRIMARY KEY AUTO_INCREMENT,
    product_id  INT          NOT NULL,
    image_url   VARCHAR(500) NOT NULL,
    alt_text    VARCHAR(255),
    is_primary  TINYINT(1)   DEFAULT 0,
    sort_order  INT          DEFAULT 0,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at  TIMESTAMP NULL,
    CONSTRAINT fk_image_product
        FOREIGN KEY (product_id) REFERENCES products(id)
        ON DELETE CASCADE
);

-- ─── 5. PRODUCT VARIANTS ─────────────────────────────────────
CREATE TABLE product_variants (
    id          INT PRIMARY KEY AUTO_INCREMENT,
    product_id  INT           NOT NULL,
    sku         VARCHAR(100)  UNIQUE NOT NULL,
    color       VARCHAR(50),
    size        VARCHAR(50),
    price       DECIMAL(12,2) NOT NULL CHECK (price >= 0),
    stock       INT           DEFAULT 0 CHECK (stock >= 0),
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at  TIMESTAMP NULL,
    CONSTRAINT fk_variant_product
        FOREIGN KEY (product_id) REFERENCES products(id)
        ON DELETE CASCADE
);

-- ─── 6. CARTS ────────────────────────────────────────────────
CREATE TABLE carts (
    id         INT PRIMARY KEY AUTO_INCREMENT,
    user_id    INT UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_cart_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE CASCADE
);

-- ─── 7. CART ITEMS ───────────────────────────────────────────
CREATE TABLE cart_items (
    id         INT PRIMARY KEY AUTO_INCREMENT,
    cart_id    INT NOT NULL,
    product_id INT NOT NULL,
    variant_id INT NULL,
    quantity   INT DEFAULT 1 CHECK (quantity > 0),
    CONSTRAINT fk_cartitem_cart    FOREIGN KEY (cart_id)    REFERENCES carts(id)            ON DELETE CASCADE,
    CONSTRAINT fk_cartitem_product FOREIGN KEY (product_id) REFERENCES products(id)         ON DELETE RESTRICT,
    CONSTRAINT fk_cartitem_variant FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE SET NULL,
    CONSTRAINT unique_cart_product_variant UNIQUE (cart_id, product_id, variant_id)
);

-- ─── 8. ORDERS ───────────────────────────────────────────────
CREATE TABLE orders (
    id              INT PRIMARY KEY AUTO_INCREMENT,
    user_id         INT           NOT NULL,
    total_price     DECIMAL(12,2) NOT NULL CHECK (total_price >= 0),
    status          ENUM('pending','confirmed','shipping','completed','cancelled') DEFAULT 'pending',
    shipping_name   VARCHAR(100),
    shipping_phone  VARCHAR(20),
    shipping_address TEXT,
    note            TEXT,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at      TIMESTAMP NULL,
    CONSTRAINT fk_order_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE RESTRICT
);

-- ─── 9. ORDER ITEMS ──────────────────────────────────────────
CREATE TABLE order_items (
    id          INT PRIMARY KEY AUTO_INCREMENT,
    order_id    INT           NOT NULL,
    product_id  INT           NOT NULL,
    variant_id  INT           NULL,
    quantity    INT           NOT NULL CHECK (quantity > 0),
    price       DECIMAL(12,2) NOT NULL CHECK (price >= 0),
    CONSTRAINT fk_orderitem_order   FOREIGN KEY (order_id)   REFERENCES orders(id)           ON DELETE CASCADE,
    CONSTRAINT fk_orderitem_product FOREIGN KEY (product_id) REFERENCES products(id)         ON DELETE RESTRICT,
    CONSTRAINT fk_orderitem_variant FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE SET NULL
);

-- ─── 10. REVIEWS ─────────────────────────────────────────────
CREATE TABLE reviews (
    id         INT PRIMARY KEY AUTO_INCREMENT,
    product_id INT NOT NULL,
    user_id    INT NOT NULL,
    rating     TINYINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment    TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL,
    CONSTRAINT fk_review_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    CONSTRAINT fk_review_user    FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE,
    CONSTRAINT unique_user_product_review UNIQUE (user_id, product_id)
);

-- ─── 11. USER ADDRESSES ──────────────────────────────────────
CREATE TABLE user_addresses (
    id          INT PRIMARY KEY AUTO_INCREMENT,
    user_id     INT          NOT NULL,
    full_name   VARCHAR(100) NOT NULL,
    phone       VARCHAR(20)  NOT NULL,
    address     VARCHAR(255) NOT NULL,
    ward        VARCHAR(100),
    district    VARCHAR(100),
    city        VARCHAR(100) NOT NULL,
    is_default  TINYINT(1)   DEFAULT 0,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at  TIMESTAMP NULL,
    CONSTRAINT fk_address_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE CASCADE
);

-- ═══════════════════════════════════════════════════════════
--  INDEXES
-- ═══════════════════════════════════════════════════════════

CREATE INDEX idx_product_category  ON products(category_id);
CREATE INDEX idx_product_deleted   ON products(deleted_at);
CREATE INDEX idx_product_brand     ON products(brand);

CREATE INDEX idx_image_product     ON product_images(product_id);
CREATE INDEX idx_variant_product   ON product_variants(product_id);

CREATE INDEX idx_order_user        ON orders(user_id);
CREATE INDEX idx_order_status      ON orders(status);
CREATE INDEX idx_order_deleted     ON orders(deleted_at);

CREATE INDEX idx_orderitem_order   ON order_items(order_id);
CREATE INDEX idx_cartitem_cart     ON cart_items(cart_id);

CREATE INDEX idx_review_product    ON reviews(product_id);
CREATE INDEX idx_review_user       ON reviews(user_id);
CREATE INDEX idx_review_deleted    ON reviews(deleted_at);

CREATE INDEX idx_address_user      ON user_addresses(user_id);

-- ═══════════════════════════════════════════════════════════
--  SEED DATA
-- ═══════════════════════════════════════════════════════════

-- ── Categories ───────────────────────────────────────────────
INSERT INTO categories (name, slug) VALUES
('Laptop',           'laptop'),
('Điện thoại',       'dien-thoai'),
('Máy tính bảng',    'may-tinh-bang'),
('Màn hình',         'man-hinh'),
('Bàn phím & Chuột', 'ban-phim-chuot'),
('Tai nghe',         'tai-nghe'),
('Phụ kiện',         'phu-kien');

-- ── Products ─────────────────────────────────────────────────
INSERT INTO products (name, slug, price, description, category_id, brand, stock) VALUES
-- Laptop (category_id = 1)
('Apple MacBook Air M2 13"',
 'apple-macbook-air-m2-13',
 28990000,
 'Chip Apple M2, RAM 8GB Unified, SSD 256GB, màn hình Liquid Retina 13.6", pin 18 giờ, trọng lượng 1.24kg.',
 1, 'Apple', 15),

('Apple MacBook Pro M3 14"',
 'apple-macbook-pro-m3-14',
 49990000,
 'Chip Apple M3 Pro, RAM 18GB, SSD 512GB, màn hình Liquid Retina XDR 14.2", pin 22 giờ.',
 1, 'Apple', 8),

('Dell XPS 15 9530',
 'dell-xps-15-9530',
 42500000,
 'Intel Core i7-13700H, RAM 16GB DDR5, SSD 512GB NVMe, màn hình OLED 3.5K 60Hz, card NVIDIA RTX 4060.',
 1, 'Dell', 6),

('Asus ROG Zephyrus G14 2024',
 'asus-rog-zephyrus-g14-2024',
 38900000,
 'AMD Ryzen 9 8945HS, RAM 16GB, SSD 1TB, màn hình 2.8K 120Hz, GPU AMD RX 7600S, gaming ultrabook.',
 1, 'Asus', 10),

('Lenovo ThinkPad X1 Carbon Gen 11',
 'lenovo-thinkpad-x1-carbon-gen-11',
 35500000,
 'Intel Core i7-1365U, RAM 16GB LPDDR5, SSD 512GB, màn hình IPS 14" 2.8K, pin 57Wh, chuẩn MIL-SPEC.',
 1, 'Lenovo', 7),

('HP Pavilion 15 2024',
 'hp-pavilion-15-2024',
 14990000,
 'Intel Core i5-1335U, RAM 8GB DDR4, SSD 512GB, màn hình IPS FHD 15.6", phù hợp học tập văn phòng.',
 1, 'HP', 20),

-- Điện thoại (category_id = 2)
('iPhone 15 Pro Max 256GB',
 'iphone-15-pro-max-256gb',
 34990000,
 'Chip A17 Pro, camera 48MP Triple, màn hình Super Retina XDR 6.7" ProMotion 120Hz, khung Titanium.',
 2, 'Apple', 25),

('iPhone 15 128GB',
 'iphone-15-128gb',
 22990000,
 'Chip A16 Bionic, Dynamic Island, camera 48MP, màn hình Super Retina XDR 6.1", cổng USB-C.',
 2, 'Apple', 30),

('Samsung Galaxy S24 Ultra 256GB',
 'samsung-galaxy-s24-ultra-256gb',
 32990000,
 'Snapdragon 8 Gen 3, camera 200MP, S Pen tích hợp, màn hình Dynamic AMOLED 6.8" 120Hz, pin 5000mAh.',
 2, 'Samsung', 18),

('Samsung Galaxy A55 5G 128GB',
 'samsung-galaxy-a55-5g-128gb',
 10990000,
 'Exynos 1480, RAM 8GB, camera 50MP OIS, màn hình Super AMOLED 6.6" 120Hz, pin 5000mAh, IP67.',
 2, 'Samsung', 35),

('Xiaomi 14 256GB',
 'xiaomi-14-256gb',
 18990000,
 'Snapdragon 8 Gen 3, camera Leica 50MP, màn hình AMOLED 6.36" 120Hz, sạc nhanh 90W HyperCharge.',
 2, 'Xiaomi', 22),

('OPPO Find X7 Ultra 256GB',
 'oppo-find-x7-ultra-256gb',
 26990000,
 'Dimensity 9300, camera Hasselblad 50MP periscope zoom 6x, màn hình AMOLED 6.82" 120Hz.',
 2, 'OPPO', 12),

-- Máy tính bảng (category_id = 3)
('iPad Pro M4 11" WiFi 256GB',
 'ipad-pro-m4-11-wifi-256gb',
 27990000,
 'Chip Apple M4, màn hình Ultra Retina XDR OLED 11", mỏng nhất 5.3mm, hỗ trợ Apple Pencil Pro.',
 3, 'Apple', 10),

('iPad Air M2 11" WiFi 128GB',
 'ipad-air-m2-11-wifi-128gb',
 18990000,
 'Chip Apple M2, màn hình Liquid Retina 11", hỗ trợ Apple Pencil USB-C và Magic Keyboard.',
 3, 'Apple', 14),

('Samsung Galaxy Tab S9 FE 128GB',
 'samsung-galaxy-tab-s9-fe-128gb',
 10490000,
 'Exynos 1380, màn hình TFT 10.9" 90Hz, S Pen kèm theo, IP68, pin 8000mAh.',
 3, 'Samsung', 16),

-- Màn hình (category_id = 4)
('LG UltraGear 27GP850-B 27"',
 'lg-ultragear-27gp850-b-27',
 8990000,
 'IPS Nano 27", QHD 2560x1440, 165Hz, 1ms GtG, NVIDIA G-Sync Compatible, HDR400.',
 4, 'LG', 12),

('Samsung Odyssey G7 32" Curved',
 'samsung-odyssey-g7-32-curved',
 13490000,
 'VA Curved 1000R, QHD 2K, 240Hz, 1ms, G-Sync + FreeSync Premium Pro, HDR600.',
 4, 'Samsung', 8),

('Dell UltraSharp U2723DE 27"',
 'dell-ultrasharp-u2723de-27',
 14990000,
 'IPS Black 27", 4K UHD 3840x2160, USB-C 90W, KVM switch, màu sắc chính xác Delta E < 2.',
 4, 'Dell', 6),

('ASUS ProArt PA279CRV 27"',
 'asus-proart-pa279crv-27',
 16500000,
 'IPS 27", 4K UHD, 144Hz, USB-C 96W, Calman Verified, Delta E < 1, OLED-like HDR1300.',
 4, 'Asus', 5),

-- Bàn phím & Chuột (category_id = 5)
('Keychron Q1 Pro QMK Wireless',
 'keychron-q1-pro-qmk-wireless',
 3290000,
 'Layout 75%, switch Gateron G Pro Red, hotswap, gasket mount, kết nối Bluetooth 5.1 + USB-C, RGB.',
 5, 'Keychron', 20),

('Logitech MX Keys S',
 'logitech-mx-keys-s',
 2490000,
 'Bàn phím không dây low-profile, kết nối Logi Bolt + Bluetooth, backlit thông minh, sạc USB-C.',
 5, 'Logitech', 25),

('Logitech MX Master 3S',
 'logitech-mx-master-3s',
 2190000,
 'Chuột không dây cao cấp, MagSpeed scroll, DPI 200-8000, kết nối Logi Bolt + Bluetooth, sạc USB-C.',
 5, 'Logitech', 30),

('Razer DeathAdder V3 HyperSpeed',
 'razer-deathadder-v3-hyperspeed',
 1590000,
 'Chuột gaming không dây, sensor Focus X 26K DPI, 90 giờ pin, trọng lượng siêu nhẹ 63g.',
 5, 'Razer', 18),

-- Tai nghe (category_id = 6)
('Sony WH-1000XM5',
 'sony-wh-1000xm5',
 8490000,
 'Tai nghe chống ồn ANC hàng đầu, 30 giờ pin, Multipoint Bluetooth, Hi-Res Audio, gập gọn.',
 6, 'Sony', 15),

('Apple AirPods Pro 2nd Gen (USB-C)',
 'apple-airpods-pro-2nd-gen-usbc',
 6290000,
 'ANC thế hệ 2, Transparency mode, Adaptive Audio, H2 chip, chống nước IPX4, tích hợp Find My.',
 6, 'Apple', 20),

('Samsung Galaxy Buds3 Pro',
 'samsung-galaxy-buds3-pro',
 4990000,
 'ANC thông minh, thiết kế blade với phím vật lý, âm thanh Hi-Fi 24bit, kết nối Galaxy AI.',
 6, 'Samsung', 18),

('Jabra Evolve2 85',
 'jabra-evolve2-85',
 9990000,
 'Tai nghe doanh nghiệp, ANC chuyên sâu, 37 giờ pin, mic 6 lớp, Microsoft Teams certified.',
 6, 'Jabra', 7),

-- Phụ kiện (category_id = 7)
('Anker PowerCore 26800mAh PD 65W',
 'anker-powercore-26800mah-pd-65w',
 1290000,
 'Pin dự phòng 26800mAh, sạc PD 65W, 3 cổng output (2 USB-A + 1 USB-C), sạc được laptop.',
 7, 'Anker', 40),

('Anker 735 Charger GaNPrime 65W',
 'anker-735-charger-ganprime-65w',
 890000,
 'Củ sạc GaN 65W, 3 cổng (2 USB-C + 1 USB-A), gấp nhỏ gọn, sạc được laptop + điện thoại cùng lúc.',
 7, 'Anker', 50),

('Cáp USB-C to USB-C Anker 240W 2m',
 'cap-usbc-to-usbc-anker-240w-2m',
 290000,
 'Cáp USB-C 240W, truyền dữ liệu 40Gbps, hỗ trợ 8K video, bọc nylon bền chắc, dài 2m.',
 7, 'Anker', 80),

('Đế tản nhiệt Laptop Havit HV-F2056',
 'de-tan-nhiet-laptop-havit-hv-f2056',
 390000,
 'Đế tản nhiệt 3 quạt, tốc độ 1000-1200 RPM, LED xanh, tương thích laptop 14"-17", cổng USB hub.',
 7, 'Havit', 35);

-- ── Product Images ────────────────────────────────────────────
INSERT INTO product_images (product_id, image_url, alt_text, is_primary, sort_order) VALUES
(1,  '/uploads/products/macbook-air-m2.jpg',        'Apple MacBook Air M2 13"',           1, 1),
(2,  '/uploads/products/macbook-pro-m3-14.jpg',     'Apple MacBook Pro M3 14"',           1, 1),
(3,  '/uploads/products/dell-xps-15.jpg',           'Dell XPS 15 9530',                   1, 1),
(4,  '/uploads/products/asus-rog-g14.jpg',          'Asus ROG Zephyrus G14 2024',         1, 1),
(5,  '/uploads/products/thinkpad-x1-carbon.jpg',    'Lenovo ThinkPad X1 Carbon Gen 11',   1, 1),
(6,  '/uploads/products/hp-pavilion-15.jpg',        'HP Pavilion 15 2024',                1, 1),
(7,  '/uploads/products/iphone-15-pro-max.jpg',     'iPhone 15 Pro Max 256GB',            1, 1),
(8,  '/uploads/products/iphone-15.jpg',             'iPhone 15 128GB',                    1, 1),
(9,  '/uploads/products/s24-ultra.jpg',             'Samsung Galaxy S24 Ultra 256GB',     1, 1),
(10, '/uploads/products/galaxy-a55.jpg',            'Samsung Galaxy A55 5G 128GB',        1, 1),
(11, '/uploads/products/xiaomi-14.jpg',             'Xiaomi 14 256GB',                    1, 1),
(12, '/uploads/products/oppo-find-x7-ultra.jpg',    'OPPO Find X7 Ultra 256GB',           1, 1),
(13, '/uploads/products/ipad-pro-m4-11.jpg',        'iPad Pro M4 11" WiFi 256GB',         1, 1),
(14, '/uploads/products/ipad-air-m2.jpg',           'iPad Air M2 11" WiFi 128GB',         1, 1),
(15, '/uploads/products/galaxy-tab-s9-fe.jpg',      'Samsung Galaxy Tab S9 FE 128GB',     1, 1),
(16, '/uploads/products/lg-ultragear-27gp850.jpg',  'LG UltraGear 27GP850-B 27"',         1, 1),
(17, '/uploads/products/samsung-odyssey-g7.jpg',    'Samsung Odyssey G7 32" Curved',      1, 1),
(18, '/uploads/products/dell-u2723de.jpg',          'Dell UltraSharp U2723DE 27"',        1, 1),
(19, '/uploads/products/asus-proart-pa279.jpg',     'ASUS ProArt PA279CRV 27"',           1, 1),
(20, '/uploads/products/keychron-q1-pro.jpg',       'Keychron Q1 Pro QMK Wireless',       1, 1),
(21, '/uploads/products/logitech-mx-keys-s.jpg',    'Logitech MX Keys S',                 1, 1),
(22, '/uploads/products/logitech-mx-master-3s.jpg', 'Logitech MX Master 3S',              1, 1),
(23, '/uploads/products/razer-deathadder-v3.jpg',   'Razer DeathAdder V3 HyperSpeed',     1, 1),
(24, '/uploads/products/sony-wh1000xm5.jpg',        'Sony WH-1000XM5',                    1, 1),
(25, '/uploads/products/airpods-pro-2.jpg',         'Apple AirPods Pro 2nd Gen (USB-C)',  1, 1),
(26, '/uploads/products/galaxy-buds3-pro.jpg',      'Samsung Galaxy Buds3 Pro',           1, 1),
(27, '/uploads/products/jabra-evolve2-85.jpg',      'Jabra Evolve2 85',                   1, 1),
(28, '/uploads/products/anker-powercore-26800.jpg', 'Anker PowerCore 26800mAh PD 65W',    1, 1),
(29, '/uploads/products/anker-735-65w.jpg',         'Anker 735 Charger GaNPrime 65W',     1, 1),
(30, '/uploads/products/anker-cable-240w.jpg',      'Cáp USB-C to USB-C Anker 240W 2m',  1, 1),
(31, '/uploads/products/havit-f2056.jpg',           'Đế tản nhiệt Laptop Havit HV-F2056', 1, 1);

-- ── Product Variants ─────────────────────────────────────────
-- iPhone 15 Pro Max (id=7)
INSERT INTO product_variants (product_id, sku, color, size, price, stock) VALUES
(7, 'IP15PM-256-BLK', 'Đen Titan',         '256GB', 34990000, 8),
(7, 'IP15PM-256-WHT', 'Trắng Titan',        '256GB', 34990000, 7),
(7, 'IP15PM-512-BLK', 'Đen Titan',         '512GB', 39990000, 5),
(7, 'IP15PM-512-NAT', 'Titan tự nhiên',    '512GB', 39990000, 5),

-- iPhone 15 (id=8)
(8, 'IP15-128-BLK', 'Đen',  '128GB', 22990000, 15),
(8, 'IP15-128-PNK', 'Hồng', '128GB', 22990000, 15),

-- MacBook Air M2 (id=1)
(1, 'MBA-M2-256-MGD', 'Midnight', '8GB/256GB', 28990000, 8),
(1, 'MBA-M2-256-SLV', 'Silver',   '8GB/256GB', 28990000, 7),
(1, 'MBA-M2-512-MGD', 'Midnight', '8GB/512GB', 34990000, 4),

-- Galaxy S24 Ultra (id=9)
(9, 'S24U-256-BLK', 'Đen Phantom', '256GB', 32990000, 10),
(9, 'S24U-256-GRY', 'Xám Titan',   '256GB', 32990000,  8),

-- Sony WH-1000XM5 (id=24)
(24, 'WH1000XM5-BLK', 'Đen',   NULL, 8490000, 8),
(24, 'WH1000XM5-WHT', 'Trắng', NULL, 8490000, 7);

-- ── Users ────────────────────────────────────────────────────
-- Mật khẩu chung: Admin@123 (bcrypt rounds=10)
-- THAY hash thật bằng lệnh:
--   node -e "const b=require('bcrypt');b.hash('Admin@123',10).then(console.log)"
INSERT INTO users (name, email, password, role) VALUES
('Admin TechStore', 'admin@techstore.vn',
 '$2b$10$KIXQ3J1RGLjwQ9zK5mNpLuWkF3Y4vXhD2eA7nM8oP1sT6uV0wCbRa',
 'admin'),
('Nguyễn Văn An',  'an@gmail.com',
 '$2b$10$KIXQ3J1RGLjwQ9zK5mNpLuWkF3Y4vXhD2eA7nM8oP1sT6uV0wCbRa',
 'customer'),
('Trần Thị Bình',  'binh@gmail.com',
 '$2b$10$KIXQ3J1RGLjwQ9zK5mNpLuWkF3Y4vXhD2eA7nM8oP1sT6uV0wCbRa',
 'customer'),
('Lê Minh Châu',   'chau@gmail.com',
 '$2b$10$KIXQ3J1RGLjwQ9zK5mNpLuWkF3Y4vXhD2eA7nM8oP1sT6uV0wCbRa',
 'customer'),
('Phạm Đức Dũng',  'dung@gmail.com',
 '$2b$10$KIXQ3J1RGLjwQ9zK5mNpLuWkF3Y4vXhD2eA7nM8oP1sT6uV0wCbRa',
 'customer');

-- ── User Addresses ───────────────────────────────────────────
INSERT INTO user_addresses
    (user_id, full_name, phone, address, ward, district, city, is_default)
VALUES
-- Nguyễn Văn An (user 2)
(2, 'Nguyễn Văn An', '0901234567', '12 Lý Tự Trọng',     'Phường Bến Nghé', 'Quận 1',       'TP. Hồ Chí Minh', 1),
(2, 'Nguyễn Văn An', '0901234567', '56 Đinh Tiên Hoàng', 'Phường Đa Kao',   'Quận 1',       'TP. Hồ Chí Minh', 0),

-- Trần Thị Bình (user 3)
(3, 'Trần Thị Bình', '0912345678', '88 Nguyễn Huệ',      'Phường Bến Nghé', 'Quận 1',       'TP. Hồ Chí Minh', 1),
(3, 'Trần Thị Bình', '0912345678', '23 Hoàng Diệu',      'Phường 12',       'Quận 4',       'TP. Hồ Chí Minh', 0),

-- Lê Minh Châu (user 4)
(4, 'Lê Minh Châu',  '0923456789', '45 Trần Phú',        'Phường Mộ Lao',   'Quận Hà Đông', 'Hà Nội',          1),

-- Phạm Đức Dũng (user 5)
(5, 'Phạm Đức Dũng', '0934567890', '102 Nguyễn Văn Linh','Phường An Hải Bắc','Quận Sơn Trà','Đà Nẵng',         1);

-- ── Orders ───────────────────────────────────────────────────
-- FIX: order 5 total_price sửa thành 14450000 (8990+2490+2190+780)
INSERT INTO orders (user_id, total_price, status, shipping_name, shipping_phone, shipping_address, created_at) VALUES
-- user an
(2, 28990000,  'completed', 'Nguyễn Văn An', '0901234567', '12 Lý Tự Trọng, P. Bến Nghé, Q.1, TP.HCM',                   '2025-01-15 10:30:00'),
(2,  6290000,  'shipping',  'Nguyễn Văn An', '0901234567', '56 Đinh Tiên Hoàng, P. Đa Kao, Q.1, TP.HCM',                  '2025-03-10 14:00:00'),
-- user binh
(3, 10990000,  'completed', 'Trần Thị Bình', '0912345678', '88 Nguyễn Huệ, P. Bến Nghé, Q.1, TP.HCM',                    '2025-02-20 09:15:00'),
(3, 32990000,  'pending',   'Trần Thị Bình', '0912345678', '23 Hoàng Diệu, P.12, Q.4, TP.HCM',                             '2025-05-01 16:45:00'),
-- user chau — FIX: total 8990+2490+2190+780 = 14450
(4, 14450000,  'confirmed', 'Lê Minh Châu',  '0923456789', '45 Trần Phú, P. Mộ Lao, Q. Hà Đông, Hà Nội',                  '2025-04-05 11:20:00'),
-- user dung
(5,  8490000,  'completed', 'Phạm Đức Dũng', '0934567890', '102 Nguyễn Văn Linh, P. An Hải Bắc, Q. Sơn Trà, Đà Nẵng',    '2025-03-25 08:00:00'),
(5, 14990000,  'cancelled', 'Phạm Đức Dũng', '0934567890', '102 Nguyễn Văn Linh, P. An Hải Bắc, Q. Sơn Trà, Đà Nẵng',    '2025-04-12 13:30:00');

-- ── Order Items ──────────────────────────────────────────────
-- order 1: user an — MacBook Air M2
INSERT INTO order_items (order_id, product_id, variant_id, quantity, price) VALUES
(1, 1, 7, 1, 28990000);   -- variant: MBA-M2-256-MGD (variant_id=7)

-- order 2: user an — AirPods Pro 2
INSERT INTO order_items (order_id, product_id, variant_id, quantity, price) VALUES
(2, 25, NULL, 1, 6290000);

-- order 3: user binh — Galaxy A55
INSERT INTO order_items (order_id, product_id, variant_id, quantity, price) VALUES
(3, 10, NULL, 1, 10990000);

-- order 4: user binh — S24 Ultra
INSERT INTO order_items (order_id, product_id, variant_id, quantity, price) VALUES
(4, 9, 10, 1, 32990000);  -- variant: S24U-256-BLK (variant_id=10)

-- order 5: user chau — LG UltraGear + MX Keys S + MX Master 3S + 2x Đế tản nhiệt
-- FIX: product_id 31 = Đế tản nhiệt Havit HV-F2056 (bản gốc ghi 30 là sai)
INSERT INTO order_items (order_id, product_id, variant_id, quantity, price) VALUES
(5, 16, NULL, 1, 8990000),   -- LG UltraGear
(5, 21, NULL, 1, 2490000),   -- MX Keys S
(5, 22, NULL, 1, 2190000),   -- MX Master 3S
(5, 31, NULL, 2,  390000);   -- FIX: Đế tản nhiệt Havit (2 × 390k = 780k)

-- order 6: user dung — Sony WH-1000XM5
INSERT INTO order_items (order_id, product_id, variant_id, quantity, price) VALUES
(6, 24, 13, 1, 8490000);   -- variant: WH1000XM5-BLK (variant_id=13)

-- order 7: user dung — Dell UltraSharp (cancelled)
INSERT INTO order_items (order_id, product_id, variant_id, quantity, price) VALUES
(7, 18, NULL, 1, 14990000);

-- ── Carts ────────────────────────────────────────────────────
-- 4 users có giỏ hàng: An (2), Bình (3), Châu (4), Dũng (5)
INSERT INTO carts (user_id) VALUES
(2),  -- cart_id = 1
(3),  -- cart_id = 2
(4),  -- cart_id = 3
(5);  -- cart_id = 4

-- ── Cart Items ───────────────────────────────────────────────
-- Tổng 7 items theo quick check
INSERT INTO cart_items (cart_id, product_id, variant_id, quantity) VALUES
-- Cart của Nguyễn Văn An (cart 1): đang xem MacBook Pro M3 + Keychron Q1
(1, 2,  NULL, 1),   -- MacBook Pro M3 14"
(1, 20, NULL, 1),   -- Keychron Q1 Pro
-- Cart của Trần Thị Bình (cart 2): Xiaomi 14 + Galaxy Buds3 Pro
(2, 11, NULL, 1),   -- Xiaomi 14
(2, 26, NULL, 1),   -- Galaxy Buds3 Pro
-- Cart của Lê Minh Châu (cart 3): iPad Pro M4 + Anker PowerCore
(3, 13, NULL, 1),   -- iPad Pro M4 11"
(3, 28, NULL, 2),   -- Anker PowerCore 26800mAh (qty=2)
-- Cart của Phạm Đức Dũng (cart 4): ASUS ProArt màn hình
(4, 19, NULL, 1);   -- ASUS ProArt PA279CRV

-- ── Reviews ──────────────────────────────────────────────────
-- Chỉ user đã completed order với sản phẩm đó mới review được:
--   user 2 (An)   completed: product 1 (MacBook Air M2)
--   user 3 (Bình) completed: product 10 (Galaxy A55)
--   user 5 (Dũng) completed: product 24 (Sony WH-1000XM5)

INSERT INTO reviews (product_id, user_id, rating, comment, created_at) VALUES
-- An đánh giá MacBook Air M2
(1, 2, 5,
 'Máy nhẹ, pin trâu, hiệu năng xuất sắc. Dùng cả ngày làm việc không cần sạc. Rất hài lòng!',
 '2025-01-20 08:30:00'),

-- Bình đánh giá Galaxy A55
(10, 3, 4,
 'Màn hình đẹp, camera chụp ban ngày rất tốt. Pin ổn, sạc nhanh. Thiếu sạc nhanh hơn thì hoàn hảo.',
 '2025-02-25 15:00:00'),

-- Dũng đánh giá Sony WH-1000XM5
(24, 5, 5,
 'Chống ồn đỉnh cao, âm thanh chi tiết và ấm. Đeo cả ngày không đau tai. Xứng đáng từng đồng bỏ ra.',
 '2025-03-30 10:15:00');

-- SELECT COUNT(*) FROM users;
-- SELECT COUNT(*) FROM categories;
-- SELECT COUNT(*) FROM products;
-- SELECT COUNT(*) FROM product_images;
-- SELECT COUNT(*) FROM product_variants;
-- SELECT COUNT(*) FROM carts;
-- SELECT COUNT(*) FROM cart_items;
-- SELECT COUNT(*) FROM orders;
-- SELECT COUNT(*) FROM order_items;
-- SELECT COUNT(*) FROM reviews;
-- SELECT COUNT(*) FROM user_addresses;
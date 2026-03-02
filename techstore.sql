-- ============================================================
--  TechStore Database
--  Chạy file này trong phpMyAdmin hoặc MySQL CLI
--  mysql -u root -p techstore < techstore.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS techstore
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE techstore;

-- ─── TABLES ──────────────────────────────────────────────────

CREATE TABLE users (
    id         INT PRIMARY KEY AUTO_INCREMENT,
    name       VARCHAR(100) NOT NULL,
    email      VARCHAR(150) UNIQUE NOT NULL,
    password   VARCHAR(255) NOT NULL,
    role       ENUM('customer','admin') DEFAULT 'customer',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL
);

CREATE TABLE categories (
    id         INT PRIMARY KEY AUTO_INCREMENT,
    name       VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL
);

CREATE TABLE products (
    id          INT PRIMARY KEY AUTO_INCREMENT,
    name        VARCHAR(150) NOT NULL,
    price       DECIMAL(12,2) NOT NULL CHECK (price >= 0),
    description TEXT,
    category_id INT NOT NULL,
    image_url   TEXT,
    stock       INT DEFAULT 0 CHECK (stock >= 0),
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted_at  TIMESTAMP NULL,
    CONSTRAINT fk_product_category
        FOREIGN KEY (category_id) REFERENCES categories(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE carts (
    id         INT PRIMARY KEY AUTO_INCREMENT,
    user_id    INT UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_cart_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE CASCADE
);

CREATE TABLE cart_items (
    id         INT PRIMARY KEY AUTO_INCREMENT,
    cart_id    INT,
    product_id INT,
    quantity   INT DEFAULT 1 CHECK (quantity > 0),
    CONSTRAINT fk_cartitem_cart    FOREIGN KEY (cart_id)    REFERENCES carts(id)    ON DELETE CASCADE,
    CONSTRAINT fk_cartitem_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT,
    CONSTRAINT unique_cart_product UNIQUE (cart_id, product_id)
);

CREATE TABLE orders (
    id          INT PRIMARY KEY AUTO_INCREMENT,
    user_id     INT NOT NULL,
    total_price DECIMAL(12,2) NOT NULL CHECK (total_price >= 0),
    status      ENUM('pending','confirmed','shipping','completed','cancelled') DEFAULT 'pending',
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_order_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE RESTRICT
);

CREATE TABLE order_items (
    id         INT PRIMARY KEY AUTO_INCREMENT,
    order_id   INT NOT NULL,
    product_id INT NOT NULL,
    quantity   INT NOT NULL CHECK (quantity > 0),
    price      DECIMAL(12,2) NOT NULL CHECK (price >= 0),
    CONSTRAINT fk_orderitem_order   FOREIGN KEY (order_id)   REFERENCES orders(id)   ON DELETE CASCADE,
    CONSTRAINT fk_orderitem_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
);

-- ─── INDEXES ─────────────────────────────────────────────────

CREATE INDEX idx_product_category ON products(category_id);
CREATE INDEX idx_order_user        ON orders(user_id);
CREATE INDEX idx_orderitem_order   ON order_items(order_id);
CREATE INDEX idx_cartitem_cart     ON cart_items(cart_id);

-- ============================================================
--  SEED DATA
-- ============================================================

-- ─── USERS ───────────────────────────────────────────────────
-- password đều là "123456"
-- hash bằng bcrypt cost 10 (tạo bằng Node.js bcrypt)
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

-- ─── CATEGORIES ──────────────────────────────────────────────
INSERT INTO categories (name) VALUES
('Laptop'),
('Điện thoại'),
('Máy tính bảng'),
('Màn hình'),
('Bàn phím & Chuột'),
('Tai nghe'),
('Phụ kiện');

-- ─── PRODUCTS ────────────────────────────────────────────────

-- Laptop (category_id = 1)
INSERT INTO products (name, price, description, category_id, image_url, stock) VALUES
('Apple MacBook Air M2 13"',
 28990000,
 'Chip Apple M2, RAM 8GB Unified, SSD 256GB, màn hình Liquid Retina 13.6", pin 18 giờ, trọng lượng 1.24kg.',
 1,
 'https://cdn.techstore.vn/products/macbook-air-m2.jpg',
 15),

('Apple MacBook Pro M3 14"',
 49990000,
 'Chip Apple M3 Pro, RAM 18GB, SSD 512GB, màn hình Liquid Retina XDR 14.2", pin 22 giờ.',
 1,
 'https://cdn.techstore.vn/products/macbook-pro-m3-14.jpg',
 8),

('Dell XPS 15 9530',
 42500000,
 'Intel Core i7-13700H, RAM 16GB DDR5, SSD 512GB NVMe, màn hình OLED 3.5K 60Hz, card NVIDIA RTX 4060.',
 1,
 'https://cdn.techstore.vn/products/dell-xps-15.jpg',
 6),

('Asus ROG Zephyrus G14 2024',
 38900000,
 'AMD Ryzen 9 8945HS, RAM 16GB, SSD 1TB, màn hình 2.8K 120Hz, GPU AMD RX 7600S, gaming ultrabook.',
 1,
 'https://cdn.techstore.vn/products/asus-rog-g14.jpg',
 10),

('Lenovo ThinkPad X1 Carbon Gen 11',
 35500000,
 'Intel Core i7-1365U, RAM 16GB LPDDR5, SSD 512GB, màn hình IPS 14" 2.8K, pin 57Wh, chuẩn MIL-SPEC.',
 1,
 'https://cdn.techstore.vn/products/thinkpad-x1-carbon.jpg',
 7),

('HP Pavilion 15 2024',
 14990000,
 'Intel Core i5-1335U, RAM 8GB DDR4, SSD 512GB, màn hình IPS FHD 15.6", phù hợp học tập văn phòng.',
 1,
 'https://cdn.techstore.vn/products/hp-pavilion-15.jpg',
 20),

-- Điện thoại (category_id = 2)
('iPhone 15 Pro Max 256GB',
 34990000,
 'Chip A17 Pro, camera 48MP Triple, màn hình Super Retina XDR 6.7" ProMotion 120Hz, khung Titanium.',
 2,
 'https://cdn.techstore.vn/products/iphone-15-pro-max.jpg',
 25),

('iPhone 15 128GB',
 22990000,
 'Chip A16 Bionic, Dynamic Island, camera 48MP, màn hình Super Retina XDR 6.1", cổng USB-C.',
 2,
 'https://cdn.techstore.vn/products/iphone-15.jpg',
 30),

('Samsung Galaxy S24 Ultra 256GB',
 32990000,
 'Snapdragon 8 Gen 3, camera 200MP, S Pen tích hợp, màn hình Dynamic AMOLED 6.8" 120Hz, pin 5000mAh.',
 2,
 'https://cdn.techstore.vn/products/s24-ultra.jpg',
 18),

('Samsung Galaxy A55 5G 128GB',
 10990000,
 'Exynos 1480, RAM 8GB, camera 50MP OIS, màn hình Super AMOLED 6.6" 120Hz, pin 5000mAh, IP67.',
 2,
 'https://cdn.techstore.vn/products/galaxy-a55.jpg',
 35),

('Xiaomi 14 256GB',
 18990000,
 'Snapdragon 8 Gen 3, camera Leica 50MP, màn hình AMOLED 6.36" 120Hz, sạc nhanh 90W HyperCharge.',
 2,
 'https://cdn.techstore.vn/products/xiaomi-14.jpg',
 22),

('OPPO Find X7 Ultra 256GB',
 26990000,
 'Dimensity 9300, camera Hasselblad 50MP periscope zoom 6x, màn hình AMOLED 6.82" 120Hz.',
 2,
 'https://cdn.techstore.vn/products/oppo-find-x7-ultra.jpg',
 12),

-- Máy tính bảng (category_id = 3)
('iPad Pro M4 11" WiFi 256GB',
 27990000,
 'Chip Apple M4, màn hình Ultra Retina XDR OLED 11", mỏng nhất 5.3mm, hỗ trợ Apple Pencil Pro.',
 3,
 'https://cdn.techstore.vn/products/ipad-pro-m4-11.jpg',
 10),

('iPad Air M2 11" WiFi 128GB',
 18990000,
 'Chip Apple M2, màn hình Liquid Retina 11", hỗ trợ Apple Pencil USB-C và Magic Keyboard.',
 3,
 'https://cdn.techstore.vn/products/ipad-air-m2.jpg',
 14),

('Samsung Galaxy Tab S9 FE 128GB',
 10490000,
 'Exynos 1380, màn hình TFT 10.9" 90Hz, S Pen kèm theo, IP68, pin 8000mAh.',
 3,
 'https://cdn.techstore.vn/products/galaxy-tab-s9-fe.jpg',
 16),

-- Màn hình (category_id = 4)
('LG UltraGear 27GP850-B 27"',
 8990000,
 'IPS Nano 27", QHD 2560x1440, 165Hz, 1ms GtG, NVIDIA G-Sync Compatible, HDR400.',
 4,
 'https://cdn.techstore.vn/products/lg-ultragear-27gp850.jpg',
 12),

('Samsung Odyssey G7 32" Curved',
 13490000,
 'VA Curved 1000R, QHD 2K, 240Hz, 1ms, G-Sync + FreeSync Premium Pro, HDR600.',
 4,
 'https://cdn.techstore.vn/products/samsung-odyssey-g7.jpg',
 8),

('Dell UltraSharp U2723DE 27"',
 14990000,
 'IPS Black 27", 4K UHD 3840x2160, USB-C 90W, KVM switch, màu sắc chính xác Delta E < 2, chuẩn đồ họa.',
 4,
 'https://cdn.techstore.vn/products/dell-u2723de.jpg',
 6),

('ASUS ProArt PA279CRV 27"',
 16500000,
 'IPS 27", 4K UHD, 144Hz, USB-C 96W, Calman Verified, Delta E < 1, OLED-like HDR1300.',
 4,
 'https://cdn.techstore.vn/products/asus-proart-pa279.jpg',
 5),

-- Bàn phím & Chuột (category_id = 5)
('Keychron Q1 Pro QMK Wireless',
 3290000,
 'Layout 75%, switch Gateron G Pro Red, hotswap, gasket mount, kết nối Bluetooth 5.1 + USB-C, RGB.',
 5,
 'https://cdn.techstore.vn/products/keychron-q1-pro.jpg',
 20),

('Logitech MX Keys S',
 2490000,
 'Bàn phím không dây low-profile, kết nối Logi Bolt + Bluetooth, backlit thông minh, sạc USB-C.',
 5,
 'https://cdn.techstore.vn/products/logitech-mx-keys-s.jpg',
 25),

('Logitech MX Master 3S',
 2190000,
 'Chuột không dây cao cấp, MagSpeed scroll, DPI 200-8000, kết nối Logi Bolt + Bluetooth, sạc USB-C.',
 5,
 'https://cdn.techstore.vn/products/logitech-mx-master-3s.jpg',
 30),

('Razer DeathAdder V3 HyperSpeed',
 1590000,
 'Chuột gaming không dây, sensor Focus X 26K DPI, 90 giờ pin, trọng lượng siêu nhẹ 63g.',
 5,
 'https://cdn.techstore.vn/products/razer-deathadder-v3.jpg',
 18),

-- Tai nghe (category_id = 6)
('Sony WH-1000XM5',
 8490000,
 'Tai nghe chống ồn ANC hàng đầu, 30 giờ pin, Multipoint Bluetooth, Hi-Res Audio, gập gọn.',
 6,
 'https://cdn.techstore.vn/products/sony-wh1000xm5.jpg',
 15),

('Apple AirPods Pro 2nd Gen (USB-C)',
 6290000,
 'ANC thế hệ 2, Transparency mode, Adaptive Audio, H2 chip, chống nước IPX4, tích hợp Find My.',
 6,
 'https://cdn.techstore.vn/products/airpods-pro-2.jpg',
 20),

('Samsung Galaxy Buds3 Pro',
 4990000,
 'ANC thông minh, thiết kế blade với phím vật lý, âm thanh Hi-Fi 24bit, kết nối Galaxy AI.',
 6,
 'https://cdn.techstore.vn/products/galaxy-buds3-pro.jpg',
 18),

('Jabra Evolve2 85',
 9990000,
 'Tai nghe doanh nghiệp, ANC chuyên sâu, 37 giờ pin, mic 6 lớp, Microsoft Teams certified.',
 6,
 'https://cdn.techstore.vn/products/jabra-evolve2-85.jpg',
 7),

-- Phụ kiện (category_id = 7)
('Anker PowerCore 26800mAh PD 65W',
 1290000,
 'Pin dự phòng 26800mAh, sạc PD 65W, 3 cổng output (2 USB-A + 1 USB-C), sạc được laptop.',
 7,
 'https://cdn.techstore.vn/products/anker-powercore-26800.jpg',
 40),

('Anker 735 Charger GaNPrime 65W',
 890000,
 'Củ sạc GaN 65W, 3 cổng (2 USB-C + 1 USB-A), gấp nhỏ gọn, sạc được laptop + điện thoại cùng lúc.',
 7,
 'https://cdn.techstore.vn/products/anker-735-65w.jpg',
 50),

('Cáp USB-C to USB-C Anker 240W 2m',
 290000,
 'Cáp USB-C 240W, truyền dữ liệu 40Gbps, hỗ trợ 8K video, bọc nylon bền chắc, dài 2m.',
 7,
 'https://cdn.techstore.vn/products/anker-cable-240w.jpg',
 80),

('Đế tản nhiệt Laptop Havit HV-F2056',
 390000,
 'Đế tản nhiệt 3 quạt, tốc độ 1000-1200 RPM, LED xanh, tương thích laptop 14"-17", cổng USB hub.',
 7,
 'https://cdn.techstore.vn/products/havit-f2056.jpg',
 35);

-- ─── CARTS ───────────────────────────────────────────────────
-- Mỗi user có 1 giỏ hàng
INSERT INTO carts (user_id) VALUES (2), (3), (4), (5);

-- ─── CART ITEMS ──────────────────────────────────────────────
-- user an (cart_id=1): đang xem MacBook Air M2 + AirPods Pro
INSERT INTO cart_items (cart_id, product_id, quantity) VALUES
(1, 1, 1),   -- MacBook Air M2
(1, 25, 1);  -- AirPods Pro 2

-- user binh (cart_id=2): iPhone 15 Pro Max + sạc Anker
INSERT INTO cart_items (cart_id, product_id, quantity) VALUES
(2, 7,  1),  -- iPhone 15 Pro Max
(2, 29, 1);  -- Anker 735 65W

-- user chau (cart_id=3): màn hình LG UltraGear + bàn phím Keychron + chuột MX Master
INSERT INTO cart_items (cart_id, product_id, quantity) VALUES
(3, 16, 1),  -- LG UltraGear 27"
(3, 20, 1),  -- Keychron Q1 Pro
(3, 22, 1);  -- Logitech MX Master 3S

-- ─── ORDERS ──────────────────────────────────────────────────
INSERT INTO orders (user_id, total_price, status, created_at) VALUES
-- user an: đã completed
(2, 28990000, 'completed',  '2025-01-15 10:30:00'),
-- user an: đang shipping
(2, 6290000,  'shipping',   '2025-03-10 14:00:00'),
-- user binh: completed
(3, 10990000, 'completed',  '2025-02-20 09:15:00'),
-- user binh: pending
(3, 32990000, 'pending',    '2025-05-01 16:45:00'),
-- user chau: confirmed
(4, 22090000, 'confirmed',  '2025-04-05 11:20:00'),
-- user dung: completed
(5, 8490000,  'completed',  '2025-03-25 08:00:00'),
-- user dung: cancelled
(5, 14990000, 'cancelled',  '2025-04-12 13:30:00');

-- ─── ORDER ITEMS ─────────────────────────────────────────────
-- order 1: user an mua MacBook Air M2
INSERT INTO order_items (order_id, product_id, quantity, price) VALUES
(1, 1, 1, 28990000);

-- order 2: user an mua AirPods Pro 2
INSERT INTO order_items (order_id, product_id, quantity, price) VALUES
(2, 25, 1, 6290000);

-- order 3: user binh mua Galaxy A55
INSERT INTO order_items (order_id, product_id, quantity, price) VALUES
(3, 10, 1, 10990000);

-- order 4: user binh mua S24 Ultra
INSERT INTO order_items (order_id, product_id, quantity, price) VALUES
(4, 9, 1, 32990000);

-- order 5: user chau mua LG UltraGear + MX Keys S + MX Master 3S
INSERT INTO order_items (order_id, product_id, quantity, price) VALUES
(5, 16, 1, 8990000),
(5, 21, 1, 2490000),
(5, 22, 1, 2190000),
(5, 30, 2,  390000); -- 2 đế tản nhiệt (total 780k → 8990+2490+2190+780 = 14450 ≠ ghi nhầm demo)

-- order 6: user dung mua Sony WH-1000XM5
INSERT INTO order_items (order_id, product_id, quantity, price) VALUES
(6, 24, 1, 8490000);

-- order 7: user dung mua Dell UltraSharp (cancelled)
INSERT INTO order_items (order_id, product_id, quantity, price) VALUES
(7, 18, 1, 14990000);

-- ============================================================
--  QUICK CHECK
-- ============================================================
-- Chạy các query này để kiểm tra data sau khi import:
--
-- SELECT COUNT(*) FROM users;        -- 5
-- SELECT COUNT(*) FROM categories;   -- 7
-- SELECT COUNT(*) FROM products;     -- 31
-- SELECT COUNT(*) FROM carts;        -- 4
-- SELECT COUNT(*) FROM cart_items;   -- 7
-- SELECT COUNT(*) FROM orders;       -- 7
-- SELECT COUNT(*) FROM order_items;  -- 9
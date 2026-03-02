const express = require("express");
const router  = express.Router();
const db      = require("../config/database");
const { verifyToken, requireAdmin } = require("../middleware/auth.middleware");
const { upload, getPublicPath, handleUploadError } = require("../middleware/upload.middleware");

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Tạo slug từ tên + timestamp để tránh trùng */
function toSlug(str) {
  return str
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-") + "-" + Date.now();
}

/** Kiểm tra sản phẩm tồn tại và chưa bị xoá */
async function findProduct(id) {
  const [rows] = await db.query(
    "SELECT * FROM products WHERE id = ? AND deleted_at IS NULL", [id]
  );
  return rows[0] || null;
}

// ─── Swagger tags ─────────────────────────────────────────────────────────────
/**
 * @swagger
 * tags:
 *   name: Products
 *   description: Quản lý sản phẩm, hình ảnh, biến thể và đánh giá
 */

// ═══════════════════════════════════════════════════════════
//  PRODUCT CRUD
// ═══════════════════════════════════════════════════════════

/**
 * @swagger
 * /products:
 *   get:
 *     tags: [Products]
 *     summary: Lấy danh sách sản phẩm (có lọc & sắp xếp)
 *     parameters:
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *         description: Lọc theo category_id hoặc slug
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *         description: Tìm theo tên sản phẩm
 *       - in: query
 *         name: brand
 *         schema: { type: string }
 *       - in: query
 *         name: min_price
 *         schema: { type: number }
 *       - in: query
 *         name: max_price
 *         schema: { type: number }
 *       - in: query
 *         name: sort
 *         schema: { type: string, enum: [price_asc, price_desc, newest, popular] }
 *       - in: query
 *         name: page
 *         schema: { type: integer, example: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, example: 12 }
 *     responses:
 *       200:
 *         description: Danh sách sản phẩm có phân trang
 */
router.get("/", async (req, res) => {
  try {
    const { category, search, brand, min_price, max_price, sort, page = 1, limit = 12 } = req.query;
    const offset = (Math.max(1, +page) - 1) * Math.max(1, +limit);

    const where  = ["p.deleted_at IS NULL"];
    const params = [];

    if (category)  { where.push("(p.category_id = ? OR c.slug = ?)"); params.push(category, category); }
    if (search)    { where.push("p.name LIKE ?");                      params.push(`%${search}%`); }
    if (brand)     { where.push("p.brand = ?");                        params.push(brand); }
    if (min_price) { where.push("p.price >= ?");                       params.push(+min_price); }
    if (max_price) { where.push("p.price <= ?");                       params.push(+max_price); }

    const sortMap = {
      price_asc:  "p.price ASC",
      price_desc: "p.price DESC",
      newest:     "p.created_at DESC",
      popular:    "review_count DESC",
    };
    const orderBy  = sortMap[sort] || "p.created_at DESC";
    const whereStr = where.join(" AND ");

    const [products] = await db.query(
      `SELECT p.id, p.name, p.slug, p.price, p.brand, p.stock,
              c.id AS category_id, c.name AS category_name,
              (SELECT image_url FROM product_images
               WHERE product_id = p.id AND is_primary = 1 AND deleted_at IS NULL LIMIT 1) AS primary_image,
              (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id AND r.deleted_at IS NULL) AS review_count,
              (SELECT ROUND(AVG(r.rating),1) FROM reviews r WHERE r.product_id = p.id AND r.deleted_at IS NULL) AS avg_rating
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE ${whereStr}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...params, +limit, offset]
    );

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM products p JOIN categories c ON c.id = p.category_id WHERE ${whereStr}`,
      params
    );

    res.json({
      success: true,
      data: {
        products,
        pagination: { total, page: +page, limit: +limit, total_pages: Math.ceil(total / +limit) },
      },
    });
  } catch (err) {
    console.error("[GET /products]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /products:
 *   post:
 *     tags: [Products]
 *     summary: Tạo sản phẩm mới (admin)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, price, category_id]
 *             properties:
 *               name:        { type: string,  example: MacBook Air M3 }
 *               description: { type: string }
 *               price:       { type: number,  example: 32990000 }
 *               brand:       { type: string,  example: Apple }
 *               category_id: { type: integer, example: 1 }
 *               stock:       { type: integer, example: 10 }
 *     responses:
 *       201: { description: Tạo thành công }
 *       400: { description: Thiếu trường bắt buộc }
 *       401: { description: Chưa đăng nhập }
 *       403: { description: Không có quyền admin }
 */
router.post("/", verifyToken, requireAdmin, async (req, res) => {
  const { name, description, price, brand, category_id, stock = 0 } = req.body;

  if (!name || price == null || !category_id)
    return res.status(400).json({ success: false, error: { code: "MISSING_FIELDS", message: "Thiếu name, price hoặc category_id" } });

  if (+price < 0)
    return res.status(400).json({ success: false, error: { code: "INVALID_PRICE", message: "Giá không được âm" } });

  try {
    const [cats] = await db.query("SELECT id FROM categories WHERE id = ? AND deleted_at IS NULL", [category_id]);
    if (!cats.length)
      return res.status(404).json({ success: false, error: { code: "CATEGORY_NOT_FOUND", message: "Danh mục không tồn tại" } });

    const slug = toSlug(name);

    const [result] = await db.query(
      "INSERT INTO products (name, slug, description, price, brand, category_id, stock) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [name.trim(), slug, description || null, +price, brand || null, +category_id, +stock]
    );

    res.status(201).json({
      success: true,
      message: "Tạo sản phẩm thành công",
      data: { id: result.insertId, name, slug, price: +price, stock: +stock },
    });
  } catch (err) {
    console.error("[POST /products]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /products/{id}:
 *   get:
 *     tags: [Products]
 *     summary: Lấy chi tiết sản phẩm kèm ảnh, variants, rating
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Chi tiết sản phẩm }
 *       404: { description: Không tìm thấy }
 */
router.get("/:id", async (req, res) => {
  try {
    const product = await findProduct(req.params.id);
    if (!product)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Sản phẩm không tồn tại" } });

    const [[category]] = await db.query("SELECT id, name, slug FROM categories WHERE id = ?", [product.category_id]);

    const [images] = await db.query(
      "SELECT id, image_url, alt_text, is_primary, sort_order FROM product_images WHERE product_id = ? AND deleted_at IS NULL ORDER BY is_primary DESC, sort_order ASC",
      [product.id]
    );

    const [variants] = await db.query(
      "SELECT id, sku, color, size, price, stock FROM product_variants WHERE product_id = ? AND deleted_at IS NULL",
      [product.id]
    );

    const [[stats]] = await db.query(
      "SELECT COUNT(*) AS review_count, ROUND(AVG(rating),1) AS avg_rating FROM reviews WHERE product_id = ? AND deleted_at IS NULL",
      [product.id]
    );

    res.json({ success: true, data: { ...product, category, images, variants, ...stats } });
  } catch (err) {
    console.error("[GET /products/:id]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /products/{id}:
 *   put:
 *     tags: [Products]
 *     summary: Cập nhật sản phẩm (admin)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:        { type: string }
 *               description: { type: string }
 *               price:       { type: number }
 *               brand:       { type: string }
 *               category_id: { type: integer }
 *               stock:       { type: integer }
 *     responses:
 *       200: { description: Cập nhật thành công }
 *       400: { description: Không có trường nào để cập nhật }
 *       401: { description: Chưa đăng nhập }
 *       403: { description: Không có quyền admin }
 *       404: { description: Không tìm thấy }
 */
router.put("/:id", verifyToken, requireAdmin, async (req, res) => {
  try {
    const product = await findProduct(req.params.id);
    if (!product)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Sản phẩm không tồn tại" } });

    const allowed = ["name", "description", "price", "brand", "category_id", "stock"];
    const fields  = [];
    const values  = [];

    for (const key of allowed) {
      if (req.body[key] !== undefined) { fields.push(`${key} = ?`); values.push(req.body[key]); }
    }

    if (!fields.length)
      return res.status(400).json({ success: false, error: { code: "NO_FIELDS", message: "Không có trường nào để cập nhật" } });

    if (req.body.name) { fields.push("slug = ?"); values.push(toSlug(req.body.name)); }

    values.push(product.id);
    await db.query(`UPDATE products SET ${fields.join(", ")} WHERE id = ?`, values);

    const [[updated]] = await db.query("SELECT * FROM products WHERE id = ?", [product.id]);

    res.json({ success: true, message: "Cập nhật thành công", data: updated });
  } catch (err) {
    console.error("[PUT /products/:id]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /products/{id}:
 *   delete:
 *     tags: [Products]
 *     summary: Xoá mềm sản phẩm (admin)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Xoá mềm thành công }
 *       401: { description: Chưa đăng nhập }
 *       403: { description: Không có quyền admin }
 *       404: { description: Không tìm thấy }
 */
router.delete("/:id", verifyToken, requireAdmin, async (req, res) => {
  try {
    const product = await findProduct(req.params.id);
    if (!product)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Sản phẩm không tồn tại" } });

    await db.query("UPDATE products SET deleted_at = NOW() WHERE id = ?", [product.id]);

    res.json({ success: true, message: "Đã xoá sản phẩm (có thể khôi phục)" });
  } catch (err) {
    console.error("[DELETE /products/:id]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /products/{id}/restore:
 *   patch:
 *     tags: [Products]
 *     summary: Khôi phục sản phẩm đã xoá mềm (admin)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Khôi phục thành công }
 *       400: { description: Sản phẩm chưa bị xoá }
 *       401: { description: Chưa đăng nhập }
 *       403: { description: Không có quyền admin }
 *       404: { description: Không tìm thấy }
 */
router.patch("/:id/restore", verifyToken, requireAdmin, async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM products WHERE id = ?", [req.params.id]);
    if (!rows.length)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Sản phẩm không tồn tại" } });

    if (!rows[0].deleted_at)
      return res.status(400).json({ success: false, error: { code: "NOT_DELETED", message: "Sản phẩm chưa bị xoá" } });

    await db.query("UPDATE products SET deleted_at = NULL WHERE id = ?", [req.params.id]);

    res.json({ success: true, message: "Khôi phục sản phẩm thành công" });
  } catch (err) {
    console.error("[PATCH /products/:id/restore]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /products/{id}/force:
 *   delete:
 *     tags: [Products]
 *     summary: Xoá cứng sản phẩm vĩnh viễn (admin)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Xoá vĩnh viễn thành công }
 *       401: { description: Chưa đăng nhập }
 *       403: { description: Không có quyền admin }
 *       404: { description: Không tìm thấy }
 */
router.delete("/:id/force", verifyToken, requireAdmin, async (req, res) => {
  try {
    const [rows] = await db.query("SELECT id FROM products WHERE id = ?", [req.params.id]);
    if (!rows.length)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Sản phẩm không tồn tại" } });

    // FK CASCADE tự xoá product_images, product_variants
    await db.query("DELETE FROM products WHERE id = ?", [req.params.id]);

    res.json({ success: true, message: "Đã xoá vĩnh viễn sản phẩm" });
  } catch (err) {
    console.error("[DELETE /products/:id/force]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

// ═══════════════════════════════════════════════════════════
//  IMAGES
// ═══════════════════════════════════════════════════════════

/**
 * @swagger
 * /products/{id}/images:
 *   get:
 *     tags: [Products]
 *     summary: Lấy danh sách hình ảnh của sản phẩm
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Danh sách hình ảnh }
 *       404: { description: Không tìm thấy sản phẩm }
 */
router.get("/:id/images", async (req, res) => {
  try {
    const product = await findProduct(req.params.id);
    if (!product)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Sản phẩm không tồn tại" } });

    const [images] = await db.query(
      "SELECT id, image_url, alt_text, is_primary, sort_order, created_at FROM product_images WHERE product_id = ? AND deleted_at IS NULL ORDER BY is_primary DESC, sort_order ASC",
      [product.id]
    );

    res.json({ success: true, data: images });
  } catch (err) {
    console.error("[GET /products/:id/images]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /products/{id}/images:
 *   post:
 *     tags: [Products]
 *     summary: Upload hình ảnh cho sản phẩm (admin) — multipart/form-data
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [image]
 *             properties:
 *               image:      { type: string, format: binary }
 *               alt_text:   { type: string }
 *               is_primary: { type: boolean }
 *     responses:
 *       201: { description: Upload thành công }
 *       400: { description: Không có file hoặc file không hợp lệ }
 *       401: { description: Chưa đăng nhập }
 *       403: { description: Không có quyền admin }
 *       404: { description: Không tìm thấy sản phẩm }
 */
router.post(
  "/:id/images",
  verifyToken, requireAdmin,
  upload.single("image"),
  handleUploadError,
  async (req, res) => {
    try {
      if (!req.file)
        return res.status(400).json({ success: false, error: { code: "NO_FILE", message: "Chưa chọn file ảnh" } });

      const product = await findProduct(req.params.id);
      if (!product)
        return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Sản phẩm không tồn tại" } });

      const imageUrl  = getPublicPath(req.file.filename);
      const altText   = req.body.alt_text  || product.name;
      const isPrimary = req.body.is_primary === "true" ? 1 : 0;

      // Nếu set primary thì reset ảnh cũ
      if (isPrimary) {
        await db.query("UPDATE product_images SET is_primary = 0 WHERE product_id = ? AND deleted_at IS NULL", [product.id]);
      }

      const [[{ maxOrder }]] = await db.query(
        "SELECT COALESCE(MAX(sort_order),0) AS maxOrder FROM product_images WHERE product_id = ?",
        [product.id]
      );

      const [result] = await db.query(
        "INSERT INTO product_images (product_id, image_url, alt_text, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)",
        [product.id, imageUrl, altText, isPrimary, maxOrder + 1]
      );

      res.status(201).json({
        success: true,
        message: "Upload ảnh thành công",
        data: { id: result.insertId, image_url: imageUrl, alt_text: altText, is_primary: !!isPrimary },
      });
    } catch (err) {
      console.error("[POST /products/:id/images]", err);
      res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
    }
  }
);

/**
 * @swagger
 * /products/{id}/images/{imageId}:
 *   delete:
 *     tags: [Products]
 *     summary: Xoá hình ảnh của sản phẩm (admin)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *       - in: path
 *         name: imageId
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Xoá ảnh thành công }
 *       401: { description: Chưa đăng nhập }
 *       403: { description: Không có quyền admin }
 *       404: { description: Không tìm thấy ảnh hoặc sản phẩm }
 */
router.delete("/:id/images/:imageId", verifyToken, requireAdmin, async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM product_images WHERE id = ? AND product_id = ? AND deleted_at IS NULL",
      [req.params.imageId, req.params.id]
    );

    if (!rows.length)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Ảnh không tồn tại" } });

    await db.query("UPDATE product_images SET deleted_at = NOW() WHERE id = ?", [req.params.imageId]);

    // Nếu xoá ảnh primary → tự set ảnh kế tiếp làm primary
    if (rows[0].is_primary) {
      await db.query(
        "UPDATE product_images SET is_primary = 1 WHERE product_id = ? AND deleted_at IS NULL ORDER BY sort_order ASC LIMIT 1",
        [req.params.id]
      );
    }

    res.json({ success: true, message: "Đã xoá ảnh" });
  } catch (err) {
    console.error("[DELETE /products/:id/images/:imageId]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

// ═══════════════════════════════════════════════════════════
//  VARIANTS
// ═══════════════════════════════════════════════════════════

/**
 * @swagger
 * /products/{id}/variants:
 *   get:
 *     tags: [Products]
 *     summary: Lấy danh sách biến thể của sản phẩm
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Danh sách biến thể }
 *       404: { description: Không tìm thấy sản phẩm }
 */
router.get("/:id/variants", async (req, res) => {
  try {
    const product = await findProduct(req.params.id);
    if (!product)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Sản phẩm không tồn tại" } });

    const [variants] = await db.query(
      "SELECT id, sku, color, size, price, stock FROM product_variants WHERE product_id = ? AND deleted_at IS NULL",
      [product.id]
    );

    res.json({ success: true, data: variants });
  } catch (err) {
    console.error("[GET /products/:id/variants]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /products/{id}/variants:
 *   post:
 *     tags: [Products]
 *     summary: Thêm biến thể cho sản phẩm (admin)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [sku, price, stock]
 *             properties:
 *               sku:   { type: string,  example: "SKU-001-RED-L" }
 *               color: { type: string,  example: Đỏ }
 *               size:  { type: string,  example: L }
 *               price: { type: number,  example: 219000 }
 *               stock: { type: integer, example: 50 }
 *     responses:
 *       201: { description: Thêm biến thể thành công }
 *       400: { description: Thiếu trường hoặc SKU đã tồn tại }
 *       401: { description: Chưa đăng nhập }
 *       403: { description: Không có quyền admin }
 *       404: { description: Không tìm thấy sản phẩm }
 */
router.post("/:id/variants", verifyToken, requireAdmin, async (req, res) => {
  const { sku, color, size, price, stock = 0 } = req.body;

  if (!sku || price == null)
    return res.status(400).json({ success: false, error: { code: "MISSING_FIELDS", message: "Thiếu sku hoặc price" } });

  try {
    const product = await findProduct(req.params.id);
    if (!product)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Sản phẩm không tồn tại" } });

    const [dup] = await db.query("SELECT id FROM product_variants WHERE sku = ?", [sku]);
    if (dup.length)
      return res.status(400).json({ success: false, error: { code: "SKU_EXISTS", message: "SKU đã tồn tại" } });

    const [result] = await db.query(
      "INSERT INTO product_variants (product_id, sku, color, size, price, stock) VALUES (?, ?, ?, ?, ?, ?)",
      [product.id, sku.trim(), color || null, size || null, +price, +stock]
    );

    res.status(201).json({
      success: true,
      message: "Thêm biến thể thành công",
      data: { id: result.insertId, sku, color, size, price: +price, stock: +stock },
    });
  } catch (err) {
    console.error("[POST /products/:id/variants]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /products/{id}/variants/{variantId}:
 *   put:
 *     tags: [Products]
 *     summary: Cập nhật biến thể sản phẩm (admin)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *       - in: path
 *         name: variantId
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               sku:   { type: string }
 *               color: { type: string }
 *               size:  { type: string }
 *               price: { type: number }
 *               stock: { type: integer }
 *     responses:
 *       200: { description: Cập nhật thành công }
 *       400: { description: Không có trường nào để cập nhật }
 *       401: { description: Chưa đăng nhập }
 *       403: { description: Không có quyền admin }
 *       404: { description: Không tìm thấy biến thể }
 */
router.put("/:id/variants/:variantId", verifyToken, requireAdmin, async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM product_variants WHERE id = ? AND product_id = ? AND deleted_at IS NULL",
      [req.params.variantId, req.params.id]
    );

    if (!rows.length)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Biến thể không tồn tại" } });

    const allowed = ["sku", "color", "size", "price", "stock"];
    const fields  = [];
    const values  = [];

    for (const key of allowed) {
      if (req.body[key] !== undefined) { fields.push(`${key} = ?`); values.push(req.body[key]); }
    }

    if (!fields.length)
      return res.status(400).json({ success: false, error: { code: "NO_FIELDS", message: "Không có trường nào để cập nhật" } });

    values.push(req.params.variantId);
    await db.query(`UPDATE product_variants SET ${fields.join(", ")} WHERE id = ?`, values);

    const [[updated]] = await db.query("SELECT * FROM product_variants WHERE id = ?", [req.params.variantId]);

    res.json({ success: true, message: "Cập nhật biến thể thành công", data: updated });
  } catch (err) {
    console.error("[PUT /products/:id/variants/:variantId]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /products/{id}/variants/{variantId}:
 *   delete:
 *     tags: [Products]
 *     summary: Xoá mềm biến thể sản phẩm (admin)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *       - in: path
 *         name: variantId
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Xoá biến thể thành công }
 *       401: { description: Chưa đăng nhập }
 *       403: { description: Không có quyền admin }
 *       404: { description: Không tìm thấy biến thể }
 */
router.delete("/:id/variants/:variantId", verifyToken, requireAdmin, async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT id FROM product_variants WHERE id = ? AND product_id = ? AND deleted_at IS NULL",
      [req.params.variantId, req.params.id]
    );

    if (!rows.length)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Biến thể không tồn tại" } });

    await db.query("UPDATE product_variants SET deleted_at = NOW() WHERE id = ?", [req.params.variantId]);

    res.json({ success: true, message: "Đã xoá biến thể" });
  } catch (err) {
    console.error("[DELETE /products/:id/variants/:variantId]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

// ═══════════════════════════════════════════════════════════
//  REVIEWS
// ═══════════════════════════════════════════════════════════

/**
 * @swagger
 * /products/{id}/reviews:
 *   get:
 *     tags: [Products]
 *     summary: Lấy danh sách đánh giá của sản phẩm
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *       - in: query
 *         name: rating
 *         schema: { type: integer, minimum: 1, maximum: 5 }
 *       - in: query
 *         name: page
 *         schema: { type: integer, example: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, example: 10 }
 *     responses:
 *       200: { description: Danh sách đánh giá có phân trang }
 *       404: { description: Không tìm thấy sản phẩm }
 */
router.get("/:id/reviews", async (req, res) => {
  try {
    const product = await findProduct(req.params.id);
    if (!product)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Sản phẩm không tồn tại" } });

    const { rating, page = 1, limit = 10 } = req.query;
    const offset = (Math.max(1, +page) - 1) * +limit;

    const where  = ["r.product_id = ?", "r.deleted_at IS NULL"];
    const params = [product.id];

    if (rating) { where.push("r.rating = ?"); params.push(+rating); }

    const whereStr = where.join(" AND ");

    const [reviews] = await db.query(
      `SELECT r.id, r.rating, r.comment, r.created_at,
              u.id AS user_id, u.name AS user_name
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE ${whereStr}
       ORDER BY r.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, +limit, offset]
    );

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM reviews r WHERE ${whereStr}`, params
    );

    const [[stats]] = await db.query(
      "SELECT ROUND(AVG(rating),1) AS avg_rating, COUNT(*) AS total_reviews FROM reviews WHERE product_id = ? AND deleted_at IS NULL",
      [product.id]
    );

    res.json({
      success: true,
      data: {
        reviews,
        stats,
        pagination: { total, page: +page, limit: +limit, total_pages: Math.ceil(total / +limit) },
      },
    });
  } catch (err) {
    console.error("[GET /products/:id/reviews]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /products/{id}/reviews:
 *   post:
 *     tags: [Products]
 *     summary: Gửi đánh giá sản phẩm (user đã mua)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [rating]
 *             properties:
 *               rating:  { type: integer, minimum: 1, maximum: 5, example: 5 }
 *               comment: { type: string,  example: Sản phẩm rất tốt! }
 *     responses:
 *       201: { description: Gửi đánh giá thành công }
 *       400: { description: Rating không hợp lệ }
 *       401: { description: Chưa đăng nhập }
 *       403: { description: Chưa mua sản phẩm này }
 *       404: { description: Không tìm thấy sản phẩm }
 *       409: { description: Đã đánh giá sản phẩm này rồi }
 */
router.post("/:id/reviews", verifyToken, async (req, res) => {
  const { rating, comment } = req.body;
  const userId = req.user.id;

  if (!rating || +rating < 1 || +rating > 5)
    return res.status(400).json({ success: false, error: { code: "INVALID_RATING", message: "Rating phải từ 1 đến 5" } });

  try {
    const product = await findProduct(req.params.id);
    if (!product)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Sản phẩm không tồn tại" } });

    // Kiểm tra đã mua (order completed)
    const [purchased] = await db.query(
      `SELECT oi.id FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.user_id = ? AND oi.product_id = ? AND o.status = 'completed' LIMIT 1`,
      [userId, product.id]
    );

    if (!purchased.length)
      return res.status(403).json({ success: false, error: { code: "NOT_PURCHASED", message: "Bạn cần mua sản phẩm này trước khi đánh giá" } });

    // Kiểm tra đã review chưa
    const [existing] = await db.query(
      "SELECT id FROM reviews WHERE user_id = ? AND product_id = ? AND deleted_at IS NULL",
      [userId, product.id]
    );

    if (existing.length)
      return res.status(409).json({ success: false, error: { code: "ALREADY_REVIEWED", message: "Bạn đã đánh giá sản phẩm này rồi" } });

    const [result] = await db.query(
      "INSERT INTO reviews (product_id, user_id, rating, comment) VALUES (?, ?, ?, ?)",
      [product.id, userId, +rating, comment || null]
    );

    res.status(201).json({
      success: true,
      message: "Đánh giá thành công",
      data: { id: result.insertId, product_id: product.id, rating: +rating, comment },
    });
  } catch (err) {
    console.error("[POST /products/:id/reviews]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

module.exports = router;
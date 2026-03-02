const express = require("express");
const router  = express.Router();
const bcrypt  = require("bcrypt");
const db      = require("../config/database");
const { verifyToken } = require("../middleware/auth.middleware");

// ─── Swagger tags ─────────────────────────────────────────────────────────────
/**
 * @swagger
 * tags:
 *   name: Users
 *   description: Thông tin cá nhân và địa chỉ giao hàng
 */

// ─── Helper ───────────────────────────────────────────────────────────────────
function safeUser(user) {
  const { password, ...rest } = user;
  return rest;
}

// ═══════════════════════════════════════════════════════════
//  PROFILE
// ═══════════════════════════════════════════════════════════

/**
 * @swagger
 * /users/me:
 *   get:
 *     tags: [Users]
 *     summary: Lấy thông tin cá nhân của user đang đăng nhập
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Thông tin user
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:         { type: integer }
 *                     name:       { type: string }
 *                     email:      { type: string }
 *                     role:       { type: string }
 *                     created_at: { type: string }
 *       401:
 *         description: Chưa đăng nhập
 */
router.get("/me", verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT id, name, email, role, created_at FROM users WHERE id = ? AND deleted_at IS NULL",
      [req.user.id]
    );

    if (!rows.length)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Tài khoản không tồn tại" } });

    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error("[GET /users/me]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /users/me:
 *   patch:
 *     tags: [Users]
 *     summary: Cập nhật thông tin cá nhân (tên, mật khẩu)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:         { type: string,  example: Nguyễn Văn B }
 *               old_password: { type: string,  example: "123456" }
 *               new_password: { type: string,  example: "newPass@789" }
 *     responses:
 *       200:
 *         description: Cập nhật thành công
 *       400:
 *         description: Mật khẩu cũ sai hoặc mật khẩu mới quá ngắn
 *       401:
 *         description: Chưa đăng nhập
 */
router.patch("/me", verifyToken, async (req, res) => {
  const { name, old_password, new_password } = req.body;

  // Phải có ít nhất 1 trường để cập nhật
  if (!name && !new_password)
    return res.status(400).json({ success: false, error: { code: "NO_FIELDS", message: "Không có trường nào để cập nhật" } });

  try {
    const [rows] = await db.query(
      "SELECT * FROM users WHERE id = ? AND deleted_at IS NULL",
      [req.user.id]
    );

    if (!rows.length)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Tài khoản không tồn tại" } });

    const user   = rows[0];
    const fields = [];
    const values = [];

    // Cập nhật tên
    if (name) {
      if (name.trim().length < 2)
        return res.status(400).json({ success: false, error: { code: "INVALID_NAME", message: "Tên phải có ít nhất 2 ký tự" } });

      fields.push("name = ?");
      values.push(name.trim());
    }

    // Đổi mật khẩu — bắt buộc cung cấp mật khẩu cũ
    if (new_password) {
      if (!old_password)
        return res.status(400).json({ success: false, error: { code: "OLD_PASSWORD_REQUIRED", message: "Cần cung cấp mật khẩu cũ để đổi mật khẩu" } });

      const match = await bcrypt.compare(old_password, user.password);
      if (!match)
        return res.status(400).json({ success: false, error: { code: "WRONG_PASSWORD", message: "Mật khẩu cũ không đúng" } });

      if (new_password.length < 6)
        return res.status(400).json({ success: false, error: { code: "PASSWORD_TOO_WEAK", message: "Mật khẩu mới phải có ít nhất 6 ký tự" } });

      const hash = await bcrypt.hash(new_password, 10);
      fields.push("password = ?");
      values.push(hash);
    }

    values.push(user.id);
    await db.query(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`, values);

    const [[updated]] = await db.query(
      "SELECT id, name, email, role, created_at FROM users WHERE id = ?",
      [user.id]
    );

    res.json({ success: true, message: "Cập nhật thành công", data: updated });
  } catch (err) {
    console.error("[PATCH /users/me]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

// ═══════════════════════════════════════════════════════════
//  ADDRESSES
//  ⚠️  Cần thêm bảng user_addresses vào DB (xem migration bên dưới)
// ═══════════════════════════════════════════════════════════

/**
 * @swagger
 * /users/me/addresses:
 *   get:
 *     tags: [Users]
 *     summary: Lấy danh sách địa chỉ giao hàng của user
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Danh sách địa chỉ
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:           { type: integer }
 *                       full_name:    { type: string }
 *                       phone:        { type: string }
 *                       address:      { type: string }
 *                       city:         { type: string }
 *                       is_default:   { type: boolean }
 *       401:
 *         description: Chưa đăng nhập
 */
router.get("/me/addresses", verifyToken, async (req, res) => {
  try {
    const [addresses] = await db.query(
      `SELECT id, full_name, phone, address, ward, district, city, is_default, created_at
       FROM user_addresses
       WHERE user_id = ? AND deleted_at IS NULL
       ORDER BY is_default DESC, created_at DESC`,
      [req.user.id]
    );

    res.json({ success: true, data: addresses });
  } catch (err) {
    console.error("[GET /users/me/addresses]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /users/me/addresses:
 *   post:
 *     tags: [Users]
 *     summary: Thêm địa chỉ giao hàng mới
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [full_name, phone, address, city]
 *             properties:
 *               full_name:  { type: string,  example: Nguyễn Văn A }
 *               phone:      { type: string,  example: "0901234567" }
 *               address:    { type: string,  example: 123 Lê Lợi }
 *               ward:       { type: string,  example: Phường Bến Nghé }
 *               district:   { type: string,  example: Quận 1 }
 *               city:       { type: string,  example: TP. Hồ Chí Minh }
 *               is_default: { type: boolean, example: true }
 *     responses:
 *       201:
 *         description: Thêm địa chỉ thành công
 *       400:
 *         description: Thiếu trường bắt buộc
 *       401:
 *         description: Chưa đăng nhập
 */
router.post("/me/addresses", verifyToken, async (req, res) => {
  const { full_name, phone, address, ward, district, city, is_default = false } = req.body;

  if (!full_name || !phone || !address || !city)
    return res.status(400).json({ success: false, error: { code: "MISSING_FIELDS", message: "Thiếu full_name, phone, address hoặc city" } });

  try {
    // Nếu set default thì bỏ default cũ
    if (is_default) {
      await db.query(
        "UPDATE user_addresses SET is_default = 0 WHERE user_id = ? AND deleted_at IS NULL",
        [req.user.id]
      );
    }

    // Nếu đây là địa chỉ đầu tiên → tự động set default
    const [[{ count }]] = await db.query(
      "SELECT COUNT(*) AS count FROM user_addresses WHERE user_id = ? AND deleted_at IS NULL",
      [req.user.id]
    );
    const setDefault = is_default || count === 0 ? 1 : 0;

    const [result] = await db.query(
      `INSERT INTO user_addresses (user_id, full_name, phone, address, ward, district, city, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, full_name.trim(), phone.trim(), address.trim(), ward || null, district || null, city.trim(), setDefault]
    );

    res.status(201).json({
      success: true,
      message: "Thêm địa chỉ thành công",
      data: { id: result.insertId, full_name, phone, address, ward, district, city, is_default: !!setDefault },
    });
  } catch (err) {
    console.error("[POST /users/me/addresses]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /users/me/addresses/{id}:
 *   put:
 *     tags: [Users]
 *     summary: Cập nhật địa chỉ giao hàng
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *         description: ID địa chỉ
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               full_name:  { type: string }
 *               phone:      { type: string }
 *               address:    { type: string }
 *               ward:       { type: string }
 *               district:   { type: string }
 *               city:       { type: string }
 *               is_default: { type: boolean }
 *     responses:
 *       200:
 *         description: Cập nhật thành công
 *       400:
 *         description: Không có trường nào để cập nhật
 *       401:
 *         description: Chưa đăng nhập
 *       404:
 *         description: Địa chỉ không tồn tại
 */
router.put("/me/addresses/:id", verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM user_addresses WHERE id = ? AND user_id = ? AND deleted_at IS NULL",
      [req.params.id, req.user.id]
    );

    if (!rows.length)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Địa chỉ không tồn tại" } });

    const allowed = ["full_name", "phone", "address", "ward", "district", "city"];
    const fields  = [];
    const values  = [];

    for (const key of allowed) {
      if (req.body[key] !== undefined) { fields.push(`${key} = ?`); values.push(req.body[key]); }
    }

    // Xử lý is_default riêng
    if (req.body.is_default === true || req.body.is_default === "true") {
      await db.query(
        "UPDATE user_addresses SET is_default = 0 WHERE user_id = ? AND deleted_at IS NULL",
        [req.user.id]
      );
      fields.push("is_default = ?");
      values.push(1);
    }

    if (!fields.length)
      return res.status(400).json({ success: false, error: { code: "NO_FIELDS", message: "Không có trường nào để cập nhật" } });

    values.push(req.params.id);
    await db.query(`UPDATE user_addresses SET ${fields.join(", ")} WHERE id = ?`, values);

    const [[updated]] = await db.query("SELECT * FROM user_addresses WHERE id = ?", [req.params.id]);

    res.json({ success: true, message: "Cập nhật địa chỉ thành công", data: updated });
  } catch (err) {
    console.error("[PUT /users/me/addresses/:id]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /users/me/addresses/{id}:
 *   delete:
 *     tags: [Users]
 *     summary: Xoá địa chỉ giao hàng (soft delete)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *         description: ID địa chỉ
 *     responses:
 *       200:
 *         description: Xoá địa chỉ thành công
 *       401:
 *         description: Chưa đăng nhập
 *       404:
 *         description: Địa chỉ không tồn tại
 */
router.delete("/me/addresses/:id", verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM user_addresses WHERE id = ? AND user_id = ? AND deleted_at IS NULL",
      [req.params.id, req.user.id]
    );

    if (!rows.length)
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Địa chỉ không tồn tại" } });

    await db.query("UPDATE user_addresses SET deleted_at = NOW() WHERE id = ?", [req.params.id]);

    // Nếu xoá địa chỉ default → tự set địa chỉ mới nhất còn lại làm default
    if (rows[0].is_default) {
      await db.query(
        "UPDATE user_addresses SET is_default = 1 WHERE user_id = ? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1",
        [req.user.id]
      );
    }

    res.json({ success: true, message: "Đã xoá địa chỉ" });
  } catch (err) {
    console.error("[DELETE /users/me/addresses/:id]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

module.exports = router;
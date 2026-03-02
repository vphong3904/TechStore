const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");

const db = require("../config/database");
const { verifyToken, verifyRefreshToken } = require("../middleware/auth.middleware");
const sendOtpMail = require("../../smtp-mail/smtpTest");

const otps = {}; // email -> { otp, expireAt } — lưu RAM, đủ dùng cho OTP

// ─── Helpers ──────────────────────────────────────────────────────────────────
function generateTokens(user) {
  const payload = { id: user.id, email: user.email, role: user.role };
  const accessToken = jwt.sign(payload, process.env.JWT_ACCESS_SECRET,  { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN  || "15m" });
  const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_SECRET, { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d"  });
  return { accessToken, refreshToken, expiresIn: 900 };
}

function safeUser(user) {
  const { password, ...rest } = user;
  return rest;
}

// ─── Swagger ──────────────────────────────────────────────────────────────────
/**
 * @swagger
 * tags:
 *   name: Auth
 *   description: Đăng ký, đăng nhập, đăng xuất, quản lý mật khẩu
 */

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * @swagger
 * /auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Đăng ký tài khoản mới
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, password]
 *             properties:
 *               name:     { type: string,  example: Nguyễn Văn A }
 *               email:    { type: string,  example: user@gmail.com }
 *               password: { type: string,  example: "123456" }
 *     responses:
 *       201:
 *         description: Đăng ký thành công
 *       409:
 *         description: Email đã tồn tại
 */
router.post("/register", async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password)
    return res.status(400).json({ success: false, error: { code: "MISSING_FIELDS", message: "Thiếu name, email hoặc password" } });

  if (password.length < 6)
    return res.status(400).json({ success: false, error: { code: "PASSWORD_TOO_WEAK", message: "Mật khẩu phải có ít nhất 6 ký tự" } });

  try {
    // kiểm tra email đã tồn tại chưa
    const [rows] = await db.query(
      "SELECT id FROM users WHERE email = ? AND deleted_at IS NULL",
      [email]
    );
    if (rows.length > 0)
      return res.status(409).json({ success: false, error: { code: "EMAIL_EXISTS", message: "Email đã được sử dụng" } });

    const hash = await bcrypt.hash(password, 10);

    const [result] = await db.query(
      "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'customer')",
      [name.trim(), email.toLowerCase().trim(), hash]
    );

    res.status(201).json({
      success: true,
      message: "Đăng ký thành công",
      data: { id: result.insertId, name, email },
    });
  } catch (err) {
    console.error("[register]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Đăng nhập
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:    { type: string, example: an@gmail.com }
 *               password: { type: string, example: "123456" }
 *     responses:
 *       200:
 *         description: Đăng nhập thành công, trả về accessToken + refreshToken
 *       401:
 *         description: Sai email hoặc mật khẩu
 */
router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password)
    return res.status(400).json({ success: false, error: { code: "MISSING_FIELDS", message: "Thiếu email hoặc mật khẩu" } });

  try {
    const [rows] = await db.query(
      "SELECT id, name, email, password, role FROM users WHERE email = ? AND deleted_at IS NULL",
      [email.toLowerCase().trim()]
    );

    if (rows.length === 0)
      return res.status(401).json({ success: false, error: { code: "INVALID_CREDENTIALS", message: "Email hoặc mật khẩu không đúng" } });

    const user = rows[0];

    const match = await bcrypt.compare(password, user.password);
    if (!match)
      return res.status(401).json({ success: false, error: { code: "INVALID_CREDENTIALS", message: "Email hoặc mật khẩu không đúng" } });

    const tokens = generateTokens(user);

    res.json({
      success: true,
      data: { user: safeUser(user), ...tokens },
    });
  } catch (err) {
    console.error("[login]", err); // ← nhìn vào terminal dòng này in gì
    res.status(500).json({ 
      success: false, 
      error: { code: "SERVER_ERROR", message: err.message } // ← tạm thời đổi thế này để thấy lỗi thật
    });
  }
});

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Đăng xuất
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken: { type: string }
 *     responses:
 *       200:
 *         description: Đăng xuất thành công
 */
router.post("/logout", verifyRefreshToken, (req, res) => {
  // production: lưu refreshToken vào blacklist (Redis/DB)
  res.json({ success: true, message: "Đăng xuất thành công" });
});

/**
 * @swagger
 * /auth/refresh-token:
 *   post:
 *     tags: [Auth]
 *     summary: Lấy access token mới bằng refresh token
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken: { type: string }
 *     responses:
 *       200:
 *         description: Trả về accessToken mới
 *       401:
 *         description: Refresh token không hợp lệ hoặc hết hạn
 */
router.post("/refresh-token", verifyRefreshToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT id, name, email, role FROM users WHERE id = ? AND deleted_at IS NULL",
      [req.user.id]
    );

    if (rows.length === 0)
      return res.status(401).json({ success: false, error: { code: "USER_NOT_FOUND", message: "Người dùng không tồn tại" } });

    const tokens = generateTokens(rows[0]);
    res.json({ success: true, data: tokens });
  } catch (err) {
    console.error("[refresh-token]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /auth/forgot-password:
 *   post:
 *     tags: [Auth]
 *     summary: Gửi OTP về email để đặt lại mật khẩu
 *     description: OTP gửi qua Mailtrap sandbox. Xem tại mailtrap.io → Email Testing → Inboxes
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email: { type: string, example: an@gmail.com }
 *     responses:
 *       200:
 *         description: Luôn trả 200 để tránh dò email
 */
router.post("/forgot-password", async (req, res) => {
  const { email } = req.body;

  if (!email)
    return res.status(400).json({ success: false, error: { code: "MISSING_FIELDS", message: "Thiếu email" } });

  try {
    const [rows] = await db.query(
      "SELECT id FROM users WHERE email = ? AND deleted_at IS NULL",
      [email.toLowerCase().trim()]
    );

    // luôn trả 200 dù email có tồn tại hay không
    if (rows.length === 0)
      return res.json({ success: true });

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otps[email] = { otp, expireAt: Date.now() + 5 * 60 * 1000 };

    try {
      await sendOtpMail(email, otp);
    } catch (mailErr) {
      console.error("[SMTP Error]", mailErr.message);
      return res.status(500).json({ success: false, error: { code: "MAIL_ERROR", message: "Không thể gửi email, thử lại sau" } });
    }

    res.json({ success: true, message: "Nếu email tồn tại, OTP đã được gửi" });
  } catch (err) {
    console.error("[forgot-password]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /auth/reset-password:
 *   post:
 *     tags: [Auth]
 *     summary: Đặt lại mật khẩu bằng OTP
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, otp, newPassword]
 *             properties:
 *               email:       { type: string, example: an@gmail.com }
 *               otp:         { type: string, example: "482913" }
 *               newPassword: { type: string, example: newpass123 }
 *     responses:
 *       200:
 *         description: Đổi mật khẩu thành công
 *       400:
 *         description: OTP sai hoặc hết hạn
 */
router.post("/reset-password", async (req, res) => {
  const { email, otp, newPassword } = req.body;

  if (!email || !otp || !newPassword)
    return res.status(400).json({ success: false, error: { code: "MISSING_FIELDS", message: "Thiếu email, otp hoặc mật khẩu mới" } });

  const record = otps[email];
  if (!record)
    return res.status(400).json({ success: false, error: { code: "OTP_NOT_FOUND", message: "OTP không tồn tại, hãy yêu cầu lại" } });

  if (Date.now() > record.expireAt) {
    delete otps[email];
    return res.status(400).json({ success: false, error: { code: "OTP_EXPIRED", message: "OTP đã hết hạn" } });
  }

  if (record.otp !== otp)
    return res.status(400).json({ success: false, error: { code: "OTP_INVALID", message: "OTP không đúng" } });

  if (newPassword.length < 6)
    return res.status(400).json({ success: false, error: { code: "PASSWORD_TOO_WEAK", message: "Mật khẩu mới phải có ít nhất 6 ký tự" } });

  try {
    const hash = await bcrypt.hash(newPassword, 10);

    const [result] = await db.query(
      "UPDATE users SET password = ? WHERE email = ? AND deleted_at IS NULL",
      [hash, email.toLowerCase().trim()]
    );

    if (result.affectedRows === 0)
      return res.status(404).json({ success: false, error: { code: "USER_NOT_FOUND", message: "Người dùng không tồn tại" } });

    delete otps[email];

    res.json({ success: true, message: "Đổi mật khẩu thành công" });
  } catch (err) {
    console.error("[reset-password]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

/**
 * @swagger
 * /auth/change-password:
 *   patch:
 *     tags: [Auth]
 *     summary: Đổi mật khẩu (cần đăng nhập)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword]
 *             properties:
 *               currentPassword: { type: string, example: "123456" }
 *               newPassword:     { type: string, example: newpass123 }
 *     responses:
 *       200:
 *         description: Đổi mật khẩu thành công
 *       401:
 *         description: Mật khẩu hiện tại không đúng
 */
router.patch("/change-password", verifyToken, async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword)
    return res.status(400).json({ success: false, error: { code: "MISSING_FIELDS", message: "Thiếu mật khẩu hiện tại hoặc mật khẩu mới" } });

  if (newPassword.length < 6)
    return res.status(400).json({ success: false, error: { code: "PASSWORD_TOO_WEAK", message: "Mật khẩu mới phải có ít nhất 6 ký tự" } });

  try {
    const [rows] = await db.query(
      "SELECT id, password FROM users WHERE id = ? AND deleted_at IS NULL",
      [req.user.id]
    );

    if (rows.length === 0)
      return res.status(404).json({ success: false, error: { code: "USER_NOT_FOUND", message: "Người dùng không tồn tại" } });

    const match = await bcrypt.compare(currentPassword, rows[0].password);
    if (!match)
      return res.status(401).json({ success: false, error: { code: "WRONG_PASSWORD", message: "Mật khẩu hiện tại không đúng" } });

    const hash = await bcrypt.hash(newPassword, 10);

    await db.query(
      "UPDATE users SET password = ? WHERE id = ?",
      [hash, req.user.id]
    );

    res.json({ success: true, message: "Đổi mật khẩu thành công" });
  } catch (err) {
    console.error("[change-password]", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Lỗi máy chủ" } });
  }
});

module.exports = router;
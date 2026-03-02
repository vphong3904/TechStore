// Cài đặt: npm install multer sharp uuid
// sharp (tuỳ chọn) — resize/convert sang WebP trước khi lưu
// ─────────────────────────────────────────────────────────────

const multer  = require("multer");
const path    = require("path");
const fs      = require("fs");
const { v4: uuidv4 } = require("uuid");

// ── Thư mục lưu ảnh ──────────────────────────────────────────
const UPLOAD_DIR = path.join(__dirname, "../../public/uploads/products");

// Tạo thư mục nếu chưa có
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// ── Định dạng và kích thước cho phép ─────────────────────────────────
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_SIZE_MB   = 5;

// ── Storage engine ───────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),

  filename: (_req, file, cb) => {
    const ext      = path.extname(file.originalname).toLowerCase(); // .jpg / .png ...
    const filename = `${Date.now()}-${uuidv4().slice(0, 8)}${ext}`; // 1719000000000-a1b2c3d4.jpg
    cb(null, filename);
  },
});

// ── File filter ──────────────────────────────────────────────
const fileFilter = (_req, file, cb) => {
  if (ALLOWED_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      Object.assign(new Error("Chỉ chấp nhận ảnh JPG, PNG, WebP hoặc GIF"), {
        code: "INVALID_FILE_TYPE",
      }),
      false
    );
  }
};

// ── Multer instance ──────────────────────────────────────────
const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_SIZE_MB * 1024 * 1024 },
});

// ── Helper: đường dẫn public trả về client ───────────────────
// Ví dụ: /uploads/products/1719000000000-a1b2c3d4.jpg
function getPublicPath(filename) {
  return `/uploads/products/${filename}`;
}

// ── Error handler middleware (dùng sau upload) ────────────────
function handleUploadError(err, _req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        success: false,
        error: { code: "FILE_TOO_LARGE", message: `Ảnh không được vượt quá ${MAX_SIZE_MB}MB` },
      });
    }
    return res.status(400).json({
      success: false,
      error: { code: err.code, message: err.message },
    });
  }

  if (err?.code === "INVALID_FILE_TYPE") {
    return res.status(400).json({
      success: false,
      error: { code: "INVALID_FILE_TYPE", message: err.message },
    });
  }

  next(err);
}

module.exports = {
  // upload.single("image")  — dùng khi POST 1 ảnh
  // upload.array("images", 10) — dùng khi POST nhiều ảnh
  upload,
  getPublicPath,
  handleUploadError,
};
const jwt = require("jsonwebtoken");

/**
 * Verify access token từ Authorization header
 * Gắn req.user nếu hợp lệ
 */
const verifyToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      error: {
        code: "MISSING_TOKEN",
        message: "Access token không tồn tại",
      },
    });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    req.user = decoded; // { id, email, role }
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        error: {
          code: "TOKEN_EXPIRED",
          message: "Access token đã hết hạn",
        },
      });
    }

    return res.status(401).json({
      success: false,
      error: {
        code: "INVALID_TOKEN",
        message: "Access token không hợp lệ",
      },
    });
  }
};

/**
 * Verify refresh token từ request body
 * Dùng cho endpoint /auth/refresh-token và /auth/logout
 */
const verifyRefreshToken = (req, res, next) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(401).json({
      success: false,
      error: {
        code: "MISSING_REFRESH_TOKEN",
        message: "Refresh token không tồn tại",
      },
    });
  }

  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    req.user = decoded;
    req.refreshToken = refreshToken;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      error: {
        code: "INVALID_REFRESH_TOKEN",
        message: "Refresh token không hợp lệ hoặc đã hết hạn",
      },
    });
  }
};

/**
 * Chỉ cho phép admin truy cập
 * Phải dùng sau verifyToken
 */
const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({
      success: false,
      error: {
        code: "FORBIDDEN",
        message: "Bạn không có quyền thực hiện hành động này",
      },
    });
  }
  next();
};

module.exports = { verifyToken, verifyRefreshToken, requireAdmin };
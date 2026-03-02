const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middleware/auth.middleware");

// GET /payments/vnpay/callback  — VNPay redirect sau thanh toán
// Không cần auth vì VNPay gọi trực tiếp, verify bằng SecureHash
router.get("/vnpay/callback", (req, res) => {});

// POST /payments/vnpay/ipn  — VNPay server-to-server webhook
// Không cần auth, verify bằng SecureHash trong body
router.post("/vnpay/ipn", (req, res) => {});

// POST /payments/momo/callback  — MoMo IPN webhook
// Không cần auth, verify bằng signature trong body
router.post("/momo/callback", (req, res) => {});

// GET /payments/:orderId  — trạng thái thanh toán của đơn
router.get("/:orderId", verifyToken, (req, res) => {});

module.exports = router;
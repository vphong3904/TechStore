const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middleware/auth.middleware");

// POST /orders  — tạo đơn từ cart
router.post("/", verifyToken, (req, res) => {});

// GET /orders  (admin) — (?status, page)
router.get("/", verifyToken, requireAdmin, (req, res) => {});

// GET /orders/my  — đơn của user hiện tại
// Phải khai báo trước /:id để Express không nhầm "my" là param
router.get("/my", verifyToken, (req, res) => {});

// GET /orders/:id
router.get("/:id", verifyToken, (req, res) => {});

// PATCH /orders/:id/status  (admin)
router.patch("/:id/status", verifyToken, requireAdmin, (req, res) => {});

// PATCH /orders/:id/cancel  (user — chỉ khi status = pending)
router.patch("/:id/cancel", verifyToken, (req, res) => {});

// POST /orders/:id/return
router.post("/:id/return", verifyToken, (req, res) => {});

module.exports = router;
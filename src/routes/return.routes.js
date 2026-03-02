const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middleware/auth.middleware");

// GET /returns  (admin) — (?status)
router.get("/", verifyToken, requireAdmin, (req, res) => {});

// GET /returns/my  — return requests của user hiện tại
router.get("/my", verifyToken, (req, res) => {});

// PATCH /returns/:id/status  (admin)
router.patch("/:id/status", verifyToken, requireAdmin, (req, res) => {});

module.exports = router;
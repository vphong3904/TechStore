const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middleware/auth.middleware");

// ── Product CRUD ─────────────────────────────────────

// GET /products  (?category, search, brand, min_price, max_price, sort)
router.get("/", (req, res) => {});

// POST /products  (admin)
router.post("/", verifyToken, requireAdmin, (req, res) => {});

// GET /products/:id
router.get("/:id", (req, res) => {});

// PUT /products/:id  (admin)
router.put("/:id", verifyToken, requireAdmin, (req, res) => {});

// DELETE /products/:id  — soft delete (admin)
router.delete("/:id", verifyToken, requireAdmin, (req, res) => {});

// PATCH /products/:id/restore  (admin)
router.patch("/:id/restore", verifyToken, requireAdmin, (req, res) => {});

// DELETE /products/:id/force  — hard delete (admin)
router.delete("/:id/force", verifyToken, requireAdmin, (req, res) => {});

// ── Images ───────────────────────────────────────────

// GET /products/:id/images
router.get("/:id/images", (req, res) => {});

// POST /products/:id/images  (admin)
router.post("/:id/images", verifyToken, requireAdmin, (req, res) => {});

// DELETE /products/:id/images/:imageId  (admin)
router.delete("/:id/images/:imageId", verifyToken, requireAdmin, (req, res) => {});

// ── Variants ─────────────────────────────────────────

// GET /products/:id/variants
router.get("/:id/variants", (req, res) => {});

// POST /products/:id/variants  (admin)
router.post("/:id/variants", verifyToken, requireAdmin, (req, res) => {});

// PUT /products/:id/variants/:variantId  (admin)
router.put("/:id/variants/:variantId", verifyToken, requireAdmin, (req, res) => {});

// DELETE /products/:id/variants/:variantId  (admin)
router.delete("/:id/variants/:variantId", verifyToken, requireAdmin, (req, res) => {});

// ── Reviews ──────────────────────────────────────────

// GET /products/:id/reviews  (?rating, page, limit)
router.get("/:id/reviews", (req, res) => {});

// POST /products/:id/reviews  (user — must have purchased)
router.post("/:id/reviews", verifyToken, (req, res) => {});

module.exports = router;
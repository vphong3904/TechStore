const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middleware/auth.middleware");

// GET /coupons  (admin)
router.get("/", verifyToken, requireAdmin, (req, res) => {});

// POST /coupons  (admin)
router.post("/", verifyToken, requireAdmin, (req, res) => {});

// PUT /coupons/:id  (admin)
router.put("/:id", verifyToken, requireAdmin, (req, res) => {});

// DELETE /coupons/:id  (admin)
router.delete("/:id", verifyToken, requireAdmin, (req, res) => {});

module.exports = router;
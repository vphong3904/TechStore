const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middleware/auth.middleware");

// GET /categories
router.get("/", (req, res) => {});

// POST /categories  (admin)
router.post("/", verifyToken, requireAdmin, (req, res) => {});

module.exports = router;
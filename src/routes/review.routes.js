const express = require("express");
const router = express.Router();
const { verifyToken, requireAdmin } = require("../middleware/auth.middleware");

// DELETE /reviews/:id  (admin hoặc chủ review)
router.delete("/:id", verifyToken, (req, res) => {});

module.exports = router;
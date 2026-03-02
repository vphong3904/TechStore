const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middleware/auth.middleware");

// GET /cart
router.get("/", verifyToken, (req, res) => {});

// DELETE /cart  — clear all
router.delete("/", verifyToken, (req, res) => {});

// POST /cart/items
router.post("/items", verifyToken, (req, res) => {});

// PUT /cart/items/:id
router.put("/items/:id", verifyToken, (req, res) => {});

// DELETE /cart/items/:id
router.delete("/items/:id", verifyToken, (req, res) => {});

// POST /cart/apply-coupon
router.post("/apply-coupon", verifyToken, (req, res) => {});

// DELETE /cart/remove-coupon
router.delete("/remove-coupon", verifyToken, (req, res) => {});

module.exports = router;
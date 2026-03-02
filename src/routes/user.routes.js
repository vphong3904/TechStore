const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middleware/auth.middleware");

// GET /users/me
router.get("/me", verifyToken, (req, res) => {});

// PATCH /users/me
router.patch("/me", verifyToken, (req, res) => {});

// GET /users/me/addresses
router.get("/me/addresses", verifyToken, (req, res) => {});

// POST /users/me/addresses
router.post("/me/addresses", verifyToken, (req, res) => {});

// PUT /users/me/addresses/:id
router.put("/me/addresses/:id", verifyToken, (req, res) => {});

// DELETE /users/me/addresses/:id
router.delete("/me/addresses/:id", verifyToken, (req, res) => {});

module.exports = router;
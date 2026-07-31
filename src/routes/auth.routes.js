// src/routes/auth.routes.js
const express = require("express");
const router = express.Router();
const authController = require("../controllers/auth.controller");
const { protect } = require("../middleware/auth");

// Register
router.post("/register", authController.register);

// Login
router.post("/login", authController.login);

// Current user
router.get("/me", protect, authController.me);

// Update profile
router.put("/profile", protect, authController.updateProfile);

module.exports = router;

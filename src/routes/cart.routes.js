// src/routes/cart.routes.js
const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth");
const cartController = require("../controllers/cart.controller");

// All cart routes are protected
router.use(protect);

router.get("/", cartController.getCart);
router.post("/add", cartController.addToCart);
router.put("/update/:itemId", cartController.updateCartItem);
router.delete("/remove/:itemId", cartController.removeFromCart);
router.delete("/clear", cartController.clearCart);
router.post("/apply-coupon", cartController.applyCoupon);
router.delete("/remove-coupon", cartController.removeCoupon);

module.exports = router;

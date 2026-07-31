// src/routes/wishlist.routes.js
const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth");
const wishlistController = require("../controllers/wishlist.controller");

router.use(protect);

router.get("/", wishlistController.getWishlist);
router.post("/add/:productId", wishlistController.addToWishlist);
router.delete("/remove/:productId", wishlistController.removeFromWishlist);
router.delete("/clear", wishlistController.clearWishlist);

module.exports = router;

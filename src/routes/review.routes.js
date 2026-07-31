// src/routes/review.routes.js
const express = require("express");
const router = express.Router();
const { protect, admin } = require("../middleware/auth");
const reviewController = require("../controllers/review.controller");
const { uploadMultiple, handleUploadError } = require("../middleware/upload");

// Public routes
router.get("/product/:productId", reviewController.getProductReviews);
router.get("/:id", reviewController.getReviewById);

// Protected routes
router.post(
  "/",
  protect,
  uploadMultiple("images", 3),
  handleUploadError,
  reviewController.createReview,
);

router.put("/:id", protect, reviewController.updateReview);
router.delete("/:id", protect, reviewController.deleteReview);
router.post("/:id/helpful", protect, reviewController.markHelpful);
router.post("/:id/report", protect, reviewController.reportReview);

// Admin routes
router.get("/admin/all", protect, admin, reviewController.getAllReviews);
router.put(
  "/admin/:id/status",
  protect,
  admin,
  reviewController.updateReviewStatus,
);
router.delete("/admin/:id", protect, admin, reviewController.deleteReviewAdmin);

module.exports = router;

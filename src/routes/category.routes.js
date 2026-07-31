// src/routes/category.routes.js
const express = require("express");
const router = express.Router();
const { protect, admin } = require("../middleware/auth");
const categoryController = require("../controllers/category.controller");
const { uploadSingle, handleUploadError } = require("../middleware/upload");

// Public routes
router.get("/", categoryController.getCategories);
router.get("/featured", categoryController.getFeaturedCategories);
router.get("/tree", categoryController.getCategoryTree);
router.get("/:id", categoryController.getCategoryById);
router.get("/:slug/products", categoryController.getCategoryProducts);

// Admin routes
router.post(
  "/",
  protect,
  admin,
  uploadSingle("image"),
  handleUploadError,
  categoryController.createCategory,
);

router.put(
  "/:id",
  protect,
  admin,
  uploadSingle("image"),
  handleUploadError,
  categoryController.updateCategory,
);

router.delete("/:id", protect, admin, categoryController.deleteCategory);
router.put("/:id/featured", protect, admin, categoryController.toggleFeatured);

module.exports = router;

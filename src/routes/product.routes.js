// src/routes/product.routes.js
const express = require("express");
const router = express.Router();
const { protect, admin } = require("../middleware/auth");
const { validate, validateProduct } = require("../middleware/validator");
const productController = require("../controllers/product.controller");
const { uploadMultiple, handleUploadError } = require("../middleware/upload");

// Public routes
router.get("/", productController.getProducts);
router.get("/featured", productController.getFeaturedProducts);
router.get("/best-sellers", productController.getBestSellers);
router.get("/new-arrivals", productController.getNewArrivals);
router.get("/search", productController.searchProducts);
router.get("/slug/:slug", productController.getProductBySlug);
router.get("/category/:categoryId", productController.getProductsByCategory);
router.get("/related/:productId", productController.getRelatedProducts);
router.get("/:id", productController.getProductById);

// Admin routes
router.post(
  "/",
  protect,
  admin,
  uploadMultiple("images", 5),
  handleUploadError,
  validateProduct.create,
  validate,
  productController.createProduct,
);

router.put(
  "/:id",
  protect,
  admin,
  uploadMultiple("images", 5),
  handleUploadError,
  validateProduct.update,
  validate,
  productController.updateProduct,
);

router.delete("/:id", protect, admin, productController.deleteProduct);
router.put("/:id/inventory", protect, admin, productController.updateInventory);
router.put("/:id/featured", protect, admin, productController.toggleFeatured);
router.put(
  "/:id/status",
  protect,
  admin,
  productController.updateProductStatus,
);

module.exports = router;

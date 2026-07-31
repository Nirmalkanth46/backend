// src/routes/admin.routes.js
const express = require("express");
const router = express.Router();
const { protect, admin } = require("../middleware/auth");
const adminController = require("../controllers/admin.controller");

// All admin routes require authentication and admin role
router.use(protect, admin);

// Dashboard
router.get("/dashboard/stats", adminController.getDashboardStats);
router.get("/dashboard/revenue", adminController.getRevenueStats);
router.get("/dashboard/charts", adminController.getChartData);

// User management
router.get("/users", adminController.getAllUsers);
router.get("/users/:id", adminController.getUserById);
router.put("/users/:id/role", adminController.updateUserRole);
router.put("/users/:id/status", adminController.updateUserStatus);
router.delete("/users/:id", adminController.deleteUser);

// Product management (admin specific)
router.get("/products", adminController.getAllProductsAdmin);
router.put("/products/:id/featured", adminController.toggleProductFeatured);
router.put("/products/:id/best-seller", adminController.toggleBestSeller);

// Order management (admin specific)
router.get("/orders", adminController.getAllOrdersAdmin);
router.put("/orders/:id/status", adminController.updateOrderStatusAdmin);
router.put("/orders/:id/assign", adminController.assignOrder);

// Analytics
router.get("/analytics/sales", adminController.getSalesAnalytics);
router.get("/analytics/top-products", adminController.getTopProducts);
router.get("/analytics/categories", adminController.getCategoryAnalytics);
router.get("/analytics/customers", adminController.getCustomerAnalytics);

// Reports
router.get("/reports/sales", adminController.generateSalesReport);
router.get("/reports/inventory", adminController.generateInventoryReport);
router.get("/reports/customers", adminController.generateCustomerReport);

// System
router.get("/system/health", adminController.getSystemHealth);
router.post("/system/clear-cache", adminController.clearCache);

module.exports = router;

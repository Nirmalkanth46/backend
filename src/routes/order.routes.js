// src/routes/order.routes.js
const express = require("express");
const router = express.Router();
const { protect, admin } = require("../middleware/auth");
const { validate, validateOrder } = require("../middleware/validator");
const orderController = require("../controllers/order.controller");

// User routes
router.use(protect);

router.post("/", validateOrder.create, validate, orderController.createOrder);
router.get("/", orderController.getUserOrders);
router.get("/:id", orderController.getOrderById);
router.put("/:id/cancel", orderController.cancelOrder);
router.post("/:id/payment", orderController.processPayment);
router.get("/:id/invoice", orderController.generateInvoice);
router.post("/:id/return", orderController.requestReturn);

// Admin routes
router.get("/admin/all", protect, admin, orderController.getAllOrders);
router.put(
  "/admin/:id/status",
  protect,
  admin,
  orderController.updateOrderStatus,
);
router.put(
  "/admin/:id/shipping",
  protect,
  admin,
  orderController.updateShipping,
);
router.put("/admin/:id/refund", protect, admin, orderController.processRefund);

module.exports = router;

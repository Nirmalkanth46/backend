// src/routes/payment.routes.js
const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth");
const paymentController = require("../controllers/payment.controller");

router.use(protect);

router.post("/create-intent", paymentController.createPaymentIntent);
router.post("/confirm", paymentController.confirmPayment);
router.get("/:id/status", paymentController.getPaymentStatus);
router.post("/:id/refund", paymentController.refundPayment);
router.get("/:id/receipt", paymentController.generateReceipt);

module.exports = router;

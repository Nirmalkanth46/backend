// src/controllers/payment.controller.js
const Payment = require("../models/Payment.model");
const Order = require("../models/Order.model");
const paymentService = require("../services/payment.service");
const { AppError } = require("../middleware/errorHandler");

// @desc    Create payment intent
// @route   POST /api/v1/payments/create-intent
exports.createPaymentIntent = async (req, res) => {
  try {
    const { orderId, paymentMethod } = req.body;

    const order = await Order.findById(orderId);
    if (!order) {
      throw new AppError("Order not found", 404);
    }

    if (order.user.toString() !== req.user._id.toString()) {
      throw new AppError("Not authorized", 403);
    }

    const result = await paymentService.createPaymentIntent(
      order,
      paymentMethod,
    );

    res.status(200).json({
      status: "success",
      data: result,
    });
  } catch (error) {
    console.error("Create payment intent error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to create payment intent",
    });
  }
};

// @desc    Confirm payment
// @route   POST /api/v1/payments/confirm
exports.confirmPayment = async (req, res) => {
  try {
    const { paymentIntentId } = req.body;

    const payment = await paymentService.confirmPayment(paymentIntentId);

    res.status(200).json({
      status: "success",
      message: "Payment confirmed",
      data: { payment },
    });
  } catch (error) {
    console.error("Confirm payment error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to confirm payment",
    });
  }
};

// @desc    Get payment status
// @route   GET /api/v1/payments/:id/status
exports.getPaymentStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const payment = await Payment.findById(id);
    if (!payment) {
      throw new AppError("Payment not found", 404);
    }

    // Check authorization
    const order = await Order.findById(payment.order);
    if (
      order.user.toString() !== req.user._id.toString() &&
      req.user.role !== "admin"
    ) {
      throw new AppError("Not authorized", 403);
    }

    const status = await paymentService.getPaymentStatus(id);

    res.status(200).json({
      status: "success",
      data: { status },
    });
  } catch (error) {
    console.error("Get payment status error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to get payment status",
    });
  }
};

// @desc    Refund payment
// @route   POST /api/v1/payments/:id/refund
exports.refundPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { amount, reason } = req.body;

    const payment = await Payment.findById(id);
    if (!payment) {
      throw new AppError("Payment not found", 404);
    }

    // Check authorization
    const order = await Order.findById(payment.order);
    if (req.user.role !== "admin") {
      throw new AppError("Only admins can process refunds", 403);
    }

    const refund = await paymentService.refundPayment(
      id,
      amount || payment.amount,
      reason,
    );

    res.status(200).json({
      status: "success",
      message: "Refund processed",
      data: { refund },
    });
  } catch (error) {
    console.error("Refund payment error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to process refund",
    });
  }
};

// @desc    Generate receipt
// @route   GET /api/v1/payments/:id/receipt
exports.generateReceipt = async (req, res) => {
  try {
    const { id } = req.params;

    const payment = await Payment.findById(id)
      .populate("user", "firstName lastName email")
      .populate("order");

    if (!payment) {
      throw new AppError("Payment not found", 404);
    }

    // Check authorization
    if (
      payment.user._id.toString() !== req.user._id.toString() &&
      req.user.role !== "admin"
    ) {
      throw new AppError("Not authorized", 403);
    }

    const receipt = await paymentService.generateReceipt(id);

    res.status(200).json({
      status: "success",
      data: { receipt },
    });
  } catch (error) {
    console.error("Generate receipt error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to generate receipt",
    });
  }
};

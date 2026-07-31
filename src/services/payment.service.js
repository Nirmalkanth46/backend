// src/services/payment.service.js
const stripe = require("../config/stripe.config");
const Payment = require("../models/Payment.model");
const Order = require("../models/Order.model");
const AppError = require("../middleware/errorHandler").AppError;

class PaymentService {
  // Create payment intent
  async createPaymentIntent(order, paymentMethod) {
    try {
      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(order.total * 100), // Convert to cents
        currency: "inr",
        payment_method_types: ["card"],
        metadata: {
          orderId: order._id.toString(),
          orderNumber: order.orderNumber,
          userId: order.user.toString(),
        },
        description: `Order ${order.orderNumber}`,
      });

      // Save payment record
      const payment = await Payment.create({
        user: order.user,
        order: order._id,
        amount: order.total,
        currency: "INR",
        method: paymentMethod,
        status: "pending",
        transactionId: paymentIntent.id,
        metadata: {
          clientSecret: paymentIntent.client_secret,
        },
      });

      return {
        clientSecret: paymentIntent.client_secret,
        paymentId: payment._id,
        transactionId: paymentIntent.id,
      };
    } catch (error) {
      console.error("Payment intent creation error:", error);
      throw new AppError("Payment processing failed", 500);
    }
  }

  // Confirm payment
  async confirmPayment(paymentIntentId) {
    try {
      const paymentIntent =
        await stripe.paymentIntents.retrieve(paymentIntentId);

      const payment = await Payment.findOne({ transactionId: paymentIntentId });
      if (!payment) {
        throw new AppError("Payment not found", 404);
      }

      // Update payment status
      payment.status =
        paymentIntent.status === "succeeded" ? "completed" : "failed";
      payment.gatewayResponse = paymentIntent;
      await payment.save();

      // Update order payment status
      if (payment.status === "completed") {
        await Order.findByIdAndUpdate(payment.order, {
          "payment.status": "paid",
          "payment.paidAt": new Date(),
          "payment.transactionId": paymentIntentId,
          status: "confirmed",
        });
      }

      return payment;
    } catch (error) {
      console.error("Payment confirmation error:", error);
      throw new AppError("Payment confirmation failed", 500);
    }
  }

  // Refund payment
  async refundPayment(paymentId, amount, reason) {
    try {
      const payment = await Payment.findById(paymentId);
      if (!payment) {
        throw new AppError("Payment not found", 404);
      }

      const refund = await stripe.refunds.create({
        payment_intent: payment.transactionId,
        amount: Math.round(amount * 100),
        reason: reason || "requested_by_customer",
      });

      // Update payment
      payment.status =
        amount === payment.amount ? "refunded" : "partially_refunded";
      payment.refund = {
        amount,
        reason,
        transactionId: refund.id,
        processedAt: new Date(),
      };
      await payment.save();

      // Update order
      await Order.findByIdAndUpdate(payment.order, {
        "payment.status": payment.status,
        "payment.refundedAt": new Date(),
        "payment.refundAmount": amount,
      });

      return payment;
    } catch (error) {
      console.error("Refund error:", error);
      throw new AppError("Refund processing failed", 500);
    }
  }

  // Get payment status
  async getPaymentStatus(paymentId) {
    const payment = await Payment.findById(paymentId);
    if (!payment) {
      throw new AppError("Payment not found", 404);
    }
    return payment.status;
  }

  // Create COD payment
  async createCODPayment(order) {
    const payment = await Payment.create({
      user: order.user,
      order: order._id,
      amount: order.total,
      currency: "INR",
      method: "cod",
      status: "pending",
      transactionId: `COD-${order.orderNumber}`,
    });

    return payment;
  }

  // Generate payment receipt
  async generateReceipt(paymentId) {
    const payment = await Payment.findById(paymentId)
      .populate("order")
      .populate("user", "firstName lastName email");

    if (!payment) {
      throw new AppError("Payment not found", 404);
    }

    // Generate receipt HTML/PDF
    // This would use a PDF generation library like pdfkit or html-pdf
    // For now, return payment data
    return payment;
  }
}

module.exports = new PaymentService();

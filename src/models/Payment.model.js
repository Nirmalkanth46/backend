// src/models/Payment.model.js
const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: "INR",
    },
    method: {
      type: String,
      enum: [
        "credit_card",
        "debit_card",
        "upi",
        "net_banking",
        "cod",
        "wallet",
      ],
      required: true,
    },
    status: {
      type: String,
      enum: [
        "pending",
        "processing",
        "completed",
        "failed",
        "refunded",
        "partially_refunded",
      ],
      default: "pending",
    },
    transactionId: {
      type: String,
      unique: true,
      sparse: true,
    },
    paymentDetails: {
      cardType: String,
      lastFourDigits: String,
      bankName: String,
      upiId: String,
    },
    gatewayResponse: mongoose.Schema.Types.Mixed,
    refund: {
      amount: Number,
      reason: String,
      transactionId: String,
      processedAt: Date,
    },
    receipt: {
      url: String,
      generatedAt: Date,
    },
    metadata: mongoose.Schema.Types.Mixed,
  },
  {
    timestamps: true,
  },
);

// Generate receipt number
paymentSchema.pre("save", function (next) {
  if (this.isNew && !this.transactionId) {
    const date = new Date();
    const timestamp = date.getTime().toString(36);
    const random = Math.random().toString(36).substr(2, 6).toUpperCase();
    this.transactionId = `TXN-${timestamp}-${random}`;
  }
  next();
});

module.exports = mongoose.model("Payment", paymentSchema);

// src/models/Order.model.js
const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      default: function () {
        const date = new Date();
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        const random = Math.floor(Math.random() * 10000)
          .toString()
          .padStart(4, "0");
        return `ORD-${year}${month}${day}-${random}`;
      },
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    items: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },
        name: String,
        sku: String,
        image: String,
        quantity: {
          type: Number,
          required: true,
          min: 1,
        },
        price: {
          type: Number,
          required: true,
        },
        total: {
          type: Number,
          required: true,
        },
        attributes: {
          color: String,
          size: String,
        },
      },
    ],
    subtotal: {
      type: Number,
      required: true,
    },
    discount: {
      type: Number,
      default: 0,
    },
    coupon: {
      code: String,
      discount: Number,
      type: String,
    },
    shipping: {
      method: String,
      cost: {
        type: Number,
        default: 0,
      },
      address: {
        street: { type: String, required: true },
        city: { type: String, required: true },
        state: { type: String, required: true },
        postalCode: { type: String, required: true },
        country: { type: String, required: true },
        phone: String,
      },
      tracking: {
        number: String,
        carrier: String,
        url: String,
        estimatedDelivery: Date,
        status: {
          type: String,
          enum: ["pending", "processing", "shipped", "delivered", "failed"],
          default: "pending",
        },
        updatedAt: Date,
      },
    },
    payment: {
      method: {
        type: String,
        enum: [
          "credit_card",
          "debit_card",
          "upi",
          "net_banking",
          "cod",
          "razorpay",
          "wallet",
        ],
        required: true,
      },
      status: {
        type: String,
        enum: ["pending", "paid", "failed", "refunded", "partially_refunded"],
        default: "pending",
      },
      transactionId: String,
      paymentId: String,
      paidAt: Date,
      refundedAt: Date,
      refundAmount: Number,
    },
    total: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: [
        "pending",
        "confirmed",
        "packed",
        "processing",
        "shipped",
        "out for delivery",
        "delivered",
        "cancelled",
        "returned",
        "refunded",
      ],
      default: "pending",
    },
    history: [
      {
        status: String,
        comment: String,
        updatedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        timestamp: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    notes: String,
    invoice: {
      url: String,
      generatedAt: Date,
    },
    cancellation: {
      reason: String,
      cancelledAt: Date,
      cancelledBy: String,
    },
    return: {
      reason: String,
      status: String,
      requestedAt: Date,
      approvedAt: Date,
      refundAmount: Number,
    },
  },
  {
    timestamps: true,
  },
);

// Pre-validate middleware to generate order number before schema validation
orderSchema.pre("validate", function (next) {
  if (this.isNew && !this.orderNumber) {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const random = Math.floor(Math.random() * 10000)
      .toString()
      .padStart(4, "0");
    this.orderNumber = `ORD-${year}${month}${day}-${random}`;
  }
  next();
});

// Update total before save
orderSchema.pre("save", function (next) {
  this.total = (this.subtotal || 0) - (this.discount || 0) + (this.shipping?.cost || 0);
  next();
});

// Add to history
orderSchema.methods.addHistory = function (status, comment, user) {
  this.history.push({
    status,
    comment,
    updatedBy: user,
  });
  this.status = status;
  return this.save();
};

module.exports = mongoose.model("Order", orderSchema);

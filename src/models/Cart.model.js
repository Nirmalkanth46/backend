// src/models/Cart.model.js
const mongoose = require("mongoose");

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    items: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },
        quantity: {
          type: Number,
          required: true,
          min: 1,
          default: 1,
        },
        attributes: {
          color: String,
          size: String,
        },
        addedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    subtotal: {
      type: Number,
      default: 0,
    },
    discount: {
      type: Number,
      default: 0,
    },
    coupon: {
      code: String,
      discount: Number,
    },
    total: {
      type: Number,
      default: 0,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(+new Date() + 7 * 24 * 60 * 60 * 1000), // 7 days
    },
  },
  {
    timestamps: true,
  },
);

// Calculate totals before save
cartSchema.pre("save", async function (next) {
  if (this.isModified("items") || this.isModified("discount")) {
    const populatedCart = await this.populate("items.product");
    this.subtotal = populatedCart.items.reduce((total, item) => {
      return total + item.product.price * item.quantity;
    }, 0);
    this.total = this.subtotal - this.discount;
  }
  next();
});

// Check if cart is expired
cartSchema.virtual("isExpired").get(function () {
  return new Date() > this.expiresAt;
});

module.exports = mongoose.model("Cart", cartSchema);

// src/models/Coupon.model.js
const mongoose = require("mongoose");

const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, "Coupon code is required"],
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    discountType: {
      type: String,
      enum: ["percentage", "fixed"],
      required: true,
      lowercase: true,
    },
    discountValue: {
      type: Number,
      required: true,
      min: 0,
    },
    minimumOrderAmount: {
      type: Number,
      default: 0,
    },
    maximumDiscountAmount: {
      type: Number,
    },
    usageLimit: {
      type: Number,
      default: 100,
    },
    usedCount: {
      type: Number,
      default: 0,
    },
    perUserLimit: {
      type: Number,
      default: 10,
    },
    usersUsed: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        count: {
          type: Number,
          default: 0,
        },
        lastUsed: Date,
      },
    ],
    startDate: {
      type: Date,
      default: Date.now,
    },
    endDate: {
      type: Date,
      default: () => new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year from now
    },
    applicableProducts: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
      },
    ],
    applicableCategories: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Category",
      },
    ],
    excludedProducts: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
      },
    ],
    userGroups: {
      type: [String],
      enum: ["new", "existing", "premium"],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isFirstOrderOnly: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  },
);

// Check if coupon is valid
couponSchema.methods.isValid = function (userId, subtotal = 0) {
  const now = new Date();

  // Check active status
  if (!this.isActive) return { valid: false, reason: "Voucher code is inactive or disabled" };

  // Check date range
  if (this.startDate && now < this.startDate)
    return { valid: false, reason: "Voucher is not yet active" };
  if (this.endDate && now > this.endDate) return { valid: false, reason: "Voucher code has expired" };

  // Check usage limit
  if (this.usageLimit && this.usedCount >= this.usageLimit) {
    return { valid: false, reason: "Voucher usage limit has been reached" };
  }

  // Check minimum order amount
  if (subtotal > 0 && this.minimumOrderAmount && subtotal < this.minimumOrderAmount) {
    return { valid: false, reason: `Minimum order amount of ₹${this.minimumOrderAmount} required` };
  }

  // Check per user limit
  if (userId) {
    const userUsage = this.usersUsed.find(
      (u) => u.user && u.user.toString() === userId.toString(),
    );
    if (userUsage && userUsage.count >= this.perUserLimit) {
      return { valid: false, reason: "You have reached your personal usage limit for this voucher" };
    }
  }

  return { valid: true };
};

module.exports = mongoose.model("Coupon", couponSchema);

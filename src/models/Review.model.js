// src/models/Review.model.js
const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    title: {
      type: String,
      trim: true,
      maxLength: [100, "Title cannot exceed 100 characters"],
    },
    comment: {
      type: String,
      required: [true, "Review comment is required"],
      maxLength: [1000, "Comment cannot exceed 1000 characters"],
    },
    images: [
      {
        url: String,
        caption: String,
      },
    ],
    verified: {
      type: Boolean,
      default: false,
    },
    helpfulCount: {
      type: Number,
      default: 0,
    },
    helpfulUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    reported: {
      type: Boolean,
      default: false,
    },
    reportReason: String,
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "deleted"],
      default: "pending",
    },
    adminResponse: {
      comment: String,
      respondedAt: Date,
    },
  },
  {
    timestamps: true,
  },
);

// Ensure one review per user per product
reviewSchema.index({ product: 1, user: 1 }, { unique: true });

// Pre-save middleware
reviewSchema.pre("save", async function (next) {
  if (this.isNew || this.isModified("status")) {
    const Product = mongoose.model("Product");
    const product = await Product.findById(this.product);
    if (product) {
      // Update product ratings
      const stats = await mongoose.model("Review").aggregate([
        { $match: { product: this.product, status: "approved" } },
        {
          $group: {
            _id: "$product",
            average: { $avg: "$rating" },
            count: { $sum: 1 },
            distribution: {
              $push: "$rating",
            },
          },
        },
      ]);

      if (stats.length > 0) {
        const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        stats[0].distribution.forEach((r) => {
          distribution[r] = (distribution[r] || 0) + 1;
        });

        product.ratings = {
          average: Math.round(stats[0].average * 10) / 10,
          count: stats[0].count,
          distribution,
        };
        await product.save();
      }
    }
  }
  next();
});

module.exports = mongoose.model("Review", reviewSchema);

// src/models/Product.model.js
const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      maxLength: [100, "Product name cannot exceed 100 characters"],
      index: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      required: [true, "Product description is required"],
      maxLength: [5000, "Description cannot exceed 5000 characters"],
    },
    shortDescription: {
      type: String,
      maxLength: [200, "Short description cannot exceed 200 characters"],
    },
    price: {
      type: Number,
      required: [true, "Product price is required"],
      min: [0, "Price cannot be negative"],
    },
    comparePrice: {
      type: Number,
      min: [0, "Compare price cannot be negative"],
    },
    costPrice: {
      type: Number,
      min: [0, "Cost price cannot be negative"],
    },
    sku: {
      type: String,
      unique: true,
      trim: true,
    },
    brand: {
      type: String,
      trim: true,
      index: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: [true, "Category is required"],
    },
    subCategory: {
      type: String,
      trim: true,
    },
    images: [
      {
        url: { type: String, required: true },
        alt: { type: String },
        isMain: { type: Boolean, default: false },
      },
    ],
    video: {
      type: String,
    },
    tags: [
      {
        type: String,
        trim: true,
      },
    ],
    attributes: {
      color: [String],
      size: [String],
      material: String,
      weight: String,
      dimensions: {
        length: Number,
        width: Number,
        height: Number,
        unit: { type: String, default: "cm" },
      },
    },
    inventory: {
      quantity: {
        type: Number,
        required: true,
        min: [0, "Quantity cannot be negative"],
        default: 0,
      },
      lowStockThreshold: {
        type: Number,
        default: 10,
      },
      status: {
        type: String,
        enum: ["in-stock", "out-of-stock", "pre-order", "discontinued"],
        default: "in-stock",
      },
      warehouseLocation: String,
    },
    ratings: {
      average: {
        type: Number,
        default: 0,
        min: 0,
        max: 5,
      },
      count: {
        type: Number,
        default: 0,
      },
      distribution: {
        1: { type: Number, default: 0 },
        2: { type: Number, default: 0 },
        3: { type: Number, default: 0 },
        4: { type: Number, default: 0 },
        5: { type: Number, default: 0 },
      },
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isBestSeller: {
      type: Boolean,
      default: false,
    },
    isNew: {
      type: Boolean,
      default: true,
    },
    discount: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    discountStartDate: Date,
    discountEndDate: Date,
    views: {
      type: Number,
      default: 0,
    },
    soldCount: {
      type: Number,
      default: 0,
    },
    metaTitle: String,
    metaDescription: String,
    metaKeywords: [String],
    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// Indexes for better query performance
productSchema.index({ category: 1, price: 1 });
productSchema.index({ brand: 1, isFeatured: 1 });
productSchema.index({ "inventory.status": 1 });

// Calculate discount percentage
productSchema.virtual("discountPercentage").get(function () {
  if (this.comparePrice && this.comparePrice > this.price) {
    return Math.round(
      ((this.comparePrice - this.price) / this.comparePrice) * 100,
    );
  }
  return 0;
});

// Check if product is in stock
productSchema.virtual("isInStock").get(function () {
  return this.inventory.quantity > 0 && this.inventory.status === "in-stock";
});

// Get main image
productSchema.virtual("mainImage").get(function () {
  const main = this.images.find((img) => img.isMain);
  return main ? main.url : this.images[0] ? this.images[0].url : null;
});

// Pre-validate middleware to set slug
productSchema.pre("validate", function (next) {
  if (this.name && (!this.slug || this.isModified("name"))) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }
  next();
});

// Update product status based on inventory
productSchema.pre("save", function (next) {
  if (this.inventory.quantity === 0) {
    this.inventory.status = "out-of-stock";
  } else if (
    this.inventory.quantity > 0 &&
    this.inventory.status === "out-of-stock"
  ) {
    this.inventory.status = "in-stock";
  }
  next();
});

module.exports = mongoose.model("Product", productSchema);

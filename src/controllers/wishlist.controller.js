// src/controllers/wishlist.controller.js
const Wishlist = require("../models/Wishlist.model");
const Product = require("../models/Product.model");
const { AppError } = require("../middleware/errorHandler");

// @desc    Get wishlist
// @route   GET /api/v1/wishlist
exports.getWishlist = async (req, res) => {
  try {
    let wishlist = await Wishlist.findOne({ user: req.user._id }).populate(
      "items.product",
      "name price images slug brand inventory",
    );

    if (!wishlist) {
      wishlist = await Wishlist.create({
        user: req.user._id,
        items: [],
      });
    }

    res.status(200).json({
      status: "success",
      data: { wishlist },
    });
  } catch (error) {
    console.error("Get wishlist error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch wishlist",
    });
  }
};

// @desc    Add to wishlist
// @route   POST /api/v1/wishlist/add/:productId
exports.addToWishlist = async (req, res) => {
  try {
    const { productId } = req.params;

    const product = await Product.findById(productId);
    if (!product) {
      throw new AppError("Product not found", 404);
    }

    let wishlist = await Wishlist.findOne({ user: req.user._id });
    if (!wishlist) {
      wishlist = await Wishlist.create({
        user: req.user._id,
        items: [],
      });
    }

    // Check if already in wishlist
    const exists = wishlist.items.some(
      (item) => item.product.toString() === productId,
    );

    if (exists) {
      throw new AppError("Product already in wishlist", 400);
    }

    wishlist.items.push({
      product: productId,
      addedAt: new Date(),
    });

    await wishlist.save();
    await wishlist.populate("items.product", "name price images slug");

    res.status(200).json({
      status: "success",
      message: "Added to wishlist",
      data: { wishlist },
    });
  } catch (error) {
    console.error("Add to wishlist error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to add to wishlist",
    });
  }
};

// @desc    Remove from wishlist
// @route   DELETE /api/v1/wishlist/remove/:productId
exports.removeFromWishlist = async (req, res) => {
  try {
    const { productId } = req.params;

    const wishlist = await Wishlist.findOne({ user: req.user._id });
    if (!wishlist) {
      throw new AppError("Wishlist not found", 404);
    }

    wishlist.items = wishlist.items.filter(
      (item) => item.product.toString() !== productId,
    );

    await wishlist.save();

    res.status(200).json({
      status: "success",
      message: "Removed from wishlist",
      data: { wishlist },
    });
  } catch (error) {
    console.error("Remove from wishlist error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to remove from wishlist",
    });
  }
};

// @desc    Clear wishlist
// @route   DELETE /api/v1/wishlist/clear
exports.clearWishlist = async (req, res) => {
  try {
    const wishlist = await Wishlist.findOne({ user: req.user._id });
    if (!wishlist) {
      throw new AppError("Wishlist not found", 404);
    }

    wishlist.items = [];
    await wishlist.save();

    res.status(200).json({
      status: "success",
      message: "Wishlist cleared",
      data: { wishlist },
    });
  } catch (error) {
    console.error("Clear wishlist error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to clear wishlist",
    });
  }
};


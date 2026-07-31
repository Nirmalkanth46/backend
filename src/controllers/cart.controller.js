// src/controllers/cart.controller.js
const Cart = require("../models/Cart.model");
const Product = require("../models/Product.model");
const couponService = require("../services/coupon.service");
const { AppError } = require("../middleware/errorHandler");

// @desc    Get user cart
// @route   GET /api/v1/cart
exports.getCart = async (req, res) => {
  try {
    let cart = await Cart.findOne({ user: req.user._id }).populate(
      "items.product",
      "name price images slug inventory",
    );

    if (!cart) {
      cart = await Cart.create({
        user: req.user._id,
        items: [],
      });
    }

    res.status(200).json({
      status: "success",
      data: { cart },
    });
  } catch (error) {
    console.error("Get cart error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch cart",
    });
  }
};

// @desc    Add item to cart
// @route   POST /api/v1/cart/add
exports.addToCart = async (req, res) => {
  try {
    const { productId, quantity = 1, attributes = {} } = req.body;

    // Validate product
    const product = await Product.findById(productId);
    if (!product) {
      throw new AppError("Product not found", 404);
    }

    // Check stock
    if (product.inventory.quantity < quantity) {
      throw new AppError("Insufficient stock available", 400);
    }

    // Find or create cart
    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = await Cart.create({
        user: req.user._id,
        items: [],
      });
    }

    // Check if item already exists in cart
    const existingItemIndex = cart.items.findIndex(
      (item) => item.product.toString() === productId,
    );

    if (existingItemIndex > -1) {
      // Update quantity
      const newQuantity = cart.items[existingItemIndex].quantity + quantity;

      // Check stock
      if (product.inventory.quantity < newQuantity) {
        throw new AppError("Insufficient stock available", 400);
      }

      cart.items[existingItemIndex].quantity = newQuantity;
    } else {
      // Add new item
      cart.items.push({
        product: productId,
        quantity,
        attributes,
      });
    }

    await cart.save();

    // Populate cart
    await cart.populate("items.product", "name price images slug");

    res.status(200).json({
      status: "success",
      message: "Item added to cart",
      data: { cart },
    });
  } catch (error) {
    console.error("Add to cart error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to add item to cart",
    });
  }
};

// @desc    Update cart item
// @route   PUT /api/v1/cart/update/:itemId
exports.updateCartItem = async (req, res) => {
  try {
    const { itemId } = req.params;
    const { quantity, attributes } = req.body;

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      throw new AppError("Cart not found", 404);
    }

    const itemIndex = cart.items.findIndex(
      (item) => item._id.toString() === itemId,
    );

    if (itemIndex === -1) {
      throw new AppError("Item not found in cart", 404);
    }

    // Validate product stock
    const product = await Product.findById(cart.items[itemIndex].product);
    if (product && product.inventory.quantity < quantity) {
      throw new AppError("Insufficient stock available", 400);
    }

    // Update item
    if (quantity) cart.items[itemIndex].quantity = quantity;
    if (attributes) cart.items[itemIndex].attributes = attributes;

    await cart.save();
    await cart.populate("items.product", "name price images slug");

    res.status(200).json({
      status: "success",
      message: "Cart updated",
      data: { cart },
    });
  } catch (error) {
    console.error("Update cart error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to update cart",
    });
  }
};

// @desc    Remove item from cart
// @route   DELETE /api/v1/cart/remove/:itemId
exports.removeFromCart = async (req, res) => {
  try {
    const { itemId } = req.params;

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      throw new AppError("Cart not found", 404);
    }

    cart.items = cart.items.filter((item) => item._id.toString() !== itemId);

    await cart.save();
    await cart.populate("items.product", "name price images slug");

    res.status(200).json({
      status: "success",
      message: "Item removed from cart",
      data: { cart },
    });
  } catch (error) {
    console.error("Remove from cart error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to remove item from cart",
    });
  }
};

// @desc    Clear cart
// @route   DELETE /api/v1/cart/clear
exports.clearCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      throw new AppError("Cart not found", 404);
    }

    cart.items = [];
    cart.coupon = undefined;
    cart.discount = 0;
    await cart.save();

    res.status(200).json({
      status: "success",
      message: "Cart cleared",
      data: { cart },
    });
  } catch (error) {
    console.error("Clear cart error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to clear cart",
    });
  }
};

// @desc    Apply coupon to cart
// @route   POST /api/v1/cart/apply-coupon
exports.applyCoupon = async (req, res) => {
  try {
    const { code } = req.body;

    const cart = await Cart.findOne({ user: req.user._id }).populate(
      "items.product",
      "price",
    );

    if (!cart || cart.items.length === 0) {
      throw new AppError("Cart is empty", 400);
    }

    // Calculate subtotal
    const subtotal = cart.items.reduce((total, item) => {
      return total + item.product.price * item.quantity;
    }, 0);

    // Validate and apply coupon
    const result = await couponService.applyCoupon(
      code,
      req.user._id,
      subtotal,
    );

    cart.coupon = {
      code: result.coupon.code,
      discount: result.discount,
    };
    cart.discount = result.discount;
    await cart.save();

    res.status(200).json({
      status: "success",
      message: "Coupon applied successfully",
      data: {
        cart,
        discount: result.discount,
      },
    });
  } catch (error) {
    console.error("Apply coupon error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to apply coupon",
    });
  }
};

// @desc    Remove coupon from cart
// @route   DELETE /api/v1/cart/remove-coupon
exports.removeCoupon = async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      throw new AppError("Cart not found", 404);
    }

    cart.coupon = undefined;
    cart.discount = 0;
    await cart.save();

    res.status(200).json({
      status: "success",
      message: "Coupon removed",
      data: { cart },
    });
  } catch (error) {
    console.error("Remove coupon error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to remove coupon",
    });
  }
};

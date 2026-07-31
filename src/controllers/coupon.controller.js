// src/controllers/coupon.controller.js
const Coupon = require("../models/Coupon.model");
const couponService = require("../services/coupon.service");
const { AppError } = require("../middleware/errorHandler");

// @desc    Validate coupon (GET /validate/:code or POST /validate)
// @route   GET /api/v1/coupons/validate/:code, POST /api/v1/coupons/validate
exports.validateCoupon = async (req, res) => {
  try {
    const code = req.params.code || req.body.code;
    const subtotal = req.query.subtotal || req.body.subtotal || 0;
    const userId = req.user ? req.user._id : null;

    if (!code) {
      throw new AppError("Please provide a voucher code", 400);
    }

    const result = await couponService.validateCoupon(
      code,
      userId,
      parseFloat(subtotal) || 0,
    );

    res.status(200).json({
      status: "success",
      message: "Voucher applied successfully",
      data: result,
    });
  } catch (error) {
    console.error("Validate voucher error:", error);
    res.status(error.statusCode || 400).json({
      status: "error",
      message: error.message || "Invalid voucher code",
    });
  }
};

// @desc    Get available coupons
// @route   GET /api/v1/coupons/available
exports.getAvailableCoupons = async (req, res) => {
  try {
    const userId = req.user ? req.user._id : null;
    const coupons = await couponService.getValidCoupons(userId);

    res.status(200).json({
      status: "success",
      data: { coupons },
    });
  } catch (error) {
    console.error("Get available coupons error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch vouchers",
    });
  }
};

// @desc    Get all coupons (Admin)
// @route   GET /api/v1/coupons, GET /api/v1/coupons/admin/all
exports.getAllCoupons = async (req, res) => {
  try {
    const { page = 1, limit = 50, isActive, search } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const query = {};
    if (isActive !== undefined && isActive !== "all") query.isActive = isActive === "true";

    if (search) {
      query.$or = [
        { code: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
      ];
    }

    const [coupons, total] = await Promise.all([
      Coupon.find(query).sort("-createdAt").skip(skip).limit(parseInt(limit)),
      Coupon.countDocuments(query),
    ]);

    res.status(200).json({
      status: "success",
      data: {
        coupons,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error("Get all coupons error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch vouchers",
    });
  }
};

// @desc    Get single coupon
// @route   GET /api/v1/coupons/:id
exports.getCouponById = async (req, res) => {
  try {
    const { id } = req.params;
    const coupon = await couponService.getCouponDetails(id);

    res.status(200).json({
      status: "success",
      data: { coupon },
    });
  } catch (error) {
    console.error("Get coupon by ID error:", error);
    res.status(error.statusCode || 404).json({
      status: "error",
      message: error.message || "Voucher not found",
    });
  }
};

// @desc    Create coupon
// @route   POST /api/v1/coupons, POST /api/v1/coupons/admin/create
exports.createCoupon = async (req, res) => {
  try {
    const couponData = {
      ...req.body,
      createdBy: req.user ? req.user._id : undefined,
    };

    const coupon = await couponService.createCoupon(couponData);

    res.status(201).json({
      status: "success",
      message: "Privilege voucher created successfully",
      data: { coupon },
    });
  } catch (error) {
    console.error("Create voucher error:", error);
    res.status(error.statusCode || 400).json({
      status: "error",
      message: error.message || "Failed to create voucher",
    });
  }
};

// @desc    Update coupon
// @route   PUT /api/v1/coupons/:id, PUT /api/v1/coupons/admin/:code
exports.updateCoupon = async (req, res) => {
  try {
    const { id, code } = req.params;
    const target = id || code;
    const updateData = req.body;

    const coupon = await couponService.updateCoupon(target, updateData);

    res.status(200).json({
      status: "success",
      message: "Voucher updated successfully",
      data: { coupon },
    });
  } catch (error) {
    console.error("Update voucher error:", error);
    res.status(error.statusCode || 400).json({
      status: "error",
      message: error.message || "Failed to update voucher",
    });
  }
};

// @desc    Delete coupon
// @route   DELETE /api/v1/coupons/:id, DELETE /api/v1/coupons/admin/:code
exports.deleteCoupon = async (req, res) => {
  try {
    const { id, code } = req.params;
    const target = id || code;

    await couponService.deleteCoupon(target);

    res.status(200).json({
      status: "success",
      message: "Voucher deleted successfully",
    });
  } catch (error) {
    console.error("Delete voucher error:", error);
    res.status(error.statusCode || 400).json({
      status: "error",
      message: error.message || "Failed to delete voucher",
    });
  }
};

// @desc    Toggle coupon active status
// @route   PUT /api/v1/coupons/:id/toggle, PUT /api/v1/coupons/admin/:code/toggle
exports.toggleCoupon = async (req, res) => {
  try {
    const { id, code } = req.params;
    const target = id || code;

    let coupon = null;
    const mongoose = require("mongoose");
    if (mongoose.Types.ObjectId.isValid(target)) {
      coupon = await Coupon.findById(target);
    }
    if (!coupon) {
      coupon = await Coupon.findOne({ code: String(target).toUpperCase() });
    }

    if (!coupon) {
      throw new AppError("Voucher not found", 404);
    }

    coupon.isActive = !coupon.isActive;
    await coupon.save();

    res.status(200).json({
      status: "success",
      message: `Voucher ${coupon.isActive ? "activated" : "deactivated"} successfully`,
      data: { coupon },
    });
  } catch (error) {
    console.error("Toggle voucher error:", error);
    res.status(error.statusCode || 400).json({
      status: "error",
      message: error.message || "Failed to toggle voucher status",
    });
  }
};

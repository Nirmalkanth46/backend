// src/services/coupon.service.js
const Coupon = require("../models/Coupon.model");
const AppError = require("../middleware/errorHandler").AppError;

class CouponService {
  normalizeCouponPayload(data) {
    const payload = { ...data };

    if (payload.code) {
      payload.code = String(payload.code).toUpperCase().trim();
    }

    if (payload.type) {
      const typeStr = String(payload.type).toLowerCase();
      if (typeStr.includes("percent")) {
        payload.discountType = "percentage";
      } else if (typeStr.includes("fixed")) {
        payload.discountType = "fixed";
      }
    }

    if (payload.discount && (payload.discountValue === undefined || isNaN(Number(payload.discountValue)))) {
      const discountStr = String(payload.discount).toUpperCase();
      if (discountStr.includes("%")) {
        payload.discountType = "percentage";
        const val = parseFloat(discountStr.replace(/[^0-9.]/g, ""));
        payload.discountValue = isNaN(val) ? 10 : val;
      } else {
        payload.discountType = "fixed";
        const val = parseFloat(discountStr.replace(/[^0-9.]/g, ""));
        payload.discountValue = isNaN(val) ? 100 : val;
      }
    }

    if (!payload.discountType) {
      payload.discountType = "percentage";
    } else {
      payload.discountType = payload.discountType.toLowerCase();
    }

    if (payload.discountValue !== undefined) {
      payload.discountValue = Number(payload.discountValue) || 0;
    } else {
      payload.discountValue = 10;
    }

    if (payload.usageLimit !== undefined) {
      payload.usageLimit = Number(payload.usageLimit) || 100;
    }

    if (payload.minimumOrderAmount !== undefined) {
      payload.minimumOrderAmount = Number(payload.minimumOrderAmount) || 0;
    }

    if (!payload.startDate) {
      payload.startDate = new Date();
    } else {
      payload.startDate = new Date(payload.startDate);
    }

    if (!payload.endDate) {
      payload.endDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    } else {
      payload.endDate = new Date(payload.endDate);
    }

    return payload;
  }

  // Validate coupon
  async validateCoupon(code, userId = null, subtotal = 0) {
    if (!code) {
      throw new AppError("Please enter a voucher code", 400);
    }

    const cleanCode = String(code).toUpperCase().trim();
    const coupon = await Coupon.findOne({ code: cleanCode });

    if (!coupon) {
      throw new AppError("Invalid voucher code", 404);
    }

    // Check validity
    const validation = coupon.isValid(userId, subtotal);
    if (!validation.valid) {
      throw new AppError(validation.reason, 400);
    }

    // Calculate discount
    let discount = 0;
    if (coupon.discountType === "percentage") {
      discount = Math.round((subtotal * coupon.discountValue) / 100);
      if (coupon.maximumDiscountAmount) {
        discount = Math.min(discount, coupon.maximumDiscountAmount);
      }
    } else {
      discount = Math.min(coupon.discountValue, subtotal);
    }

    return {
      coupon: {
        _id: coupon._id,
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        minimumOrderAmount: coupon.minimumOrderAmount,
        usageLimit: coupon.usageLimit,
        usedCount: coupon.usedCount,
        isActive: coupon.isActive,
      },
      discount,
      isValid: true,
    };
  }

  // Apply coupon to cart (returns discount details)
  async applyCoupon(code, userId, subtotal) {
    const result = await this.validateCoupon(code, userId, subtotal);
    return result;
  }

  // Record coupon usage when an order is completed
  async recordCouponUsage(code, userId) {
    if (!code) return;
    const cleanCode = String(code).toUpperCase().trim();
    
    await Coupon.findOneAndUpdate(
      { code: cleanCode },
      {
        $inc: { usedCount: 1 },
        ...(userId
          ? {
              $push: {
                usersUsed: {
                  user: userId,
                  count: 1,
                  lastUsed: new Date(),
                },
              },
            }
          : {}),
      },
    );
  }

  // Get all valid coupons
  async getValidCoupons(userId) {
    const now = new Date();
    const coupons = await Coupon.find({
      isActive: true,
      $or: [{ startDate: { $exists: false } }, { startDate: { $lte: now } }],
      $or: [{ endDate: { $exists: false } }, { endDate: { $gte: now } }],
    }).select("code description discountType discountValue minimumOrderAmount usageLimit usedCount isActive");

    return coupons.filter((coupon) => {
      if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) return false;
      if (userId && coupon.usersUsed && coupon.usersUsed.length > 0) {
        const userUsage = coupon.usersUsed.find(
          (u) => u.user && u.user.toString() === userId.toString(),
        );
        if (userUsage && userUsage.count >= coupon.perUserLimit) return false;
      }
      return true;
    });
  }

  // Get coupon details by ID or code
  async getCouponDetails(idOrCode) {
    let coupon = null;
    if (mongoose.Types.ObjectId.isValid(idOrCode)) {
      coupon = await Coupon.findById(idOrCode);
    }
    if (!coupon) {
      coupon = await Coupon.findOne({ code: String(idOrCode).toUpperCase().trim() });
    }
    if (!coupon) {
      throw new AppError("Voucher not found", 404);
    }
    return coupon;
  }

  // Create coupon
  async createCoupon(rawCouponData) {
    const couponData = this.normalizeCouponPayload(rawCouponData);

    const existingCoupon = await Coupon.findOne({
      code: couponData.code,
    });
    if (existingCoupon) {
      throw new AppError(`Voucher code '${couponData.code}' already exists`, 400);
    }

    return await Coupon.create(couponData);
  }

  // Update coupon by ID or Code
  async updateCoupon(idOrCode, rawUpdateData) {
    const updateData = this.normalizeCouponPayload(rawUpdateData);

    let coupon = null;
    const cleanQuery = String(idOrCode).trim();
    if (mongoose.Types.ObjectId.isValid(cleanQuery)) {
      coupon = await Coupon.findByIdAndUpdate(cleanQuery, updateData, {
        new: true,
        runValidators: true,
      });
    }

    if (!coupon) {
      coupon = await Coupon.findOneAndUpdate(
        { code: cleanQuery.toUpperCase() },
        updateData,
        { new: true, runValidators: true },
      );
    }

    if (!coupon) {
      throw new AppError("Voucher not found", 404);
    }
    return coupon;
  }

  // Delete coupon by ID or Code
  async deleteCoupon(idOrCode) {
    const cleanQuery = String(idOrCode).trim();
    let coupon = null;

    if (mongoose.Types.ObjectId.isValid(cleanQuery)) {
      coupon = await Coupon.findByIdAndDelete(cleanQuery);
    }

    if (!coupon) {
      coupon = await Coupon.findOneAndDelete({ code: cleanQuery.toUpperCase() });
    }

    if (!coupon) {
      throw new AppError("Voucher not found", 404);
    }
    return { success: true };
  }
}

const mongoose = require("mongoose");
module.exports = new CouponService();

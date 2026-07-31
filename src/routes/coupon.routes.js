// src/routes/coupon.routes.js
const express = require("express");
const router = express.Router();
const { protect, admin } = require("../middleware/auth");
const couponController = require("../controllers/coupon.controller");

// 1. Validation & Public routes (MUST be first!)
router.get("/validate/:code", couponController.validateCoupon);
router.post("/validate", couponController.validateCoupon);
router.get("/available", couponController.getAvailableCoupons);

// 2. Admin static alias routes (MUST be before parameterized /:id routes!)
router.get("/admin/all", protect, admin, couponController.getAllCoupons);
router.post("/admin/create", protect, admin, couponController.createCoupon);
router.put("/admin/:code/toggle", protect, admin, couponController.toggleCoupon);
router.put("/admin/:code", protect, admin, couponController.updateCoupon);
router.delete("/admin/:code", protect, admin, couponController.deleteCoupon);

// 3. Base MERN collection routes (/api/v1/coupons)
router
  .route("/")
  .get(couponController.getAllCoupons)
  .post(protect, admin, couponController.createCoupon);

// 4. Parameterized ID/Code routes (MUST be last!)
router.put("/:id/toggle", protect, admin, couponController.toggleCoupon);
router
  .route("/:id")
  .get(couponController.getCouponById)
  .put(protect, admin, couponController.updateCoupon)
  .delete(protect, admin, couponController.deleteCoupon);

module.exports = router;

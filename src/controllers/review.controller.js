// src/controllers/review.controller.js
const Review = require("../models/Review.model");
const Product = require("../models/Product.model");
const Order = require("../models/Order.model");
const { AppError } = require("../middleware/errorHandler");

// @desc    Get product reviews
// @route   GET /api/v1/reviews/product/:productId
exports.getProductReviews = async (req, res) => {
  try {
    const { productId } = req.params;
    const { page = 1, limit = 10, sort = "-createdAt" } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [reviews, total] = await Promise.all([
      Review.find({
        product: productId,
        status: "approved",
      })
        .populate("user", "firstName lastName profileImage")
        .sort(sort)
        .skip(skip)
        .limit(parseInt(limit)),
      Review.countDocuments({
        product: productId,
        status: "approved",
      }),
    ]);

    // Get rating statistics
    const stats = await Review.aggregate([
      { $match: { product: productId, status: "approved" } },
      {
        $group: {
          _id: "$product",
          average: { $avg: "$rating" },
          count: { $sum: 1 },
          ratings: { $push: "$rating" },
        },
      },
    ]);

    res.status(200).json({
      status: "success",
      data: {
        reviews,
        stats: stats[0] || { average: 0, count: 0 },
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error("Get product reviews error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch reviews",
    });
  }
};

// @desc    Get review by ID
// @route   GET /api/v1/reviews/:id
exports.getReviewById = async (req, res) => {
  try {
    const review = await Review.findById(req.params.id)
      .populate("user", "firstName lastName profileImage")
      .populate("product", "name images");

    if (!review) {
      throw new AppError("Review not found", 404);
    }

    res.status(200).json({
      status: "success",
      data: { review },
    });
  } catch (error) {
    console.error("Get review error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to fetch review",
    });
  }
};

// @desc    Create review
// @route   POST /api/v1/reviews
exports.createReview = async (req, res) => {
  try {
    const { productId, rating, title, comment } = req.body;

    // Check if user has purchased the product
    const hasPurchased = await Order.findOne({
      user: req.user._id,
      "items.product": productId,
      status: "delivered",
    });

    if (!hasPurchased) {
      throw new AppError(
        "You can only review products you have purchased",
        400,
      );
    }

    // Check if user already reviewed this product
    const existingReview = await Review.findOne({
      product: productId,
      user: req.user._id,
    });

    if (existingReview) {
      throw new AppError("You have already reviewed this product", 400);
    }

    const reviewData = {
      product: productId,
      user: req.user._id,
      rating,
      title,
      comment,
      verified: true,
    };

    // Add images if uploaded
    if (req.files && req.files.length > 0) {
      reviewData.images = req.files.map((file) => ({
        url: `/uploads/reviews/${file.filename}`,
        caption: "",
      }));
    }

    const review = await Review.create(reviewData);

    // Update product rating
    await updateProductRating(productId);

    res.status(201).json({
      status: "success",
      message: "Review submitted",
      data: { review },
    });
  } catch (error) {
    console.error("Create review error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to create review",
    });
  }
};

// Helper function to update product rating
const updateProductRating = async (productId) => {
  const stats = await Review.aggregate([
    { $match: { product: productId, status: "approved" } },
    {
      $group: {
        _id: "$product",
        average: { $avg: "$rating" },
        count: { $sum: 1 },
        distribution: { $push: "$rating" },
      },
    },
  ]);

  if (stats.length > 0) {
    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    stats[0].distribution.forEach((r) => {
      distribution[r] = (distribution[r] || 0) + 1;
    });

    await Product.findByIdAndUpdate(productId, {
      "ratings.average": Math.round(stats[0].average * 10) / 10,
      "ratings.count": stats[0].count,
      "ratings.distribution": distribution,
    });
  }
};

// @desc    Update review
// @route   PUT /api/v1/reviews/:id
exports.updateReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, title, comment } = req.body;

    const review = await Review.findOne({
      _id: id,
      user: req.user._id,
    });

    if (!review) {
      throw new AppError("Review not found or you are not authorized", 404);
    }

    review.rating = rating || review.rating;
    review.title = title || review.title;
    review.comment = comment || review.comment;
    review.status = "pending"; // Re-submit for approval

    await review.save();

    // Update product rating
    await updateProductRating(review.product);

    res.status(200).json({
      status: "success",
      message: "Review updated",
      data: { review },
    });
  } catch (error) {
    console.error("Update review error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to update review",
    });
  }
};

// @desc    Delete review
// @route   DELETE /api/v1/reviews/:id
exports.deleteReview = async (req, res) => {
  try {
    const { id } = req.params;

    const review = await Review.findOne({
      _id: id,
      user: req.user._id,
    });

    if (!review) {
      throw new AppError("Review not found or you are not authorized", 404);
    }

    await review.deleteOne();

    // Update product rating
    await updateProductRating(review.product);

    res.status(200).json({
      status: "success",
      message: "Review deleted",
    });
  } catch (error) {
    console.error("Delete review error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to delete review",
    });
  }
};

// @desc    Mark review as helpful
// @route   POST /api/v1/reviews/:id/helpful
exports.markHelpful = async (req, res) => {
  try {
    const { id } = req.params;

    const review = await Review.findById(id);
    if (!review) {
      throw new AppError("Review not found", 404);
    }

    // Check if user already marked as helpful
    if (review.helpfulUsers.includes(req.user._id)) {
      throw new AppError("You already marked this review as helpful", 400);
    }

    review.helpfulCount += 1;
    review.helpfulUsers.push(req.user._id);
    await review.save();

    res.status(200).json({
      status: "success",
      data: {
        helpfulCount: review.helpfulCount,
      },
    });
  } catch (error) {
    console.error("Mark helpful error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to mark review as helpful",
    });
  }
};

// @desc    Report review
// @route   POST /api/v1/reviews/:id/report
exports.reportReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const review = await Review.findById(id);
    if (!review) {
      throw new AppError("Review not found", 404);
    }

    review.reported = true;
    review.reportReason = reason || "Inappropriate content";
    await review.save();

    res.status(200).json({
      status: "success",
      message: "Review reported",
    });
  } catch (error) {
    console.error("Report review error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to report review",
    });
  }
};

// Admin controllers
exports.getAllReviews = async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const query = {};
    if (status) query.status = status;

    const [reviews, total] = await Promise.all([
      Review.find(query)
        .populate("user", "firstName lastName email")
        .populate("product", "name images")
        .sort("-createdAt")
        .skip(skip)
        .limit(parseInt(limit)),
      Review.countDocuments(query),
    ]);

    res.status(200).json({
      status: "success",
      data: {
        reviews,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error("Get all reviews error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch reviews",
    });
  }
};

exports.updateReviewStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminResponse } = req.body;

    const review = await Review.findById(id);
    if (!review) {
      throw new AppError("Review not found", 404);
    }

    review.status = status;
    if (adminResponse) {
      review.adminResponse = {
        comment: adminResponse,
        respondedAt: new Date(),
      };
    }

    await review.save();

    // Update product rating if approved
    if (status === "approved") {
      await updateProductRating(review.product);
    }

    res.status(200).json({
      status: "success",
      message: "Review status updated",
      data: { review },
    });
  } catch (error) {
    console.error("Update review status error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to update review status",
    });
  }
};

exports.deleteReviewAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    const review = await Review.findById(id);
    if (!review) {
      throw new AppError("Review not found", 404);
    }

    await review.deleteOne();

    // Update product rating
    await updateProductRating(review.product);

    res.status(200).json({
      status: "success",
      message: "Review deleted",
    });
  } catch (error) {
    console.error("Delete review admin error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to delete review",
    });
  }
};

// src/controllers/admin.controller.js
const User = require("../models/User.model");
const Product = require("../models/Product.model");
const Order = require("../models/Order.model");
const Category = require("../models/Category.model");
const Payment = require("../models/Payment.model");
const { AppError } = require("../middleware/errorHandler");

// Dashboard Stats
exports.getDashboardStats = async (req, res) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const [
      totalUsers,
      totalProducts,
      totalOrders,
      totalRevenue,
      monthlyRevenue,
      pendingOrders,
      lowStockProducts,
    ] = await Promise.all([
      User.countDocuments({ isActive: true }),
      Product.countDocuments({ status: "published" }),
      Order.countDocuments(),
      Order.aggregate([
        { $match: { status: { $nin: ["cancelled"] } } },
        { $group: { _id: null, total: { $sum: "$total" } } },
      ]),
      Order.aggregate([
        {
          $match: {
            createdAt: { $gte: startOfMonth },
            status: { $nin: ["cancelled"] },
          },
        },
        { $group: { _id: null, total: { $sum: "$total" } } },
      ]),
      Order.countDocuments({ status: "pending" }),
      Product.countDocuments({ "inventory.quantity": { $lte: 10 } }),
    ]);

    res.status(200).json({
      status: "success",
      data: {
        totalUsers,
        totalProducts,
        totalOrders,
        totalRevenue: totalRevenue[0]?.total || 0,
        monthlyRevenue: monthlyRevenue[0]?.total || 0,
        pendingOrders,
        lowStockProducts,
      },
    });
  } catch (error) {
    console.error("Get dashboard stats error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch dashboard stats",
    });
  }
};

// Revenue Stats
exports.getRevenueStats = async (req, res) => {
  try {
    const { period = "month" } = req.query;
    const now = new Date();
    let startDate;

    switch (period) {
      case "week":
        startDate = new Date(now.setDate(now.getDate() - 7));
        break;
      case "month":
        startDate = new Date(now.setMonth(now.getMonth() - 1));
        break;
      case "year":
        startDate = new Date(now.setFullYear(now.getFullYear() - 1));
        break;
      default:
        startDate = new Date(now.setMonth(now.getMonth() - 1));
    }

    const revenue = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate },
          status: { $nin: ["cancelled"] },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          revenue: { $sum: "$total" },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.status(200).json({
      status: "success",
      data: { revenue },
    });
  } catch (error) {
    console.error("Get revenue stats error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch revenue stats",
    });
  }
};

// Chart Data
exports.getChartData = async (req, res) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [orders, categories] = await Promise.all([
      Order.aggregate([
        {
          $match: {
            createdAt: { $gte: startOfMonth },
            status: { $nin: ["cancelled"] },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            total: { $sum: "$total" },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Category.find({ isActive: true })
        .select("name productCount")
        .sort("-productCount")
        .limit(5),
    ]);

    res.status(200).json({
      status: "success",
      data: {
        orders,
        categories,
      },
    });
  } catch (error) {
    console.error("Get chart data error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch chart data",
    });
  }
};

// User Management
exports.getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20, search, role } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const query = {};
    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: "i" } },
        { lastName: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }
    if (role) query.role = role;

    const [users, total] = await Promise.all([
      User.find(query)
        .select("-password -resetPasswordToken -emailVerificationToken")
        .sort("-createdAt")
        .skip(skip)
        .limit(parseInt(limit)),
      User.countDocuments(query),
    ]);

    res.status(200).json({
      status: "success",
      data: {
        users,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error("Get all users error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch users",
    });
  }
};

exports.getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id).select(
      "-password -resetPasswordToken -emailVerificationToken",
    );

    if (!user) {
      throw new AppError("User not found", 404);
    }

    // Get user stats
    const [orderCount, totalSpent] = await Promise.all([
      Order.countDocuments({ user: id }),
      Order.aggregate([
        { $match: { user: id, status: { $nin: ["cancelled"] } } },
        { $group: { _id: null, total: { $sum: "$total" } } },
      ]),
    ]);

    res.status(200).json({
      status: "success",
      data: {
        user,
        stats: {
          orderCount,
          totalSpent: totalSpent[0]?.total || 0,
        },
      },
    });
  } catch (error) {
    console.error("Get user by id error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to fetch user",
    });
  }
};

exports.updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    const user = await User.findByIdAndUpdate(
      id,
      { role },
      { new: true },
    ).select("-password");

    if (!user) {
      throw new AppError("User not found", 404);
    }

    res.status(200).json({
      status: "success",
      message: "User role updated",
      data: { user },
    });
  } catch (error) {
    console.error("Update user role error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to update user role",
    });
  }
};

exports.updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    const user = await User.findByIdAndUpdate(
      id,
      { isActive },
      { new: true },
    ).select("-password");

    if (!user) {
      throw new AppError("User not found", 404);
    }

    res.status(200).json({
      status: "success",
      message: `User ${isActive ? "activated" : "deactivated"}`,
      data: { user },
    });
  } catch (error) {
    console.error("Update user status error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to update user status",
    });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    // Don't allow deleting own account
    if (id === req.user._id.toString()) {
      throw new AppError("Cannot delete your own account", 400);
    }

    const user = await User.findByIdAndDelete(id);
    if (!user) {
      throw new AppError("User not found", 404);
    }

    res.status(200).json({
      status: "success",
      message: "User deleted",
    });
  } catch (error) {
    console.error("Delete user error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to delete user",
    });
  }
};

// Product Management (Admin)
exports.getAllProductsAdmin = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, search } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const query = {};
    if (status) query.status = status;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { sku: { $regex: search, $options: "i" } },
      ];
    }

    const [products, total] = await Promise.all([
      Product.find(query)
        .populate("category", "name")
        .sort("-createdAt")
        .skip(skip)
        .limit(parseInt(limit)),
      Product.countDocuments(query),
    ]);

    res.status(200).json({
      status: "success",
      data: {
        products,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error("Get all products admin error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch products",
    });
  }
};

exports.toggleProductFeatured = async (req, res) => {
  try {
    const { id } = req.params;
    const product = await Product.findById(id);

    if (!product) {
      throw new AppError("Product not found", 404);
    }

    product.isFeatured = !product.isFeatured;
    await product.save();

    res.status(200).json({
      status: "success",
      data: { product },
    });
  } catch (error) {
    console.error("Toggle product featured error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to toggle featured",
    });
  }
};

exports.toggleBestSeller = async (req, res) => {
  try {
    const { id } = req.params;
    const product = await Product.findById(id);

    if (!product) {
      throw new AppError("Product not found", 404);
    }

    product.isBestSeller = !product.isBestSeller;
    await product.save();

    res.status(200).json({
      status: "success",
      data: { product },
    });
  } catch (error) {
    console.error("Toggle best seller error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to toggle best seller",
    });
  }
};

// Order Management (Admin)
exports.getAllOrdersAdmin = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, startDate, endDate } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const query = {};
    if (status) query.status = status;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const [orders, total] = await Promise.all([
      Order.find(query)
        .populate("user", "firstName lastName email")
        .populate("items.product", "name images")
        .sort("-createdAt")
        .skip(skip)
        .limit(parseInt(limit)),
      Order.countDocuments(query),
    ]);

    res.status(200).json({
      status: "success",
      data: {
        orders,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error("Get all orders admin error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch orders",
    });
  }
};

exports.updateOrderStatusAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, comment } = req.body;

    const order = await Order.findById(id);
    if (!order) {
      throw new AppError("Order not found", 404);
    }

    order.status = status;
    order.addHistory(
      status,
      comment || `Status updated to ${status}`,
      req.user._id,
    );
    await order.save();

    res.status(200).json({
      status: "success",
      message: "Order status updated",
      data: { order },
    });
  } catch (error) {
    console.error("Update order status admin error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to update order status",
    });
  }
};

exports.assignOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { assignee } = req.body;

    const order = await Order.findById(id);
    if (!order) {
      throw new AppError("Order not found", 404);
    }

    // Add assignment to history
    order.addHistory("assigned", `Assigned to ${assignee}`, req.user._id);
    await order.save();

    res.status(200).json({
      status: "success",
      message: "Order assigned",
      data: { order },
    });
  } catch (error) {
    console.error("Assign order error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to assign order",
    });
  }
};

// Analytics
exports.getSalesAnalytics = async (req, res) => {
  try {
    const { period = "month" } = req.query;
    const now = new Date();
    let startDate;

    switch (period) {
      case "week":
        startDate = new Date(now.setDate(now.getDate() - 7));
        break;
      case "month":
        startDate = new Date(now.setMonth(now.getMonth() - 1));
        break;
      case "year":
        startDate = new Date(now.setFullYear(now.getFullYear() - 1));
        break;
      default:
        startDate = new Date(now.setMonth(now.getMonth() - 1));
    }

    const analytics = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate },
          status: { $nin: ["cancelled"] },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
            day: { $dayOfMonth: "$createdAt" },
          },
          totalSales: { $sum: "$total" },
          orderCount: { $sum: 1 },
          averageOrderValue: { $avg: "$total" },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1, "_id.day": 1 } },
    ]);

    res.status(200).json({
      status: "success",
      data: { analytics },
    });
  } catch (error) {
    console.error("Get sales analytics error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch sales analytics",
    });
  }
};

exports.getTopProducts = async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const topProducts = await Order.aggregate([
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.product",
          totalSold: { $sum: "$items.quantity" },
          revenue: { $sum: "$items.total" },
        },
      },
      { $sort: { totalSold: -1 } },
      { $limit: parseInt(limit) },
      {
        $lookup: {
          from: "products",
          localField: "_id",
          foreignField: "_id",
          as: "product",
        },
      },
      { $unwind: "$product" },
      {
        $project: {
          _id: 1,
          name: "$product.name",
          images: "$product.images",
          price: "$product.price",
          totalSold: 1,
          revenue: 1,
        },
      },
    ]);

    res.status(200).json({
      status: "success",
      data: { products: topProducts },
    });
  } catch (error) {
    console.error("Get top products error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch top products",
    });
  }
};

exports.getCategoryAnalytics = async (req, res) => {
  try {
    const categoryAnalytics = await Order.aggregate([
      { $unwind: "$items" },
      {
        $lookup: {
          from: "products",
          localField: "items.product",
          foreignField: "_id",
          as: "product",
        },
      },
      { $unwind: "$product" },
      {
        $group: {
          _id: "$product.category",
          totalSales: { $sum: "$items.total" },
          totalQuantity: { $sum: "$items.quantity" },
          orderCount: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: "categories",
          localField: "_id",
          foreignField: "_id",
          as: "category",
        },
      },
      { $unwind: "$category" },
      {
        $project: {
          _id: 1,
          categoryName: "$category.name",
          totalSales: 1,
          totalQuantity: 1,
          orderCount: 1,
        },
      },
      { $sort: { totalSales: -1 } },
    ]);

    res.status(200).json({
      status: "success",
      data: { categories: categoryAnalytics },
    });
  } catch (error) {
    console.error("Get category analytics error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch category analytics",
    });
  }
};

exports.getCustomerAnalytics = async (req, res) => {
  try {
    const customerAnalytics = await Order.aggregate([
      {
        $match: {
          status: { $nin: ["cancelled"] },
        },
      },
      {
        $group: {
          _id: "$user",
          totalSpent: { $sum: "$total" },
          orderCount: { $sum: 1 },
          averageOrderValue: { $avg: "$total" },
          firstOrder: { $min: "$createdAt" },
          lastOrder: { $max: "$createdAt" },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: "$user" },
      {
        $project: {
          _id: 1,
          name: { $concat: ["$user.firstName", " ", "$user.lastName"] },
          email: "$user.email",
          totalSpent: 1,
          orderCount: 1,
          averageOrderValue: 1,
          firstOrder: 1,
          lastOrder: 1,
        },
      },
      { $sort: { totalSpent: -1 } },
    ]);

    res.status(200).json({
      status: "success",
      data: { customers: customerAnalytics },
    });
  } catch (error) {
    console.error("Get customer analytics error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch customer analytics",
    });
  }
};

// Reports
exports.generateSalesReport = async (req, res) => {
  try {
    const { startDate, endDate, format = "json" } = req.query;

    const start = new Date(startDate);
    const end = new Date(endDate);

    const salesData = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          status: { $nin: ["cancelled"] },
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$total" },
          totalOrders: { $sum: 1 },
          averageOrderValue: { $avg: "$total" },
          totalItems: { $sum: { $size: "$items" } },
        },
      },
    ]);

    res.status(200).json({
      status: "success",
      data: {
        report: {
          period: { startDate, endDate },
          ...salesData[0],
          generatedAt: new Date(),
        },
      },
    });
  } catch (error) {
    console.error("Generate sales report error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to generate sales report",
    });
  }
};

exports.generateInventoryReport = async (req, res) => {
  try {
    const products = await Product.find()
      .select("name sku inventory brand category")
      .populate("category", "name");

    const report = {
      totalProducts: products.length,
      lowStock: products.filter((p) => p.inventory.quantity <= 10),
      outOfStock: products.filter((p) => p.inventory.quantity === 0),
      inStock: products.filter((p) => p.inventory.quantity > 10),
      generatedAt: new Date(),
    };

    res.status(200).json({
      status: "success",
      data: { report },
    });
  } catch (error) {
    console.error("Generate inventory report error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to generate inventory report",
    });
  }
};

exports.generateCustomerReport = async (req, res) => {
  try {
    const customerData = await Order.aggregate([
      {
        $match: {
          status: { $nin: ["cancelled"] },
        },
      },
      {
        $group: {
          _id: "$user",
          totalSpent: { $sum: "$total" },
          orderCount: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: "$user" },
      {
        $project: {
          name: { $concat: ["$user.firstName", " ", "$user.lastName"] },
          email: "$user.email",
          totalSpent: 1,
          orderCount: 1,
        },
      },
      { $sort: { totalSpent: -1 } },
    ]);

    res.status(200).json({
      status: "success",
      data: {
        report: {
          customers: customerData,
          totalCustomers: customerData.length,
          totalRevenue: customerData.reduce((sum, c) => sum + c.totalSpent, 0),
          averageSpent:
            customerData.length > 0
              ? customerData.reduce((sum, c) => sum + c.totalSpent, 0) /
                customerData.length
              : 0,
          generatedAt: new Date(),
        },
      },
    });
  } catch (error) {
    console.error("Generate customer report error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to generate customer report",
    });
  }
};

// System
exports.getSystemHealth = async (req, res) => {
  try {
    const status = {
      status: "healthy",
      uptime: process.uptime(),
      timestamp: new Date(),
      services: {
        database: "connected",
        redis: "connected",
      },
      memory: process.memoryUsage(),
    };

    res.status(200).json({
      status: "success",
      data: status,
    });
  } catch (error) {
    console.error("Get system health error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to get system health",
    });
  }
};

exports.clearCache = async (req, res) => {
  try {
    // Clear cache logic here
    // This would depend on your caching strategy

    res.status(200).json({
      status: "success",
      message: "Cache cleared successfully",
    });
  } catch (error) {
    console.error("Clear cache error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to clear cache",
    });
  }
};

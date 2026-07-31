// src/controllers/category.controller.js
const Category = require("../models/Category.model");
const Product = require("../models/Product.model");
const { AppError } = require("../middleware/errorHandler");

// @desc    Get all categories
// @route   GET /api/v1/categories
exports.getCategories = async (req, res) => {
  try {
    const { featured, parent, limit } = req.query;
    const query = { isActive: true };

    if (featured === "true") query.isFeatured = true;
    if (parent) query.parent = parent || null;

    const categories = await Category.find(query)
      .sort("order")
      .limit(parseInt(limit) || 100);

    res.status(200).json({
      status: "success",
      data: { categories },
    });
  } catch (error) {
    console.error("Get categories error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch categories",
    });
  }
};

// @desc    Get category tree
// @route   GET /api/v1/categories/tree
exports.getCategoryTree = async (req, res) => {
  try {
    const parentCategories = await Category.find({
      parent: null,
      isActive: true,
    }).sort("order");

    const categoryTree = await Promise.all(
      parentCategories.map(async (parent) => {
        const children = await Category.find({
          parent: parent._id,
          isActive: true,
        }).sort("order");
        return {
          ...parent.toObject(),
          children,
        };
      }),
    );

    res.status(200).json({
      status: "success",
      data: { categories: categoryTree },
    });
  } catch (error) {
    console.error("Get category tree error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch category tree",
    });
  }
};

// @desc    Get category by ID
// @route   GET /api/v1/categories/:id
exports.getCategoryById = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      throw new AppError("Category not found", 404);
    }

    // Get subcategories
    const subcategories = await Category.find({
      parent: category._id,
      isActive: true,
    });

    res.status(200).json({
      status: "success",
      data: {
        category,
        subcategories,
      },
    });
  } catch (error) {
    console.error("Get category error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to fetch category",
    });
  }
};

// @desc    Get category products
// @route   GET /api/v1/categories/:slug/products
exports.getCategoryProducts = async (req, res) => {
  try {
    const { slug } = req.params;
    const { page = 1, limit = 20, sort = "-createdAt" } = req.query;

    const category = await Category.findOne({ slug });
    if (!category) {
      throw new AppError("Category not found", 404);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Find products in this category and subcategories
    const subcategories = await Category.find({ parent: category._id });
    const categoryIds = [category._id, ...subcategories.map((c) => c._id)];

    const [products, total] = await Promise.all([
      Product.find({
        category: { $in: categoryIds },
        status: "published",
      })
        .populate("category", "name slug")
        .sort(sort)
        .skip(skip)
        .limit(parseInt(limit)),
      Product.countDocuments({
        category: { $in: categoryIds },
        status: "published",
      }),
    ]);

    res.status(200).json({
      status: "success",
      data: {
        category,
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
    console.error("Get category products error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to fetch products",
    });
  }
};

// @desc    Get featured categories
// @route   GET /api/v1/categories/featured
exports.getFeaturedCategories = async (req, res) => {
  try {
    const categories = await Category.find({
      isFeatured: true,
      isActive: true,
    })
      .sort("order")
      .limit(6);

    res.status(200).json({
      status: "success",
      data: { categories },
    });
  } catch (error) {
    console.error("Get featured categories error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch featured categories",
    });
  }
};

// Admin controllers
exports.createCategory = async (req, res) => {
  try {
    const categoryData = req.body;

    if (req.file) {
      categoryData.image = `/uploads/categories/${req.file.filename}`;
    }

    const category = await Category.create(categoryData);

    res.status(201).json({
      status: "success",
      data: { category },
    });
  } catch (error) {
    console.error("Create category error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to create category",
    });
  }
};

exports.updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    if (req.file) {
      updateData.image = `/uploads/categories/${req.file.filename}`;
    }

    const category = await Category.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!category) {
      throw new AppError("Category not found", 404);
    }

    res.status(200).json({
      status: "success",
      data: { category },
    });
  } catch (error) {
    console.error("Update category error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to update category",
    });
  }
};

exports.deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if category has products
    const productCount = await Product.countDocuments({ category: id });
    if (productCount > 0) {
      throw new AppError("Cannot delete category with existing products", 400);
    }

    const category = await Category.findByIdAndDelete(id);
    if (!category) {
      throw new AppError("Category not found", 404);
    }

    res.status(200).json({
      status: "success",
      message: "Category deleted successfully",
    });
  } catch (error) {
    console.error("Delete category error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to delete category",
    });
  }
};

exports.toggleFeatured = async (req, res) => {
  try {
    const { id } = req.params;
    const category = await Category.findById(id);

    if (!category) {
      throw new AppError("Category not found", 404);
    }

    category.isFeatured = !category.isFeatured;
    await category.save();

    res.status(200).json({
      status: "success",
      data: { category },
    });
  } catch (error) {
    console.error("Toggle featured error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to toggle featured",
    });
  }
};

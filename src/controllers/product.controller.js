// src/controllers/product.controller.js
const Product = require("../models/Product.model");
const Category = require("../models/Category.model");
const { AppError } = require("../middleware/errorHandler");

// @desc    Get all products
// @route   GET /api/v1/products
exports.getProducts = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      sort = "-createdAt",
      category,
      brand,
      minPrice,
      maxPrice,
      rating,
      search,
      inStock,
      featured,
      bestSeller,
    } = req.query;

    const query = { status: "published" };

    // Filter by category
    if (category) {
      const categoryDoc = await Category.findOne({ slug: category });
      if (categoryDoc) {
        query.category = categoryDoc._id;
      }
    }

    // Filter by brand
    if (brand) {
      query.brand = brand;
    }

    // Filter by price range
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = parseFloat(minPrice);
      if (maxPrice) query.price.$lte = parseFloat(maxPrice);
    }

    // Filter by rating
    if (rating) {
      query["ratings.average"] = { $gte: parseFloat(rating) };
    }

    // Filter by stock
    if (inStock === "true") {
      query["inventory.quantity"] = { $gt: 0 };
    }

    // Filter by featured
    if (featured === "true") {
      query.isFeatured = true;
    }

    // Filter by best seller
    if (bestSeller === "true") {
      query.isBestSeller = true;
    }

    // Search by name or description
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
        { brand: { $regex: search, $options: "i" } },
        { tags: { $in: [search] } },
      ];
    }

    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Execute query
    const [products, total] = await Promise.all([
      Product.find(query)
        .populate("category", "name slug")
        .sort(sort)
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
    console.error("Get products error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch products",
    });
  }
};

// @desc    Get product by ID
// @route   GET /api/v1/products/:id
exports.getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate("category", "name slug")
      .populate("createdBy", "firstName lastName");

    if (!product) {
      throw new AppError("Product not found", 404);
    }

    // Increment views
    product.views += 1;
    await product.save();

    res.status(200).json({
      status: "success",
      data: { product },
    });
  } catch (error) {
    console.error("Get product error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to fetch product",
    });
  }
};

// @desc    Get product by slug
// @route   GET /api/v1/products/slug/:slug
exports.getProductBySlug = async (req, res) => {
  try {
    const product = await Product.findOne({
      slug: req.params.slug,
      status: "published",
    }).populate("category", "name slug");

    if (!product) {
      throw new AppError("Product not found", 404);
    }

    // Increment views
    product.views += 1;
    await product.save();

    res.status(200).json({
      status: "success",
      data: { product },
    });
  } catch (error) {
    console.error("Get product error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to fetch product",
    });
  }
};

// @desc    Get featured products
// @route   GET /api/v1/products/featured
exports.getFeaturedProducts = async (req, res) => {
  try {
    const { limit = 8 } = req.query;
    const products = await Product.find({
      isFeatured: true,
      status: "published",
      "inventory.quantity": { $gt: 0 },
    })
      .populate("category", "name slug")
      .sort("-createdAt")
      .limit(parseInt(limit));

    res.status(200).json({
      status: "success",
      data: { products },
    });
  } catch (error) {
    console.error("Get featured products error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch featured products",
    });
  }
};

// @desc    Get best sellers
// @route   GET /api/v1/products/best-sellers
exports.getBestSellers = async (req, res) => {
  try {
    const { limit = 8 } = req.query;
    const products = await Product.find({
      isBestSeller: true,
      status: "published",
    })
      .populate("category", "name slug")
      .sort("-soldCount")
      .limit(parseInt(limit));

    res.status(200).json({
      status: "success",
      data: { products },
    });
  } catch (error) {
    console.error("Get best sellers error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch best sellers",
    });
  }
};

// @desc    Get new arrivals
// @route   GET /api/v1/products/new-arrivals
exports.getNewArrivals = async (req, res) => {
  try {
    const { limit = 8 } = req.query;
    const products = await Product.find({
      isNew: true,
      status: "published",
    })
      .populate("category", "name slug")
      .sort("-createdAt")
      .limit(parseInt(limit));

    res.status(200).json({
      status: "success",
      data: { products },
    });
  } catch (error) {
    console.error("Get new arrivals error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch new arrivals",
    });
  }
};

// @desc    Search products
// @route   GET /api/v1/products/search
exports.searchProducts = async (req, res) => {
  try {
    const {
      q,
      category,
      minPrice,
      maxPrice,
      brand,
      sort = "-createdAt",
    } = req.query;

    if (!q) {
      throw new AppError("Search query is required", 400);
    }

    const query = {
      status: "published",
      $or: [
        { name: { $regex: q, $options: "i" } },
        { description: { $regex: q, $options: "i" } },
        { brand: { $regex: q, $options: "i" } },
        { tags: { $in: [q] } },
      ],
    };

    // Apply filters
    if (category) query.category = category;
    if (brand) query.brand = brand;
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = parseFloat(minPrice);
      if (maxPrice) query.price.$lte = parseFloat(maxPrice);
    }

    const products = await Product.find(query)
      .populate("category", "name slug")
      .sort(sort)
      .limit(50);

    res.status(200).json({
      status: "success",
      data: { products, count: products.length },
    });
  } catch (error) {
    console.error("Search products error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Search failed",
    });
  }
};

// @desc    Get products by category
// @route   GET /api/v1/products/category/:categoryId
exports.getProductsByCategory = async (req, res) => {
  try {
    const { categoryId } = req.params;
    const { page = 1, limit = 20, sort = "-createdAt" } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [products, total] = await Promise.all([
      Product.find({
        category: categoryId,
        status: "published",
      })
        .populate("category", "name slug")
        .sort(sort)
        .skip(skip)
        .limit(parseInt(limit)),
      Product.countDocuments({ category: categoryId, status: "published" }),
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
    console.error("Get products by category error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch products",
    });
  }
};

// @desc    Get related products
// @route   GET /api/v1/products/related/:productId
exports.getRelatedProducts = async (req, res) => {
  try {
    const { productId } = req.params;
    const { limit = 4 } = req.query;

    const product = await Product.findById(productId);
    if (!product) {
      throw new AppError("Product not found", 404);
    }

    const relatedProducts = await Product.find({
      _id: { $ne: productId },
      category: product.category,
      status: "published",
      "inventory.quantity": { $gt: 0 },
    })
      .populate("category", "name slug")
      .sort("-soldCount")
      .limit(parseInt(limit));

    res.status(200).json({
      status: "success",
      data: { products: relatedProducts },
    });
  } catch (error) {
    console.error("Get related products error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to fetch related products",
    });
  }
};

// @desc    Create product
// @route   POST /api/v1/products
exports.createProduct = async (req, res) => {
  try {
    const productData = {
      ...req.body,
      createdBy: req.user._id,
      images: req.files
        ? req.files.map((file, index) => ({
            url: `/uploads/products/${file.filename}`,
            alt: req.body.name || "Product image",
            isMain: index === 0,
          }))
        : [],
    };

    // Parse attributes if sent as string
    if (typeof productData.attributes === "string") {
      productData.attributes = JSON.parse(productData.attributes);
    }

    // Parse inventory if sent as string
    if (typeof productData.inventory === "string") {
      productData.inventory = JSON.parse(productData.inventory);
    }

    const product = await Product.create(productData);

    // Update category product count
    await Category.findByIdAndUpdate(product.category, {
      $inc: { productCount: 1 },
    });

    res.status(201).json({
      status: "success",
      data: { product },
    });
  } catch (error) {
    console.error("Create product error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to create product",
    });
  }
};

// @desc    Update product
// @route   PUT /api/v1/products/:id
exports.updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = { ...req.body, updatedBy: req.user._id };

    // If new images are uploaded
    if (req.files && req.files.length > 0) {
      const newImages = req.files.map((file, index) => ({
        url: `/uploads/products/${file.filename}`,
        alt: req.body.name || "Product image",
        isMain: index === 0 && !updateData.maintainImages,
      }));
      updateData.images = updateData.maintainImages
        ? [...(req.body.existingImages || []), ...newImages]
        : newImages;
    }

    // Parse JSON fields
    ["attributes", "inventory"].forEach((field) => {
      if (typeof updateData[field] === "string") {
        updateData[field] = JSON.parse(updateData[field]);
      }
    });

    const product = await Product.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    }).populate("category", "name slug");

    if (!product) {
      throw new AppError("Product not found", 404);
    }

    res.status(200).json({
      status: "success",
      data: { product },
    });
  } catch (error) {
    console.error("Update product error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to update product",
    });
  }
};

// @desc    Delete product
// @route   DELETE /api/v1/products/:id
exports.deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const product = await Product.findByIdAndDelete(id);

    if (!product) {
      throw new AppError("Product not found", 404);
    }

    // Decrease category product count
    await Category.findByIdAndUpdate(product.category, {
      $inc: { productCount: -1 },
    });

    res.status(200).json({
      status: "success",
      message: "Product deleted successfully",
    });
  } catch (error) {
    console.error("Delete product error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to delete product",
    });
  }
};

// @desc    Update product inventory
// @route   PUT /api/v1/products/:id/inventory
exports.updateInventory = async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity, lowStockThreshold, warehouseLocation } = req.body;

    const product = await Product.findByIdAndUpdate(
      id,
      {
        "inventory.quantity": quantity,
        "inventory.lowStockThreshold": lowStockThreshold,
        "inventory.warehouseLocation": warehouseLocation,
      },
      { new: true },
    );

    if (!product) {
      throw new AppError("Product not found", 404);
    }

    res.status(200).json({
      status: "success",
      data: { product },
    });
  } catch (error) {
    console.error("Update inventory error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to update inventory",
    });
  }
};

// @desc    Toggle featured status
// @route   PUT /api/v1/products/:id/featured
exports.toggleFeatured = async (req, res) => {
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
    console.error("Toggle featured error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to update featured status",
    });
  }
};

// @desc    Update product status
// @route   PUT /api/v1/products/:id/status
exports.updateProductStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const product = await Product.findByIdAndUpdate(
      id,
      { status },
      { new: true },
    );

    if (!product) {
      throw new AppError("Product not found", 404);
    }

    res.status(200).json({
      status: "success",
      data: { product },
    });
  } catch (error) {
    console.error("Update product status error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to update product status",
    });
  }
};

// src/seeders/seeder.js
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const dotenv = require("dotenv");
dotenv.config();

const User = require("../models/User.model");
const Category = require("../models/Category.model");
const Product = require("../models/Product.model");
const Coupon = require("../models/Coupon.model");

// Sample data
const categories = [
  {
    name: "Skincare",
    description: "Premium skincare products for radiant skin",
    icon: "",
    isFeatured: true,
  },
  {
    name: "Makeup",
    description: "Luxury makeup collection",
    icon: "",
    isFeatured: true,
  },
  {
    name: "Fragrance",
    description: "Exclusive fragrances",
    icon: "",
    isFeatured: true,
  },
  {
    name: "Hair Care",
    description: "Premium hair care products",
    icon: "",
    isFeatured: true,
  },
  {
    name: "Luxury Sets",
    description: "Curated luxury sets",
    icon: "🎁",
    isFeatured: true,
  },
];

const products = [
  {
    name: "Luxury Rose Gold Serum",
    description:
      "This premium serum combines rose gold particles with hyaluronic acid for ultimate skin rejuvenation. Infused with 24K gold and rare botanical extracts, it delivers visible results within weeks.",
    price: 5999,
    comparePrice: 7999,
    sku: "SKU-001",
    brand: "Luxury Cosmetics",
    images: [
      {
        url: "/uploads/products/skin1.png",
        alt: "Rose Gold Serum",
        isMain: true,
      },
    ],
    inventory: {
      quantity: 100,
      status: "in-stock",
    },
    status: "published",
    isFeatured: true,
    isNew: true,
  },
  {
    name: "Diamond Infused Foundation",
    description:
      "Luxurious foundation with real diamond powder for an ethereal glow. Provides full coverage with a natural finish.",
    price: 8999,
    comparePrice: 10999,
    sku: "SKU-002",
    brand: "Diamond Beauty",
    images: [
      {
        url: "/uploads/products/makeup1.png",
        alt: "Diamond Foundation",
        isMain: true,
      },
    ],
    inventory: {
      quantity: 50,
      status: "in-stock",
    },
    status: "published",
    isFeatured: true,
    isNew: true,
  },
  {
    name: "24K Gold Face Mask",
    description:
      "Luxury face mask infused with 24K gold and collagen. Perfect for special occasions and pampering sessions.",
    price: 3999,
    comparePrice: 4999,
    sku: "SKU-003",
    brand: "Gold Standard",
    images: [
      {
        url: "/uploads/products/skin2.png",
        alt: "Gold Face Mask",
        isMain: true,
      },
    ],
    inventory: {
      quantity: 75,
      status: "in-stock",
    },
    status: "published",
    isFeatured: true,
  },
];

const coupons = [
  {
    code: "WELCOME10",
    description: "10% off on first order",
    discountType: "percentage",
    discountValue: 10,
    minimumOrderAmount: 1000,
    startDate: new Date(),
    endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    isFirstOrderOnly: true,
  },
  {
    code: "LUXURY20",
    description: "20% off on luxury products",
    discountType: "percentage",
    discountValue: 20,
    minimumOrderAmount: 5000,
    startDate: new Date(),
    endDate: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
  },
  {
    code: "GOLDVIP",
    description: "₹1,000 off for Gold VIP patrons",
    discountType: "fixed",
    discountValue: 1000,
    minimumOrderAmount: 2000,
    startDate: new Date(),
    endDate: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
  },
];

// Seed function
const seedDatabase = async () => {
  const primaryUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/cosmetics_ecommerce";
  const localUri = "mongodb://127.0.0.1:27017/cosmetics_ecommerce";

  try {
    try {
      console.log(`Connecting to MongoDB: ${primaryUri}`);
      await mongoose.connect(primaryUri, { serverSelectionTimeoutMS: 5000 });
      console.log("Connected to Primary MongoDB");
    } catch (primaryErr) {
      console.warn("Primary MongoDB connection failed:", primaryErr.message);
      console.log(`Fallback connecting to Local MongoDB: ${localUri}`);
      await mongoose.connect(localUri, { serverSelectionTimeoutMS: 5000 });
      console.log("Connected to Local MongoDB");
    }

    // Clear existing data
    await User.deleteMany({});
    await Category.deleteMany({});
    await Product.deleteMany({});
    await Coupon.deleteMany({});
    console.log("Cleared existing data");

    // Create admin user (pre-save hook in User model will hash password)
    const admin = await User.create({
      firstName: "Admin",
      lastName: "User",
      email: process.env.ADMIN_EMAIL || "admin@cosmetics.com",
      password: "Admin@123",
      role: "admin",
      isEmailVerified: true,
    });
    console.log("Admin user created");

    // Create categories
    const createdCategories = await Category.create(categories);
    console.log(`${createdCategories.length} categories created`);

    // Create products with category references
    const productsWithCategories = products.map((product, index) => ({
      ...product,
      category: createdCategories[index % createdCategories.length]._id,
      createdBy: admin._id,
    }));
    await Product.create(productsWithCategories);
    console.log(`${products.length} products created`);

    // Create coupons
    await Coupon.create(coupons);
    console.log(`${coupons.length} coupons created`);

    console.log("✅ Database seeded successfully!");
    process.exit(0);
  } catch (error) {
    console.error("❌ Error seeding database:", error);
    process.exit(1);
  }
};

seedDatabase();

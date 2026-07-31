// server.js
const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const cors = require("cors");
const path = require("path");

dotenv.config();

const app = express();

// Middleware
app.use(
  cors({
    origin: true,
    credentials: true,
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Disable command buffering so queries fail fast instead of hanging when disconnected
mongoose.set("bufferCommands", false);

// Health check route (ALWAYS accessible)
app.get("/api/v1/health", (req, res) => {
  res.json({
    status: "success",
    message: "API is running",
    dbStatus: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
});

// Database status middleware for non-health routes
app.use((req, res, next) => {
  if (req.method === "OPTIONS" || req.path === "/api/v1/health") {
    return next();
  }
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      status: "error",
      message: "Database connection is unavailable. Please check your MongoDB connection or IP whitelist settings.",
    });
  }
  next();
});

// Routes
const authRoutes = require("./src/routes/auth.routes");
const productRoutes = require("./src/routes/product.routes");
const categoryRoutes = require("./src/routes/category.routes");
const cartRoutes = require("./src/routes/cart.routes");
const orderRoutes = require("./src/routes/order.routes");
const wishlistRoutes = require("./src/routes/wishlist.routes");
const couponRoutes = require("./src/routes/coupon.routes");
const reviewRoutes = require("./src/routes/review.routes");
const paymentRoutes = require("./src/routes/payment.routes");
const uploadRoutes = require("./src/routes/upload.routes");
const adminRoutes = require("./src/routes/admin.routes");

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/products", productRoutes);
app.use("/api/v1/categories", categoryRoutes);
app.use("/api/v1/cart", cartRoutes);
app.use("/api/v1/orders", orderRoutes);
app.use("/api/v1/wishlist", wishlistRoutes);
app.use("/api/v1/coupons", couponRoutes);
app.use("/api/v1/reviews", reviewRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/upload", uploadRoutes);
app.use("/api/v1/admin", adminRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    status: "error",
    message: "Route not found",
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error("Error:", err);
  res.status(500).json({
    status: "error",
    message: err.message || "Internal Server Error",
  });
});

// Start server
const PORT = process.env.PORT || 5000;

console.log("========================================");
console.log("🚀 Starting Backend Server");
console.log("========================================");

const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/cosmetics_ecommerce";
const LOCAL_MONGODB_URI = "mongodb://127.0.0.1:27017/cosmetics_ecommerce";
console.log(`📦 Primary MongoDB URI: ${MONGODB_URI}`);

app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
  console.log(`📍 Health: http://localhost:${PORT}/api/v1/health`);
  console.log("========================================");
});

async function connectDatabase() {
  const options = {
    useNewUrlParser: true,
    useUnifiedTopology: true,
    serverSelectionTimeoutMS: 5000,
  };

  try {
    await mongoose.connect(MONGODB_URI, options);
    console.log("✅ MongoDB Connected Successfully (Primary)");
  } catch (err) {
    console.warn("⚠️ Primary MongoDB Connection Notice:", err.message);
    if (MONGODB_URI !== LOCAL_MONGODB_URI) {
      console.warn(`🔄 Attempting fallback connection to Local MongoDB: ${LOCAL_MONGODB_URI}`);
      try {
        await mongoose.connect(LOCAL_MONGODB_URI, options);
        console.log("✅ MongoDB Connected Successfully (Local Fallback)");
      } catch (localErr) {
        console.error("❌ Local MongoDB Fallback Failed:", localErr.message);
      }
    }
  }
}

connectDatabase();


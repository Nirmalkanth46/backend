// src/config/jwt.config.js
module.exports = {
  secret: process.env.JWT_SECRET || "your-super-secret-jwt-key",
  expiresIn: process.env.JWT_EXPIRE || "7d",
  refreshExpiresIn: "30d",
  cookieExpiresIn: 7 * 24 * 60 * 60 * 1000, // 7 days
};

// src/services/jwt.service.js
const jwt = require("jsonwebtoken");
const jwtConfig = require("../config/jwt.config");

class JWTService {
  // Generate access token
  generateAccessToken(user) {
    return jwt.sign(
      {
        id: user._id,
        email: user.email,
        role: user.role,
      },
      jwtConfig.secret,
      { expiresIn: jwtConfig.expiresIn },
    );
  }

  // Generate refresh token
  generateRefreshToken(user) {
    return jwt.sign({ id: user._id }, jwtConfig.secret, {
      expiresIn: jwtConfig.refreshExpiresIn,
    });
  }

  // Verify token
  verifyToken(token) {
    try {
      return jwt.verify(token, jwtConfig.secret);
    } catch (error) {
      throw error;
    }
  }

  // Generate both tokens
  generateTokens(user) {
    return {
      accessToken: this.generateAccessToken(user),
      refreshToken: this.generateRefreshToken(user),
    };
  }

  // Decode token without verification
  decodeToken(token) {
    return jwt.decode(token);
  }

  // Check if token is expired
  isTokenExpired(token) {
    try {
      const decoded = this.verifyToken(token);
      return false;
    } catch (error) {
      if (error.name === "TokenExpiredError") {
        return true;
      }
      return true;
    }
  }

  // Get remaining time for token
  getTokenRemainingTime(token) {
    try {
      const decoded = this.verifyToken(token);
      const now = Math.floor(Date.now() / 1000);
      return decoded.exp - now;
    } catch (error) {
      return 0;
    }
  }
}

module.exports = new JWTService();

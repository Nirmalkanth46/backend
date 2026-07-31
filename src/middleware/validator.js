// src/middleware/validator.js
const { body, validationResult } = require("express-validator");

// Validation result handler
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: "error",
      errors: errors.array().map((err) => ({
        field: err.param,
        message: err.msg,
      })),
    });
  }
  next();
};

// User validation rules
const validateUser = {
  register: [
    body("firstName")
      .trim()
      .notEmpty()
      .withMessage("First name is required")
      .isLength({ min: 2, max: 50 })
      .withMessage("First name must be between 2 and 50 characters"),
    body("lastName")
      .trim()
      .notEmpty()
      .withMessage("Last name is required")
      .isLength({ min: 2, max: 50 })
      .withMessage("Last name must be between 2 and 50 characters"),
    body("email")
      .trim()
      .notEmpty()
      .withMessage("Email is required")
      .isEmail()
      .withMessage("Please provide a valid email")
      .normalizeEmail(),
    body("password")
      .notEmpty()
      .withMessage("Password is required")
      .isLength({ min: 6 })
      .withMessage("Password must be at least 6 characters")
      .matches(/^(?=.*[A-Za-z])(?=.*\d)/)
      .withMessage("Password must contain at least one letter and one number"),
    body("phone")
      .optional()
      .trim()
      .isMobilePhone()
      .withMessage("Please provide a valid phone number"),
  ],
  login: [
    body("email")
      .trim()
      .notEmpty()
      .withMessage("Email is required")
      .isEmail()
      .withMessage("Please provide a valid email")
      .normalizeEmail(),
    body("password").notEmpty().withMessage("Password is required"),
  ],
  updateProfile: [
    body("firstName")
      .optional()
      .trim()
      .isLength({ min: 2, max: 50 })
      .withMessage("First name must be between 2 and 50 characters"),
    body("lastName")
      .optional()
      .trim()
      .isLength({ min: 2, max: 50 })
      .withMessage("Last name must be between 2 and 50 characters"),
    body("phone")
      .optional()
      .trim()
      .isMobilePhone()
      .withMessage("Please provide a valid phone number"),
    body("address")
      .optional()
      .isObject()
      .withMessage("Address must be an object"),
  ],
};

// Product validation rules
const validateProduct = {
  create: [
    body("name")
      .trim()
      .notEmpty()
      .withMessage("Product name is required")
      .isLength({ max: 100 })
      .withMessage("Product name cannot exceed 100 characters"),
    body("description")
      .trim()
      .notEmpty()
      .withMessage("Product description is required"),
    body("price")
      .notEmpty()
      .withMessage("Product price is required")
      .isFloat({ min: 0 })
      .withMessage("Price must be a positive number"),
    body("category")
      .notEmpty()
      .withMessage("Category is required")
      .isMongoId()
      .withMessage("Invalid category ID"),
    body("inventory.quantity")
      .optional()
      .isInt({ min: 0 })
      .withMessage("Quantity must be a positive integer"),
  ],
  update: [
    body("name")
      .optional()
      .trim()
      .isLength({ max: 100 })
      .withMessage("Product name cannot exceed 100 characters"),
    body("price")
      .optional()
      .isFloat({ min: 0 })
      .withMessage("Price must be a positive number"),
    body("inventory.quantity")
      .optional()
      .isInt({ min: 0 })
      .withMessage("Quantity must be a positive integer"),
  ],
};

// Order validation rules
const validateOrder = {
  create: [
    body("useCart")
      .optional()
      .isBoolean()
      .withMessage("useCart must be a boolean"),
    body("items")
      .optional()
      .isArray({ min: 1 })
      .withMessage("At least one item is required when not using cart"),
    body("items.*.product")
      .if(body("useCart").equals(false))
      .notEmpty()
      .withMessage("Product ID is required")
      .isMongoId()
      .withMessage("Invalid product ID"),
    body("items.*.quantity")
      .if(body("useCart").equals(false))
      .isInt({ min: 1 })
      .withMessage("Quantity must be at least 1"),
    body("shippingAddress")
      .isObject()
      .withMessage("Shipping address is required"),
    body("paymentMethod")
      .isIn(["credit_card", "debit_card", "upi", "net_banking", "cod"])
      .withMessage("Invalid payment method"),
  ],
};

module.exports = {
  validate,
  validateUser,
  validateProduct,
  validateOrder,
};

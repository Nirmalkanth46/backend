// src/routes/upload.routes.js
const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth");
const {
  uploadSingle,
  uploadMultiple,
  handleUploadError,
} = require("../middleware/upload");
const uploadController = require("../controllers/upload.controller");

// Protected routes
router.use(protect);

// Single file upload
router.post(
  "/single",
  uploadSingle("file"),
  handleUploadError,
  uploadController.uploadSingle,
);

// Multiple files upload
router.post(
  "/multiple",
  uploadMultiple("files", 5),
  handleUploadError,
  uploadController.uploadMultiple,
);

// Delete file
router.delete("/:filename", uploadController.deleteFile);

// Get file info
router.get("/info/:filename", uploadController.getFileInfo);

module.exports = router;

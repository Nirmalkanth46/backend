// src/controllers/upload.controller.js
const fs = require("fs");
const path = require("path");
const { AppError } = require("../middleware/errorHandler");

// @desc    Upload single file
// @route   POST /api/v1/upload/single
exports.uploadSingle = async (req, res) => {
  try {
    if (!req.file) {
      throw new AppError("No file uploaded", 400);
    }

    const fileUrl = `${req.file.destination}${req.file.filename}`.replace(
      "uploads/",
      "",
    );

    res.status(200).json({
      status: "success",
      data: {
        file: {
          filename: req.file.filename,
          originalName: req.file.originalname,
          url: `/${fileUrl}`,
          size: req.file.size,
          mimetype: req.file.mimetype,
        },
      },
    });
  } catch (error) {
    console.error("Upload single error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to upload file",
    });
  }
};

// @desc    Upload multiple files
// @route   POST /api/v1/upload/multiple
exports.uploadMultiple = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      throw new AppError("No files uploaded", 400);
    }

    const files = req.files.map((file) => ({
      filename: file.filename,
      originalName: file.originalname,
      url: `/${file.destination}${file.filename}`.replace("uploads/", ""),
      size: file.size,
      mimetype: file.mimetype,
    }));

    res.status(200).json({
      status: "success",
      data: { files },
    });
  } catch (error) {
    console.error("Upload multiple error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to upload files",
    });
  }
};

// @desc    Delete file
// @route   DELETE /api/v1/upload/:filename
exports.deleteFile = async (req, res) => {
  try {
    const { filename } = req.params;
    const filePath = path.join(__dirname, "../uploads", filename);

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      throw new AppError("File not found", 404);
    }

    // Delete file
    fs.unlinkSync(filePath);

    res.status(200).json({
      status: "success",
      message: "File deleted successfully",
    });
  } catch (error) {
    console.error("Delete file error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to delete file",
    });
  }
};

// @desc    Get file info
// @route   GET /api/v1/upload/info/:filename
exports.getFileInfo = async (req, res) => {
  try {
    const { filename } = req.params;
    const filePath = path.join(__dirname, "../uploads", filename);

    if (!fs.existsSync(filePath)) {
      throw new AppError("File not found", 404);
    }

    const stats = fs.statSync(filePath);
    const fileInfo = {
      filename,
      size: stats.size,
      created: stats.birthtime,
      modified: stats.mtime,
      path: `/${filePath}`.replace("uploads/", ""),
    };

    res.status(200).json({
      status: "success",
      data: { file: fileInfo },
    });
  } catch (error) {
    console.error("Get file info error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to get file info",
    });
  }
};

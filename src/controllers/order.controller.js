// src/controllers/order.controller.js
const Order = require("../models/Order.model");
const Cart = require("../models/Cart.model");
const Product = require("../models/Product.model");
const Payment = require("../models/Payment.model");
const emailService = require("../services/email.service");
const paymentService = require("../services/payment.service");
const couponService = require("../services/coupon.service");
const { AppError } = require("../middleware/errorHandler");

// @desc    Create order
// @route   POST /api/v1/orders
exports.createOrder = async (req, res) => {
  try {
    const {
      shippingAddress,
      paymentMethod,
      notes,
      useCart = true,
      items: customItems,
    } = req.body;

    let cartItems = [];
    let subtotal = 0;

    if (useCart) {
      // Get items from cart
      const cart = await Cart.findOne({ user: req.user._id }).populate(
        "items.product",
        "name price images sku inventory",
      );

      if (!cart || cart.items.length === 0) {
        throw new AppError("Cart is empty", 400);
      }

      cartItems = cart.items;
      subtotal = cart.subtotal;
    } else if (customItems) {
      // Use custom items
      for (const item of customItems) {
        const product = await Product.findById(item.productId);
        if (!product) {
          throw new AppError(`Product ${item.productId} not found`, 404);
        }
        if (product.inventory.quantity < item.quantity) {
          throw new AppError(`Insufficient stock for ${product.name}`, 400);
        }
        cartItems.push({
          product: product._id,
          name: product.name,
          sku: product.sku,
          image: product.images[0]?.url || "",
          quantity: item.quantity,
          price: product.price,
          total: product.price * item.quantity,
          attributes: item.attributes || {},
        });
        subtotal += product.price * item.quantity;
      }
    }

    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const random = Math.floor(Math.random() * 10000)
      .toString()
      .padStart(4, "0");
    const generatedOrderNumber = `ORD-${year}${month}${day}-${random}`;

    // Create order
    const orderData = {
      orderNumber: generatedOrderNumber,
      user: req.user._id,
      items: cartItems.map((item) => ({
        product: item.product._id || item.product,
        name: item.name || item.product.name,
        sku: item.sku || item.product.sku,
        image: item.image || item.product.images[0]?.url || "",
        quantity: item.quantity,
        price: item.price || item.product.price,
        total: (item.price || item.product.price) * item.quantity,
        attributes: item.attributes || {},
      })),
      subtotal,
      discount: 0,
      shipping: {
        address: shippingAddress,
        cost: 0,
      },
      payment: {
        method: paymentMethod,
        status: "pending",
      },
      total: subtotal,
      notes,
      status: "pending",
    };

    // Apply coupon if exists
    const cart = await Cart.findOne({ user: req.user._id });
    if (cart && cart.coupon) {
      orderData.discount = cart.discount;
      orderData.coupon = cart.coupon;
      orderData.total = subtotal - cart.discount;
      
      // Record coupon usage in MongoDB
      if (cart.coupon.code) {
        await couponService.recordCouponUsage(cart.coupon.code, req.user._id);
      }
    }

    const order = await Order.create(orderData);
    order.addHistory("pending", "Order created", req.user._id);

    // Clear cart
    if (useCart) {
      await Cart.findOneAndUpdate(
        { user: req.user._id },
        { $set: { items: [], coupon: undefined, discount: 0 } },
      );
    }

    // Update product inventory
    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.product, {
        $inc: {
          "inventory.quantity": -item.quantity,
          soldCount: item.quantity,
        },
      });
    }

    // Process payment based on method
    if (paymentMethod === "cod") {
      await paymentService.createCODPayment(order);
    } else {
      // For card payments, client will handle payment intent
      // Just return order with payment instructions
    }

    // Send order confirmation email
    await emailService.sendOrderConfirmation(order, req.user);

    res.status(201).json({
      status: "success",
      message: "Order created successfully",
      data: { order },
    });
  } catch (error) {
    console.error("Create order error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to create order",
    });
  }
};

// @desc    Get user orders
// @route   GET /api/v1/orders
exports.getUserOrders = async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const query = { user: req.user._id };
    if (status) query.status = status;

    const [orders, total] = await Promise.all([
      Order.find(query)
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
    console.error("Get orders error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch orders",
    });
  }
};

// @desc    Get order by ID
// @route   GET /api/v1/orders/:id
exports.getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    let order = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      order = await Order.findById(id)
        .populate("items.product", "name images slug")
        .populate("user", "firstName lastName email");
    }

    if (!order) {
      order = await Order.findOne({ orderNumber: id })
        .populate("items.product", "name images slug")
        .populate("user", "firstName lastName email");
    }

    if (!order) {
      throw new AppError("Order not found", 404);
    }

    const orderUserId = order.user?._id ? order.user._id.toString() : order.user?.toString();
    if (
      orderUserId !== req.user._id.toString() &&
      req.user.role !== "admin"
    ) {
      throw new AppError("Not authorized to view this order", 403);
    }

    res.status(200).json({
      status: "success",
      data: { order },
    });
  } catch (error) {
    console.error("Get order error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to fetch order",
    });
  }
};

// @desc    Cancel order
// @route   PUT /api/v1/orders/:id/cancel
exports.cancelOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const order = await Order.findById(id);
    if (!order) {
      throw new AppError("Order not found", 404);
    }

    // Check if order can be cancelled
    if (!["pending", "confirmed"].includes(order.status)) {
      throw new AppError("Order cannot be cancelled at this stage", 400);
    }

    // Check authorization
    if (
      order.user.toString() !== req.user._id.toString() &&
      req.user.role !== "admin"
    ) {
      throw new AppError("Not authorized to cancel this order", 403);
    }

    // Update order status
    order.status = "cancelled";
    order.cancellation = {
      reason: reason || "Cancelled by user",
      cancelledAt: new Date(),
      cancelledBy: req.user._id.toString(),
    };
    await order.save();
    order.addHistory("cancelled", reason || "Order cancelled", req.user._id);

    // Restore inventory
    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.product, {
        $inc: {
          "inventory.quantity": item.quantity,
          soldCount: -item.quantity,
        },
      });
    }

    // Process refund if payment was made
    if (order.payment.status === "paid") {
      const payment = await Payment.findOne({ order: order._id });
      if (payment) {
        await paymentService.refundPayment(
          payment._id,
          order.total,
          "Order cancelled",
        );
      }
    }

    res.status(200).json({
      status: "success",
      message: "Order cancelled successfully",
      data: { order },
    });
  } catch (error) {
    console.error("Cancel order error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to cancel order",
    });
  }
};

// @desc    Process payment for order
// @route   POST /api/v1/orders/:id/payment
exports.processPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentMethod } = req.body;

    const order = await Order.findById(id);
    if (!order) {
      throw new AppError("Order not found", 404);
    }

    if (order.payment.status === "paid") {
      throw new AppError("Order is already paid", 400);
    }

    // Create payment intent
    const paymentIntent = await paymentService.createPaymentIntent(
      order,
      paymentMethod,
    );

    res.status(200).json({
      status: "success",
      data: {
        clientSecret: paymentIntent.clientSecret,
        paymentId: paymentIntent.paymentId,
        transactionId: paymentIntent.transactionId,
      },
    });
  } catch (error) {
    console.error("Process payment error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Payment processing failed",
    });
  }
};

// @desc    Generate invoice
// @route   GET /api/v1/orders/:id/invoice
exports.generateInvoice = async (req, res) => {
  try {
    const { id } = req.params;

    const order = await Order.findById(id).populate(
      "user",
      "firstName lastName email phone address",
    );

    if (!order) {
      throw new AppError("Order not found", 404);
    }

    // Check authorization
    if (
      order.user._id.toString() !== req.user._id.toString() &&
      req.user.role !== "admin"
    ) {
      throw new AppError("Not authorized", 403);
    }

    // Generate invoice (PDF generation would be implemented here)
    // For now, return order data
    res.status(200).json({
      status: "success",
      data: {
        order,
        invoice: {
          number: `INV-${order.orderNumber}`,
          generatedAt: new Date(),
        },
      },
    });
  } catch (error) {
    console.error("Generate invoice error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to generate invoice",
    });
  }
};

// @desc    Request return
// @route   POST /api/v1/orders/:id/return
exports.requestReturn = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const order = await Order.findById(id);
    if (!order) {
      throw new AppError("Order not found", 404);
    }

    if (order.status !== "delivered") {
      throw new AppError("Only delivered orders can be returned", 400);
    }

    if (order.return && order.return.status === "pending") {
      throw new AppError("Return request already pending", 400);
    }

    order.return = {
      reason,
      status: "pending",
      requestedAt: new Date(),
    };
    await order.save();

    res.status(200).json({
      status: "success",
      message: "Return request submitted",
      data: { order },
    });
  } catch (error) {
    console.error("Request return error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to request return",
    });
  }
};

// Admin controllers
exports.getAllOrders = async (req, res) => {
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
    console.error("Get all orders error:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch orders",
    });
  }
};

exports.updateOrderStatus = async (req, res) => {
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

    // Send status update email
    await emailService.sendEmail({
      to: order.user.email,
      subject: `Order ${order.orderNumber} - Status Update`,
      html: `
        <h1>Order Status Update</h1>
        <p>Your order ${order.orderNumber} has been updated to: <strong>${status}</strong></p>
        ${comment ? `<p>Note: ${comment}</p>` : ""}
        <a href="${process.env.FRONTEND_URL}/orders/${order._id}">View Order</a>
      `,
    });

    res.status(200).json({
      status: "success",
      message: "Order status updated",
      data: { order },
    });
  } catch (error) {
    console.error("Update order status error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to update order status",
    });
  }
};

exports.updateShipping = async (req, res) => {
  try {
    const { id } = req.params;
    const { trackingNumber, carrier, estimatedDelivery } = req.body;

    const order = await Order.findById(id);
    if (!order) {
      throw new AppError("Order not found", 404);
    }

    order.shipping.tracking = {
      number: trackingNumber,
      carrier,
      estimatedDelivery: estimatedDelivery
        ? new Date(estimatedDelivery)
        : undefined,
      status: "shipped",
      updatedAt: new Date(),
    };

    if (order.status === "confirmed") {
      order.status = "shipped";
      order.addHistory("shipped", "Order shipped", req.user._id);
    }

    await order.save();

    // Send shipping notification
    await emailService.sendEmail({
      to: order.user.email,
      subject: `Order ${order.orderNumber} - Shipped`,
      html: `
        <h1>Your Order Has Been Shipped!</h1>
        <p>Your order ${order.orderNumber} has been shipped.</p>
        ${trackingNumber ? `<p><strong>Tracking Number:</strong> ${trackingNumber}</p>` : ""}
        ${carrier ? `<p><strong>Carrier:</strong> ${carrier}</p>` : ""}
        ${estimatedDelivery ? `<p><strong>Estimated Delivery:</strong> ${new Date(estimatedDelivery).toLocaleDateString()}</p>` : ""}
        <a href="${process.env.FRONTEND_URL}/orders/${order._id}">Track Order</a>
      `,
    });

    res.status(200).json({
      status: "success",
      message: "Shipping details updated",
      data: { order },
    });
  } catch (error) {
    console.error("Update shipping error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to update shipping",
    });
  }
};

exports.processRefund = async (req, res) => {
  try {
    const { id } = req.params;
    const { amount, reason } = req.body;

    const order = await Order.findById(id);
    if (!order) {
      throw new AppError("Order not found", 404);
    }

    const payment = await Payment.findOne({ order: order._id });
    if (!payment) {
      throw new AppError("Payment not found for this order", 404);
    }

    await paymentService.refundPayment(
      payment._id,
      amount || order.total,
      reason,
    );

    order.status = "refunded";
    order.addHistory("refunded", reason || "Refund processed", req.user._id);
    await order.save();

    res.status(200).json({
      status: "success",
      message: "Refund processed successfully",
      data: { order },
    });
  } catch (error) {
    console.error("Process refund error:", error);
    res.status(error.statusCode || 500).json({
      status: "error",
      message: error.message || "Failed to process refund",
    });
  }
};

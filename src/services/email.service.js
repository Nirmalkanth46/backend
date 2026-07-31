// src/services/email.service.js
const nodemailer = require("nodemailer");
const emailConfig = require("../config/email.config");
const path = require("path");

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: emailConfig.host,
      port: emailConfig.port,
      secure: emailConfig.secure,
      auth: emailConfig.auth,
    });
  }

  // Send email
  async sendEmail({ to, subject, html, attachments = [] }) {
    try {
      const mailOptions = {
        from: emailConfig.from,
        to,
        subject,
        html,
        attachments,
      };

      const info = await this.transporter.sendMail(mailOptions);
      return {
        success: true,
        messageId: info.messageId,
      };
    } catch (error) {
      console.error("Email sending error:", error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // Welcome email
  async sendWelcomeEmail(user) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #d4af37;">Welcome to Cosmetics Store!</h1>
        <p>Dear ${user.firstName},</p>
        <p>Thank you for creating an account with us. We're excited to have you on board!</p>
        <p>Explore our premium collection of luxury cosmetics and enjoy exclusive member benefits.</p>
        <a href="${process.env.FRONTEND_URL}/shop" style="display: inline-block; padding: 12px 24px; background-color: #d4af37; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0;">
          Start Shopping
        </a>
        <p style="color: #666; font-size: 12px; margin-top: 30px;">
          If you didn't create this account, please ignore this email.
        </p>
      </div>
    `;

    return this.sendEmail({
      to: user.email,
      subject: "Welcome to Cosmetics Store",
      html,
    });
  }

  // Order confirmation email
  async sendOrderConfirmation(order, user) {
    const itemsHtml = order.items
      .map(
        (item) => `
      <tr>
        <td style="padding: 10px; border-bottom: 1px solid #eee;">
          <img src="${item.image || "/placeholder.jpg"}" alt="${item.name}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 5px;">
        </td>
        <td style="padding: 10px; border-bottom: 1px solid #eee;">${item.name}</td>
        <td style="padding: 10px; border-bottom: 1px solid #eee;">${item.quantity}</td>
        <td style="padding: 10px; border-bottom: 1px solid #eee;">₹${item.price.toFixed(2)}</td>
        <td style="padding: 10px; border-bottom: 1px solid #eee;">₹${item.total.toFixed(2)}</td>
      </tr>
    `,
      )
      .join("");

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #d4af37;">Order Confirmation</h1>
        <p>Dear ${user.firstName},</p>
        <p>Thank you for your order! We're processing it right away.</p>
        <div style="background: #f9f9f9; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p><strong>Order Number:</strong> ${order.orderNumber}</p>
          <p><strong>Order Date:</strong> ${new Date(order.createdAt).toLocaleDateString()}</p>
          <p><strong>Total Amount:</strong> ₹${order.total.toFixed(2)}</p>
        </div>
        <h3>Order Items:</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr style="background: #f5f5f5;">
              <th style="padding: 10px; text-align: left;">Product</th>
              <th style="padding: 10px; text-align: left;">Name</th>
              <th style="padding: 10px; text-align: left;">Qty</th>
              <th style="padding: 10px; text-align: left;">Price</th>
              <th style="padding: 10px; text-align: left;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>
        <div style="margin-top: 20px; padding: 15px; background: #f9f9f9; border-radius: 5px;">
          <p><strong>Shipping Address:</strong></p>
          <p>${order.shipping.address.street}<br>
          ${order.shipping.address.city}, ${order.shipping.address.state} - ${order.shipping.address.postalCode}<br>
          ${order.shipping.address.country}</p>
        </div>
        <a href="${process.env.FRONTEND_URL}/orders/${order._id}" style="display: inline-block; padding: 12px 24px; background-color: #d4af37; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0;">
          View Order
        </a>
        <p style="color: #666; font-size: 12px; margin-top: 30px;">
          If you have any questions, please contact our support team.
        </p>
      </div>
    `;

    return this.sendEmail({
      to: user.email,
      subject: `Order Confirmation - ${order.orderNumber}`,
      html,
    });
  }

  // Password reset email
  async sendPasswordResetEmail(user, resetToken) {
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #d4af37;">Reset Your Password</h1>
        <p>Dear ${user.firstName},</p>
        <p>We received a request to reset your password. Click the button below to create a new password:</p>
        <a href="${resetUrl}" style="display: inline-block; padding: 12px 24px; background-color: #d4af37; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0;">
          Reset Password
        </a>
        <p>This link will expire in 1 hour.</p>
        <p style="color: #666; font-size: 12px; margin-top: 30px;">
          If you didn't request this, please ignore this email.
        </p>
      </div>
    `;

    return this.sendEmail({
      to: user.email,
      subject: "Password Reset Request",
      html,
    });
  }

  // Invoice email
  async sendInvoiceEmail(order, user, invoicePath) {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #d4af37;">Order Invoice</h1>
        <p>Dear ${user.firstName},</p>
        <p>Please find your invoice attached for order ${order.orderNumber}.</p>
        <div style="background: #f9f9f9; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p><strong>Order Number:</strong> ${order.orderNumber}</p>
          <p><strong>Total Amount:</strong> ₹${order.total.toFixed(2)}</p>
          <p><strong>Payment Status:</strong> ${order.payment.status}</p>
        </div>
        <p style="color: #666; font-size: 12px; margin-top: 30px;">
          Thank you for shopping with us!
        </p>
      </div>
    `;

    return this.sendEmail({
      to: user.email,
      subject: `Invoice - ${order.orderNumber}`,
      html,
      attachments: [
        {
          filename: `invoice-${order.orderNumber}.pdf`,
          path: invoicePath,
        },
      ],
    });
  }
}

module.exports = new EmailService();

// src/services/email.service.js
const nodemailer = require('nodemailer');
const fs = require('fs').promises;
const path = require('path');
const handlebars = require('handlebars');
const constants = require('../utils/constants');

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: process.env.EMAIL_PORT || 587,
      secure: process.env.EMAIL_SECURE === 'true',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
      }
    });

    this.templates = {};
    this.loadTemplates();
  }

  /**
   * Load email templates
   */
  async loadTemplates() {
    try {
      const templatesDir = path.join(__dirname, '../templates/email');
      
      // Load all template files
      const templateFiles = await fs.readdir(templatesDir);
      
      for (const file of templateFiles) {
        if (file.endsWith('.html')) {
          const templateName = path.basename(file, '.html');
          const templatePath = path.join(templatesDir, file);
          const templateContent = await fs.readFile(templatePath, 'utf-8');
          
          this.templates[templateName] = handlebars.compile(templateContent);
        }
      }
      
      console.log(`Loaded ${Object.keys(this.templates).length} email templates`);
    } catch (error) {
      console.warn('Could not load email templates:', error.message);
      // Use default templates if files don't exist
      this.setupDefaultTemplates();
    }
  }

  /**
   * Setup default email templates
   */
  setupDefaultTemplates() {
    const templates = {
      welcome: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #4CAF50, #45a049); color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 5px 5px; }
            .button { display: inline-block; padding: 12px 24px; background: #4CAF50; color: white; text-decoration: none; border-radius: 4px; margin: 20px 0; }
            .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Welcome to FarmConnect!</h1>
            </div>
            <div class="content">
              <p>Hello {{name}},</p>
              <p>Welcome to FarmConnect - your agricultural marketplace!</p>
              <p>We're excited to have you on board. With FarmConnect, you can:</p>
              <ul>
                <li>Buy fresh produce directly from farmers</li>
                <li>Sell your agricultural products</li>
                <li>Participate in auctions and group sales</li>
                <li>Connect with farmers and buyers</li>
                <li>Join local agricultural events</li>
              </ul>
              {{#if verificationLink}}
              <p>Please verify your email address to get started:</p>
              <a href="{{verificationLink}}" class="button">Verify Email</a>
              {{/if}}
              <p>If you have any questions, feel free to contact our support team.</p>
              <p>Happy farming!</p>
              <p>The FarmConnect Team</p>
            </div>
            <div class="footer">
              <p>© {{year}} FarmConnect. All rights reserved.</p>
              <p>This email was sent to {{email}}. If you didn't create an account, please ignore this email.</p>
            </div>
          </div>
        </body>
        </html>
      `,

      passwordReset: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #ff6b6b, #ee5a52); color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 5px 5px; }
            .button { display: inline-block; padding: 12px 24px; background: #ff6b6b; color: white; text-decoration: none; border-radius: 4px; margin: 20px 0; }
            .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
            .warning { background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 4px; margin: 15px 0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Password Reset Request</h1>
            </div>
            <div class="content">
              <p>Hello {{name}},</p>
              <p>We received a request to reset your FarmConnect account password.</p>
              <div class="warning">
                <p><strong>Important:</strong> This link will expire in 1 hour for security reasons.</p>
              </div>
              <p>Click the button below to reset your password:</p>
              <a href="{{resetLink}}" class="button">Reset Password</a>
              <p>If the button doesn't work, copy and paste this link into your browser:</p>
              <p style="word-break: break-all; color: #666; font-size: 14px;">{{resetLink}}</p>
              <p>If you didn't request a password reset, please ignore this email or contact support if you're concerned.</p>
              <p>Best regards,<br>The FarmConnect Team</p>
            </div>
            <div class="footer">
              <p>© {{year}} FarmConnect. All rights reserved.</p>
              <p>This email was sent to {{email}}.</p>
            </div>
          </div>
        </body>
        </html>
      `,

      orderConfirmation: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #3498db, #2980b9); color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 5px 5px; }
            .order-details { background: white; border: 1px solid #ddd; border-radius: 4px; padding: 20px; margin: 20px 0; }
            .item-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
            .item-row:last-child { border-bottom: none; }
            .total { font-weight: bold; font-size: 18px; margin-top: 10px; }
            .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Order Confirmation</h1>
            </div>
            <div class="content">
              <p>Hello {{name}},</p>
              <p>Thank you for your order! Your order has been confirmed and is being processed.</p>
              
              <div class="order-details">
                <h3>Order Details</h3>
                <p><strong>Order Number:</strong> {{orderNumber}}</p>
                <p><strong>Order Date:</strong> {{orderDate}}</p>
                <p><strong>Payment Method:</strong> {{paymentMethod}}</p>
                <p><strong>Total Amount:</strong> {{totalAmount}}</p>
                
                <h4>Items:</h4>
                {{#each items}}
                <div class="item-row">
                  <span>{{this.name}} × {{this.quantity}}</span>
                  <span>{{this.price}}</span>
                </div>
                {{/each}}
                
                <div class="total">Total: {{totalAmount}}</div>
              </div>
              
              <p><strong>Shipping Address:</strong><br>{{shippingAddress}}</p>
              
              <p>You can track your order in your FarmConnect account.</p>
              <p>Thank you for shopping with FarmConnect!</p>
              <p>Best regards,<br>The FarmConnect Team</p>
            </div>
            <div class="footer">
              <p>© {{year}} FarmConnect. All rights reserved.</p>
              <p>This email was sent to {{email}}.</p>
            </div>
          </div>
        </body>
        </html>
      `,

      paymentReceived: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #2ecc71, #27ae60); color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 5px 5px; }
            .payment-details { background: white; border: 1px solid #ddd; border-radius: 4px; padding: 20px; margin: 20px 0; }
            .success { color: #2ecc71; font-weight: bold; }
            .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Payment Received</h1>
            </div>
            <div class="content">
              <p>Hello {{name}},</p>
              <p class="success">Great news! Your payment has been received successfully.</p>
              
              <div class="payment-details">
                <h3>Payment Details</h3>
                <p><strong>Transaction ID:</strong> {{transactionId}}</p>
                <p><strong>Payment Date:</strong> {{paymentDate}}</p>
                <p><strong>Amount:</strong> {{amount}}</p>
                <p><strong>Payment Method:</strong> {{paymentMethod}}</p>
                <p><strong>Order Number:</strong> {{orderNumber}}</p>
              </div>
              
              <p>Your order will now be processed and shipped to you soon.</p>
              <p>You can track your order status in your FarmConnect account.</p>
              <p>Thank you for choosing FarmConnect!</p>
              <p>Best regards,<br>The FarmConnect Team</p>
            </div>
            <div class="footer">
              <p>© {{year}} FarmConnect. All rights reserved.</p>
              <p>This email was sent to {{email}}.</p>
            </div>
          </div>
        </body>
        </html>
      `,

      notification: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #9b59b6, #8e44ad); color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 5px 5px; }
            .notification { background: white; border-left: 4px solid #9b59b6; padding: 15px; margin: 20px 0; }
            .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>New Notification</h1>
            </div>
            <div class="content">
              <p>Hello {{name}},</p>
              
              <div class="notification">
                <h3>{{title}}</h3>
                <p>{{message}}</p>
                {{#if actionLink}}
                <p><a href="{{actionLink}}">View Details</a></p>
                {{/if}}
              </div>
              
              <p>You can manage your notification preferences in your FarmConnect account settings.</p>
              <p>Best regards,<br>The FarmConnect Team</p>
            </div>
            <div class="footer">
              <p>© {{year}} FarmConnect. All rights reserved.</p>
              <p>This email was sent to {{email}}.</p>
            </div>
          </div>
        </body>
        </html>
      `
    };

    // Compile default templates
    for (const [name, template] of Object.entries(templates)) {
      this.templates[name] = handlebars.compile(template);
    }
  }

  /**
   * Send email
   * @param {Object} options - Email options
   * @param {String} options.to - Recipient email
   * @param {String} options.subject - Email subject
   * @param {String} options.template - Template name
   * @param {Object} options.data - Template data
   * @param {String} options.html - HTML content (alternative to template)
   * @param {Array} options.attachments - Email attachments
   * @returns {Promise<Object>} Send result
   */
  async sendEmail(options) {
    try {
      const {
        to,
        subject,
        template,
        data = {},
        html,
        attachments = [],
        cc,
        bcc
      } = options;

      if (!to || !subject) {
        throw new Error('Recipient and subject are required');
      }

      // Prepare template data
      const templateData = {
        ...data,
        year: new Date().getFullYear(),
        appName: 'FarmConnect',
        supportEmail: 'support@farmconnect.com',
        website: 'https://farmconnect.com'
      };

      let htmlContent = html;
      
      // Use template if specified
      if (template && this.templates[template]) {
        htmlContent = this.templates[template](templateData);
      } else if (!htmlContent) {
        throw new Error(`Template "${template}" not found and no HTML provided`);
      }

      // Configure email
      const mailOptions = {
        from: {
          name: process.env.EMAIL_FROM_NAME || 'FarmConnect',
          address: process.env.EMAIL_FROM || 'noreply@farmconnect.com'
        },
        to,
        subject,
        html: htmlContent,
        attachments
      };

      // Add CC and BCC if provided
      if (cc) mailOptions.cc = cc;
      if (bcc) mailOptions.bcc = bcc;

      // Send email
      const info = await this.transporter.sendMail(mailOptions);
      
      console.log(`Email sent to ${to}: ${info.messageId}`);
      
      return {
        success: true,
        messageId: info.messageId,
        previewUrl: nodemailer.getTestMessageUrl(info)
      };
    } catch (error) {
      console.error('Email sending failed:', error);
      throw error;
    }
  }

  /**
   * Send welcome email
   * @param {Object} user - User object
   * @param {String} verificationToken - Verification token
   * @returns {Promise<Object>} Send result
   */
  async sendWelcomeEmail(user, verificationToken = null) {
    const verificationLink = verificationToken
      ? `${process.env.FRONTEND_URL}/verify-email?token=${verificationToken}`
      : null;

    return this.sendEmail({
      to: user.email,
      subject: 'Welcome to FarmConnect!',
      template: 'welcome',
      data: {
        name: user.name,
        email: user.email,
        verificationLink,
        role: user.role
      }
    });
  }

  /**
   * Send password reset email
   * @param {Object} user - User object
   * @param {String} resetToken - Reset token
   * @returns {Promise<Object>} Send result
   */
  async sendPasswordResetEmail(user, resetToken) {
    const resetLink = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;

    return this.sendEmail({
      to: user.email,
      subject: 'Reset Your FarmConnect Password',
      template: 'passwordReset',
      data: {
        name: user.name,
        email: user.email,
        resetLink
      }
    });
  }

  /**
   * Send order confirmation email
   * @param {Object} order - Order object
   * @param {Object} user - User object
   * @returns {Promise<Object>} Send result
   */
  async sendOrderConfirmationEmail(order, user) {
    return this.sendEmail({
      to: user.email,
      subject: `Order Confirmation - ${order.orderNumber}`,
      template: 'orderConfirmation',
      data: {
        name: user.name,
        email: user.email,
        orderNumber: order.orderNumber,
        orderDate: new Date(order.createdAt).toLocaleDateString(),
        paymentMethod: order.paymentMethod,
        totalAmount: `NPR ${order.totalAmount.toFixed(2)}`,
        items: order.items.map(item => ({
          name: item.product?.name || 'Product',
          quantity: item.quantity,
          price: `NPR ${(item.price * item.quantity).toFixed(2)}`
        })),
        shippingAddress: order.shippingAddress
          ? `${order.shippingAddress.street}, ${order.shippingAddress.city}, ${order.shippingAddress.state} ${order.shippingAddress.zipCode}`
          : 'Not specified'
      }
    });
  }

  /**
   * Send payment confirmation email
   * @param {Object} payment - Payment object
   * @param {Object} user - User object
   * @returns {Promise<Object>} Send result
   */
  async sendPaymentConfirmationEmail(payment, user) {
    return this.sendEmail({
      to: user.email,
      subject: `Payment Confirmation - ${payment.transactionId}`,
      template: 'paymentReceived',
      data: {
        name: user.name,
        email: user.email,
        transactionId: payment.transactionId,
        paymentDate: new Date(payment.paidAt || payment.createdAt).toLocaleDateString(),
        amount: `NPR ${payment.amount.toFixed(2)}`,
        paymentMethod: payment.paymentMethod,
        orderNumber: payment.order?.orderNumber || 'N/A'
      }
    });
  }

  /**
   * Send notification email
   * @param {Object} notification - Notification object
   * @param {Object} user - User object
   * @returns {Promise<Object>} Send result
   */
  async sendNotificationEmail(notification, user) {
    return this.sendEmail({
      to: user.email,
      subject: notification.title,
      template: 'notification',
      data: {
        name: user.name,
        email: user.email,
        title: notification.title,
        message: notification.message,
        actionLink: notification.data?.actionLink || null
      }
    });
  }

  /**
   * Send farmer order notification
   * @param {Object} order - Order object
   * @param {Object} farmer - Farmer object
   * @returns {Promise<Object>} Send result
   */
  async sendFarmerOrderNotification(order, farmer) {
    return this.sendEmail({
      to: farmer.email,
      subject: `New Order Received - ${order.orderNumber}`,
      template: 'notification',
      data: {
        name: farmer.name,
        email: farmer.email,
        title: 'New Order Received',
        message: `You have received a new order #${order.orderNumber} for NPR ${order.totalAmount.toFixed(2)}. Please process the order.`,
        actionLink: `${process.env.FRONTEND_URL}/dashboard/orders/${order._id}`
      }
    });
  }

  /**
   * Send quality check result email
   * @param {Object} qualityCheck - Quality check object
   * @param {Object} farmer - Farmer object
   * @returns {Promise<Object>} Send result
   */
  async sendQualityCheckResultEmail(qualityCheck, farmer) {
    const statusMessages = {
      approved: 'has been approved for sale',
      rejected: 'has been rejected',
      needs_revision: 'needs revision'
    };

    const message = statusMessages[qualityCheck.status] || 'has been reviewed';

    return this.sendEmail({
      to: farmer.email,
      subject: `Quality Check Result - ${qualityCheck.product?.name || 'Product'}`,
      template: 'notification',
      data: {
        name: farmer.name,
        email: farmer.email,
        title: 'Quality Check Result',
        message: `Your product "${qualityCheck.product?.name || 'Product'}" ${message}. Score: ${qualityCheck.overallScore}/100`,
        actionLink: `${process.env.FRONTEND_URL}/dashboard/quality/${qualityCheck._id}`
      }
    });
  }

  /**
   * Send bulk emails
   * @param {Array} recipients - Array of recipient objects
   * @param {String} subject - Email subject
   * @param {String} template - Template name
   * @param {Function} getData - Function to get template data for each recipient
   * @returns {Promise<Array>} Array of send results
   */
  async sendBulkEmail(recipients, subject, template, getData) {
    const results = [];
    
    for (const recipient of recipients) {
      try {
        const data = getData ? getData(recipient) : {};
        const result = await this.sendEmail({
          to: recipient.email,
          subject,
          template,
          data
        });
        results.push({ recipient: recipient.email, success: true, result });
      } catch (error) {
        results.push({ recipient: recipient.email, success: false, error: error.message });
      }
      
      // Delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    return results;
  }

  /**
   * Verify email configuration
   * @returns {Promise<Boolean>} True if configuration is valid
   */
  async verifyConfiguration() {
    try {
      await this.transporter.verify();
      console.log('Email server is ready to send messages');
      return true;
    } catch (error) {
      console.error('Email server configuration error:', error);
      return false;
    }
  }
}

// Create singleton instance
const emailService = new EmailService();

module.exports = emailService;
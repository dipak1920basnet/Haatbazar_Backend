// src/services/payment.service.js
const axios = require('axios');
const crypto = require('crypto');
const Payment = require('../models/Payment');
const Order = require('../models/Order');
const NotificationService = require('./notification.service');

class PaymentService {
  constructor() {
    // Initialize payment gateway configurations
    this.gateways = {
      esewa: {
        baseUrl: process.env.ESEWA_BASE_URL || 'https://uat.esewa.com.np',
        merchantCode: process.env.ESEWA_MERCHANT_CODE
      },
      khalti: {
        baseUrl: process.env.KHALTI_BASE_URL || 'https://a.khalti.com',
        secretKey: process.env.KHALTI_SECRET_KEY
      }
    };
  }

  // Initiate payment
  async initiatePayment(orderId, paymentMethod, userId) {
    try {
      const order = await Order.findById(orderId)
        .populate('buyer', 'name email phone')
        .populate('farmer', 'name');

      if (!order) {
        throw new Error('Order not found');
      }

      if (order.status !== 'pending') {
        throw new Error('Order is not in pending state');
      }

      // Create payment record
      const payment = await Payment.create({
        order: orderId,
        buyer: userId,
        farmer: order.farmer._id,
        amount: order.totalAmount,
        paymentMethod,
        status: 'pending',
        transactionId: this.generateTransactionId()
      });

      // Initialize payment with gateway
      let paymentData;
      switch (paymentMethod) {
        case 'esewa':
          paymentData = await this.initiateEsewaPayment(payment, order);
          break;
        case 'khalti':
          paymentData = await this.initiateKhaltiPayment(payment, order);
          break;
        case 'wallet':
          paymentData = await this.processWalletPayment(payment, order, userId);
          break;
        default:
          throw new Error('Unsupported payment method');
      }

      // Update payment with gateway response
      payment.paymentGatewayResponse = paymentData;
      await payment.save();

      return {
        payment,
        paymentData
      };
    } catch (error) {
      console.error('Error initiating payment:', error);
      throw error;
    }
  }

  // Process eSewa payment
  async initiateEsewaPayment(payment, order) {
    const { baseUrl, merchantCode } = this.gateways.esewa;

    const payload = {
      amt: payment.amount,
      psc: 0,
      pdc: 0,
      txAmt: 0,
      tAmt: payment.amount,
      pid: payment.transactionId,
      scd: merchantCode,
      su: `${process.env.BACKEND_URL}/api/payments/esewa/success`,
      fu: `${process.env.BACKEND_URL}/api/payments/esewa/failure`
    };

    // Generate signature for eSewa
    const message = `total_amount=${payload.tAmt},transaction_uuid=${payload.pid},product_code=${payload.scd}`;
    const secret = process.env.ESEWA_SECRET_KEY;
    const signature = crypto.createHmac('sha256', secret).update(message).digest('base64');

    payload.signature = signature;

    return {
      gateway: 'esewa',
      checkoutUrl: `${baseUrl}/epay/main`,
      payload
    };
  }

  // Process Khalti payment
  async initiateKhaltiPayment(payment, order) {
    const { baseUrl, secretKey } = this.gateways.khalti;

    const payload = {
      return_url: `${process.env.FRONTEND_URL}/payment/success`,
      website_url: process.env.FRONTEND_URL,
      amount: payment.amount * 100, // Convert to paisa
      purchase_order_id: payment.transactionId,
      purchase_order_name: `Order ${order.orderNumber}`,
      customer_info: {
        name: order.buyer.name,
        email: order.buyer.email,
        phone: order.buyer.phone
      }
    };

    const response = await axios.post(
      `${baseUrl}/api/v2/epayment/initiate/`,
      payload,
      {
        headers: {
          'Authorization': `Key ${secretKey}`,
          'Content-Type': 'application/json'
        }
      }
    );

    return {
      gateway: 'khalti',
      checkoutUrl: response.data.payment_url,
      pidx: response.data.pidx
    };
  }

  // Process wallet payment
  async processWalletPayment(payment, order, userId) {
    // Check wallet balance
    const User = require('../models/User');
    const user = await User.findById(userId);

    if (user.walletBalance < payment.amount) {
      throw new Error('Insufficient wallet balance');
    }

    // Deduct from wallet
    user.walletBalance -= payment.amount;
    await user.save();

    // Add to farmer's wallet
    const farmer = await User.findById(order.farmer._id);
    farmer.walletBalance += payment.amount;
    await farmer.save();

    // Update payment status
    payment.status = 'completed';
    payment.paidAt = new Date();
    await payment.save();

    // Update order status
    order.status = 'confirmed';
    order.paymentStatus = 'paid';
    await order.save();

    // Create transaction records
    const Transaction = require('../models/Transaction');
    
    // Buyer transaction
    await Transaction.create({
      user: userId,
      type: 'debit',
      amount: payment.amount,
      description: `Payment for order ${order.orderNumber}`,
      referenceId: payment._id,
      balanceAfter: user.walletBalance
    });

    // Farmer transaction
    await Transaction.create({
      user: order.farmer._id,
      type: 'credit',
      amount: payment.amount,
      description: `Payment received for order ${order.orderNumber}`,
      referenceId: payment._id,
      balanceAfter: farmer.walletBalance
    });

    // Send notifications
    await NotificationService.createNotification(
      userId,
      'payment_received',
      'Payment Successful',
      `Your payment of ${payment.amount} for order ${order.orderNumber} was successful`
    );

    await NotificationService.createNotification(
      order.farmer._id,
      'payment_received',
      'Payment Received',
      `You received payment of ${payment.amount} for order ${order.orderNumber}`
    );

    return {
      gateway: 'wallet',
      success: true,
      message: 'Payment processed successfully'
    };
  }

  // Verify payment
  async verifyPayment(paymentId, gatewayData) {
    try {
      const payment = await Payment.findById(paymentId);
      
      if (!payment) {
        throw new Error('Payment not found');
      }

      let verificationResult;
      
      switch (payment.paymentMethod) {
        case 'esewa':
          verificationResult = await this.verifyEsewaPayment(payment, gatewayData);
          break;
        case 'khalti':
          verificationResult = await this.verifyKhaltiPayment(payment, gatewayData);
          break;
        default:
          throw new Error('Unsupported payment method for verification');
      }

      if (verificationResult.success) {
        await this.completePayment(payment);
      } else {
        await this.failPayment(payment, verificationResult.message);
      }

      return verificationResult;
    } catch (error) {
      console.error('Error verifying payment:', error);
      throw error;
    }
  }

  // Complete payment process
  async completePayment(payment) {
    payment.status = 'completed';
    payment.paidAt = new Date();
    await payment.save();

    const order = await Order.findById(payment.order);
    order.status = 'confirmed';
    order.paymentStatus = 'paid';
    await order.save();

    // Send notifications
    await NotificationService.createNotification(
      payment.buyer,
      'payment_received',
      'Payment Successful',
      `Your payment of ${payment.amount} was successful`
    );

    await NotificationService.createNotification(
      payment.farmer,
      'payment_received',
      'Payment Received',
      `You received payment of ${payment.amount}`
    );
  }

  // Mark payment as failed
  async failPayment(payment, reason) {
    payment.status = 'failed';
    payment.notes = reason;
    await payment.save();

    await NotificationService.createNotification(
      payment.buyer,
      'system',
      'Payment Failed',
      `Your payment failed: ${reason}`
    );
  }

  // Generate unique transaction ID
  generateTransactionId() {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 1000000);
    return `TXN${timestamp}${random}`;
  }

  // Refund payment
  async refundPayment(paymentId, reason) {
    try {
      const payment = await Payment.findById(paymentId);
      
      if (!payment) {
        throw new Error('Payment not found');
      }

      if (payment.status !== 'completed') {
        throw new Error('Only completed payments can be refunded');
      }

      // Process refund based on payment method
      let refundResult;
      switch (payment.paymentMethod) {
        case 'esewa':
          refundResult = await this.processEsewaRefund(payment);
          break;
        case 'khalti':
          refundResult = await this.processKhaltiRefund(payment);
          break;
        case 'wallet':
          refundResult = await this.processWalletRefund(payment);
          break;
        default:
          throw new Error('Unsupported payment method for refund');
      }

      if (refundResult.success) {
        payment.status = 'refunded';
        payment.refundedAt = new Date();
        payment.notes = reason;
        await payment.save();

        // Update order status
        const order = await Order.findById(payment.order);
        order.status = 'refunded';
        await order.save();

        // Send notifications
        await NotificationService.createNotification(
          payment.buyer,
          'system',
          'Refund Processed',
          `Your payment of ${payment.amount} has been refunded`
        );
      }

      return refundResult;
    } catch (error) {
      console.error('Error processing refund:', error);
      throw error;
    }
  }

  async processWalletRefund(payment) {
    // Refund to buyer's wallet
    const User = require('../models/User');
    const buyer = await User.findById(payment.buyer);
    const farmer = await User.findById(payment.farmer);

    // Deduct from farmer
    farmer.walletBalance -= payment.amount;
    await farmer.save();

    // Add to buyer
    buyer.walletBalance += payment.amount;
    await buyer.save();

    // Create transaction records
    const Transaction = require('../models/Transaction');
    
    await Transaction.create({
      user: payment.farmer,
      type: 'debit',
      amount: payment.amount,
      description: `Refund for payment ${payment.transactionId}`,
      referenceId: payment._id,
      balanceAfter: farmer.walletBalance
    });

    await Transaction.create({
      user: payment.buyer,
      type: 'credit',
      amount: payment.amount,
      description: `Refund received for payment ${payment.transactionId}`,
      referenceId: payment._id,
      balanceAfter: buyer.walletBalance
    });

    return { success: true, message: 'Refund processed successfully' };
  }

  // Note: eSewa and Khalti refund implementations would require
  // actual gateway API calls, which are not implemented here
  async processEsewaRefund(payment) {
    // Implement eSewa refund API call
    return { success: false, message: 'eSewa refund not implemented' };
  }

  async processKhaltiRefund(payment) {
    // Implement Khalti refund API call
    return { success: false, message: 'Khalti refund not implemented' };
  }
}

module.exports = new PaymentService();
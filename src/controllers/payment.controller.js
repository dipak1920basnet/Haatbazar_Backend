// src/controllers/payment.controller.js
const Payment = require('../models/Payment');
const Order = require('../models/Order');
const PaymentService = require('../services/payment.service');
const { validationResult } = require('express-validator');

// @desc    Initiate payment
// @route   POST /api/payments/initiate
// @access  Private
const initiatePayment = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { orderId, paymentMethod } = req.body;

    const result = await PaymentService.initiatePayment(
      orderId,
      paymentMethod,
      req.user.id
    );

    res.json({
      success: true,
      message: 'Payment initiated successfully',
      data: result
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ 
      message: error.message || 'Server Error' 
    });
  }
};

// @desc    Verify payment (callback from payment gateway)
// @route   POST /api/payments/verify
// @access  Public (called by payment gateway)
const verifyPayment = async (req, res) => {
  try {
    const { paymentId, gateway, data } = req.body;

    // For eSewa
    if (gateway === 'esewa') {
      const { oid, amt, refId } = data;
      
      const payment = await Payment.findOne({ transactionId: oid });
      
      if (!payment) {
        return res.status(404).json({ message: 'Payment not found' });
      }

      // Verify with eSewa API
      const verificationData = {
        amt: payment.amount,
        rid: refId,
        pid: payment.transactionId,
        scd: process.env.ESEWA_MERCHANT_CODE
      };

      // In production, make actual API call to eSewa
      // For demo, we'll simulate successful verification
      const isVerified = true; // Replace with actual verification

      if (isVerified) {
        await PaymentService.completePayment(payment._id);
        return res.json({ 
          success: true, 
          message: 'Payment verified successfully' 
        });
      } else {
        await PaymentService.failPayment(payment._id, 'Verification failed');
        return res.status(400).json({ 
          success: false, 
          message: 'Payment verification failed' 
        });
      }
    }

    // For Khalti
    if (gateway === 'khalti') {
      const { pidx, transaction_id, amount } = data;
      
      const payment = await Payment.findOne({ 
        'paymentGatewayResponse.pidx': pidx 
      });
      
      if (!payment) {
        return res.status(404).json({ message: 'Payment not found' });
      }

      // Verify with Khalti API
      const verificationResult = await PaymentService.verifyKhaltiPayment(pidx);
      
      if (verificationResult.success) {
        await PaymentService.completePayment(payment._id);
        return res.json({ 
          success: true, 
          message: 'Payment verified successfully' 
        });
      } else {
        await PaymentService.failPayment(payment._id, 'Verification failed');
        return res.status(400).json({ 
          success: false, 
          message: 'Payment verification failed' 
        });
      }
    }

    res.status(400).json({ 
      success: false, 
      message: 'Unsupported payment gateway' 
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get payment by ID
// @route   GET /api/payments/:id
// @access  Private
const getPaymentById = async (req, res) => {
  try {
    const { id } = req.params;

    const payment = await Payment.findById(id)
      .populate('buyer', 'name email')
      .populate('farmer', 'name')
      .populate('order');

    if (!payment) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    // Check authorization
    const isBuyer = payment.buyer._id.toString() === req.user.id;
    const isFarmer = payment.farmer._id.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isBuyer && !isFarmer && !isAdmin) {
      return res.status(403).json({
        message: 'Not authorized to view this payment'
      });
    }

    res.json({
      success: true,
      data: payment
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get user's payments
// @route   GET /api/payments/user/my-payments
// @access  Private
const getMyPayments = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      status,
      paymentMethod,
      startDate,
      endDate,
      sort = '-createdAt'
    } = req.query;

    const filter = {};
    
    // Filter by user role
    if (req.user.role === 'buyer') {
      filter.buyer = req.user.id;
    } else if (req.user.role === 'farmer') {
      filter.farmer = req.user.id;
    } else {
      // Admin can see all
    }

    if (status) filter.status = status;
    if (paymentMethod) filter.paymentMethod = paymentMethod;

    // Date filter
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }

    const payments = await Payment.find(filter)
      .populate('buyer', 'name')
      .populate('farmer', 'name')
      .populate('order', 'orderNumber totalAmount')
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Payment.countDocuments(filter);

    // Get payment statistics
    const stats = await Payment.aggregate([
      {
        $match: filter
      },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: '$amount' },
          successfulPayments: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
          },
          pendingPayments: {
            $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
          },
          failedPayments: {
            $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] }
          }
        }
      }
    ]);

    const paymentStats = stats[0] || {
      totalAmount: 0,
      successfulPayments: 0,
      pendingPayments: 0,
      failedPayments: 0
    };

    res.json({
      success: true,
      data: payments,
      stats: {
        ...paymentStats,
        successRate: paymentStats.successfulPayments > 0
          ? parseFloat((
              (paymentStats.successfulPayments / total) * 100
            ).toFixed(2))
          : 0
      },
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Process refund
// @route   POST /api/payments/:id/refund
// @access  Private (Admin/Farmer)
const processRefund = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    // Check authorization
    const payment = await Payment.findById(id);
    
    if (!payment) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    const isFarmer = payment.farmer.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isFarmer && !isAdmin) {
      return res.status(403).json({
        message: 'Not authorized to process refund'
      });
    }

    const result = await PaymentService.refundPayment(id, reason);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message || 'Refund failed'
      });
    }

    res.json({
      success: true,
      message: 'Refund processed successfully',
      data: result
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ 
      message: error.message || 'Server Error' 
    });
  }
};

// @desc    Get payment methods
// @route   GET /api/payments/methods
// @access  Public
const getPaymentMethods = async (req, res) => {
  try {
    const methods = [
      {
        id: 'esewa',
        name: 'eSewa',
        description: 'Digital wallet and payment gateway',
        icon: 'esewa',
        enabled: true,
        fees: {
          percentage: 1.5,
          fixed: 0
        },
        limits: {
          min: 10,
          max: 100000
        }
      },
      {
        id: 'khalti',
        name: 'Khalti',
        description: 'Digital wallet and payment gateway',
        icon: 'khalti',
        enabled: true,
        fees: {
          percentage: 1.5,
          fixed: 0
        },
        limits: {
          min: 10,
          max: 100000
        }
      },
      {
        id: 'wallet',
        name: 'FarmConnect Wallet',
        description: 'Use your FarmConnect wallet balance',
        icon: 'wallet',
        enabled: true,
        fees: {
          percentage: 0,
          fixed: 0
        },
        limits: {
          min: 1,
          max: null // No maximum for wallet
        }
      },
      {
        id: 'bank_transfer',
        name: 'Bank Transfer',
        description: 'Manual bank transfer',
        icon: 'bank',
        enabled: true,
        fees: {
          percentage: 0,
          fixed: 0
        },
        limits: {
          min: 100,
          max: 1000000
        },
        instructions: 'Transfer to Account: XXX-XXX-XXX\nBank: Example Bank\nReference: Order Number'
      },
      {
        id: 'cash_on_delivery',
        name: 'Cash on Delivery',
        description: 'Pay when you receive the product',
        icon: 'cash',
        enabled: true,
        fees: {
          percentage: 0,
          fixed: 50 // Delivery fee
        },
        limits: {
          min: 100,
          max: 5000
        }
      }
    ];

    res.json({
      success: true,
      data: methods
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Generate payment receipt
// @route   GET /api/payments/:id/receipt
// @access  Private
const generateReceipt = async (req, res) => {
  try {
    const { id } = req.params;

    const payment = await Payment.findById(id)
      .populate('buyer', 'name email phone address')
      .populate('farmer', 'name email phone address')
      .populate({
        path: 'order',
        populate: {
          path: 'items.product',
          select: 'name pricePerKg'
        }
      });

    if (!payment) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    // Check authorization
    const isBuyer = payment.buyer._id.toString() === req.user.id;
    const isFarmer = payment.farmer._id.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isBuyer && !isFarmer && !isAdmin) {
      return res.status(403).json({
        message: 'Not authorized to view this receipt'
      });
    }

    // Generate receipt data
    const receipt = {
      receiptNumber: `RCPT-${payment.transactionId}`,
      date: payment.paidAt || payment.createdAt,
      paymentId: payment._id,
      transactionId: payment.transactionId,
      status: payment.status,
      paymentMethod: payment.paymentMethod,
      
      buyer: {
        name: payment.buyer.name,
        email: payment.buyer.email,
        phone: payment.buyer.phone,
        address: payment.buyer.address
      },
      
      farmer: {
        name: payment.farmer.name,
        email: payment.farmer.email,
        phone: payment.farmer.phone,
        address: payment.farmer.address
      },
      
      order: payment.order ? {
        orderNumber: payment.order.orderNumber,
        items: payment.order.items.map(item => ({
          product: item.product.name,
          quantity: item.quantity,
          price: item.price,
          subtotal: item.price * item.quantity
        })),
        subtotal: payment.order.subtotal,
        tax: payment.order.tax || 0,
        shipping: payment.order.shipping || 0,
        total: payment.order.totalAmount
      } : null,
      
      payment: {
        amount: payment.amount,
        currency: payment.currency,
        gatewayFees: payment.paymentGatewayResponse?.fees || 0,
        netAmount: payment.amount - (payment.paymentGatewayResponse?.fees || 0)
      },
      
      notes: payment.notes || 'Thank you for your payment!'
    };

    // In production, you might generate a PDF here
    // For now, return JSON data

    res.json({
      success: true,
      data: receipt,
      pdfUrl: null // Would be URL to generated PDF
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

module.exports = {
  initiatePayment,
  verifyPayment,
  getPaymentById,
  getMyPayments,
  processRefund,
  getPaymentMethods,
  generateReceipt
};
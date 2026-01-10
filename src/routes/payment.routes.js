// src/routes/payment.routes.js
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const paymentController = require('../controllers/payment.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

// Validation rules
const initiatePaymentValidation = [
  body('orderId').notEmpty().withMessage('Order ID is required'),
  body('paymentMethod').isIn(['esewa', 'khalti', 'wallet', 'bank_transfer', 'cash_on_delivery'])
];

const processRefundValidation = [
  body('reason').trim().notEmpty().withMessage('Refund reason is required')
];

// Routes
router.post('/initiate', protect, initiatePaymentValidation, paymentController.initiatePayment);
router.post('/verify', paymentController.verifyPayment);
router.get('/:id', protect, paymentController.getPaymentById);
router.get('/user/my-payments', protect, paymentController.getMyPayments);
router.post('/:id/refund', protect, authorize('farmer', 'admin'), processRefundValidation, paymentController.processRefund);
router.get('/methods', paymentController.getPaymentMethods);
router.get('/:id/receipt', protect, paymentController.generateReceipt);

module.exports = router;
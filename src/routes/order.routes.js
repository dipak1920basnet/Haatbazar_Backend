// src/routes/order.routes.js
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const orderController = require('../controllers/order.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

// Validation rules
const createOrderValidation = [
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.productId').notEmpty().withMessage('Product ID is required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('shippingAddress.street').trim().notEmpty(),
  body('shippingAddress.city').trim().notEmpty(),
  body('paymentMethod').isIn(['esewa', 'khalti', 'wallet', 'bank_transfer', 'cash_on_delivery'])
];

const updateOrderStatusValidation = [
  body('status').isIn(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']),
  body('trackingNumber').optional().trim(),
  body('estimatedDelivery').optional().isISO8601(),
  body('notes').optional().trim()
];

const cancelOrderValidation = [
  body('reason').trim().notEmpty().withMessage('Cancellation reason is required')
];

// Routes
router.post('/create', protect, authorize('buyer'), createOrderValidation, orderController.createOrder);
router.get('/:id', protect, orderController.getOrderById);
router.get('/', protect, orderController.getMyOrders);
router.put('/:id/status', protect, authorize('farmer', 'admin'), updateOrderStatusValidation, orderController.updateOrderStatus);
router.put('/:id/cancel', protect, authorize('buyer'), cancelOrderValidation, orderController.cancelOrder);

module.exports = router;
// src/routes/groupSale.routes.js
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const groupSaleController = require('../controllers/groupSale.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

// Validation rules
const joinGroupSaleValidation = [
  body('groupSaleId').notEmpty().withMessage('Group sale ID is required'),
  body('quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1')
];

const createGroupSaleValidation = [
  body('productId').notEmpty().withMessage('Product ID is required'),
  body('targetQuantity').isInt({ min: 1 }).withMessage('Target quantity must be at least 1'),
  body('pricePerKg').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('endDate').isISO8601().withMessage('End date must be a valid date')
];

// Routes
router.post('/join', protect, authorize('buyer'), joinGroupSaleValidation, groupSaleController.joinGroupSale);
router.get('/active', groupSaleController.getActiveGroupSales);
router.get('/:id', groupSaleController.getGroupSale);
router.post('/create', protect, authorize('farmer'), createGroupSaleValidation, groupSaleController.createGroupSale);

module.exports = router;
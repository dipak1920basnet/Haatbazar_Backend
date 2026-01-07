// src/routes/bid.routes.js
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const bidController = require('../controllers/bid.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

// Validation rules
const placeBidValidation = [
  body('productId').notEmpty().withMessage('Product ID is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1')
];

const respondToBidValidation = [
  body('action').isIn(['accept', 'reject']).withMessage('Action must be accept or reject')
];

// Routes
router.post('/place', protect, authorize('buyer'), placeBidValidation, bidController.placeBid);
router.get('/product/:productId', bidController.getProductBids);
router.get('/my-bids', protect, bidController.getMyBids);
router.put('/:id/respond', protect, authorize('farmer'), respondToBidValidation, bidController.respondToBid);

module.exports = router;
// src/routes/review.routes.js
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const reviewController = require('../controllers/review.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

// Validation rules
const createReviewValidation = [
  body('productId').notEmpty().withMessage('Product ID is required'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment').trim().notEmpty().withMessage('Comment is required'),
  body('images').optional().isArray().withMessage('Images must be an array')
];

const updateReviewValidation = [
  body('rating').optional().isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment').optional().trim().notEmpty().withMessage('Comment cannot be empty'),
  body('images').optional().isArray().withMessage('Images must be an array')
];

// Routes
router.get('/:productId', reviewController.getProductReviews);
router.post('/create', protect, authorize('buyer'), createReviewValidation, reviewController.createReview);
router.put('/:id', protect, authorize('buyer'), updateReviewValidation, reviewController.updateReview);
router.delete('/:id', protect, authorize('buyer', 'admin'), reviewController.deleteReview);

module.exports = router;
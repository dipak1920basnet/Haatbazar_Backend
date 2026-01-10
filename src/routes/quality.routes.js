// src/routes/quality.routes.js
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const qualityController = require('../controllers/quality.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

// Validation rules
const submitQualityCheckValidation = [
  body('productId').notEmpty().withMessage('Product ID is required'),
  body('metrics.freshness').isInt({ min: 1, max: 10 }).withMessage('Freshness must be between 1 and 10'),
  body('metrics.size').optional().isInt({ min: 1, max: 10 }),
  body('metrics.color').optional().isInt({ min: 1, max: 10 }),
  body('metrics.packaging').optional().isInt({ min: 1, max: 10 })
];

const updateQualityCheckValidation = [
  body('status').optional().isIn(['pending', 'approved', 'rejected', 'needs_revision']),
  body('feedback').optional().trim(),
  body('suggestions').optional().isArray()
];

// Routes
router.post('/check', protect, authorize('farmer'), submitQualityCheckValidation, qualityController.submitForQualityCheck);
router.put('/:id/update', protect, authorize('admin'), updateQualityCheckValidation, qualityController.updateQualityCheck);
router.get('/product/:productId', qualityController.getProductQualityChecks);
router.get('/farmer/my-checks', protect, authorize('farmer'), qualityController.getMyQualityChecks);
router.get('/:id', protect, qualityController.getQualityCheckById);
router.get('/standards', qualityController.getQualityStandards);

module.exports = router;
// src/routes/analytics.routes.js
const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analytics.controller');
const { protect, requireRole } = require('../middleware/auth.middleware');
const { validatePagination, validateDateRange } = require('../middleware/validation.middleware');

// @route   GET /api/analytics/farmer
// @desc    Get farmer analytics dashboard
// @access  Private (Farmer only)
router.get(
  '/farmer',
  protect,
  requireRole(['farmer']),
  validatePagination,
  validateDateRange,
  analyticsController.getFarmerAnalytics
);

// @route   GET /api/analytics/buyer
// @desc    Get buyer analytics dashboard
// @access  Private (Buyer only)
router.get(
  '/buyer',
  protect,
  requireRole(['buyer']),
  validatePagination,
  validateDateRange,
  analyticsController.getBuyerAnalytics
);

// @route   GET /api/analytics/admin
// @desc    Get admin analytics dashboard
// @access  Private (Admin only)
router.get(
  '/admin',
  protect,
  requireRole(['admin']),
  validatePagination,
  validateDateRange,
  analyticsController.getAdminAnalytics
);

// @route   GET /api/analytics/products
// @desc    Get product analytics
// @access  Private (Farmer/Admin)
router.get(
  '/products',
  protect,
  requireRole(['farmer', 'admin']),
  validatePagination,
  validateDateRange,
  analyticsController.getProductAnalytics
);

// @route   GET /api/analytics/sales
// @desc    Get sales analytics
// @access  Private (Farmer/Admin)
router.get(
  '/sales',
  protect,
  requireRole(['farmer', 'admin']),
  validatePagination,
  validateDateRange,
  analyticsController.getSalesAnalytics
);

// @route   GET /api/analytics/revenue
// @desc    Get revenue analytics
// @access  Private (Farmer/Admin)
router.get(
  '/revenue',
  protect,
  requireRole(['farmer', 'admin']),
  validatePagination,
  validateDateRange,
  analyticsController.getRevenueAnalytics
);

// @route   GET /api/analytics/users
// @desc    Get user analytics
// @access  Private (Admin only)
router.get(
  '/users',
  protect,
  requireRole(['admin']),
  validatePagination,
  validateDateRange,
  analyticsController.getUserAnalytics
);

// @route   GET /api/analytics/transactions
// @desc    Get transaction analytics
// @access  Private (Admin only)
router.get(
  '/transactions',
  protect,
  requireRole(['admin']),
  validatePagination,
  validateDateRange,
  analyticsController.getTransactionAnalytics
);

// @route   GET /api/analytics/events
// @desc    Get event analytics
// @access  Private (Admin/Farmer)
router.get(
  '/events',
  protect,
  requireRole(['admin', 'farmer']),
  validatePagination,
  validateDateRange,
  analyticsController.getEventAnalytics
);

// @route   GET /api/analytics/bids
// @desc    Get bidding analytics
// @access  Private (Farmer/Admin)
router.get(
  '/bids',
  protect,
  requireRole(['farmer', 'admin']),
  validatePagination,
  validateDateRange,
  analyticsController.getBiddingAnalytics
);

// @route   GET /api/analytics/group-sales
// @desc    Get group sales analytics
// @access  Private (Farmer/Admin)
router.get(
  '/group-sales',
  protect,
  requireRole(['farmer', 'admin']),
  validatePagination,
  validateDateRange,
  analyticsController.getGroupSalesAnalytics
);

// @route   GET /api/analytics/quality
// @desc    Get quality check analytics
// @access  Private (Admin/Inspector/Farmer)
router.get(
  '/quality',
  protect,
  requireRole(['admin', 'inspector', 'farmer']),
  validatePagination,
  validateDateRange,
  analyticsController.getQualityAnalytics
);

// @route   GET /api/analytics/dashboard
// @desc    Get dashboard summary
// @access  Private
router.get(
  '/dashboard',
  protect,
  validatePagination,
  validateDateRange,
  analyticsController.getDashboardSummary
);

// @route   GET /api/analytics/realtime
// @desc    Get real-time analytics
// @access  Private (Admin only)
router.get(
  '/realtime',
  protect,
  requireRole(['admin']),
  analyticsController.getRealTimeAnalytics
);

// @route   GET /api/analytics/export/:type
// @desc    Export analytics data
// @access  Private
router.get(
  '/export/:type',
  protect,
  validateDateRange,
  analyticsController.exportAnalyticsData
);

module.exports = router;
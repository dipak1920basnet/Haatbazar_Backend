// src/controllers/quality.controller.js
const QualityCheck = require('../models/QualityCheck');
const Product = require('../models/Product');
const Notification = require('../models/Notification');
const { validationResult } = require('express-validator');

// @desc    Submit product for quality check
// @route   POST /api/quality/check
// @access  Private (Farmer only)
const submitForQualityCheck = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { productId, metrics } = req.body;

    // Check if product exists and belongs to farmer
    const product = await Product.findOne({
      _id: productId,
      farmer: req.user.id
    });

    if (!product) {
      return res.status(404).json({
        message: 'Product not found or you are not the owner'
      });
    }

    // Check if there's a pending quality check
    const pendingCheck = await QualityCheck.findOne({
      product: productId,
      status: 'pending'
    });

    if (pendingCheck) {
      return res.status(400).json({
        message: 'This product already has a pending quality check'
      });
    }

    // Create quality check
    const qualityCheck = await QualityCheck.create({
      product: productId,
      farmer: req.user.id,
      metrics,
      status: 'pending'
    });

    // Update product quality status
    product.qualityStatus = 'pending';
    await product.save();

    // Create notification for admin/inspector (in real app)
    // For now, we'll simulate auto-approval if metrics meet criteria
    const overallScore = qualityCheck.overallScore;
    
    if (overallScore >= 70) {
      // Auto-approve for demo purposes
      setTimeout(async () => {
        await approveQualityCheck(qualityCheck._id, {
          feedback: 'Automatically approved - meets quality standards',
          suggestions: []
        });
      }, 5000);
    }

    res.status(201).json({
      success: true,
      message: 'Product submitted for quality check',
      data: qualityCheck
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Update quality check (admin/inspector)
// @route   PUT /api/quality/:id/update
// @access  Private (Admin/Inspector)
const updateQualityCheck = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, feedback, suggestions, inspectorNotes } = req.body;

    const qualityCheck = await QualityCheck.findById(id)
      .populate('product')
      .populate('farmer');

    if (!qualityCheck) {
      return res.status(404).json({ message: 'Quality check not found' });
    }

    const allowedStatuses = ['pending', 'approved', 'rejected', 'needs_revision'];
    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({ 
        message: 'Invalid status. Allowed: pending, approved, rejected, needs_revision' 
      });
    }

    // Update fields
    if (status) qualityCheck.status = status;
    if (feedback) qualityCheck.feedback = feedback;
    if (suggestions) qualityCheck.suggestions = suggestions;
    if (inspectorNotes) qualityCheck.inspectorNotes = inspectorNotes;
    
    qualityCheck.inspector = req.user.id;
    qualityCheck.completedAt = new Date();
    
    await qualityCheck.save();

    // Update product quality status and score
    const product = await Product.findById(qualityCheck.product._id);
    if (product) {
      product.qualityStatus = status;
      product.qualityScore = qualityCheck.overallScore;
      
      // If approved, activate product
      if (status === 'approved' && product.status === 'draft') {
        product.status = 'active';
      }
      
      await product.save();
    }

    // Create notification for farmer
    let notificationTitle, notificationMessage;
    switch (status) {
      case 'approved':
        notificationTitle = 'Product Quality Approved';
        notificationMessage = `Your product "${product.name}" has been approved for sale`;
        break;
      case 'rejected':
        notificationTitle = 'Product Quality Rejected';
        notificationMessage = `Your product "${product.name}" has been rejected. Please check feedback.`;
        break;
      case 'needs_revision':
        notificationTitle = 'Quality Check Needs Revision';
        notificationMessage = `Your product "${product.name}" needs some revisions. Please check suggestions.`;
        break;
      default:
        notificationTitle = 'Quality Check Updated';
        notificationMessage = `The quality check for your product "${product.name}" has been updated`;
    }

    await Notification.create({
      user: qualityCheck.farmer._id,
      type: 'quality_check_result',
      title: notificationTitle,
      message: notificationMessage,
      data: {
        qualityCheckId: qualityCheck._id,
        productId: product._id,
        productName: product.name,
        status,
        score: qualityCheck.overallScore,
        feedback
      }
    });

    res.json({
      success: true,
      message: 'Quality check updated successfully',
      data: qualityCheck
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// Helper function for auto-approval
async function approveQualityCheck(qualityCheckId, data) {
  try {
    const qualityCheck = await QualityCheck.findById(qualityCheckId)
      .populate('product')
      .populate('farmer');

    if (!qualityCheck || qualityCheck.status !== 'pending') {
      return;
    }

    qualityCheck.status = 'approved';
    qualityCheck.feedback = data.feedback;
    qualityCheck.suggestions = data.suggestions;
    qualityCheck.completedAt = new Date();
    await qualityCheck.save();

    // Update product
    const product = await Product.findById(qualityCheck.product._id);
    if (product) {
      product.qualityStatus = 'approved';
      product.qualityScore = qualityCheck.overallScore;
      if (product.status === 'draft') {
        product.status = 'active';
      }
      await product.save();
    }

    // Create notification
    await Notification.create({
      user: qualityCheck.farmer._id,
      type: 'quality_check_result',
      title: 'Product Quality Approved',
      message: `Your product "${product.name}" has been automatically approved for sale`,
      data: {
        qualityCheckId: qualityCheck._id,
        productId: product._id,
        productName: product.name,
        status: 'approved',
        score: qualityCheck.overallScore,
        feedback: data.feedback
      }
    });
  } catch (error) {
    console.error('Auto-approval error:', error);
  }
}

// @desc    Get quality checks for a product
// @route   GET /api/quality/product/:productId
// @access  Public
const getProductQualityChecks = async (req, res) => {
  try {
    const { productId } = req.params;
    const { page = 1, limit = 10, status } = req.query;

    const filter = { product: productId };
    if (status) filter.status = status;

    const qualityChecks = await QualityCheck.find(filter)
      .populate('inspector', 'name profileImage')
      .sort('-checkedAt')
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await QualityCheck.countDocuments(filter);

    res.json({
      success: true,
      data: qualityChecks,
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

// @desc    Get farmer's quality checks
// @route   GET /api/quality/farmer/my-checks
// @access  Private (Farmer only)
const getMyQualityChecks = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      status,
      sort = '-checkedAt'
    } = req.query;

    const filter = { farmer: req.user.id };
    if (status) filter.status = status;

    const qualityChecks = await QualityCheck.find(filter)
      .populate('product', 'name images')
      .populate('inspector', 'name')
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await QualityCheck.countDocuments(filter);

    // Get stats
    const stats = await QualityCheck.aggregate([
      {
        $match: { farmer: req.user.id }
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          avgScore: { $avg: '$overallScore' }
        }
      }
    ]);

    res.json({
      success: true,
      data: qualityChecks,
      stats: stats.reduce((acc, stat) => {
        acc[stat._id] = {
          count: stat.count,
          avgScore: parseFloat((stat.avgScore || 0).toFixed(1))
        };
        return acc;
      }, {}),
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

// @desc    Get quality check by ID
// @route   GET /api/quality/:id
// @access  Private
const getQualityCheckById = async (req, res) => {
  try {
    const { id } = req.params;

    const qualityCheck = await QualityCheck.findById(id)
      .populate('product', 'name images farmer')
      .populate('farmer', 'name profileImage')
      .populate('inspector', 'name profileImage');

    if (!qualityCheck) {
      return res.status(404).json({ message: 'Quality check not found' });
    }

    // Check authorization
    const isOwner = qualityCheck.farmer._id.toString() === req.user.id;
    const isInspector = qualityCheck.inspector && 
      qualityCheck.inspector._id.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isInspector && !isAdmin) {
      return res.status(403).json({
        message: 'Not authorized to view this quality check'
      });
    }

    res.json({
      success: true,
      data: qualityCheck
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get quality standards
// @route   GET /api/quality/standards
// @access  Public
const getQualityStandards = async (req, res) => {
  try {
    const standards = {
      categories: {
        vegetables: {
          freshness: { min: 7, max: 10, weight: 0.4 },
          size: { min: 6, max: 10, weight: 0.2 },
          color: { min: 7, max: 10, weight: 0.2 },
          packaging: { min: 5, max: 10, weight: 0.2 }
        },
        fruits: {
          freshness: { min: 7, max: 10, weight: 0.3 },
          size: { min: 6, max: 10, weight: 0.2 },
          color: { min: 7, max: 10, weight: 0.3 },
          packaging: { min: 5, max: 10, weight: 0.2 }
        },
        dairy: {
          freshness: { min: 8, max: 10, weight: 0.5 },
          packaging: { min: 7, max: 10, weight: 0.3 },
          hygiene: { min: 8, max: 10, weight: 0.2 }
        },
        meat: {
          freshness: { min: 8, max: 10, weight: 0.5 },
          packaging: { min: 7, max: 10, weight: 0.3 },
          hygiene: { min: 8, max: 10, weight: 0.2 }
        }
      },
      scoring: {
        excellent: { min: 90, label: 'Excellent', color: 'green' },
        good: { min: 70, max: 89, label: 'Good', color: 'blue' },
        average: { min: 50, max: 69, label: 'Average', color: 'yellow' },
        poor: { min: 0, max: 49, label: 'Needs Improvement', color: 'red' }
      },
      approvalThreshold: 70
    };

    res.json({
      success: true,
      data: standards
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

module.exports = {
  submitForQualityCheck,
  updateQualityCheck,
  getProductQualityChecks,
  getMyQualityChecks,
  getQualityCheckById,
  getQualityStandards
};
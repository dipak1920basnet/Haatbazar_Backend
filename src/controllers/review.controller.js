// src/controllers/review.controller.js
const Review = require('../models/Review');
const Product = require('../models/Product');
const Notification = require('../models/Notification');
const Order = require('../models/Order');
const { validationResult } = require('express-validator');

// @desc    Get reviews for a product
// @route   GET /api/reviews/:productId
// @access  Public
const getProductReviews = async (req, res) => {
  try {
    const { productId } = req.params;
    const { page = 1, limit = 10, sort = '-createdAt' } = req.query;

    const reviews = await Review.find({ product: productId })
      .populate('buyer', 'name profileImage')
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Review.countDocuments({ product: productId });

    res.json({
      success: true,
      data: reviews,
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

// @desc    Create a review
// @route   POST /api/reviews/create
// @access  Private (Buyer only)
const createReview = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { productId, rating, comment, images } = req.body;
    const buyerId = req.user.id;

    // Check if buyer has purchased from this farmer
    const hasPurchased = await Order.findOne({
      buyer: buyerId,
      'items.product': productId,
      status: 'delivered'
    });

    if (!hasPurchased) {
      return res.status(400).json({
        message: 'You must have purchased this product to leave a review'
      });
    }

    // Check if buyer has already reviewed this product
    const existingReview = await Review.findOne({
      product: productId,
      buyer: buyerId
    });

    if (existingReview) {
      return res.status(400).json({
        message: 'You have already reviewed this product'
      });
    }

    // Get product and farmer details
    const product = await Product.findById(productId).populate('farmer');
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Create review
    const review = await Review.create({
      product: productId,
      buyer: buyerId,
      farmer: product.farmer._id,
      rating,
      comment,
      images: images || [],
      verifiedPurchase: true
    });

    // Create notification for farmer
    await Notification.create({
      user: product.farmer._id,
      type: 'new_review',
      title: 'New Review Received',
      message: `${req.user.name} has reviewed your product "${product.name}"`,
      data: {
        reviewId: review._id,
        productId: productId,
        rating,
        buyerName: req.user.name
      }
    });

    res.status(201).json({
      success: true,
      message: 'Review created successfully',
      data: review
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Update a review
// @route   PUT /api/reviews/:id
// @access  Private (Buyer only)
const updateReview = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { rating, comment, images } = req.body;

    const review = await Review.findById(id);

    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    // Check ownership
    if (review.buyer.toString() !== req.user.id) {
      return res.status(403).json({
        message: 'Not authorized to update this review'
      });
    }

    // Update review
    review.rating = rating || review.rating;
    review.comment = comment || review.comment;
    review.images = images || review.images;
    review.updatedAt = Date.now();

    await review.save();

    res.json({
      success: true,
      message: 'Review updated successfully',
      data: review
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Delete a review
// @route   DELETE /api/reviews/:id
// @access  Private (Buyer only)
const deleteReview = async (req, res) => {
  try {
    const { id } = req.params;

    const review = await Review.findById(id);

    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    // Check ownership
    if (review.buyer.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        message: 'Not authorized to delete this review'
      });
    }

    await review.remove();

    res.json({
      success: true,
      message: 'Review deleted successfully'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

module.exports = {
  getProductReviews,
  createReview,
  updateReview,
  deleteReview
};
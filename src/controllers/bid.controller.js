// src/controllers/bid.controller.js
const Bid = require('../models/Bid');
const Product = require('../models/Product');
const Notification = require('../models/Notification');
const { validationResult } = require('express-validator');

// @desc    Place a bid
// @route   POST /api/bids/place
// @access  Private (Buyer only)
const placeBid = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { productId, amount, quantity } = req.body;
    const buyerId = req.user.id;

    // Check if product exists and bidding is enabled
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (!product.isBiddingEnabled) {
      return res.status(400).json({ message: 'Bidding is not enabled for this product' });
    }

    // Check if bidding has ended
    if (product.biddingEndDate && new Date() > product.biddingEndDate) {
      return res.status(400).json({ message: 'Bidding has ended for this product' });
    }

    // Check if bid amount is higher than minimum bid
    if (amount <= product.minBidPrice) {
      return res.status(400).json({
        message: `Bid amount must be higher than ${product.minBidPrice}`
      });
    }

    // Check if bid is higher than current highest bid
    if (product.currentHighestBid && amount <= product.currentHighestBid) {
      return res.status(400).json({
        message: `Bid amount must be higher than current highest bid: ${product.currentHighestBid}`
      });
    }

    // Check if quantity is available
    if (quantity > product.availableQuantity) {
      return res.status(400).json({
        message: `Only ${product.availableQuantity} units available`
      });
    }

    // Create bid
    const bid = await Bid.create({
      product: productId,
      buyer: buyerId,
      amount,
      quantity,
      status: 'pending'
    });

    // Update product's highest bid
    product.currentHighestBid = amount;
    await product.save();

    // Create notification for farmer
    await Notification.create({
      user: product.farmer,
      type: 'new_bid',
      title: 'New Bid Placed',
      message: `${req.user.name} placed a bid of ${amount} on your product "${product.name}"`,
      data: {
        bidId: bid._id,
        productId: productId,
        amount,
        quantity,
        buyerName: req.user.name
      }
    });

    // Notify other bidders if they've been outbid
    const previousHighestBid = await Bid.findOne({
      product: productId,
      amount: product.currentHighestBid,
      buyer: { $ne: buyerId },
      isActive: true
    });

    if (previousHighestBid) {
      previousHighestBid.status = 'outbid';
      previousHighestBid.isActive = false;
      await previousHighestBid.save();

      await Notification.create({
        user: previousHighestBid.buyer,
        type: 'bid_accepted', // Actually outbid, but using same type for simplicity
        title: 'You\'ve Been Outbid',
        message: `Your bid on "${product.name}" has been outbid by another buyer`,
        data: {
          bidId: previousHighestBid._id,
          productId: productId,
          newHighestBid: amount
        }
      });
    }

    // Get updated bidding history
    const biddingHistory = await Bid.find({ product: productId })
      .populate('buyer', 'name profileImage')
      .sort('-createdAt');

    res.status(201).json({
      success: true,
      message: 'Bid placed successfully',
      data: {
        bid,
        biddingHistory,
        currentHighestBid: product.currentHighestBid,
        totalBids: biddingHistory.length
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get bids for a product
// @route   GET /api/bids/product/:productId
// @access  Public
const getProductBids = async (req, res) => {
  try {
    const { productId } = req.params;
    const { page = 1, limit = 20, sort = '-createdAt' } = req.query;

    const bids = await Bid.find({ product: productId })
      .populate('buyer', 'name profileImage')
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Bid.countDocuments({ product: productId });

    res.json({
      success: true,
      data: bids,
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

// @desc    Get user's bids
// @route   GET /api/bids/my-bids
// @access  Private
const getMyBids = async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    
    const filter = { buyer: req.user.id };
    if (status) filter.status = status;

    const bids = await Bid.find(filter)
      .populate('product', 'name images pricePerKg')
      .populate('product.farmer', 'name')
      .sort('-createdAt')
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Bid.countDocuments(filter);

    res.json({
      success: true,
      data: bids,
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

// @desc    Accept or reject a bid
// @route   PUT /api/bids/:id/respond
// @access  Private (Farmer only)
const respondToBid = async (req, res) => {
  try {
    const { id } = req.params;
    const { action } = req.body; // 'accept' or 'reject'

    if (!['accept', 'reject'].includes(action)) {
      return res.status(400).json({ message: 'Invalid action' });
    }

    const bid = await Bid.findById(id).populate('product');
    
    if (!bid) {
      return res.status(404).json({ message: 'Bid not found' });
    }

    // Check if user is the farmer who owns the product
    if (bid.product.farmer.toString() !== req.user.id) {
      return res.status(403).json({
        message: 'Not authorized to respond to this bid'
      });
    }

    // Update bid status
    bid.status = action === 'accept' ? 'accepted' : 'rejected';
    bid.isActive = false;
    await bid.save();

    // Create notification for buyer
    const notificationType = action === 'accept' ? 'bid_accepted' : 'bid_rejected';
    const notificationTitle = action === 'accept' 
      ? 'Bid Accepted' 
      : 'Bid Rejected';
    const notificationMessage = action === 'accept'
      ? `Your bid on "${bid.product.name}" has been accepted by the farmer`
      : `Your bid on "${bid.product.name}" has been rejected by the farmer`;

    await Notification.create({
      user: bid.buyer,
      type: notificationType,
      title: notificationTitle,
      message: notificationMessage,
      data: {
        bidId: bid._id,
        productId: bid.product._id,
        productName: bid.product.name,
        amount: bid.amount
      }
    });

    res.json({
      success: true,
      message: `Bid ${action}ed successfully`,
      data: bid
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

module.exports = {
  placeBid,
  getProductBids,
  getMyBids,
  respondToBid
};
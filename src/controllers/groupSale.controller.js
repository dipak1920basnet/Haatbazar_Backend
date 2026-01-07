// src/controllers/groupSale.controller.js
const GroupSale = require('../models/GroupSale');
const Product = require('../models/Product');
const Notification = require('../models/Notification');
const { validationResult } = require('express-validator');

// @desc    Join a group sale
// @route   POST /api/group-sales/join
// @access  Private (Buyer only)
const joinGroupSale = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { groupSaleId, quantity } = req.body;
    const buyerId = req.user.id;

    // Find group sale
    const groupSale = await GroupSale.findById(groupSaleId)
      .populate('product')
      .populate('farmer');

    if (!groupSale) {
      return res.status(404).json({ message: 'Group sale not found' });
    }

    // Check if group sale is active
    if (groupSale.status !== 'active') {
      return res.status(400).json({ message: 'Group sale is not active' });
    }

    // Check if end date has passed
    if (new Date() > groupSale.endDate) {
      groupSale.status = 'expired';
      await groupSale.save();
      return res.status(400).json({ message: 'Group sale has expired' });
    }

    // Check if buyer has already joined
    const alreadyJoined = groupSale.participants.find(
      participant => participant.buyer.toString() === buyerId
    );

    if (alreadyJoined) {
      return res.status(400).json({
        message: 'You have already joined this group sale'
      });
    }

    // Check if quantity is available
    const remainingQuantity = groupSale.targetQuantity - groupSale.currentQuantity;
    if (quantity > remainingQuantity) {
      return res.status(400).json({
        message: `Only ${remainingQuantity} units remaining in this group sale`
      });
    }

    // Add buyer to participants
    groupSale.participants.push({
      buyer: buyerId,
      quantity
    });

    groupSale.currentQuantity += quantity;

    // Check if threshold is met
    if (groupSale.currentQuantity >= groupSale.targetQuantity && !groupSale.isThresholdMet) {
      groupSale.isThresholdMet = true;
      groupSale.thresholdMetDate = new Date();
      groupSale.status = 'completed';

      // Notify all participants
      for (const participant of groupSale.participants) {
        await Notification.create({
          user: participant.buyer,
          type: 'group_sale_completed',
          title: 'Group Sale Completed!',
          message: `Group sale for "${groupSale.product.name}" has reached its target!`,
          data: {
            groupSaleId: groupSale._id,
            productId: groupSale.product._id,
            productName: groupSale.product.name
          }
        });
      }

      // Notify farmer
      await Notification.create({
        user: groupSale.farmer._id,
        type: 'group_sale_completed',
        title: 'Group Sale Completed!',
        message: `Your group sale for "${groupSale.product.name}" has reached its target!`,
        data: {
          groupSaleId: groupSale._id,
          productId: groupSale.product._id,
          totalQuantity: groupSale.currentQuantity
        }
      });
    }

    await groupSale.save();

    res.json({
      success: true,
      message: 'Successfully joined group sale',
      data: {
        groupSale,
        joinedQuantity: quantity,
        remainingQuantity: groupSale.targetQuantity - groupSale.currentQuantity
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get group sale details
// @route   GET /api/group-sales/:id
// @access  Public
const getGroupSale = async (req, res) => {
  try {
    const { id } = req.params;

    const groupSale = await GroupSale.findById(id)
      .populate('product')
      .populate('farmer', 'name profileImage')
      .populate('participants.buyer', 'name profileImage');

    if (!groupSale) {
      return res.status(404).json({ message: 'Group sale not found' });
    }

    res.json({
      success: true,
      data: groupSale
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get active group sales
// @route   GET /api/group-sales/active
// @access  Public
const getActiveGroupSales = async (req, res) => {
  try {
    const { category, page = 1, limit = 20 } = req.query;

    const filter = {
      status: 'active',
      endDate: { $gt: new Date() }
    };

    if (category) {
      const products = await Product.find({ category }).select('_id');
      filter.product = { $in: products.map(p => p._id) };
    }

    const groupSales = await GroupSale.find(filter)
      .populate('product', 'name images category pricePerKg')
      .populate('farmer', 'name profileImage')
      .sort('endDate')
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await GroupSale.countDocuments(filter);

    res.json({
      success: true,
      data: groupSales,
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

// @desc    Create a group sale
// @route   POST /api/group-sales/create
// @access  Private (Farmer only)
const createGroupSale = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      productId,
      targetQuantity,
      pricePerKg,
      endDate
    } = req.body;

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

    // Create group sale
    const groupSale = await GroupSale.create({
      product: productId,
      farmer: req.user.id,
      targetQuantity,
      currentQuantity: 0,
      pricePerKg,
      endDate: new Date(endDate),
      status: 'active',
      startDate: new Date()
    });

    // Update product to enable group sale
    product.isGroupSale = true;
    product.groupSaleThreshold = targetQuantity;
    product.groupSalePrice = pricePerKg;
    await product.save();

    res.status(201).json({
      success: true,
      message: 'Group sale created successfully',
      data: groupSale
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

module.exports = {
  joinGroupSale,
  getGroupSale,
  getActiveGroupSales,
  createGroupSale
};
// src/controllers/user.controller.js
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Review = require('../models/Review');
const { validationResult } = require('express-validator');
const cloudinary = require('../config/cloudinary');

// @desc    Get current user profile
// @route   GET /api/users/me
// @access  Private
const getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .select('-password')
      .populate({
        path: 'products',
        match: { status: { $ne: 'draft' } },
        options: { limit: 5, sort: { createdAt: -1 } }
      });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Get additional stats based on role
    let stats = {};
    
    if (user.role === 'farmer') {
      const [productsCount, ordersCount, reviewsCount] = await Promise.all([
        Product.countDocuments({ farmer: user._id, status: 'active' }),
        Order.countDocuments({ farmer: user._id, status: 'delivered' }),
        Review.countDocuments({ farmer: user._id })
      ]);
      
      stats = { productsCount, ordersCount, reviewsCount };
    } else if (user.role === 'buyer') {
      const [ordersCount, reviewsCount, connectionsCount] = await Promise.all([
        Order.countDocuments({ buyer: user._id, status: 'delivered' }),
        Review.countDocuments({ buyer: user._id }),
        require('../models/Connection').countDocuments({ 
          buyer: user._id, 
          status: 'accepted' 
        })
      ]);
      
      stats = { ordersCount, reviewsCount, connectionsCount };
    }

    res.json({
      success: true,
      data: {
        ...user.toObject(),
        stats
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Update user profile
// @route   PUT /api/users/update
// @access  Private
const updateUser = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const updates = req.body;
    const allowedUpdates = [
      'name', 'email', 'phone', 'address', 'profileImage',
      'languagePreference', 'preferences'
    ];
    
    // Filter updates to only allowed fields
    const filteredUpdates = {};
    Object.keys(updates).forEach(key => {
      if (allowedUpdates.includes(key)) {
        filteredUpdates[key] = updates[key];
      }
    });

    // If email is being updated, check if it's already taken
    if (filteredUpdates.email && filteredUpdates.email !== req.user.email) {
      const existingUser = await User.findOne({ 
        email: filteredUpdates.email,
        _id: { $ne: req.user.id }
      });
      
      if (existingUser) {
        return res.status(400).json({ 
          message: 'Email is already taken' 
        });
      }
    }

    // Handle profile image upload
    if (req.file) {
      try {
        // Upload to Cloudinary
        const result = await cloudinary.uploader.upload(req.file.path, {
          folder: 'farmconnect/profiles',
          width: 500,
          height: 500,
          crop: 'fill'
        });
        
        filteredUpdates.profileImage = result.secure_url;
        
        // Delete old profile image from Cloudinary if exists
        if (req.user.profileImage) {
          const publicId = req.user.profileImage.split('/').pop().split('.')[0];
          await cloudinary.uploader.destroy(`farmconnect/profiles/${publicId}`);
        }
      } catch (uploadError) {
        console.error('Image upload error:', uploadError);
        return res.status(500).json({ 
          message: 'Error uploading profile image' 
        });
      }
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: filteredUpdates },
      { new: true, runValidators: true }
    ).select('-password');

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: user
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get user by ID
// @route   GET /api/users/:id
// @access  Public
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const user = await User.findById(id)
      .select('-password -email -phone -walletBalance')
      .populate({
        path: 'products',
        match: { status: 'active' },
        options: { limit: 10, sort: { createdAt: -1 } }
      });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Get user stats
    let stats = {};
    
    if (user.role === 'farmer') {
      const [productsCount, reviews] = await Promise.all([
        Product.countDocuments({ farmer: user._id, status: 'active' }),
        Review.find({ farmer: user._id })
      ]);
      
      const averageRating = reviews.length > 0
        ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
        : 0;
      
      stats = { 
        productsCount, 
        reviewsCount: reviews.length,
        averageRating: parseFloat(averageRating.toFixed(1))
      };
    }

    // Check if current user is connected (for buyers viewing farmers)
    let connectionStatus = null;
    if (req.user && req.user.role === 'buyer' && user.role === 'farmer') {
      const Connection = require('../models/Connection');
      const connection = await Connection.findOne({
        buyer: req.user.id,
        farmer: user._id
      });
      
      if (connection) {
        connectionStatus = connection.status;
      }
    }

    res.json({
      success: true,
      data: {
        ...user.toObject(),
        stats,
        connectionStatus
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get farmer's products
// @route   GET /api/users/:id/products
// @access  Public
const getFarmerProducts = async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      page = 1, 
      limit = 12, 
      category, 
      status = 'active',
      sort = '-createdAt'
    } = req.query;

    // Verify user is a farmer
    const user = await User.findById(id);
    if (!user || user.role !== 'farmer') {
      return res.status(404).json({ message: 'Farmer not found' });
    }

    const filter = { 
      farmer: id,
      status 
    };
    
    if (category) {
      filter.category = category;
    }

    const products = await Product.find(filter)
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .populate('farmer', 'name profileImage');

    const total = await Product.countDocuments(filter);

    res.json({
      success: true,
      data: products,
      farmer: {
        name: user.name,
        profileImage: user.profileImage
      },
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

// @desc    Update user wallet
// @route   PUT /api/users/wallet/add
// @access  Private
const addToWallet = async (req, res) => {
  try {
    const { amount, paymentMethod } = req.body;
    
    if (!amount || amount <= 0) {
      return res.status(400).json({ message: 'Invalid amount' });
    }

    // In production, this would integrate with payment gateway
    // For now, we'll simulate successful payment
    const user = await User.findById(req.user.id);
    
    user.walletBalance += amount;
    await user.save();

    // Create transaction record
    const Transaction = require('../models/Transaction');
    await Transaction.create({
      user: user._id,
      type: 'credit',
      amount,
      description: `Wallet top-up via ${paymentMethod}`,
      referenceId: `TOPUP-${Date.now()}`,
      balanceAfter: user.walletBalance
    });

    res.json({
      success: true,
      message: 'Wallet topped up successfully',
      data: {
        walletBalance: user.walletBalance,
        addedAmount: amount
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get user wallet balance
// @route   GET /api/users/wallet/balance
// @access  Private
const getWalletBalance = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('walletBalance');
    
    // Get recent transactions
    const Transaction = require('../models/Transaction');
    const transactions = await Transaction.find({ user: req.user.id })
      .sort('-createdAt')
      .limit(10);

    res.json({
      success: true,
      data: {
        balance: user.walletBalance,
        transactions
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Update language preference
// @route   PUT /api/users/language
// @access  Private
const updateLanguage = async (req, res) => {
  try {
    const { language } = req.body;
    
    if (!['en', 'ne'].includes(language)) {
      return res.status(400).json({ message: 'Invalid language code' });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { languagePreference: language },
      { new: true }
    ).select('-password');

    res.json({
      success: true,
      message: 'Language preference updated successfully',
      data: { languagePreference: user.languagePreference }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

module.exports = {
  getCurrentUser,
  updateUser,
  getUserById,
  getFarmerProducts,
  addToWallet,
  getWalletBalance,
  updateLanguage
};
// src/controllers/product.controller.js
const Product = require('../models/Product');
const Review = require('../models/Review');
const Bid = require('../models/Bid');
const GroupSale = require('../models/GroupSale');
const QualityCheck = require('../models/QualityCheck');
const { validationResult } = require('express-validator');
const cloudinary = require('../config/cloudinary');
const calculateDistance = require('../utils/calculateDistance');

// @desc    Create a product
// @route   POST /api/products/create
// @access  Private (Farmer only)
const createProduct = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      name,
      description,
      category,
      subcategory,
      pricePerKg,
      totalQuantity,
      qualityMetrics,
      isBiddingEnabled,
      minBidPrice,
      biddingEndDate,
      isGroupSale,
      groupSaleThreshold,
      groupSalePrice,
      tags,
      location
    } = req.body;

    // Upload images
    const imageUrls = [];
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        const result = await cloudinary.uploader.upload(file.path, {
          folder: 'farmconnect/products',
          width: 800,
          height: 600,
          crop: 'limit'
        });
        imageUrls.push(result.secure_url);
      }
    }

    // Create product
    const product = await Product.create({
      farmer: req.user.id,
      name,
      description,
      category,
      subcategory: subcategory || '',
      pricePerKg: parseFloat(pricePerKg),
      totalQuantity: parseInt(totalQuantity),
      availableQuantity: parseInt(totalQuantity),
      images: imageUrls,
      qualityScore: 0,
      qualityStatus: 'pending',
      isBiddingEnabled: isBiddingEnabled || false,
      minBidPrice: isBiddingEnabled ? parseFloat(minBidPrice || pricePerKg) : undefined,
      biddingEndDate: isBiddingEnabled && biddingEndDate ? new Date(biddingEndDate) : undefined,
      isGroupSale: isGroupSale || false,
      groupSaleThreshold: isGroupSale ? parseInt(groupSaleThreshold) : undefined,
      groupSalePrice: isGroupSale ? parseFloat(groupSalePrice || pricePerKg) : undefined,
      status: 'draft',
      location: {
        type: 'Point',
        coordinates: location ? [location.lng, location.lat] : [0, 0],
        address: location?.address || ''
      },
      tags: tags ? tags.split(',').map(tag => tag.trim()) : []
    });

    // Create quality check entry if metrics provided
    if (qualityMetrics) {
      await QualityCheck.create({
        product: product._id,
        farmer: req.user.id,
        metrics: qualityMetrics,
        status: 'pending'
      });
    }

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: product
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get all products
// @route   GET /api/products
// @access  Public
const getProducts = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 12,
      category,
      minPrice,
      maxPrice,
      search,
      sort = '-createdAt',
      lat,
      lng,
      radius = 50, // km
      farmerId,
      status = 'active',
      hasBidding,
      hasGroupSale
    } = req.query;

    const filter = { status };

    // Category filter
    if (category) {
      filter.category = category;
    }

    // Price range filter
    if (minPrice || maxPrice) {
      filter.pricePerKg = {};
      if (minPrice) filter.pricePerKg.$gte = parseFloat(minPrice);
      if (maxPrice) filter.pricePerKg.$lte = parseFloat(maxPrice);
    }

    // Search filter
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } }
      ];
    }

    // Farmer filter
    if (farmerId) {
      filter.farmer = farmerId;
    }

    // Bidding filter
    if (hasBidding === 'true') {
      filter.isBiddingEnabled = true;
      filter.biddingEndDate = { $gt: new Date() };
    }

    // Group sale filter
    if (hasGroupSale === 'true') {
      filter.isGroupSale = true;
    }

    // Base query
    let products = await Product.find(filter)
      .populate('farmer', 'name profileImage')
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit);

    // Geospatial filtering
    if (lat && lng) {
      const userLat = parseFloat(lat);
      const userLng = parseFloat(lng);
      const radiusKm = parseFloat(radius);

      products = products.filter(product => {
        if (!product.location.coordinates || product.location.coordinates.length < 2) {
          return true; // Include products without location
        }
        
        const [productLng, productLat] = product.location.coordinates;
        const distance = calculateDistance(userLat, userLng, productLat, productLng);
        product._doc.distance = distance;
        return distance <= radiusKm;
      });

      // Sort by distance if location filtering is applied
      if (sort === 'distance') {
        products.sort((a, b) => (a._doc.distance || Infinity) - (b._doc.distance || Infinity));
      }
    }

    const total = await Product.countDocuments(filter);

    // Get additional data for each product
    const enhancedProducts = await Promise.all(
      products.map(async (product) => {
        const productObj = product.toObject();
        
        // Get review stats
        const reviews = await Review.find({ product: product._id });
        const averageRating = reviews.length > 0
          ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
          : 0;
        
        // Get bidding info if enabled
        let biddingInfo = null;
        if (product.isBiddingEnabled) {
          const highestBid = await Bid.findOne({
            product: product._id,
            isActive: true
          }).sort('-amount');
          
          const totalBids = await Bid.countDocuments({ product: product._id });
          
          biddingInfo = {
            currentHighestBid: highestBid?.amount || product.minBidPrice,
            totalBids,
            biddingEndsIn: product.biddingEndDate ? 
              Math.max(0, product.biddingEndDate - Date.now()) : null
          };
        }

        // Get group sale info if enabled
        let groupSaleInfo = null;
        if (product.isGroupSale) {
          const groupSale = await GroupSale.findOne({
            product: product._id,
            status: 'active'
          });
          
          if (groupSale) {
            groupSaleInfo = {
              currentParticipants: groupSale.participants.length,
              currentQuantity: groupSale.currentQuantity,
              targetQuantity: groupSale.targetQuantity,
              progress: (groupSale.currentQuantity / groupSale.targetQuantity) * 100
            };
          }
        }

        return {
          ...productObj,
          reviewStats: {
            averageRating: parseFloat(averageRating.toFixed(1)),
            totalReviews: reviews.length
          },
          biddingInfo,
          groupSaleInfo
        };
      })
    );

    res.json({
      success: true,
      data: enhancedProducts,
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

// @desc    Get single product
// @route   GET /api/products/:id
// @access  Public
const getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    const product = await Product.findById(id)
      .populate('farmer', 'name profileImage phone address')
      .populate({
        path: 'reviews',
        options: { limit: 5, sort: { createdAt: -1 } },
        populate: {
          path: 'buyer',
          select: 'name profileImage'
        }
      });

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Get detailed review stats
    const reviews = await Review.find({ product: id })
      .populate('buyer', 'name profileImage');
    
    const reviewStats = {
      total: reviews.length,
      average: reviews.length > 0
        ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        : 0,
      distribution: [1, 2, 3, 4, 5].map(rating => ({
        rating,
        count: reviews.filter(r => r.rating === rating).length,
        percentage: reviews.length > 0
          ? (reviews.filter(r => r.rating === rating).length / reviews.length) * 100
          : 0
      }))
    };

    // Get bidding history if enabled
    let biddingHistory = null;
    if (product.isBiddingEnabled) {
      biddingHistory = await Bid.find({ product: id })
        .populate('buyer', 'name profileImage')
        .sort('-createdAt')
        .limit(10);
    }

    // Get group sale details if enabled
    let groupSaleDetails = null;
    if (product.isGroupSale) {
      groupSaleDetails = await GroupSale.findOne({
        product: id,
        status: 'active'
      }).populate('participants.buyer', 'name profileImage');
    }

    // Get quality check history
    const qualityChecks = await QualityCheck.find({ product: id })
      .sort('-checkedAt')
      .limit(5);

    // Check if user has bid on this product
    let userBid = null;
    if (req.user && product.isBiddingEnabled) {
      userBid = await Bid.findOne({
        product: id,
        buyer: req.user.id,
        isActive: true
      });
    }

    // Check if user has joined group sale
    let hasJoinedGroupSale = false;
    if (req.user && product.isGroupSale && groupSaleDetails) {
      hasJoinedGroupSale = groupSaleDetails.participants.some(
        p => p.buyer && p.buyer._id.toString() === req.user.id
      );
    }

    res.json({
      success: true,
      data: {
        ...product.toObject(),
        reviewStats,
        reviews: reviews.slice(0, 5),
        biddingHistory,
        groupSaleDetails,
        qualityChecks,
        userBid,
        hasJoinedGroupSale
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Update product
// @route   PUT /api/products/:id
// @access  Private (Farmer only)
const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Check ownership
    if (product.farmer.toString() !== req.user.id) {
      return res.status(403).json({
        message: 'Not authorized to update this product'
      });
    }

    // Define allowed updates
    const allowedUpdates = [
      'name', 'description', 'category', 'subcategory',
      'pricePerKg', 'totalQuantity', 'availableQuantity',
      'tags', 'status', 'qualityStatus', 'isBiddingEnabled',
      'minBidPrice', 'biddingEndDate', 'isGroupSale',
      'groupSaleThreshold', 'groupSalePrice', 'location'
    ];

    // Filter updates
    Object.keys(updates).forEach(key => {
      if (allowedUpdates.includes(key)) {
        if (key === 'totalQuantity' || key === 'availableQuantity') {
          product[key] = parseInt(updates[key]);
        } else if (key === 'pricePerKg' || key === 'minBidPrice' || key === 'groupSalePrice') {
          product[key] = parseFloat(updates[key]);
        } else if (key === 'biddingEndDate') {
          product[key] = new Date(updates[key]);
        } else if (key === 'location' && updates[key]) {
          product.location = {
            type: 'Point',
            coordinates: [updates[key].lng, updates[key].lat],
            address: updates[key].address || ''
          };
        } else {
          product[key] = updates[key];
        }
      }
    });

    // Handle image uploads
    if (req.files && req.files.length > 0) {
      const newImages = [];
      for (const file of req.files) {
        const result = await cloudinary.uploader.upload(file.path, {
          folder: 'farmconnect/products',
          width: 800,
          height: 600,
          crop: 'limit'
        });
        newImages.push(result.secure_url);
      }
      product.images = [...product.images, ...newImages];
    }

    // Remove specified images
    if (updates.imagesToRemove && Array.isArray(updates.imagesToRemove)) {
      product.images = product.images.filter(img => 
        !updates.imagesToRemove.includes(img)
      );
      
      // Delete from Cloudinary
      for (const imgUrl of updates.imagesToRemove) {
        const publicId = imgUrl.split('/').pop().split('.')[0];
        await cloudinary.uploader.destroy(`farmconnect/products/${publicId}`);
      }
    }

    await product.save();

    res.json({
      success: true,
      message: 'Product updated successfully',
      data: product
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Delete product
// @route   DELETE /api/products/:id
// @access  Private (Farmer only)
const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Check ownership
    if (product.farmer.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        message: 'Not authorized to delete this product'
      });
    }

    // Delete images from Cloudinary
    for (const imgUrl of product.images) {
      const publicId = imgUrl.split('/').pop().split('.')[0];
      await cloudinary.uploader.destroy(`farmconnect/products/${publicId}`);
    }

    // Delete related data (in production, consider soft delete)
    await require('../models/Review').deleteMany({ product: id });
    await require('../models/Bid').deleteMany({ product: id });
    await require('../models/GroupSale').deleteMany({ product: id });
    await require('../models/QualityCheck').deleteMany({ product: id });

    await product.remove();

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get products by farmer
// @route   GET /api/products/farmer/my-products
// @access  Private (Farmer only)
const getMyProducts = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 12,
      status,
      category,
      sort = '-createdAt'
    } = req.query;

    const filter = { farmer: req.user.id };
    
    if (status) {
      filter.status = status;
    }
    
    if (category) {
      filter.category = category;
    }

    const products = await Product.find(filter)
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Product.countDocuments(filter);

    // Get stats for each product
    const enhancedProducts = await Promise.all(
      products.map(async (product) => {
        const productObj = product.toObject();
        
        const [reviews, bids, orders] = await Promise.all([
          Review.find({ product: product._id }),
          Bid.countDocuments({ product: product._id }),
          require('../models/Order').countDocuments({
            'items.product': product._id,
            status: 'delivered'
          })
        ]);

        const averageRating = reviews.length > 0
          ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
          : 0;

        return {
          ...productObj,
          stats: {
            totalReviews: reviews.length,
            averageRating: parseFloat(averageRating.toFixed(1)),
            totalBids: bids,
            totalOrders: orders
          }
        };
      })
    );

    res.json({
      success: true,
      data: enhancedProducts,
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

// @desc    Update product status
// @route   PUT /api/products/:id/status
// @access  Private (Farmer only)
const updateProductStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowedStatuses = ['draft', 'active', 'sold', 'expired'];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ 
        message: 'Invalid status. Allowed: draft, active, sold, expired' 
      });
    }

    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Check ownership
    if (product.farmer.toString() !== req.user.id) {
      return res.status(403).json({
        message: 'Not authorized to update this product'
      });
    }

    product.status = status;
    await product.save();

    res.json({
      success: true,
      message: `Product status updated to ${status}`,
      data: product
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

module.exports = {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
  getMyProducts,
  updateProductStatus
};
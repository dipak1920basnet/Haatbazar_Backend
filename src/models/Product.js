// src/models/Product.js
const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  farmer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  category: {
    type: String,
    enum: ['vegetables', 'fruits', 'grains', 'dairy', 'meat', 'other'],
    required: true
  },
  subcategory: {
    type: String,
    trim: true
  },
  pricePerKg: {
    type: Number,
    required: true,
    min: 0
  },
  totalQuantity: {
    type: Number,
    required: true,
    min: 0
  },
  availableQuantity: {
    type: Number,
    required: true,
    min: 0
  },
  images: [{
    type: String,
    required: true
  }],
  qualityScore: {
    type: Number,
    min: 0,
    max: 100,
    default: 0
  },
  qualityStatus: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  qualityFeedback: {
    type: String,
    default: ''
  },
  averageRating: {
    type: Number,
    min: 0,
    max: 5,
    default: 0
  },
  totalRatings: {
    type: Number,
    default: 0
  },
  isBiddingEnabled: {
    type: Boolean,
    default: false
  },
  minBidPrice: {
    type: Number,
    min: 0
  },
  currentHighestBid: {
    type: Number,
    min: 0
  },
  biddingEndDate: {
    type: Date
  },
  isGroupSale: {
    type: Boolean,
    default: false
  },
  groupSaleThreshold: {
    type: Number,
    min: 1
  },
  groupSalePrice: {
    type: Number,
    min: 0
  },
  status: {
    type: String,
    enum: ['draft', 'active', 'sold', 'expired'],
    default: 'draft'
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number],
      required: true
    },
    address: String
  },
  tags: [String],
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Index for geospatial queries
productSchema.index({ location: '2dsphere' });

// Index for search
productSchema.index({ name: 'text', description: 'text', category: 'text' });

module.exports = mongoose.model('Product', productSchema);
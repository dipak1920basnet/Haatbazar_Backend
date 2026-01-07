// src/models/GroupSale.js
const mongoose = require('mongoose');

const groupSaleSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  farmer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  targetQuantity: {
    type: Number,
    required: true,
    min: 1
  },
  currentQuantity: {
    type: Number,
    default: 0,
    min: 0
  },
  pricePerKg: {
    type: Number,
    required: true,
    min: 0
  },
  participants: [{
    buyer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    quantity: {
      type: Number,
      min: 1
    },
    joinedAt: {
      type: Date,
      default: Date.now
    }
  }],
  status: {
    type: String,
    enum: ['active', 'completed', 'cancelled', 'expired'],
    default: 'active'
  },
  startDate: {
    type: Date,
    default: Date.now
  },
  endDate: {
    type: Date,
    required: true
  },
  isThresholdMet: {
    type: Boolean,
    default: false
  },
  thresholdMetDate: {
    type: Date
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('GroupSale', groupSaleSchema);
// src/models/QualityCheck.js
const mongoose = require('mongoose');

const qualityCheckSchema = new mongoose.Schema({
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
  inspector: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  metrics: {
    freshness: {
      type: Number,
      min: 1,
      max: 10,
      required: true
    },
    size: {
      type: Number,
      min: 1,
      max: 10
    },
    weight: {
      type: Number,
      min: 1,
      max: 10
    },
    color: {
      type: Number,
      min: 1,
      max: 10
    },
    packaging: {
      type: Number,
      min: 1,
      max: 10
    }
  },
  overallScore: {
    type: Number,
    min: 0,
    max: 100
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'needs_revision'],
    default: 'pending'
  },
  feedback: {
    type: String
  },
  suggestions: [String],
  images: [String],
  checkedAt: {
    type: Date,
    default: Date.now
  },
  completedAt: {
    type: Date
  },
  nextCheckDate: {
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

// Calculate overall score before saving
qualityCheckSchema.pre('save', function(next) {
  const metrics = this.metrics;
  const values = Object.values(metrics).filter(val => typeof val === 'number');
  
  if (values.length > 0) {
    const sum = values.reduce((a, b) => a + b, 0);
    this.overallScore = (sum / values.length) * 10; // Convert to 0-100 scale
  }
  
  next();
});

module.exports = mongoose.model('QualityCheck', qualityCheckSchema);
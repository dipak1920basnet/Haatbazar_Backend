// src/models/Bid.js
const mongoose = require('mongoose');

const bidSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  buyer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'rejected', 'outbid', 'won'],
    default: 'pending'
  },
  isActive: {
    type: Boolean,
    default: true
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

// Update product's highest bid when a new bid is placed
bidSchema.post('save', async function() {
  const Product = mongoose.model('Product');
  
  const highestBid = await this.model('Bid')
    .findOne({ product: this.product, isActive: true })
    .sort('-amount');
  
  if (highestBid) {
    await Product.findByIdAndUpdate(this.product, {
      currentHighestBid: highestBid.amount
    });
  }
});

module.exports = mongoose.model('Bid', bidSchema);
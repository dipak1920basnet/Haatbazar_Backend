// src/models/Review.js
const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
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
  farmer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  comment: {
    type: String,
    required: true,
    trim: true
  },
  images: [String],
  verifiedPurchase: {
    type: Boolean,
    default: false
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

// Update product rating when a review is saved
reviewSchema.post('save', async function() {
  const Product = mongoose.model('Product');
  
  const reviews = await this.model('Review').find({ product: this.product });
  const totalRatings = reviews.length;
  const averageRating = reviews.reduce((sum, review) => sum + review.rating, 0) / totalRatings;
  
  await Product.findByIdAndUpdate(this.product, {
    averageRating,
    totalRatings
  });
});

// Update product rating when a review is deleted
reviewSchema.post('remove', async function() {
  const Product = mongoose.model('Product');
  
  const reviews = await this.model('Review').find({ product: this.product });
  const totalRatings = reviews.length;
  const averageRating = reviews.length > 0 
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / totalRatings
    : 0;
  
  await Product.findByIdAndUpdate(this.product, {
    averageRating,
    totalRatings
  });
});

module.exports = mongoose.model('Review', reviewSchema);
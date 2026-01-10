// src/models/Transaction.js
const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  type: {
    type: String,
    enum: ['credit', 'debit', 'refund', 'commission'],
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  currency: {
    type: String,
    default: 'NPR',
    enum: ['NPR', 'USD', 'INR']
  },
  description: {
    type: String,
    required: true,
    trim: true
  },
  referenceId: {
    type: String,
    required: true,
    index: true
  },
  referenceType: {
    type: String,
    enum: ['payment', 'order', 'refund', 'topup', 'withdrawal', 'commission'],
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'cancelled'],
    default: 'completed'
  },
  paymentMethod: {
    type: String,
    enum: ['wallet', 'esewa', 'khalti', 'bank_transfer', 'cash', 'system']
  },
  balanceBefore: {
    type: Number,
    required: true
  },
  balanceAfter: {
    type: Number,
    required: true
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  initiatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  notes: {
    type: String,
    trim: true
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Index for user and date queries
transactionSchema.index({ user: 1, createdAt: -1 });
transactionSchema.index({ type: 1, status: 1 });
transactionSchema.index({ referenceId: 1, referenceType: 1 });

// Virtual field for transaction ID
transactionSchema.virtual('transactionId').get(function() {
  return `TXN-${this._id.toString().slice(-12).toUpperCase()}`;
});

// Pre-save middleware to update timestamps
transactionSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Static methods
transactionSchema.statics.getUserTransactions = async function(userId, options = {}) {
  const {
    page = 1,
    limit = 20,
    type,
    status,
    startDate,
    endDate,
    sort = '-createdAt'
  } = options;

  const query = { user: userId };

  if (type) query.type = type;
  if (status) query.status = status;

  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) query.createdAt.$gte = new Date(startDate);
    if (endDate) query.createdAt.$lte = new Date(endDate);
  }

  const transactions = await this.find(query)
    .sort(sort)
    .limit(limit * 1)
    .skip((page - 1) * limit)
    .populate('initiatedBy', 'name email');

  const total = await this.countDocuments(query);

  return {
    transactions,
    total,
    page: parseInt(page),
    totalPages: Math.ceil(total / limit)
  };
};

transactionSchema.statics.getTransactionSummary = async function(userId, startDate, endDate) {
  const matchStage = { user: userId };

  if (startDate || endDate) {
    matchStage.createdAt = {};
    if (startDate) matchStage.createdAt.$gte = new Date(startDate);
    if (endDate) matchStage.createdAt.$lte = new Date(endDate);
  }

  const summary = await this.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: {
          type: '$type',
          status: '$status'
        },
        count: { $sum: 1 },
        totalAmount: { $sum: '$amount' }
      }
    },
    {
      $group: {
        _id: '$_id.type',
        total: { $sum: '$totalAmount' },
        completed: {
          $sum: {
            $cond: [{ $eq: ['$_id.status', 'completed'] }, '$totalAmount', 0]
          }
        },
        failed: {
          $sum: {
            $cond: [{ $eq: ['$_id.status', 'failed'] }, '$totalAmount', 0]
          }
        },
        transactionCount: { $sum: '$count' }
      }
    }
  ]);

  // Format summary
  const formattedSummary = summary.reduce((acc, item) => {
    acc[item._id] = {
      total: item.total,
      completed: item.completed,
      failed: item.failed,
      transactionCount: item.transactionCount
    };
    return acc;
  }, {});

  return formattedSummary;
};

transactionSchema.statics.getMonthlySummary = async function(userId, year) {
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year + 1, 0, 1);

  const monthlySummary = await this.aggregate([
    {
      $match: {
        user: userId,
        createdAt: { $gte: startDate, $lt: endDate }
      }
    },
    {
      $group: {
        _id: {
          month: { $month: '$createdAt' },
          type: '$type'
        },
        totalAmount: { $sum: '$amount' },
        transactionCount: { $sum: 1 }
      }
    },
    {
      $group: {
        _id: '$_id.month',
        credits: {
          $sum: {
            $cond: [{ $eq: ['$_id.type', 'credit'] }, '$totalAmount', 0]
          }
        },
        debits: {
          $sum: {
            $cond: [{ $eq: ['$_id.type', 'debit'] }, '$totalAmount', 0]
          }
        },
        transactionCount: { $sum: '$transactionCount' }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  // Format for all 12 months
  const formattedSummary = Array.from({ length: 12 }, (_, i) => {
    const monthData = monthlySummary.find(item => item._id === i + 1);
    return {
      month: i + 1,
      credits: monthData ? monthData.credits : 0,
      debits: monthData ? monthData.debits : 0,
      transactionCount: monthData ? monthData.transactionCount : 0,
      net: monthData ? monthData.credits - monthData.debits : 0
    };
  });

  return formattedSummary;
};

// Instance methods
transactionSchema.methods.toTransactionResponse = function() {
  const transaction = this.toObject();
  
  return {
    id: transaction._id,
    transactionId: this.transactionId,
    type: transaction.type,
    amount: transaction.amount,
    currency: transaction.currency,
    description: transaction.description,
    status: transaction.status,
    paymentMethod: transaction.paymentMethod,
    balanceBefore: transaction.balanceBefore,
    balanceAfter: transaction.balanceAfter,
    referenceId: transaction.referenceId,
    referenceType: transaction.referenceType,
    metadata: transaction.metadata,
    notes: transaction.notes,
    createdAt: transaction.createdAt,
    updatedAt: transaction.updatedAt
  };
};

// Create transaction with balance update
transactionSchema.statics.createTransaction = async function(transactionData) {
  const User = require('./User');
  
  const {
    user,
    type,
    amount,
    description,
    referenceId,
    referenceType,
    paymentMethod = 'system',
    metadata = {},
    notes,
    initiatedBy
  } = transactionData;

  // Get current user balance
  const userDoc = await User.findById(user);
  if (!userDoc) {
    throw new Error('User not found');
  }

  const balanceBefore = userDoc.walletBalance;
  let balanceAfter = balanceBefore;

  // Calculate new balance
  if (type === 'credit') {
    balanceAfter = balanceBefore + amount;
  } else if (type === 'debit') {
    if (balanceBefore < amount) {
      throw new Error('Insufficient balance');
    }
    balanceAfter = balanceBefore - amount;
  } else if (type === 'refund') {
    balanceAfter = balanceBefore + amount;
  }

  // Update user balance
  userDoc.walletBalance = balanceAfter;
  await userDoc.save();

  // Create transaction
  const transaction = await this.create({
    user,
    type,
    amount,
    description,
    referenceId,
    referenceType,
    status: 'completed',
    paymentMethod,
    balanceBefore,
    balanceAfter,
    metadata,
    notes,
    initiatedBy
  });

  return transaction;
};

// Revert a transaction
transactionSchema.methods.revert = async function(reason) {
  if (this.status !== 'completed') {
    throw new Error('Only completed transactions can be reverted');
  }

  const User = require('./User');
  const user = await User.findById(this.user);

  if (!user) {
    throw new Error('User not found');
  }

  // Calculate reverted amount
  let revertAmount = this.amount;
  let revertType = this.type === 'credit' ? 'debit' : 'credit';

  // Check if balance allows reversion
  if (revertType === 'debit' && user.walletBalance < revertAmount) {
    throw new Error('Insufficient balance to revert transaction');
  }

  // Update user balance
  const balanceBefore = user.walletBalance;
  const balanceAfter = revertType === 'credit' 
    ? balanceBefore + revertAmount 
    : balanceBefore - revertAmount;

  user.walletBalance = balanceAfter;
  await user.save();

  // Create reversal transaction
  const ReversalTransaction = this.constructor;
  const reversal = await ReversalTransaction.create({
    user: this.user,
    type: revertType,
    amount: revertAmount,
    description: `Reversal: ${this.description}`,
    referenceId: this.referenceId,
    referenceType: 'refund',
    status: 'completed',
    paymentMethod: this.paymentMethod,
    balanceBefore,
    balanceAfter,
    metadata: {
      originalTransactionId: this._id,
      reversalReason: reason
    },
    notes: `Reversal of transaction ${this._id}: ${reason}`,
    initiatedBy: this.initiatedBy
  });

  // Update original transaction
  this.status = 'cancelled';
  this.notes = `${this.notes || ''} | Reverted: ${reason}`;
  this.metadata.reversalTransactionId = reversal._id;
  await this.save();

  return reversal;
};

module.exports = mongoose.model('Transaction', transactionSchema);
// src/controllers/analytics.controller.js
const Order = require('../models/Order');
const Product = require('../models/Product');
const Review = require('../models/Review');
const Bid = require('../models/Bid');
const GroupSale = require('../models/GroupSale');
const Transaction = require('../models/Transaction');

// @desc    Get farmer analytics
// @route   GET /api/analytics/farmer
// @access  Private (Farmer only)
const getFarmerAnalytics = async (req, res) => {
  try {
    const farmerId = req.user.id;
    const { startDate, endDate } = req.query;

    const dateFilter = {};
    if (startDate || endDate) {
      dateFilter.createdAt = {};
      if (startDate) dateFilter.createdAt.$gte = new Date(startDate);
      if (endDate) dateFilter.createdAt.$lte = new Date(endDate);
    }

    // Total products
    const totalProducts = await Product.countDocuments({
      farmer: farmerId
    });

    // Active products
    const activeProducts = await Product.countDocuments({
      farmer: farmerId,
      status: 'active'
    });

    // Total sales
    const salesPipeline = [
      {
        $match: {
          farmer: farmerId,
          status: 'delivered',
          ...dateFilter
        }
      },
      {
        $group: {
          _id: null,
          totalSales: { $sum: '$totalAmount' },
          totalOrders: { $sum: 1 },
          totalQuantity: { $sum: '$totalQuantity' }
        }
      }
    ];

    const salesData = await Order.aggregate(salesPipeline);
    const salesResult = salesData[0] || {
      totalSales: 0,
      totalOrders: 0,
      totalQuantity: 0
    };

    // Top selling products
    const topProductsPipeline = [
      {
        $match: {
          farmer: farmerId,
          status: 'delivered',
          ...dateFilter
        }
      },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          totalSold: { $sum: '$items.quantity' },
          totalRevenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } }
        }
      },
      { $sort: { totalSold: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: '_id',
          as: 'product'
        }
      },
      { $unwind: '$product' },
      {
        $project: {
          productName: '$product.name',
          productImage: { $arrayElemAt: ['$product.images', 0] },
          totalSold: 1,
          totalRevenue: 1
        }
      }
    ];

    const topProducts = await Order.aggregate(topProductsPipeline);

    // Monthly sales trend
    const monthlySalesPipeline = [
      {
        $match: {
          farmer: farmerId,
          status: 'delivered',
          ...dateFilter
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          totalSales: { $sum: '$totalAmount' },
          totalOrders: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      { $limit: 12 }
    ];

    const monthlySales = await Order.aggregate(monthlySalesPipeline);

    // Average rating
    const reviews = await Review.find({ farmer: farmerId });
    const averageRating = reviews.length > 0
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
      : 0;

    // Bidding performance
    const biddingStats = await Bid.aggregate([
      {
        $lookup: {
          from: 'products',
          localField: 'product',
          foreignField: '_id',
          as: 'product'
        }
      },
      { $unwind: '$product' },
      {
        $match: {
          'product.farmer': farmerId,
          ...dateFilter
        }
      },
      {
        $group: {
          _id: null,
          totalBids: { $sum: 1 },
          totalBidAmount: { $sum: '$amount' },
          avgBidAmount: { $avg: '$amount' },
          acceptedBids: {
            $sum: { $cond: [{ $eq: ['$status', 'accepted'] }, 1, 0] }
          }
        }
      }
    ]);

    const biddingResult = biddingStats[0] || {
      totalBids: 0,
      totalBidAmount: 0,
      avgBidAmount: 0,
      acceptedBids: 0
    };

    // Group sales performance
    const groupSales = await GroupSale.find({
      farmer: farmerId,
      ...dateFilter
    });

    const groupSaleStats = {
      totalGroupSales: groupSales.length,
      completedGroupSales: groupSales.filter(gs => gs.status === 'completed').length,
      totalParticipants: groupSales.reduce((sum, gs) => sum + gs.participants.length, 0),
      totalGroupSaleQuantity: groupSales.reduce((sum, gs) => sum + gs.currentQuantity, 0)
    };

    res.json({
      success: true,
      data: {
        overview: {
          totalProducts,
          activeProducts,
          totalSales: salesResult.totalSales,
          totalOrders: salesResult.totalOrders,
          totalQuantitySold: salesResult.totalQuantity,
          averageRating: parseFloat(averageRating.toFixed(2))
        },
        topProducts,
        monthlySales,
        bidding: {
          ...biddingResult,
          acceptanceRate: biddingResult.totalBids > 0
            ? parseFloat(((biddingResult.acceptedBids / biddingResult.totalBids) * 100).toFixed(2))
            : 0
        },
        groupSales: groupSaleStats,
        performanceMetrics: {
          salesPerProduct: totalProducts > 0
            ? parseFloat((salesResult.totalSales / totalProducts).toFixed(2))
            : 0,
          avgOrderValue: salesResult.totalOrders > 0
            ? parseFloat((salesResult.totalSales / salesResult.totalOrders).toFixed(2))
            : 0
        }
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get buyer analytics
// @route   GET /api/analytics/buyer
// @access  Private (Buyer only)
const getBuyerAnalytics = async (req, res) => {
  try {
    const buyerId = req.user.id;
    const { startDate, endDate } = req.query;

    const dateFilter = {};
    if (startDate || endDate) {
      dateFilter.createdAt = {};
      if (startDate) dateFilter.createdAt.$gte = new Date(startDate);
      if (endDate) dateFilter.createdAt.$lte = new Date(endDate);
    }

    // Purchase history
    const purchasePipeline = [
      {
        $match: {
          buyer: buyerId,
          status: 'delivered',
          ...dateFilter
        }
      },
      {
        $group: {
          _id: null,
          totalSpent: { $sum: '$totalAmount' },
          totalOrders: { $sum: 1 },
          totalItems: { $sum: '$totalQuantity' }
        }
      }
    ];

    const purchaseData = await Order.aggregate(purchasePipeline);
    const purchaseResult = purchaseData[0] || {
      totalSpent: 0,
      totalOrders: 0,
      totalItems: 0
    };

    // Monthly spending
    const monthlySpendingPipeline = [
      {
        $match: {
          buyer: buyerId,
          status: 'delivered',
          ...dateFilter
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          totalSpent: { $sum: '$totalAmount' },
          totalOrders: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      { $limit: 12 }
    ];

    const monthlySpending = await Order.aggregate(monthlySpendingPipeline);

    // Favorite farmers
    const favoriteFarmersPipeline = [
      {
        $match: {
          buyer: buyerId,
          status: 'delivered',
          ...dateFilter
        }
      },
      { $unwind: '$items' },
      {
        $lookup: {
          from: 'products',
          localField: 'items.product',
          foreignField: '_id',
          as: 'product'
        }
      },
      { $unwind: '$product' },
      {
        $lookup: {
          from: 'users',
          localField: 'product.farmer',
          foreignField: '_id',
          as: 'farmer'
        }
      },
      { $unwind: '$farmer' },
      {
        $group: {
          _id: '$farmer._id',
          farmerName: { $first: '$farmer.name' },
          farmerImage: { $first: '$farmer.profileImage' },
          totalSpent: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
          totalOrders: { $sum: 1 },
          totalItems: { $sum: '$items.quantity' }
        }
      },
      { $sort: { totalSpent: -1 } },
      { $limit: 5 }
    ];

    const favoriteFarmers = await Order.aggregate(favoriteFarmersPipeline);

    // Frequently purchased vegetables
    const frequentProductsPipeline = [
      {
        $match: {
          buyer: buyerId,
          status: 'delivered',
          ...dateFilter
        }
      },
      { $unwind: '$items' },
      {
        $lookup: {
          from: 'products',
          localField: 'items.product',
          foreignField: '_id',
          as: 'product'
        }
      },
      { $unwind: '$product' },
      {
        $group: {
          _id: '$product.category',
          category: { $first: '$product.category' },
          totalSpent: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
          totalQuantity: { $sum: '$items.quantity' },
          purchaseCount: { $sum: 1 }
        }
      },
      { $sort: { purchaseCount: -1 } }
    ];

    const frequentProducts = await Order.aggregate(frequentProductsPipeline);

    // Bidding activity
    const biddingStats = await Bid.aggregate([
      {
        $match: {
          buyer: buyerId,
          ...dateFilter
        }
      },
      {
        $group: {
          _id: null,
          totalBids: { $sum: 1 },
          totalBidAmount: { $sum: '$amount' },
          successfulBids: {
            $sum: { $cond: [{ $in: ['$status', ['accepted', 'won']] }, 1, 0] }
          },
          avgBidAmount: { $avg: '$amount' }
        }
      }
    ]);

    const biddingResult = biddingStats[0] || {
      totalBids: 0,
      totalBidAmount: 0,
      successfulBids: 0,
      avgBidAmount: 0
    };

    // Group sale participation
    const groupSaleStats = await GroupSale.aggregate([
      {
        $match: {
          'participants.buyer': buyerId,
          ...dateFilter
        }
      },
      {
        $group: {
          _id: null,
          totalGroupSales: { $sum: 1 },
          completedGroupSales: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
          },
          totalQuantity: {
            $sum: {
              $let: {
                vars: {
                  participant: {
                    $arrayElemAt: [
                      {
                        $filter: {
                          input: '$participants',
                          as: 'p',
                          cond: { $eq: ['$$p.buyer', buyerId] }
                        }
                      },
                      0
                    ]
                  }
                },
                in: '$$participant.quantity'
              }
            }
          }
        }
      }
    ]);

    const groupSaleResult = groupSaleStats[0] || {
      totalGroupSales: 0,
      completedGroupSales: 0,
      totalQuantity: 0
    };

    res.json({
      success: true,
      data: {
        overview: {
          totalSpent: purchaseResult.totalSpent,
          totalOrders: purchaseResult.totalOrders,
          totalItems: purchaseResult.totalItems,
          avgOrderValue: purchaseResult.totalOrders > 0
            ? parseFloat((purchaseResult.totalSpent / purchaseResult.totalOrders).toFixed(2))
            : 0
        },
        monthlySpending,
        favoriteFarmers,
        frequentProducts,
        bidding: {
          ...biddingResult,
          successRate: biddingResult.totalBids > 0
            ? parseFloat(((biddingResult.successfulBids / biddingResult.totalBids) * 100).toFixed(2))
            : 0
        },
        groupSales: groupSaleResult,
        insights: {
          topCategory: frequentProducts.length > 0 ? frequentProducts[0].category : 'None',
          mostActiveMonth: monthlySpending.length > 0
            ? monthlySpending.reduce((max, month) => 
                month.totalSpent > max.totalSpent ? month : max
              )
            : null
        }
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

module.exports = {
  getFarmerAnalytics,
  getBuyerAnalytics
};
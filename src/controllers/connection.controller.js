// src/controllers/connection.controller.js
const Connection = require('../models/Connection');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { validationResult } = require('express-validator');

// @desc    Create connection request
// @route   POST /api/connections/create
// @access  Private (Buyer only)
const createConnection = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { farmerId, notes } = req.body;
    const buyerId = req.user.id;

    // Check if buyer and farmer exist
    const [buyer, farmer] = await Promise.all([
      User.findById(buyerId),
      User.findById(farmerId)
    ]);

    if (!buyer || !farmer) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (farmer.role !== 'farmer') {
      return res.status(400).json({ message: 'User is not a farmer' });
    }

    // Check if connection already exists
    const existingConnection = await Connection.findOne({
      buyer: buyerId,
      farmer: farmerId,
      status: { $in: ['pending', 'accepted'] }
    });

    if (existingConnection) {
      return res.status(400).json({
        message: existingConnection.status === 'pending'
          ? 'Connection request already pending'
          : 'Already connected with this farmer'
      });
    }

    // Create connection request
    const connection = await Connection.create({
      buyer: buyerId,
      farmer: farmerId,
      status: 'pending',
      notes: notes || '',
      requestedAt: new Date()
    });

    // Create notification for farmer
    await Notification.create({
      user: farmerId,
      type: 'connection_request',
      title: 'New Connection Request',
      message: `${buyer.name} wants to connect with you`,
      data: {
        connectionId: connection._id,
        buyerId: buyerId,
        buyerName: buyer.name,
        notes: notes || ''
      }
    });

    res.status(201).json({
      success: true,
      message: 'Connection request sent successfully',
      data: connection
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Accept or reject connection request
// @route   PUT /api/connections/:id/respond
// @access  Private (Farmer only)
const respondToConnection = async (req, res) => {
  try {
    const { id } = req.params;
    const { action } = req.body; // 'accept' or 'reject'

    if (!['accept', 'reject'].includes(action)) {
      return res.status(400).json({ message: 'Invalid action' });
    }

    const connection = await Connection.findById(id)
      .populate('buyer', 'name email phone')
      .populate('farmer', 'name');

    if (!connection) {
      return res.status(404).json({ message: 'Connection not found' });
    }

    // Check if user is the farmer
    if (connection.farmer._id.toString() !== req.user.id) {
      return res.status(403).json({
        message: 'Not authorized to respond to this connection'
      });
    }

    if (connection.status !== 'pending') {
      return res.status(400).json({
        message: `Connection request has already been ${connection.status}`
      });
    }

    // Update connection status
    connection.status = action === 'accept' ? 'accepted' : 'rejected';
    connection.respondedAt = new Date();
    await connection.save();

    // Create notification for buyer
    const notificationType = action === 'accept' 
      ? 'connection_accepted' 
      : 'system';
    const notificationTitle = action === 'accept'
      ? 'Connection Request Accepted'
      : 'Connection Request Rejected';
    const notificationMessage = action === 'accept'
      ? `${connection.farmer.name} has accepted your connection request`
      : `${connection.farmer.name} has rejected your connection request`;

    await Notification.create({
      user: connection.buyer._id,
      type: notificationType,
      title: notificationTitle,
      message: notificationMessage,
      data: {
        connectionId: connection._id,
        farmerId: connection.farmer._id,
        farmerName: connection.farmer.name,
        action
      }
    });

    res.json({
      success: true,
      message: `Connection request ${action}ed successfully`,
      data: connection
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get user's connections
// @route   GET /api/connections
// @access  Private
const getConnections = async (req, res) => {
  try {
    const { status, role, page = 1, limit = 20 } = req.query;
    const userId = req.user.id;

    let filter = {};
    
    if (role === 'farmer') {
      filter = { farmer: userId };
    } else if (role === 'buyer') {
      filter = { buyer: userId };
    } else {
      // Get all connections where user is either buyer or farmer
      filter = { $or: [{ buyer: userId }, { farmer: userId }] };
    }

    if (status) {
      filter.status = status;
    }

    const connections = await Connection.find(filter)
      .populate('buyer', 'name profileImage email phone')
      .populate('farmer', 'name profileImage email phone')
      .sort('-lastInteraction')
      .limit(limit * 1)
      .skip((page - 1) * limit);

    // Get connection counts
    const counts = await Connection.aggregate([
      {
        $match: {
          $or: [{ buyer: userId }, { farmer: userId }]
        }
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const total = await Connection.countDocuments(filter);

    // Transform data to include user's role in the connection
    const transformedConnections = connections.map(conn => {
      const isBuyer = conn.buyer._id.toString() === userId;
      return {
        ...conn.toObject(),
        userRole: isBuyer ? 'buyer' : 'farmer',
        otherUser: isBuyer ? conn.farmer : conn.buyer
      };
    });

    res.json({
      success: true,
      data: transformedConnections,
      counts: counts.reduce((acc, item) => {
        acc[item._id] = item.count;
        return acc;
      }, {}),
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

// @desc    Send message to connection
// @route   POST /api/connections/:id/messages
// @access  Private
const sendMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { message } = req.body;

    if (!message || message.trim() === '') {
      return res.status(400).json({ message: 'Message is required' });
    }

    const connection = await Connection.findById(id);

    if (!connection) {
      return res.status(404).json({ message: 'Connection not found' });
    }

    // Check if user is part of the connection
    if (
      connection.buyer.toString() !== req.user.id &&
      connection.farmer.toString() !== req.user.id
    ) {
      return res.status(403).json({
        message: 'Not authorized to send message in this connection'
      });
    }

    if (connection.status !== 'accepted') {
      return res.status(400).json({
        message: 'Connection must be accepted to send messages'
      });
    }

    // Add message
    connection.messages.push({
      sender: req.user.id,
      message: message.trim(),
      timestamp: new Date()
    });

    connection.lastInteraction = new Date();
    await connection.save();

    res.json({
      success: true,
      message: 'Message sent successfully',
      data: {
        message: connection.messages[connection.messages.length - 1]
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get connection messages
// @route   GET /api/connections/:id/messages
// @access  Private
const getMessages = async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 50 } = req.query;

    const connection = await Connection.findById(id);

    if (!connection) {
      return res.status(404).json({ message: 'Connection not found' });
    }

    // Check if user is part of the connection
    if (
      connection.buyer.toString() !== req.user.id &&
      connection.farmer.toString() !== req.user.id
    ) {
      return res.status(403).json({
        message: 'Not authorized to view messages in this connection'
      });
    }

    // Paginate messages
    const totalMessages = connection.messages.length;
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;

    const messages = connection.messages
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(startIndex, endIndex);

    // Mark messages as read
    const unreadMessages = messages.filter(msg => 
      !msg.read && msg.sender.toString() !== req.user.id
    );

    if (unreadMessages.length > 0) {
      unreadMessages.forEach(msg => {
        msg.read = true;
      });
      await connection.save();
    }

    res.json({
      success: true,
      data: {
        messages: messages.reverse(), // Return in chronological order
        connectionId: id,
        status: connection.status
      },
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalMessages / limit),
        totalItems: totalMessages,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Block a connection
// @route   PUT /api/connections/:id/block
// @access  Private
const blockConnection = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const connection = await Connection.findById(id);

    if (!connection) {
      return res.status(404).json({ message: 'Connection not found' });
    }

    // Check if user is part of the connection
    if (
      connection.buyer.toString() !== req.user.id &&
      connection.farmer.toString() !== req.user.id
    ) {
      return res.status(403).json({
        message: 'Not authorized to block this connection'
      });
    }

    connection.status = 'blocked';
    connection.notes = reason || 'User blocked this connection';
    connection.respondedAt = new Date();
    await connection.save();

    res.json({
      success: true,
      message: 'Connection blocked successfully',
      data: connection
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

module.exports = {
  createConnection,
  respondToConnection,
  getConnections,
  sendMessage,
  getMessages,
  blockConnection
};
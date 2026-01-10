// src/controllers/notification.controller.js
const Notification = require('../models/Notification');
const NotificationService = require('../services/notification.service');

// @desc    Get user notifications
// @route   GET /api/notifications
// @access  Private
const getNotifications = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      isRead, 
      type,
      sort = '-createdAt'
    } = req.query;
    
    const filter = { user: req.user.id };
    
    if (isRead !== undefined) {
      filter.isRead = isRead === 'true';
    }
    
    if (type) {
      filter.type = type;
    }

    const notifications = await Notification.find(filter)
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Notification.countDocuments(filter);
    
    // Get unread count
    const unreadCount = await NotificationService.getUnreadCount(req.user.id);

    res.json({
      success: true,
      data: notifications,
      meta: {
        unreadCount,
        totalUnread: unreadCount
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

// @desc    Mark notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;

    const notification = await NotificationService.markAsRead(id, req.user.id);

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    // Get updated unread count
    const unreadCount = await NotificationService.getUnreadCount(req.user.id);

    res.json({
      success: true,
      message: 'Notification marked as read',
      data: notification,
      meta: { unreadCount }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Mark all notifications as read
// @route   PUT /api/notifications/read-all
// @access  Private
const markAllAsRead = async (req, res) => {
  try {
    await NotificationService.markAllAsRead(req.user.id);

    res.json({
      success: true,
      message: 'All notifications marked as read',
      meta: { unreadCount: 0 }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Delete notification
// @route   DELETE /api/notifications/:id
// @access  Private
const deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;

    const notification = await Notification.findOneAndDelete({
      _id: id,
      user: req.user.id
    });

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    // Get updated unread count
    const unreadCount = await NotificationService.getUnreadCount(req.user.id);

    res.json({
      success: true,
      message: 'Notification deleted successfully',
      meta: { unreadCount }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get notification settings
// @route   GET /api/notifications/settings
// @access  Private
const getNotificationSettings = async (req, res) => {
  try {
    const user = req.user;
    
    res.json({
      success: true,
      data: user.preferences?.notifications || {
        email: true,
        push: true,
        sms: false
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Update notification settings
// @route   PUT /api/notifications/settings
// @access  Private
const updateNotificationSettings = async (req, res) => {
  try {
    const { email, push, sms } = req.body;
    
    const user = req.user;
    
    if (!user.preferences) {
      user.preferences = {};
    }
    
    user.preferences.notifications = {
      email: email !== undefined ? email : user.preferences.notifications?.email || true,
      push: push !== undefined ? push : user.preferences.notifications?.push || true,
      sms: sms !== undefined ? sms : user.preferences.notifications?.sms || false
    };
    
    await user.save();
    
    res.json({
      success: true,
      message: 'Notification settings updated successfully',
      data: user.preferences.notifications
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  getNotificationSettings,
  updateNotificationSettings
};
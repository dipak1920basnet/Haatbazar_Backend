// src/services/notification.service.js
const Notification = require('../models/Notification');
const User = require('../models/User');

class NotificationService {
  // Create a notification
  static async createNotification(userId, type, title, message, data = {}) {
    try {
      const notification = await Notification.create({
        user: userId,
        type,
        title,
        message,
        data,
        isRead: false
      });

      // Emit real-time notification (would integrate with WebSocket)
      this.emitNotification(userId, notification);

      return notification;
    } catch (error) {
      console.error('Error creating notification:', error);
      throw error;
    }
  }

  // Create multiple notifications
  static async createBulkNotifications(userIds, type, title, message, data = {}) {
    try {
      const notifications = userIds.map(userId => ({
        user: userId,
        type,
        title,
        message,
        data,
        isRead: false
      }));

      const createdNotifications = await Notification.insertMany(notifications);

      // Emit notifications to all users
      userIds.forEach(userId => {
        const userNotification = createdNotifications.find(n => n.user.toString() === userId);
        if (userNotification) {
          this.emitNotification(userId, userNotification);
        }
      });

      return createdNotifications;
    } catch (error) {
      console.error('Error creating bulk notifications:', error);
      throw error;
    }
  }

  // Mark notification as read
  static async markAsRead(notificationId, userId) {
    try {
      const notification = await Notification.findOneAndUpdate(
        { _id: notificationId, user: userId },
        { isRead: true },
        { new: true }
      );

      return notification;
    } catch (error) {
      console.error('Error marking notification as read:', error);
      throw error;
    }
  }

  // Mark all notifications as read
  static async markAllAsRead(userId) {
    try {
      const result = await Notification.updateMany(
        { user: userId, isRead: false },
        { isRead: true }
      );

      return result;
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      throw error;
    }
  }

  // Get unread notifications count
  static async getUnreadCount(userId) {
    try {
      const count = await Notification.countDocuments({
        user: userId,
        isRead: false
      });

      return count;
    } catch (error) {
      console.error('Error getting unread count:', error);
      throw error;
    }
  }

  // Clean up old notifications
  static async cleanupOldNotifications(days = 30) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);

      const result = await Notification.deleteMany({
        createdAt: { $lt: cutoffDate },
        isRead: true
      });

      return result;
    } catch (error) {
      console.error('Error cleaning up old notifications:', error);
      throw error;
    }
  }

  // Emit notification via WebSocket (placeholder)
  static emitNotification(userId, notification) {
    // This would integrate with your WebSocket server
    // For example: io.to(userId).emit('notification', notification);
    console.log(`Notification emitted for user ${userId}:`, notification.title);
  }
}

module.exports = NotificationService;
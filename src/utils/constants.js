// src/utils/constants.js
module.exports = {
  ROLES: {
    BUYER: 'buyer',
    FARMER: 'farmer',
    ADMIN: 'admin',
    INSPECTOR: 'inspector'
  },

  PRODUCT_STATUS: {
    DRAFT: 'draft',
    ACTIVE: 'active',
    SOLD: 'sold',
    EXPIRED: 'expired'
  },

  QUALITY_STATUS: {
    PENDING: 'pending',
    APPROVED: 'approved',
    REJECTED: 'rejected',
    NEEDS_REVISION: 'needs_revision'
  },

  ORDER_STATUS: {
    PENDING: 'pending',
    CONFIRMED: 'confirmed',
    PROCESSING: 'processing',
    SHIPPED: 'shipped',
    DELIVERED: 'delivered',
    CANCELLED: 'cancelled',
    REFUNDED: 'refunded'
  },

  PAYMENT_STATUS: {
    PENDING: 'pending',
    PAID: 'paid',
    FAILED: 'failed',
    REFUNDED: 'refunded'
  },

  PAYMENT_METHODS: {
    ESEWA: 'esewa',
    KHALTI: 'khalti',
    WALLET: 'wallet',
    BANK_TRANSFER: 'bank_transfer',
    CASH_ON_DELIVERY: 'cash_on_delivery'
  },

  BID_STATUS: {
    PENDING: 'pending',
    ACCEPTED: 'accepted',
    REJECTED: 'rejected',
    OUTBID: 'outbid',
    WON: 'won'
  },

  GROUP_SALE_STATUS: {
    ACTIVE: 'active',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled',
    EXPIRED: 'expired'
  },

  CONNECTION_STATUS: {
    PENDING: 'pending',
    ACCEPTED: 'accepted',
    REJECTED: 'rejected',
    BLOCKED: 'blocked'
  },

  EVENT_STATUS: {
    UPCOMING: 'upcoming',
    ONGOING: 'ongoing',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled'
  },

  EVENT_TYPES: {
    HAAT_BAZAAR: 'haat_bazaar',
    FARMERS_MARKET: 'farmers_market',
    AGRICULTURAL_FAIR: 'agricultural_fair',
    WORKSHOP: 'workshop'
  },

  NOTIFICATION_TYPES: {
    NEW_BID: 'new_bid',
    BID_ACCEPTED: 'bid_accepted',
    BID_REJECTED: 'bid_rejected',
    NEW_REVIEW: 'new_review',
    CONNECTION_REQUEST: 'connection_request',
    CONNECTION_ACCEPTED: 'connection_accepted',
    GROUP_SALE_JOINED: 'group_sale_joined',
    GROUP_SALE_COMPLETED: 'group_sale_completed',
    PRICE_DROP: 'price_drop',
    ORDER_CONFIRMED: 'order_confirmed',
    PAYMENT_RECEIVED: 'payment_received',
    QUALITY_CHECK_RESULT: 'quality_check_result',
    EVENT_REMINDER: 'event_reminder',
    SYSTEM: 'system'
  },

  LANGUAGES: {
    ENGLISH: 'en',
    NEPALI: 'ne'
  },

  CATEGORIES: {
    VEGETABLES: 'vegetables',
    FRUITS: 'fruits',
    GRAINS: 'grains',
    DAIRY: 'dairy',
    MEAT: 'meat',
    OTHER: 'other'
  },

  // Default pagination limits
  PAGINATION: {
    DEFAULT_PAGE: 1,
    DEFAULT_LIMIT: 20,
    MAX_LIMIT: 100
  },

  // Geolocation
  DEFAULT_RADIUS_KM: 50, // Default search radius in kilometers
  MAX_RADIUS_KM: 500, // Maximum search radius

  // Quality check thresholds
  QUALITY_THRESHOLDS: {
    EXCELLENT: 90,
    GOOD: 70,
    AVERAGE: 50,
    POOR: 0
  },

  // Shipping rates (in NPR)
  SHIPPING_RATES: {
    STANDARD: 100,
    EXPRESS: 200,
    FREE_THRESHOLD: 2000 // Free shipping for orders above this amount
  },

  // Tax rates (VAT in Nepal)
  TAX_RATES: {
    VAT: 0.13 // 13%
  }
};
// src/utils/validators.js
const { body, param, query } = require('express-validator');
const constants = require('./constants');

/**
 * Common validation rules
 */
const validators = {
  // User validation
  user: {
    register: [
      body('name')
        .trim()
        .notEmpty().withMessage('Name is required')
        .isLength({ min: 2, max: 50 }).withMessage('Name must be 2-50 characters'),
      
      body('email')
        .trim()
        .notEmpty().withMessage('Email is required')
        .isEmail().withMessage('Invalid email format')
        .normalizeEmail(),
      
      body('password')
        .trim()
        .notEmpty().withMessage('Password is required')
        .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
        .withMessage('Password must contain uppercase, lowercase, number and special character'),
      
      body('phone')
        .trim()
        .notEmpty().withMessage('Phone number is required')
        .matches(/^[0-9]{10}$/).withMessage('Phone must be 10 digits'),
      
      body('role')
        .optional()
        .isIn(Object.values(constants.ROLES)).withMessage('Invalid role'),
      
      body('address.street')
        .optional()
        .trim()
        .notEmpty().withMessage('Street address is required if address provided'),
      
      body('address.city')
        .optional()
        .trim()
        .notEmpty().withMessage('City is required if address provided')
    ],

    login: [
      body('email')
        .trim()
        .notEmpty().withMessage('Email is required')
        .isEmail().withMessage('Invalid email format'),
      
      body('password')
        .trim()
        .notEmpty().withMessage('Password is required')
    ],

    update: [
      body('name')
        .optional()
        .trim()
        .notEmpty().withMessage('Name cannot be empty')
        .isLength({ min: 2, max: 50 }).withMessage('Name must be 2-50 characters'),
      
      body('email')
        .optional()
        .trim()
        .isEmail().withMessage('Invalid email format')
        .normalizeEmail(),
      
      body('phone')
        .optional()
        .trim()
        .matches(/^[0-9]{10}$/).withMessage('Phone must be 10 digits'),
      
      body('languagePreference')
        .optional()
        .isIn(Object.values(constants.LANGUAGES)).withMessage('Invalid language'),
      
      body('preferences.notifications.email')
        .optional()
        .isBoolean().withMessage('Email preference must be boolean'),
      
      body('preferences.notifications.push')
        .optional()
        .isBoolean().withMessage('Push preference must be boolean'),
      
      body('preferences.notifications.sms')
        .optional()
        .isBoolean().withMessage('SMS preference must be boolean')
    ],

    changePassword: [
      body('currentPassword')
        .trim()
        .notEmpty().withMessage('Current password is required'),
      
      body('newPassword')
        .trim()
        .notEmpty().withMessage('New password is required')
        .isLength({ min: 8 }).withMessage('New password must be at least 8 characters')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
        .withMessage('Password must contain uppercase, lowercase, number and special character')
        .custom((value, { req }) => {
          if (value === req.body.currentPassword) {
            throw new Error('New password must be different from current password');
          }
          return true;
        })
    ]
  },

  // Product validation
  product: {
    create: [
      body('name')
        .trim()
        .notEmpty().withMessage('Product name is required')
        .isLength({ min: 3, max: 100 }).withMessage('Name must be 3-100 characters'),
      
      body('description')
        .trim()
        .notEmpty().withMessage('Description is required')
        .isLength({ min: 10, max: 2000 }).withMessage('Description must be 10-2000 characters'),
      
      body('category')
        .trim()
        .notEmpty().withMessage('Category is required')
        .isIn(Object.values(constants.CATEGORIES)).withMessage('Invalid category'),
      
      body('pricePerKg')
        .notEmpty().withMessage('Price is required')
        .isFloat({ min: 0 }).withMessage('Price must be a positive number'),
      
      body('totalQuantity')
        .notEmpty().withMessage('Quantity is required')
        .isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
      
      body('qualityMetrics.freshness')
        .optional()
        .isInt({ min: 1, max: 10 }).withMessage('Freshness must be 1-10'),
      
      body('isBiddingEnabled')
        .optional()
        .isBoolean().withMessage('Bidding enabled must be boolean'),
      
      body('minBidPrice')
        .optional()
        .isFloat({ min: 0 }).withMessage('Minimum bid must be positive')
        .custom((value, { req }) => {
          if (req.body.isBiddingEnabled && !value) {
            throw new Error('Minimum bid price is required when bidding is enabled');
          }
          return true;
        }),
      
      body('biddingEndDate')
        .optional()
        .isISO8601().withMessage('Invalid date format')
        .custom((value, { req }) => {
          if (req.body.isBiddingEnabled && !value) {
            throw new Error('Bidding end date is required when bidding is enabled');
          }
          return true;
        }),
      
      body('isGroupSale')
        .optional()
        .isBoolean().withMessage('Group sale must be boolean'),
      
      body('groupSaleThreshold')
        .optional()
        .isInt({ min: 2 }).withMessage('Group sale threshold must be at least 2')
        .custom((value, { req }) => {
          if (req.body.isGroupSale && !value) {
            throw new Error('Group sale threshold is required when group sale is enabled');
          }
          return true;
        }),
      
      body('location.lat')
        .optional()
        .isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
      
      body('location.lng')
        .optional()
        .isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
      
      body('tags')
        .optional()
        .isArray().withMessage('Tags must be an array')
        .custom((value) => {
          if (value && value.length > 10) {
            throw new Error('Maximum 10 tags allowed');
          }
          return true;
        })
    ],

    update: [
      body('name')
        .optional()
        .trim()
        .notEmpty().withMessage('Name cannot be empty')
        .isLength({ min: 3, max: 100 }).withMessage('Name must be 3-100 characters'),
      
      body('description')
        .optional()
        .trim()
        .notEmpty().withMessage('Description cannot be empty')
        .isLength({ min: 10, max: 2000 }).withMessage('Description must be 10-2000 characters'),
      
      body('pricePerKg')
        .optional()
        .isFloat({ min: 0 }).withMessage('Price must be positive'),
      
      body('totalQuantity')
        .optional()
        .isInt({ min: 0 }).withMessage('Quantity cannot be negative'),
      
      body('availableQuantity')
        .optional()
        .isInt({ min: 0 }).withMessage('Available quantity cannot be negative')
        .custom((value, { req }) => {
          if (value > req.body.totalQuantity) {
            throw new Error('Available quantity cannot exceed total quantity');
          }
          return true;
        }),
      
      body('status')
        .optional()
        .isIn(Object.values(constants.PRODUCT_STATUS)).withMessage('Invalid status'),
      
      body('qualityStatus')
        .optional()
        .isIn(Object.values(constants.QUALITY_STATUS)).withMessage('Invalid quality status'),
      
      body('imagesToRemove')
        .optional()
        .isArray().withMessage('Images to remove must be an array')
    ]
  },

  // Order validation
  order: {
    create: [
      body('items')
        .isArray({ min: 1 }).withMessage('At least one item is required'),
      
      body('items.*.productId')
        .notEmpty().withMessage('Product ID is required')
        .isMongoId().withMessage('Invalid product ID'),
      
      body('items.*.quantity')
        .notEmpty().withMessage('Quantity is required')
        .isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
      
      body('shippingAddress.street')
        .trim()
        .notEmpty().withMessage('Street address is required'),
      
      body('shippingAddress.city')
        .trim()
        .notEmpty().withMessage('City is required'),
      
      body('shippingAddress.state')
        .trim()
        .notEmpty().withMessage('State is required'),
      
      body('shippingAddress.zipCode')
        .trim()
        .notEmpty().withMessage('ZIP code is required'),
      
      body('shippingAddress.phone')
        .trim()
        .notEmpty().withMessage('Phone is required')
        .matches(/^[0-9]{10}$/).withMessage('Invalid phone number'),
      
      body('paymentMethod')
        .trim()
        .notEmpty().withMessage('Payment method is required')
        .isIn(Object.values(constants.PAYMENT_METHODS)).withMessage('Invalid payment method'),
      
      body('deliveryInstructions')
        .optional()
        .trim()
        .isLength({ max: 500 }).withMessage('Delivery instructions too long')
    ],

    updateStatus: [
      body('status')
        .notEmpty().withMessage('Status is required')
        .isIn(Object.values(constants.ORDER_STATUS)).withMessage('Invalid status'),
      
      body('trackingNumber')
        .optional()
        .trim()
        .isLength({ min: 5, max: 50 }).withMessage('Tracking number must be 5-50 characters'),
      
      body('estimatedDelivery')
        .optional()
        .isISO8601().withMessage('Invalid date format'),
      
      body('notes')
        .optional()
        .trim()
        .isLength({ max: 1000 }).withMessage('Notes too long')
    ],

    cancel: [
      body('reason')
        .trim()
        .notEmpty().withMessage('Cancellation reason is required')
        .isLength({ min: 10, max: 500 }).withMessage('Reason must be 10-500 characters')
    ]
  },

  // Payment validation
  payment: {
    initiate: [
      body('orderId')
        .notEmpty().withMessage('Order ID is required')
        .isMongoId().withMessage('Invalid order ID'),
      
      body('paymentMethod')
        .notEmpty().withMessage('Payment method is required')
        .isIn(Object.values(constants.PAYMENT_METHODS)).withMessage('Invalid payment method'),
      
      body('amount')
        .optional()
        .isFloat({ min: 0 }).withMessage('Amount must be positive')
    ],

    verify: [
      body('paymentId')
        .notEmpty().withMessage('Payment ID is required')
        .isMongoId().withMessage('Invalid payment ID'),
      
      body('gateway')
        .notEmpty().withMessage('Gateway is required')
        .isIn(['esewa', 'khalti']).withMessage('Invalid gateway'),
      
      body('data')
        .notEmpty().withMessage('Verification data is required')
        .isObject().withMessage('Data must be an object')
    ],

    refund: [
      body('reason')
        .trim()
        .notEmpty().withMessage('Refund reason is required')
        .isLength({ min: 10, max: 500 }).withMessage('Reason must be 10-500 characters'),
      
      body('amount')
        .optional()
        .isFloat({ min: 0 }).withMessage('Refund amount must be positive')
        .custom((value, { req }) => {
          if (value && value > req.payment.amount) {
            throw new Error('Refund amount cannot exceed payment amount');
          }
          return true;
        })
    ]
  },

  // Review validation
  review: {
    create: [
      body('productId')
        .notEmpty().withMessage('Product ID is required')
        .isMongoId().withMessage('Invalid product ID'),
      
      body('rating')
        .notEmpty().withMessage('Rating is required')
        .isInt({ min: 1, max: 5 }).withMessage('Rating must be 1-5'),
      
      body('comment')
        .trim()
        .notEmpty().withMessage('Comment is required')
        .isLength({ min: 10, max: 1000 }).withMessage('Comment must be 10-1000 characters'),
      
      body('images')
        .optional()
        .isArray().withMessage('Images must be an array')
        .custom((value) => {
          if (value && value.length > 5) {
            throw new Error('Maximum 5 images allowed');
          }
          return true;
        })
    ],

    update: [
      body('rating')
        .optional()
        .isInt({ min: 1, max: 5 }).withMessage('Rating must be 1-5'),
      
      body('comment')
        .optional()
        .trim()
        .notEmpty().withMessage('Comment cannot be empty')
        .isLength({ min: 10, max: 1000 }).withMessage('Comment must be 10-1000 characters'),
      
      body('images')
        .optional()
        .isArray().withMessage('Images must be an array')
        .custom((value) => {
          if (value && value.length > 5) {
            throw new Error('Maximum 5 images allowed');
          }
          return true;
        })
    ]
  },

  // Bid validation
  bid: {
    place: [
      body('productId')
        .notEmpty().withMessage('Product ID is required')
        .isMongoId().withMessage('Invalid product ID'),
      
      body('amount')
        .notEmpty().withMessage('Bid amount is required')
        .isFloat({ min: 0 }).withMessage('Amount must be positive'),
      
      body('quantity')
        .notEmpty().withMessage('Quantity is required')
        .isInt({ min: 1 }).withMessage('Quantity must be at least 1')
    ],

    respond: [
      body('action')
        .notEmpty().withMessage('Action is required')
        .isIn(['accept', 'reject']).withMessage('Action must be accept or reject')
    ]
  },

  // Group sale validation
  groupSale: {
    create: [
      body('productId')
        .notEmpty().withMessage('Product ID is required')
        .isMongoId().withMessage('Invalid product ID'),
      
      body('targetQuantity')
        .notEmpty().withMessage('Target quantity is required')
        .isInt({ min: 2 }).withMessage('Target quantity must be at least 2'),
      
      body('pricePerKg')
        .notEmpty().withMessage('Price is required')
        .isFloat({ min: 0 }).withMessage('Price must be positive'),
      
      body('endDate')
        .notEmpty().withMessage('End date is required')
        .isISO8601().withMessage('Invalid date format')
        .custom((value) => {
          if (new Date(value) <= new Date()) {
            throw new Error('End date must be in the future');
          }
          return true;
        })
    ],

    join: [
      body('groupSaleId')
        .notEmpty().withMessage('Group sale ID is required')
        .isMongoId().withMessage('Invalid group sale ID'),
      
      body('quantity')
        .notEmpty().withMessage('Quantity is required')
        .isInt({ min: 1 }).withMessage('Quantity must be at least 1')
    ]
  },

  // Connection validation
  connection: {
    create: [
      body('farmerId')
        .notEmpty().withMessage('Farmer ID is required')
        .isMongoId().withMessage('Invalid farmer ID'),
      
      body('notes')
        .optional()
        .trim()
        .isLength({ max: 500 }).withMessage('Notes too long')
    ],

    respond: [
      body('action')
        .notEmpty().withMessage('Action is required')
        .isIn(['accept', 'reject']).withMessage('Action must be accept or reject')
    ],

    sendMessage: [
      body('message')
        .trim()
        .notEmpty().withMessage('Message is required')
        .isLength({ min: 1, max: 1000 }).withMessage('Message must be 1-1000 characters')
    ]
  },

  // Event validation
  event: {
    create: [
      body('name')
        .trim()
        .notEmpty().withMessage('Event name is required')
        .isLength({ min: 5, max: 100 }).withMessage('Name must be 5-100 characters'),
      
      body('description')
        .trim()
        .notEmpty().withMessage('Description is required')
        .isLength({ min: 20, max: 5000 }).withMessage('Description must be 20-5000 characters'),
      
      body('type')
        .notEmpty().withMessage('Event type is required')
        .isIn(Object.values(constants.EVENT_TYPES)).withMessage('Invalid event type'),
      
      body('startDate')
        .notEmpty().withMessage('Start date is required')
        .isISO8601().withMessage('Invalid date format')
        .custom((value) => {
          if (new Date(value) <= new Date()) {
            throw new Error('Start date must be in the future');
          }
          return true;
        }),
      
      body('endDate')
        .notEmpty().withMessage('End date is required')
        .isISO8601().withMessage('Invalid date format')
        .custom((value, { req }) => {
          const startDate = new Date(req.body.startDate);
          const endDate = new Date(value);
          
          if (endDate <= startDate) {
            throw new Error('End date must be after start date');
          }
          return true;
        }),
      
      body('location.lat')
        .notEmpty().withMessage('Latitude is required')
        .isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
      
      body('location.lng')
        .notEmpty().withMessage('Longitude is required')
        .isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
      
      body('location.address')
        .trim()
        .notEmpty().withMessage('Address is required'),
      
      body('maxParticipants')
        .optional()
        .isInt({ min: 1 }).withMessage('Max participants must be at least 1'),
      
      body('entryFee')
        .optional()
        .isFloat({ min: 0 }).withMessage('Entry fee must be positive'),
      
      body('rules')
        .optional()
        .isArray().withMessage('Rules must be an array'),
      
      body('facilities')
        .optional()
        .isArray().withMessage('Facilities must be an array'),
      
      body('tags')
        .optional()
        .isArray().withMessage('Tags must be an array')
    ],

    join: [
      body('eventId')
        .notEmpty().withMessage('Event ID is required')
        .isMongoId().withMessage('Invalid event ID'),
      
      body('role')
        .optional()
        .isIn(['farmer', 'buyer', 'vendor', 'visitor']).withMessage('Invalid role'),
      
      body('products')
        .optional()
        .isArray().withMessage('Products must be an array')
        .custom((value) => {
          if (value && value.length > 10) {
            throw new Error('Maximum 10 products allowed');
          }
          return true;
        })
    ]
  },

  // Quality check validation
  quality: {
    submit: [
      body('productId')
        .notEmpty().withMessage('Product ID is required')
        .isMongoId().withMessage('Invalid product ID'),
      
      body('metrics.freshness')
        .notEmpty().withMessage('Freshness rating is required')
        .isInt({ min: 1, max: 10 }).withMessage('Freshness must be 1-10'),
      
      body('metrics.size')
        .optional()
        .isInt({ min: 1, max: 10 }).withMessage('Size must be 1-10'),
      
      body('metrics.color')
        .optional()
        .isInt({ min: 1, max: 10 }).withMessage('Color must be 1-10'),
      
      body('metrics.packaging')
        .optional()
        .isInt({ min: 1, max: 10 }).withMessage('Packaging must be 1-10')
    ],

    update: [
      body('status')
        .optional()
        .isIn(Object.values(constants.QUALITY_STATUS)).withMessage('Invalid status'),
      
      body('feedback')
        .optional()
        .trim()
        .isLength({ max: 1000 }).withMessage('Feedback too long'),
      
      body('suggestions')
        .optional()
        .isArray().withMessage('Suggestions must be an array'),
      
      body('inspectorNotes')
        .optional()
        .trim()
        .isLength({ max: 500 }).withMessage('Notes too long')
    ]
  },

  // Query parameter validation
  query: {
    pagination: [
      query('page')
        .optional()
        .isInt({ min: 1 }).withMessage('Page must be positive integer')
        .toInt(),
      
      query('limit')
        .optional()
        .isInt({ min: 1, max: constants.PAGINATION.MAX_LIMIT })
        .withMessage(`Limit must be 1-${constants.PAGINATION.MAX_LIMIT}`)
        .toInt(),
      
      query('sort')
        .optional()
        .isString().withMessage('Sort must be string')
        .matches(/^-?[a-zA-Z_]+$/).withMessage('Invalid sort format')
    ],

    dateRange: [
      query('startDate')
        .optional()
        .isISO8601().withMessage('Invalid start date format'),
      
      query('endDate')
        .optional()
        .isISO8601().withMessage('Invalid end date format')
        .custom((value, { req }) => {
          if (req.query.startDate && value) {
            const start = new Date(req.query.startDate);
            const end = new Date(value);
            
            if (end < start) {
              throw new Error('End date must be after start date');
            }
          }
          return true;
        })
    ],

    geolocation: [
      query('lat')
        .optional()
        .isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
      
      query('lng')
        .optional()
        .isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
      
      query('radius')
        .optional()
        .isFloat({ min: 0, max: constants.MAX_RADIUS_KM })
        .withMessage(`Radius must be 0-${constants.MAX_RADIUS_KM} km`)
    ]
  },

  // Param validation
  param: {
    mongoId: (paramName = 'id') => [
      param(paramName)
        .notEmpty().withMessage(`${paramName} is required`)
        .isMongoId().withMessage(`Invalid ${paramName}`)
    ],

    numericId: (paramName = 'id') => [
      param(paramName)
        .notEmpty().withMessage(`${paramName} is required`)
        .isInt({ min: 1 }).withMessage(`${paramName} must be positive integer`)
        .toInt()
    ]
  }
};

/**
 * Custom validation middleware creator
 */
const createValidator = (validationRules) => {
  return validationRules;
};

/**
 * Validate file upload
 */
const validateFile = (fieldName = 'file', options = {}) => {
  const {
    required = true,
    maxSize = 5 * 1024 * 1024, // 5MB
    allowedMimeTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp']
  } = options;

  return (req, res, next) => {
    const file = req.file || (req.files && req.files[fieldName]);
    
    if (required && !file) {
      return res.status(400).json({
        success: false,
        message: `${fieldName} is required`
      });
    }

    if (file) {
      // Handle single file
      const files = Array.isArray(file) ? file : [file];
      
      for (const f of files) {
        // Check MIME type
        if (!allowedMimeTypes.includes(f.mimetype)) {
          return res.status(400).json({
            success: false,
            message: `Invalid file type for ${fieldName}. Allowed: ${allowedMimeTypes.join(', ')}`
          });
        }

        // Check file size
        if (f.size > maxSize) {
          return res.status(400).json({
            success: false,
            message: `File too large for ${fieldName}. Maximum size: ${maxSize / (1024 * 1024)}MB`
          });
        }
      }
    }

    next();
  };
};

/**
 * Validate array of MongoDB ObjectIds
 */
const validateObjectIdArray = (fieldName = 'ids') => {
  return (req, res, next) => {
    const ids = req.body[fieldName];
    
    if (!Array.isArray(ids)) {
      return res.status(400).json({
        success: false,
        message: `${fieldName} must be an array`
      });
    }

    const invalidIds = ids.filter(id => !/^[0-9a-fA-F]{24}$/.test(id));
    
    if (invalidIds.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Invalid IDs in ${fieldName}: ${invalidIds.join(', ')}`
      });
    }

    next();
  };
};

/**
 * Validate enum value
 */
const validateEnum = (fieldName, allowedValues) => {
  return (req, res, next) => {
    const value = req.body[fieldName];
    
    if (value && !allowedValues.includes(value)) {
      return res.status(400).json({
        success: false,
        message: `Invalid ${fieldName}. Allowed values: ${allowedValues.join(', ')}`
      });
    }

    next();
  };
};

/**
 * Validate numeric range
 */
const validateRange = (fieldName, min, max) => {
  return (req, res, next) => {
    const value = req.body[fieldName];
    
    if (value !== undefined) {
      const num = parseFloat(value);
      
      if (isNaN(num)) {
        return res.status(400).json({
          success: false,
          message: `${fieldName} must be a number`
        });
      }

      if (num < min || num > max) {
        return res.status(400).json({
          success: false,
          message: `${fieldName} must be between ${min} and ${max}`
        });
      }
    }

    next();
  };
};

module.exports = {
  ...validators,
  createValidator,
  validateFile,
  validateObjectIdArray,
  validateEnum,
  validateRange
};
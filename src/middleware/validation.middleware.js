// src/middleware/validation.middleware.js
const { validationResult } = require('express-validator');
const constants = require('../utils/constants');

/**
 * Middleware to validate request using express-validator
 * @returns {Function} Express middleware function
 */
const validate = (validations) => {
  return async (req, res, next) => {
    // Run all validations
    await Promise.all(validations.map(validation => validation.run(req)));

    const errors = validationResult(req);
    
    if (errors.isEmpty()) {
      return next();
    }

    // Format errors
    const formattedErrors = errors.array().map(error => ({
      field: error.path,
      message: error.msg,
      value: error.value
    }));

    // Group errors by field
    const groupedErrors = formattedErrors.reduce((acc, error) => {
      if (!acc[error.field]) {
        acc[error.field] = [];
      }
      acc[error.field].push(error.message);
      return acc;
    }, {});

    res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: groupedErrors
    });
  };
};

/**
 * Middleware to validate file uploads
 * @param {Object} options - Validation options
 * @param {Array} options.allowedTypes - Allowed MIME types
 * @param {Number} options.maxSize - Maximum file size in bytes
 * @param {Number} options.maxFiles - Maximum number of files
 * @returns {Function} Express middleware function
 */
const validateFileUpload = (options = {}) => {
  const {
    allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'],
    maxSize = 5 * 1024 * 1024, // 5MB default
    maxFiles = 5
  } = options;

  return (req, res, next) => {
    const errors = [];

    // Check if files exist
    if (!req.files && !req.file) {
      return next();
    }

    const files = req.files || [req.file];
    
    // Check number of files
    if (files.length > maxFiles) {
      errors.push({
        field: 'files',
        message: `Maximum ${maxFiles} files allowed`
      });
    }

    // Validate each file
    files.forEach((file, index) => {
      // Check file type
      if (!allowedTypes.includes(file.mimetype)) {
        errors.push({
          field: `files[${index}]`,
          message: `Invalid file type. Allowed: ${allowedTypes.join(', ')}`
        });
      }

      // Check file size
      if (file.size > maxSize) {
        errors.push({
          field: `files[${index}]`,
          message: `File size exceeds ${maxSize / (1024 * 1024)}MB limit`
        });
      }

      // Check file extension
      const allowedExtensions = allowedTypes.map(type => 
        type.split('/')[1]
      );
      const fileExtension = file.originalname.split('.').pop().toLowerCase();
      
      if (!allowedExtensions.includes(fileExtension)) {
        errors.push({
          field: `files[${index}]`,
          message: `Invalid file extension. Allowed: ${allowedExtensions.join(', ')}`
        });
      }
    });

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'File validation failed',
        errors
      });
    }

    next();
  };
};

/**
 * Middleware to validate pagination parameters
 */
const validatePagination = (req, res, next) => {
  const { page = 1, limit = 20, sort } = req.query;
  
  const errors = [];

  // Validate page
  const pageNum = parseInt(page);
  if (isNaN(pageNum) || pageNum < 1) {
    errors.push({
      field: 'page',
      message: 'Page must be a positive integer'
    });
  }

  // Validate limit
  const limitNum = parseInt(limit);
  if (isNaN(limitNum) || limitNum < 1 || limitNum > constants.PAGINATION.MAX_LIMIT) {
    errors.push({
      field: 'limit',
      message: `Limit must be between 1 and ${constants.PAGINATION.MAX_LIMIT}`
    });
  }

  // Validate sort (optional)
  if (sort) {
    const validSortFields = ['createdAt', 'updatedAt', 'price', 'rating', 'distance'];
    const sortField = sort.startsWith('-') ? sort.substring(1) : sort;
    
    if (!validSortFields.includes(sortField)) {
      errors.push({
        field: 'sort',
        message: `Invalid sort field. Allowed: ${validSortFields.join(', ')}`
      });
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Pagination validation failed',
      errors
    });
  }

  // Set validated values
  req.query.page = pageNum;
  req.query.limit = limitNum;
  
  next();
};

/**
 * Middleware to validate date range parameters
 */
const validateDateRange = (req, res, next) => {
  const { startDate, endDate } = req.query;
  
  const errors = [];

  if (startDate) {
    const start = new Date(startDate);
    if (isNaN(start.getTime())) {
      errors.push({
        field: 'startDate',
        message: 'Invalid start date format. Use ISO 8601 format'
      });
    }
  }

  if (endDate) {
    const end = new Date(endDate);
    if (isNaN(end.getTime())) {
      errors.push({
        field: 'endDate',
        message: 'Invalid end date format. Use ISO 8601 format'
      });
    }
  }

  // Check if startDate is before endDate
  if (startDate && endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    if (start > end) {
      errors.push({
        field: 'dateRange',
        message: 'startDate must be before or equal to endDate'
      });
    }

    // Check date range limit (e.g., maximum 1 year)
    const maxRange = 365 * 24 * 60 * 60 * 1000; // 1 year in milliseconds
    if (end - start > maxRange) {
      errors.push({
        field: 'dateRange',
        message: 'Date range cannot exceed 1 year'
      });
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Date range validation failed',
      errors
    });
  }

  next();
};

/**
 * Middleware to validate geolocation parameters
 */
const validateGeolocation = (req, res, next) => {
  const { lat, lng, radius } = req.query;
  
  const errors = [];

  if (lat || lng) {
    // Both lat and lng must be provided
    if (!lat || !lng) {
      errors.push({
        field: 'coordinates',
        message: 'Both latitude and longitude must be provided'
      });
    } else {
      // Validate latitude
      const latNum = parseFloat(lat);
      if (isNaN(latNum) || latNum < -90 || latNum > 90) {
        errors.push({
          field: 'lat',
          message: 'Latitude must be between -90 and 90'
        });
      }

      // Validate longitude
      const lngNum = parseFloat(lng);
      if (isNaN(lngNum) || lngNum < -180 || lngNum > 180) {
        errors.push({
          field: 'lng',
          message: 'Longitude must be between -180 and 180'
        });
      }
    }

    // Validate radius
    if (radius) {
      const radiusNum = parseFloat(radius);
      if (isNaN(radiusNum) || radiusNum < 0 || radiusNum > constants.MAX_RADIUS_KM) {
        errors.push({
          field: 'radius',
          message: `Radius must be between 0 and ${constants.MAX_RADIUS_KM} kilometers`
        });
      }
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Geolocation validation failed',
      errors
    });
  }

  next();
};

/**
 * Middleware to validate MongoDB ObjectId
 */
const validateObjectId = (paramName = 'id') => {
  return (req, res, next) => {
    const id = req.params[paramName];
    
    if (!id || !/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: `Invalid ${paramName} format. Must be a valid MongoDB ObjectId`
      });
    }
    
    next();
  };
};

/**
 * Middleware to validate array of ObjectIds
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
        message: `Invalid IDs found: ${invalidIds.join(', ')}`
      });
    }

    next();
  };
};

/**
 * Middleware to validate password strength
 */
const validatePassword = (fieldName = 'password') => {
  return (req, res, next) => {
    const password = req.body[fieldName];
    
    if (!password) {
      return next();
    }

    const errors = [];

    // Minimum length
    if (password.length < 8) {
      errors.push('Password must be at least 8 characters long');
    }

    // Check for at least one uppercase letter
    if (!/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }

    // Check for at least one lowercase letter
    if (!/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }

    // Check for at least one number
    if (!/\d/.test(password)) {
      errors.push('Password must contain at least one number');
    }

    // Check for at least one special character
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errors.push('Password must contain at least one special character');
    }

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Password validation failed',
        errors: {
          [fieldName]: errors
        }
      });
    }

    next();
  };
};

/**
 * Sanitize input data to prevent XSS attacks
 */
const sanitizeInput = (req, res, next) => {
  const sanitize = (obj) => {
    if (typeof obj !== 'object' || obj === null) {
      return obj;
    }

    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        if (typeof obj[key] === 'string') {
          // Basic XSS prevention
          obj[key] = obj[key]
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#x27;')
            .replace(/\//g, '&#x2F;');
        } else if (typeof obj[key] === 'object') {
          obj[key] = sanitize(obj[key]);
        }
      }
    }
    
    return obj;
  };

  // Sanitize body, query, and params
  if (req.body) req.body = sanitize(req.body);
  if (req.query) req.query = sanitize(req.query);
  if (req.params) req.params = sanitize(req.params);

  next();
};

module.exports = {
  validate,
  validateFileUpload,
  validatePagination,
  validateDateRange,
  validateGeolocation,
  validateObjectId,
  validateObjectIdArray,
  validatePassword,
  sanitizeInput
};
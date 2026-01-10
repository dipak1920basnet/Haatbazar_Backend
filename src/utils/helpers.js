// src/utils/helpers.js
const crypto = require('crypto');
const moment = require('moment');
const path = require('path');
const fs = require('fs').promises;
const constants = require('./constants');

/**
 * Generate a random string
 * @param {Number} length - Length of the string
 * @returns {String} Random string
 */
const generateRandomString = (length = 32) => {
  return crypto.randomBytes(length).toString('hex');
};

/**
 * Generate a unique ID
 * @param {String} prefix - Prefix for the ID
 * @returns {String} Unique ID
 */
const generateUniqueId = (prefix = '') => {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substr(2, 9);
  return `${prefix}${timestamp}${random}`.toUpperCase();
};

/**
 * Hash a string
 * @param {String} data - Data to hash
 * @param {String} algorithm - Hash algorithm
 * @returns {String} Hashed string
 */
const hashString = (data, algorithm = 'sha256') => {
  return crypto.createHash(algorithm).update(data).digest('hex');
};

/**
 * Generate a verification token
 * @returns {String} Verification token
 */
const generateVerificationToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

/**
 * Format currency
 * @param {Number} amount - Amount to format
 * @param {String} currency - Currency code
 * @param {String} locale - Locale
 * @returns {String} Formatted currency
 */
const formatCurrency = (amount, currency = 'NPR', locale = 'en-NP') => {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount);
};

/**
 * Format date
 * @param {Date|String} date - Date to format
 * @param {String} format - Format string
 * @returns {String} Formatted date
 */
const formatDate = (date, format = 'YYYY-MM-DD HH:mm:ss') => {
  return moment(date).format(format);
};

/**
 * Format relative time
 * @param {Date|String} date - Date to format
 * @returns {String} Relative time string
 */
const formatRelativeTime = (date) => {
  return moment(date).fromNow();
};

/**
 * Truncate text
 * @param {String} text - Text to truncate
 * @param {Number} maxLength - Maximum length
 * @param {String} suffix - Suffix to add
 * @returns {String} Truncated text
 */
const truncateText = (text, maxLength = 100, suffix = '...') => {
  if (!text || text.length <= maxLength) return text;
  return text.substr(0, maxLength - suffix.length) + suffix;
};

/**
 * Slugify a string
 * @param {String} text - Text to slugify
 * @returns {String} Slugified text
 */
const slugify = (text) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')           // Replace spaces with -
    .replace(/[^\w\-]+/g, '')       // Remove all non-word chars
    .replace(/\-\-+/g, '-')         // Replace multiple - with single -
    .replace(/^-+/, '')             // Trim - from start of text
    .replace(/-+$/, '');            // Trim - from end of text
};

/**
 * Calculate percentage
 * @param {Number} value - Current value
 * @param {Number} total - Total value
 * @param {Number} decimals - Decimal places
 * @returns {Number} Percentage
 */
const calculatePercentage = (value, total, decimals = 2) => {
  if (total === 0) return 0;
  return parseFloat(((value / total) * 100).toFixed(decimals));
};

/**
 * Generate pagination metadata
 * @param {Number} total - Total items
 * @param {Number} page - Current page
 * @param {Number} limit - Items per page
 * @returns {Object} Pagination metadata
 */
const generatePagination = (total, page, limit) => {
  const totalPages = Math.ceil(total / limit);
  
  return {
    total,
    page: parseInt(page),
    limit: parseInt(limit),
    totalPages,
    hasPreviousPage: page > 1,
    hasNextPage: page < totalPages,
    previousPage: page > 1 ? page - 1 : null,
    nextPage: page < totalPages ? page + 1 : null
  };
};

/**
 * Validate email
 * @param {String} email - Email to validate
 * @returns {Boolean} True if valid
 */
const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Validate phone number (Nepali format)
 * @param {String} phone - Phone number to validate
 * @returns {Boolean} True if valid
 */
const isValidPhone = (phone) => {
  const phoneRegex = /^[0-9]{10}$/;
  return phoneRegex.test(phone);
};

/**
 * Validate Nepali date
 * @param {String} date - Date in YYYY-MM-DD format
 * @returns {Boolean} True if valid
 */
const isValidDate = (date) => {
  return moment(date, 'YYYY-MM-DD', true).isValid();
};

/**
 * Sanitize HTML
 * @param {String} html - HTML to sanitize
 * @returns {String} Sanitized HTML
 */
const sanitizeHTML = (html) => {
  return html
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
};

/**
 * Generate file upload path
 * @param {String} fileName - Original file name
 * @param {String} folder - Folder name
 * @returns {Object} Upload path info
 */
const generateUploadPath = (fileName, folder = 'uploads') => {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(7);
  const extension = path.extname(fileName);
  const name = path.basename(fileName, extension);
  
  const safeName = slugify(name);
  const newFileName = `${safeName}-${timestamp}-${random}${extension}`;
  const uploadPath = path.join(folder, newFileName);
  
  return {
    originalName: fileName,
    fileName: newFileName,
    uploadPath,
    extension: extension.toLowerCase(),
    mimeType: getMimeType(extension)
  };
};

/**
 * Get MIME type from extension
 * @param {String} extension - File extension
 * @returns {String} MIME type
 */
const getMimeType = (extension) => {
  const mimeTypes = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.csv': 'text/csv'
  };
  
  return mimeTypes[extension.toLowerCase()] || 'application/octet-stream';
};

/**
 * Calculate age from birth date
 * @param {Date|String} birthDate - Birth date
 * @returns {Number} Age in years
 */
const calculateAge = (birthDate) => {
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  
  return age;
};

/**
 * Generate random color
 * @returns {String} Hex color code
 */
const generateRandomColor = () => {
  return '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');
};

/**
 * Debounce function
 * @param {Function} func - Function to debounce
 * @param {Number} wait - Wait time in milliseconds
 * @returns {Function} Debounced function
 */
const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

/**
 * Throttle function
 * @param {Function} func - Function to throttle
 * @param {Number} limit - Limit time in milliseconds
 * @returns {Function} Throttled function
 */
const throttle = (func, limit) => {
  let inThrottle;
  return function(...args) {
    if (!inThrottle) {
      func.apply(this, args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
};

/**
 * Deep clone object
 * @param {Object} obj - Object to clone
 * @returns {Object} Cloned object
 */
const deepClone = (obj) => {
  return JSON.parse(JSON.stringify(obj));
};

/**
 * Merge objects deeply
 * @param {Object} target - Target object
 * @param {Object} source - Source object
 * @returns {Object} Merged object
 */
const deepMerge = (target, source) => {
  const output = Object.assign({}, target);
  
  if (isObject(target) && isObject(source)) {
    Object.keys(source).forEach(key => {
      if (isObject(source[key])) {
        if (!(key in target)) {
          Object.assign(output, { [key]: source[key] });
        } else {
          output[key] = deepMerge(target[key], source[key]);
        }
      } else {
        Object.assign(output, { [key]: source[key] });
      }
    });
  }
  
  return output;
};

/**
 * Check if value is an object
 * @param {*} item - Value to check
 * @returns {Boolean} True if object
 */
const isObject = (item) => {
  return (item && typeof item === 'object' && !Array.isArray(item));
};

/**
 * Remove null/undefined values from object
 * @param {Object} obj - Object to clean
 * @returns {Object} Cleaned object
 */
const removeEmptyValues = (obj) => {
  return Object.fromEntries(
    Object.entries(obj).filter(([_, v]) => v != null)
  );
};

/**
 * Flatten object
 * @param {Object} obj - Object to flatten
 * @param {String} prefix - Key prefix
 * @returns {Object} Flattened object
 */
const flattenObject = (obj, prefix = '') => {
  return Object.keys(obj).reduce((acc, k) => {
    const pre = prefix.length ? prefix + '.' : '';
    if (typeof obj[k] === 'object' && obj[k] !== null && !Array.isArray(obj[k])) {
      Object.assign(acc, flattenObject(obj[k], pre + k));
    } else {
      acc[pre + k] = obj[k];
    }
    return acc;
  }, {});
};

/**
 * Parse query string to object
 * @param {String} queryString - Query string
 * @returns {Object} Parsed query object
 */
const parseQueryString = (queryString) => {
  return Object.fromEntries(new URLSearchParams(queryString));
};

/**
 * Convert object to query string
 * @param {Object} obj - Object to convert
 * @returns {String} Query string
 */
const toQueryString = (obj) => {
  return new URLSearchParams(removeEmptyValues(obj)).toString();
};

/**
 * Delay execution
 * @param {Number} ms - Milliseconds to delay
 * @returns {Promise} Promise that resolves after delay
 */
const delay = (ms) => {
  return new Promise(resolve => setTimeout(resolve, ms));
};

/**
 * Retry function with exponential backoff
 * @param {Function} fn - Function to retry
 * @param {Number} maxRetries - Maximum retries
 * @param {Number} delayMs - Initial delay in milliseconds
 * @returns {Promise} Result of function
 */
const retryWithBackoff = async (fn, maxRetries = 3, delayMs = 1000) => {
  let lastError;
  
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      
      if (i === maxRetries - 1) {
        throw lastError;
      }
      
      await delay(delayMs * Math.pow(2, i));
    }
  }
  
  throw lastError;
};

/**
 * Create directory if it doesn't exist
 * @param {String} dirPath - Directory path
 * @returns {Promise} Promise that resolves when directory is created
 */
const ensureDirectoryExists = async (dirPath) => {
  try {
    await fs.access(dirPath);
  } catch (error) {
    await fs.mkdir(dirPath, { recursive: true });
  }
};

/**
 * Convert file size to human readable format
 * @param {Number} bytes - File size in bytes
 * @returns {String} Human readable size
 */
const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

/**
 * Get ordinal suffix for number
 * @param {Number} num - Number
 * @returns {String} Number with ordinal suffix
 */
const getOrdinalSuffix = (num) => {
  const j = num % 10;
  const k = num % 100;
  
  if (j === 1 && k !== 11) {
    return num + 'st';
  }
  if (j === 2 && k !== 12) {
    return num + 'nd';
  }
  if (j === 3 && k !== 13) {
    return num + 'rd';
  }
  return num + 'th';
};

/**
 * Generate progress percentage
 * @param {Number} current - Current value
 * @param {Number} total - Total value
 * @returns {Object} Progress information
 */
const getProgress = (current, total) => {
  const percentage = calculatePercentage(current, total);
  const remaining = total - current;
  
  return {
    current,
    total,
    percentage,
    remaining,
    isComplete: current >= total
  };
};

/**
 * Validate Nepali language text
 * @param {String} text - Text to validate
 * @returns {Boolean} True if contains Nepali characters
 */
const hasNepaliText = (text) => {
  const nepaliRegex = /[\u0900-\u097F]/;
  return nepaliRegex.test(text);
};

/**
 * Translate text based on language preference
 * @param {Object} translations - Translation object
 * @param {String} key - Translation key
 * @param {String} language - Language code
 * @returns {String} Translated text
 */
const translate = (translations, key, language = 'en') => {
  if (!translations || !translations[key]) {
    return key; // Return key as fallback
  }
  
  const translation = translations[key];
  
  if (typeof translation === 'string') {
    return translation;
  }
  
  return translation[language] || translation['en'] || key;
};

/**
 * Create translation object
 * @param {Object} en - English translations
 * @param {Object} ne - Nepali translations
 * @returns {Object} Combined translation object
 */
const createTranslations = (en, ne) => {
  const translations = {};
  
  Object.keys(en).forEach(key => {
    translations[key] = {
      en: en[key],
      ne: ne[key] || en[key] // Fallback to English if Nepali not provided
    };
  });
  
  return translations;
};

/**
 * Calculate distance between coordinates (Haversine formula)
 * @param {Number} lat1 - Latitude 1
 * @param {Number} lon1 - Longitude 1
 * @param {Number} lat2 - Latitude 2
 * @param {Number} lon2 - Longitude 2
 * @returns {Number} Distance in kilometers
 */
const haversineDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};

const toRad = (degrees) => {
  return degrees * (Math.PI/180);
};

/**
 * Generate QR code data URL
 * @param {String} data - Data to encode
 * @returns {Promise<String>} QR code data URL
 */
const generateQRCode = async (data) => {
  try {
    const QRCode = require('qrcode');
    return await QRCode.toDataURL(data);
  } catch (error) {
    console.error('QR code generation failed:', error);
    return null;
  }
};

/**
 * Create a cache key
 * @param {String} prefix - Cache prefix
 * @param {Object} params - Cache parameters
 * @returns {String} Cache key
 */
const createCacheKey = (prefix, params = {}) => {
  const sortedParams = Object.keys(params)
    .sort()
    .map(key => `${key}:${params[key]}`)
    .join('|');
  
  return `${prefix}:${hashString(sortedParams)}`;
};

/**
 * Calculate average rating
 * @param {Array} ratings - Array of ratings
 * @returns {Object} Rating statistics
 */
const calculateRatingStats = (ratings) => {
  if (!ratings || ratings.length === 0) {
    return {
      average: 0,
      total: 0,
      distribution: [0, 0, 0, 0, 0],
      percentage: [0, 0, 0, 0, 0]
    };
  }
  
  const total = ratings.length;
  const sum = ratings.reduce((acc, rating) => acc + rating, 0);
  const average = sum / total;
  
  const distribution = [1, 2, 3, 4, 5].map(rating => 
    ratings.filter(r => Math.round(r) === rating).length
  );
  
  const percentage = distribution.map(count => 
    calculatePercentage(count, total, 1)
  );
  
  return {
    average: parseFloat(average.toFixed(1)),
    total,
    distribution,
    percentage
  };
};

module.exports = {
  generateRandomString,
  generateUniqueId,
  hashString,
  generateVerificationToken,
  formatCurrency,
  formatDate,
  formatRelativeTime,
  truncateText,
  slugify,
  calculatePercentage,
  generatePagination,
  isValidEmail,
  isValidPhone,
  isValidDate,
  sanitizeHTML,
  generateUploadPath,
  getMimeType,
  calculateAge,
  generateRandomColor,
  debounce,
  throttle,
  deepClone,
  deepMerge,
  isObject,
  removeEmptyValues,
  flattenObject,
  parseQueryString,
  toQueryString,
  delay,
  retryWithBackoff,
  ensureDirectoryExists,
  formatFileSize,
  getOrdinalSuffix,
  getProgress,
  hasNepaliText,
  translate,
  createTranslations,
  haversineDistance,
  generateQRCode,
  createCacheKey,
  calculateRatingStats
};
// src/middleware/role.middleware.js
const User = require('../models/User');
const constants = require('../utils/constants');

/**
 * Middleware to check if user has required role
 * @param {Array} allowedRoles - Array of allowed roles
 * @returns {Function} Express middleware function
 */
const requireRole = (allowedRoles) => {
  return async (req, res, next) => {
    try {
      // Check if user exists in request (should be set by auth middleware)
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
      }

      // Get fresh user from database to ensure role is current
      const user = await User.findById(req.user.id).select('role isActive');
      
      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'User not found'
        });
      }

      // Check if user is active
      if (!user.isActive) {
        return res.status(403).json({
          success: false,
          message: 'Account is deactivated'
        });
      }

      // Check if user has required role
      if (!allowedRoles.includes(user.role)) {
        return res.status(403).json({
          success: false,
          message: `Access denied. Required role: ${allowedRoles.join(', ')}`
        });
      }

      // Attach user role to request for further use
      req.user.role = user.role;
      next();
    } catch (error) {
      console.error('Role middleware error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  };
};

/**
 * Middleware to check if user is the owner of a resource
 * @param {String} resourceModel - Name of the model
 * @param {String} idParam - Name of the ID parameter in route
 * @param {String} ownerField - Field name that stores owner reference
 * @returns {Function} Express middleware function
 */
const isOwner = (resourceModel, idParam = 'id', ownerField = 'user') => {
  return async (req, res, next) => {
    try {
      const Model = require(`../models/${resourceModel}`);
      const resourceId = req.params[idParam];
      
      const resource = await Model.findById(resourceId);
      
      if (!resource) {
        return res.status(404).json({
          success: false,
          message: 'Resource not found'
        });
      }

      // Check if user is owner
      const ownerId = resource[ownerField].toString ? 
        resource[ownerField].toString() : resource[ownerField];
      
      if (ownerId !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to perform this action'
        });
      }

      // Attach resource to request for further use
      req.resource = resource;
      next();
    } catch (error) {
      console.error('Owner middleware error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  };
};

/**
 * Middleware to check if user is either owner or admin
 * @param {String} resourceModel - Name of the model
 * @param {String} idParam - Name of the ID parameter in route
 * @param {String} ownerField - Field name that stores owner reference
 * @returns {Function} Express middleware function
 */
const isOwnerOrAdmin = (resourceModel, idParam = 'id', ownerField = 'user') => {
  return async (req, res, next) => {
    try {
      // Admin can access anything
      if (req.user.role === 'admin') {
        return next();
      }

      const Model = require(`../models/${resourceModel}`);
      const resourceId = req.params[idParam];
      
      const resource = await Model.findById(resourceId);
      
      if (!resource) {
        return res.status(404).json({
          success: false,
          message: 'Resource not found'
        });
      }

      // Check if user is owner
      const ownerId = resource[ownerField].toString ? 
        resource[ownerField].toString() : resource[ownerField];
      
      if (ownerId !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to perform this action'
        });
      }

      // Attach resource to request for further use
      req.resource = resource;
      next();
    } catch (error) {
      console.error('Owner or admin middleware error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  };
};

/**
 * Middleware to check if user can access farmer-specific resources
 */
const isFarmerOrAdmin = async (req, res, next) => {
  try {
    const { id } = req.params;
    
    // If user is admin, allow access
    if (req.user.role === 'admin') {
      return next();
    }

    // If user is farmer, check if it's their own data
    if (req.user.role === 'farmer') {
      if (id !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: 'You can only access your own farmer data'
        });
      }
      return next();
    }

    // Buyers cannot access farmer data
    return res.status(403).json({
      success: false,
      message: 'Access denied. Farmer or admin role required'
    });
  } catch (error) {
    console.error('Farmer or admin middleware error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

/**
 * Middleware to check if user can perform admin actions
 */
const isAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Admin role required'
    });
  }
  next();
};

/**
 * Middleware to check if user can perform inspector actions
 */
const isInspectorOrAdmin = (req, res, next) => {
  const allowedRoles = ['admin', 'inspector'];
  
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Inspector or admin role required'
    });
  }
  next();
};

/**
 * Dynamic role-based access control
 * @param {Object} permissions - Object mapping roles to allowed actions
 * @returns {Function} Express middleware function
 */
const checkPermission = (permissions) => {
  return (req, res, next) => {
    const userRole = req.user.role;
    const method = req.method.toLowerCase();
    const path = req.route.path;

    // Get allowed methods for user's role
    const allowedMethods = permissions[userRole];
    
    if (!allowedMethods) {
      return res.status(403).json({
        success: false,
        message: 'Access denied for your role'
      });
    }

    // Check if method is allowed for this role
    const isMethodAllowed = allowedMethods.includes('*') || 
      allowedMethods.includes(method) ||
      allowedMethods.some(pattern => {
        if (pattern.includes(':')) {
          const regex = new RegExp(pattern.replace(':', '\\:').replace('*', '.*'));
          return regex.test(`${method}:${path}`);
        }
        return pattern === method;
      });

    if (!isMethodAllowed) {
      return res.status(403).json({
        success: false,
        message: `Access denied. ${method.toUpperCase()} not allowed for ${userRole}`
      });
    }

    next();
  };
};

// Predefined role permissions
const rolePermissions = {
  buyer: ['GET', 'POST', 'PUT', 'DELETE:^/api/users/me.*$'],
  farmer: ['GET', 'POST', 'PUT', 'DELETE:^/api/products.*$', 'GET:^/api/analytics/farmer$'],
  admin: ['*'], // All permissions
  inspector: ['GET', 'POST:^/api/quality.*$', 'PUT:^/api/quality.*$']
};

module.exports = {
  requireRole,
  isOwner,
  isOwnerOrAdmin,
  isFarmerOrAdmin,
  isAdmin,
  isInspectorOrAdmin,
  checkPermission,
  rolePermissions
};
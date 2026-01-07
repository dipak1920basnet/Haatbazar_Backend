// src/routes/event.routes.js
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const eventController = require('../controllers/event.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

// Validation rules
const joinEventValidation = [
  body('eventId').notEmpty().withMessage('Event ID is required'),
  body('role').optional().isIn(['farmer', 'buyer', 'vendor', 'visitor']),
  body('products').optional().isArray()
];

const createEventValidation = [
  body('name').notEmpty().trim().withMessage('Event name is required'),
  body('description').notEmpty().trim().withMessage('Description is required'),
  body('type').isIn(['haat_bazaar', 'farmers_market', 'agricultural_fair', 'workshop']),
  body('startDate').isISO8601().withMessage('Start date must be a valid date'),
  body('endDate').isISO8601().withMessage('End date must be a valid date'),
  body('location.lat').isFloat({ min: -90, max: 90 }),
  body('location.lng').isFloat({ min: -180, max: 180 }),
  body('location.address').notEmpty().trim(),
  body('maxParticipants').optional().isInt({ min: 1 }),
  body('entryFee').optional().isFloat({ min: 0 }),
  body('rules').optional().isArray(),
  body('facilities').optional().isArray(),
  body('tags').optional().isArray()
];

// Routes
router.get('/list', eventController.getEvents);
router.get('/:id', eventController.getEventById);
router.post('/join', protect, joinEventValidation, eventController.joinEvent);
router.post('/create', protect, authorize('farmer', 'admin'), createEventValidation, eventController.createEvent);

module.exports = router;
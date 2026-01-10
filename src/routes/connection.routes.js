// src/routes/connection.routes.js
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const connectionController = require('../controllers/connection.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

// Validation rules
const createConnectionValidation = [
  body('farmerId').notEmpty().withMessage('Farmer ID is required'),
  body('notes').optional().trim()
];

const respondToConnectionValidation = [
  body('action').isIn(['accept', 'reject']).withMessage('Action must be accept or reject')
];

const sendMessageValidation = [
  body('message').trim().notEmpty().withMessage('Message is required')
];

// Routes
router.post('/create', protect, authorize('buyer'), createConnectionValidation, connectionController.createConnection);
router.put('/:id/respond', protect, authorize('farmer'), respondToConnectionValidation, connectionController.respondToConnection);
router.get('/', protect, connectionController.getConnections);
router.post('/:id/messages', protect, sendMessageValidation, connectionController.sendMessage);
router.get('/:id/messages', protect, connectionController.getMessages);
router.put('/:id/block', protect, connectionController.blockConnection);

module.exports = router;
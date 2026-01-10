// src/routes/user.routes.js
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const multer = require('multer');
const userController = require('../controllers/user.controller');
const { protect } = require('../middleware/auth.middleware');

// Configure multer for file uploads
const storage = multer.diskStorage({
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  }
});

// Validation rules
const updateUserValidation = [
  body('name').optional().trim().notEmpty(),
  body('email').optional().isEmail(),
  body('phone').optional().matches(/^[0-9]{10}$/),
  body('languagePreference').optional().isIn(['en', 'ne'])
];

const addToWalletValidation = [
  body('amount').isFloat({ min: 1 }).withMessage('Amount must be at least 1'),
  body('paymentMethod').isIn(['esewa', 'khalti', 'bank_transfer']).withMessage('Invalid payment method')
];

// Routes
router.get('/me', protect, userController.getCurrentUser);
router.put('/update', protect, upload.single('profileImage'), updateUserValidation, userController.updateUser);
router.get('/:id', userController.getUserById);
router.get('/:id/products', userController.getFarmerProducts);
router.put('/wallet/add', protect, addToWalletValidation, userController.addToWallet);
router.get('/wallet/balance', protect, userController.getWalletBalance);
router.put('/language', protect, userController.updateLanguage);

module.exports = router;
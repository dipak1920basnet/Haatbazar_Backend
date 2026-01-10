// src/routes/product.routes.js
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const multer = require('multer');
const productController = require('../controllers/product.controller');
const { protect, authorize } = require('../middleware/auth.middleware');

// Configure multer for multiple file uploads
const storage = multer.diskStorage({
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB per file
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  }
});

// Validation rules
const createProductValidation = [
  body('name').trim().notEmpty().withMessage('Product name is required'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('category').isIn(['vegetables', 'fruits', 'grains', 'dairy', 'meat', 'other']),
  body('pricePerKg').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('totalQuantity').isInt({ min: 1 }).withMessage('Total quantity must be at least 1')
];

const updateProductValidation = [
  body('name').optional().trim().notEmpty(),
  body('description').optional().trim().notEmpty(),
  body('pricePerKg').optional().isFloat({ min: 0 }),
  body('totalQuantity').optional().isInt({ min: 1 }),
  body('availableQuantity').optional().isInt({ min: 0 })
];

const updateStatusValidation = [
  body('status').isIn(['draft', 'active', 'sold', 'expired'])
];

// Routes
router.get('/', productController.getProducts);
router.get('/:id', productController.getProductById);
router.post('/create', protect, authorize('farmer'), upload.array('images', 5), createProductValidation, productController.createProduct);
router.put('/:id', protect, authorize('farmer'), upload.array('images', 5), updateProductValidation, productController.updateProduct);
router.delete('/:id', protect, authorize('farmer', 'admin'), productController.deleteProduct);
router.get('/farmer/my-products', protect, authorize('farmer'), productController.getMyProducts);
router.put('/:id/status', protect, authorize('farmer'), updateStatusValidation, productController.updateProductStatus);

module.exports = router;
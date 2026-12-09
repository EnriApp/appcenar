import { Router } from 'express';
import { body } from 'express-validator';
import { CommerceController } from '../controllers/CommerceController.js';
import { authenticateJWT, authorizeRoles } from '../middlewares/authMiddleware.js';
import { uploadImage } from '../middlewares/uploadMiddleware.js';
import { handleValidationErrors } from '../middlewares/validateMiddleware.js';
import { asyncHandler, isValidId } from '../utils/queryHelpers.js';

const router = Router();

router.use(asyncHandler(authenticateJWT), authorizeRoles('Commerce'));

router.get('/orders', asyncHandler(CommerceController.listOrders));
router.get('/orders/:id', asyncHandler(CommerceController.getOrderDetail));
router.post('/orders/:id/assign-delivery', asyncHandler(CommerceController.assignDelivery));

router.get('/categories', asyncHandler(CommerceController.listCategories));
router.get('/categories/:id', asyncHandler(CommerceController.getCategoryById));
router.post(
  '/categories',
  [
    body('name').trim().notEmpty().withMessage('El nombre de la categoría es requerido.'),
    body('description')
      .trim()
      .notEmpty()
      .withMessage('La descripción de la categoría es requerida.'),
    handleValidationErrors,
  ],
  asyncHandler(CommerceController.createCategory)
);
router.put(
  '/categories/:id',
  [
    body('name').trim().notEmpty().withMessage('El nombre de la categoría es requerido.'),
    body('description')
      .trim()
      .notEmpty()
      .withMessage('La descripción de la categoría es requerida.'),
    handleValidationErrors,
  ],
  asyncHandler(CommerceController.updateCategory)
);
router.delete('/categories/:id', asyncHandler(CommerceController.deleteCategory));

router.get('/products', asyncHandler(CommerceController.listProducts));
router.get('/products/:id', asyncHandler(CommerceController.getProductById));
router.post(
  '/products',
  uploadImage.any(),
  [
    body('name').trim().notEmpty().withMessage('El nombre del producto es requerido.'),
    body('description').trim().notEmpty().withMessage('La descripción del producto es requerida.'),
    body('price')
      .isFloat({ gt: 0 })
      .withMessage('El precio del producto debe ser mayor que 0.'),
    body('categoryId')
      .custom((val) => isValidId(val))
      .withMessage('La categoría es requerida.'),
    handleValidationErrors,
  ],
  asyncHandler(CommerceController.createProduct)
);
router.put(
  '/products/:id',
  uploadImage.any(),
  [
    body('name').trim().notEmpty().withMessage('El nombre del producto es requerido.'),
    body('description').trim().notEmpty().withMessage('La descripción del producto es requerida.'),
    body('price')
      .isFloat({ gt: 0 })
      .withMessage('El precio del producto debe ser mayor que 0.'),
    body('categoryId')
      .custom((val) => isValidId(val))
      .withMessage('La categoría es requerida.'),
    handleValidationErrors,
  ],
  asyncHandler(CommerceController.updateProduct)
);
router.delete('/products/:id', asyncHandler(CommerceController.deleteProduct));

export default router;

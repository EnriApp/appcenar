import { Router } from 'express';
import { body } from 'express-validator';
import { ClientController } from '../controllers/ClientController.js';
import { authenticateJWT, authorizeRoles } from '../middlewares/authMiddleware.js';
import { handleValidationErrors } from '../middlewares/validateMiddleware.js';
import { asyncHandler, isValidId } from '../utils/queryHelpers.js';

const router = Router();

router.use(asyncHandler(authenticateJWT), authorizeRoles('Client'));

router.get('/commerce-types', asyncHandler(ClientController.listCommerceTypes));
router.get('/commerces', asyncHandler(ClientController.listCommerces));
router.get('/commerces/:commerceId/catalog', asyncHandler(ClientController.getCommerceCatalog));
router.get('/itbis', asyncHandler(ClientController.getCurrentItbis));

router.get('/addresses', asyncHandler(ClientController.listAddresses));
router.get('/addresses/:id', asyncHandler(ClientController.getAddressById));
router.post(
  '/addresses',
  [
    body('name').trim().notEmpty().withMessage('El nombre de la dirección es requerido.'),
    body('description')
      .trim()
      .notEmpty()
      .withMessage('La descripción de la dirección es requerida.'),
    handleValidationErrors,
  ],
  asyncHandler(ClientController.createAddress)
);
router.put(
  '/addresses/:id',
  [
    body('name').trim().notEmpty().withMessage('El nombre de la dirección es requerido.'),
    body('description')
      .trim()
      .notEmpty()
      .withMessage('La descripción de la dirección es requerida.'),
    handleValidationErrors,
  ],
  asyncHandler(ClientController.updateAddress)
);
router.delete('/addresses/:id', asyncHandler(ClientController.deleteAddress));

router.get('/favorites', asyncHandler(ClientController.listFavorites));
router.post('/favorites', asyncHandler(ClientController.addFavorite));
router.post('/favorites/:commerceId', asyncHandler(ClientController.addFavorite));
router.delete('/favorites/:commerceId', asyncHandler(ClientController.removeFavorite));

router.get('/orders', asyncHandler(ClientController.listOrders));
router.get('/orders/:id', asyncHandler(ClientController.getOrderDetail));
router.post(
  '/orders',
  [
    body('addressId')
      .custom((val) => isValidId(val))
      .withMessage('Debes seleccionar una dirección válida.'),
    body('items').isArray({ min: 1 }).withMessage('El pedido debe tener al menos un producto.'),
    body('items.*.productId')
      .custom((val) => isValidId(val))
      .withMessage('Producto inválido en el pedido.'),
    body('items.*.quantity')
      .isInt({ min: 1 })
      .withMessage('La cantidad de cada producto debe ser mayor que 0.'),
    handleValidationErrors,
  ],
  asyncHandler(ClientController.createOrder)
);

export default router;

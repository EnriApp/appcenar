import { Router } from 'express';
import { DeliveryController } from '../controllers/DeliveryController.js';
import { authenticateJWT, authorizeRoles } from '../middlewares/authMiddleware.js';
import { asyncHandler } from '../utils/queryHelpers.js';

const router = Router();

router.use(asyncHandler(authenticateJWT), authorizeRoles('Delivery'));

router.get('/orders', asyncHandler(DeliveryController.listOrders));
router.get('/orders/:id', asyncHandler(DeliveryController.getOrderDetail));
router.post('/orders/:id/complete', asyncHandler(DeliveryController.completeOrder));

export default router;

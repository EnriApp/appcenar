import { Router } from 'express';
import { singleImageUpload } from '../controllers/WebAuthController.js';
import { createWebDeliveryController } from '../controllers/WebDeliveryController.js';

const asyncWeb = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function createWebDeliveryRouter(apiClient, webAuth) {
  const router = Router();
  const controller = createWebDeliveryController(apiClient);

  router.use(webAuth.requireWebRole('Delivery'));

  router.get('/orders', asyncWeb(controller.showOrders));
  router.get('/orders/:id', asyncWeb(controller.showOrderDetail));
  router.post('/orders/:id/complete', asyncWeb(controller.completeOrder));

  router.get('/profile', controller.showProfile);
  router.post('/profile', singleImageUpload('profilePhoto'), asyncWeb(controller.updateProfile));

  return router;
}

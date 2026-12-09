import { Router } from 'express';
import { singleImageUpload } from '../controllers/WebAuthController.js';
import { createWebClientController } from '../controllers/WebClientController.js';

const asyncWeb = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function createWebClientRouter(apiClient, webAuth) {
  const router = Router();
  const controller = createWebClientController(apiClient);

  router.use(webAuth.requireWebRole('Client'));

  router.get('/home', asyncWeb(controller.showHome));
  router.get('/commerces', asyncWeb(controller.showCommerces));
  router.get('/commerces/:commerceId', asyncWeb(controller.showCatalog));
  router.post('/commerces/:commerceId/cart/add', asyncWeb(controller.addToCart));
  router.post('/commerces/:commerceId/cart/remove', controller.removeFromCart);

  router.get('/checkout', asyncWeb(controller.showCheckout));
  router.post('/orders', asyncWeb(controller.createOrder));
  router.get('/orders', asyncWeb(controller.showOrders));
  router.get('/orders/:id', asyncWeb(controller.showOrderDetail));

  router.get('/profile', controller.showProfile);
  router.post('/profile', singleImageUpload('profilePhoto'), asyncWeb(controller.updateProfile));

  router.get('/addresses', asyncWeb(controller.showAddresses));
  router.get('/addresses/create', controller.showCreateAddress);
  router.post('/addresses/create', asyncWeb(controller.createAddress));
  router.get('/addresses/:id/edit', asyncWeb(controller.showEditAddress));
  router.post('/addresses/:id/edit', asyncWeb(controller.updateAddress));
  router.get('/addresses/:id/delete', asyncWeb(controller.showDeleteAddress));
  router.post('/addresses/:id/delete', asyncWeb(controller.deleteAddress));

  router.get('/favorites', asyncWeb(controller.showFavorites));
  router.post('/favorites/:commerceId/toggle', asyncWeb(controller.toggleFavorite));
  router.post('/favorites/:commerceId/remove', asyncWeb(controller.removeFavorite));

  return router;
}

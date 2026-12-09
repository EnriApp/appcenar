import { Router } from 'express';
import { singleImageUpload } from '../controllers/WebAuthController.js';
import { createWebCommerceController } from '../controllers/WebCommerceController.js';

const asyncWeb = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function createWebCommerceRouter(apiClient, webAuth) {
  const router = Router();
  const controller = createWebCommerceController(apiClient);

  router.use(webAuth.requireWebRole('Commerce'));

  router.get('/orders', asyncWeb(controller.showOrders));
  router.get('/orders/:id', asyncWeb(controller.showOrderDetail));
  router.post('/orders/:id/assign-delivery', asyncWeb(controller.assignDelivery));

  router.get('/profile', controller.showProfile);
  router.post('/profile', singleImageUpload('logo'), asyncWeb(controller.updateProfile));

  router.get('/categories', asyncWeb(controller.showCategories));
  router.get('/categories/create', controller.showCreateCategory);
  router.post('/categories/create', asyncWeb(controller.createCategory));
  router.get('/categories/:id/edit', asyncWeb(controller.showEditCategory));
  router.post('/categories/:id/edit', asyncWeb(controller.updateCategory));
  router.get('/categories/:id/delete', asyncWeb(controller.showDeleteCategory));
  router.post('/categories/:id/delete', asyncWeb(controller.deleteCategory));

  router.get('/products', asyncWeb(controller.showProducts));
  router.get('/products/create', asyncWeb(controller.showCreateProduct));
  router.post('/products/create', singleImageUpload('photo'), asyncWeb(controller.createProduct));
  router.get('/products/:id/edit', asyncWeb(controller.showEditProduct));
  router.post('/products/:id/edit', singleImageUpload('photo'), asyncWeb(controller.updateProduct));
  router.get('/products/:id/delete', asyncWeb(controller.showDeleteProduct));
  router.post('/products/:id/delete', asyncWeb(controller.deleteProduct));

  return router;
}

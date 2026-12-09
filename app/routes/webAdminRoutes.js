import { Router } from 'express';
import { singleImageUpload } from '../controllers/WebAuthController.js';
import { createWebAdminController } from '../controllers/WebAdminController.js';

const asyncWeb = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function createWebAdminRouter(apiClient, webAuth) {
  const router = Router();
  const controller = createWebAdminController(apiClient);

  router.use(webAuth.requireWebRole('Admin'));

  router.get('/dashboard', asyncWeb(controller.showDashboard));

  router.get('/clients', asyncWeb(controller.listClients));
  router.get('/deliveries', asyncWeb(controller.listDeliveries));
  router.get('/commerces', asyncWeb(controller.listCommerces));
  router.post('/users/:id/toggle', asyncWeb(controller.toggleUserStatus));

  router.get('/configurations', asyncWeb(controller.showConfigurations));
  router.get('/configurations/:key/edit', asyncWeb(controller.showEditConfiguration));
  router.post('/configurations/:key/edit', asyncWeb(controller.updateConfiguration));

  router.get('/admins', asyncWeb(controller.showAdmins));
  router.get('/admins/create', controller.showCreateAdmin);
  router.post('/admins/create', asyncWeb(controller.createAdmin));
  router.get('/admins/:id/edit', asyncWeb(controller.showEditAdmin));
  router.post('/admins/:id/edit', asyncWeb(controller.updateAdmin));
  router.get('/admins/:id/toggle', asyncWeb(controller.showToggleAdmin));
  router.post('/admins/:id/toggle', asyncWeb(controller.toggleAdmin));

  router.get('/commerce-types', asyncWeb(controller.showCommerceTypes));
  router.get('/commerce-types/create', controller.showCreateCommerceType);
  router.post('/commerce-types/create', singleImageUpload('icon'), asyncWeb(controller.createCommerceType));
  router.get('/commerce-types/:id/edit', asyncWeb(controller.showEditCommerceType));
  router.post('/commerce-types/:id/edit', singleImageUpload('icon'), asyncWeb(controller.updateCommerceType));
  router.get('/commerce-types/:id/delete', asyncWeb(controller.showDeleteCommerceType));
  router.post('/commerce-types/:id/delete', asyncWeb(controller.deleteCommerceType));

  return router;
}

import { Router } from 'express';
import { createWebAuthController, singleImageUpload } from '../controllers/WebAuthController.js';

const asyncWeb = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function createWebAuthRouter(apiClient, webAuth) {
  const router = Router();
  const controller = createWebAuthController(apiClient);
  const { redirectIfAuthenticated } = webAuth;

  router.get('/', controller.rootRedirect);

  router.get('/login', redirectIfAuthenticated, asyncWeb(controller.showLogin));
  router.post('/login', redirectIfAuthenticated, asyncWeb(controller.handleLogin));
  router.post('/bootstrap-admin', redirectIfAuthenticated, asyncWeb(controller.handleBootstrapAdmin));
  router.post('/logout', controller.handleLogout);

  router.get('/register', redirectIfAuthenticated, controller.showRegister);
  router.post(
    '/register',
    redirectIfAuthenticated,
    singleImageUpload('profilePhoto'),
    asyncWeb(controller.handleRegister)
  );

  router.get('/register/commerce', redirectIfAuthenticated, asyncWeb(controller.showRegisterCommerce));
  router.post(
    '/register/commerce',
    redirectIfAuthenticated,
    singleImageUpload('logo'),
    asyncWeb(controller.handleRegisterCommerce)
  );

  router.get('/forgot-password', redirectIfAuthenticated, controller.showForgotPassword);
  router.post('/forgot-password', redirectIfAuthenticated, asyncWeb(controller.handleForgotPassword));

  router.get('/reset-password', redirectIfAuthenticated, controller.showResetPassword);
  router.post('/reset-password', redirectIfAuthenticated, asyncWeb(controller.handleResetPassword));

  router.get('/confirm-email', asyncWeb(controller.showConfirmEmail));

  return router;
}

import { Router } from 'express';
import { body } from 'express-validator';
import { AuthController } from '../controllers/AuthController.js';
import { uploadImage } from '../middlewares/uploadMiddleware.js';
import { handleValidationErrors } from '../middlewares/validateMiddleware.js';
import { asyncHandler, isValidId } from '../utils/queryHelpers.js';

const router = Router();

router.get('/bootstrap-status', asyncHandler(AuthController.getBootstrapStatus));

router.post(
  '/bootstrap-admin',
  [
    body('password')
      .isString()
      .isLength({ min: 6 })
      .withMessage('La contraseña debe tener al menos 6 caracteres.'),
    body('confirmPassword').notEmpty().withMessage('Debes confirmar la contraseña.'),
    handleValidationErrors,
  ],
  asyncHandler(AuthController.bootstrapAdmin)
);

router.post(
  '/login',
  [
    body('identifier').custom((_val, { req }) => {
      const identifier = String(
        req.body.identifier || req.body.userName || req.body.email || ''
      ).trim();
      if (!identifier) {
        throw new Error('El correo o nombre de usuario es requerido.');
      }
      return true;
    }),
    body('password').notEmpty().withMessage('La contraseña es requerida.'),
    handleValidationErrors,
  ],
  asyncHandler(AuthController.login)
);

router.post(
  '/register',
  uploadImage.any(),
  [
    body('firstName').trim().notEmpty().withMessage('El nombre es requerido.'),
    body('lastName').trim().notEmpty().withMessage('El apellido es requerido.'),
    body('phone').trim().notEmpty().withMessage('El teléfono es requerido.'),
    body('email').trim().isEmail().withMessage('El correo electrónico no es válido.'),
    body('userName').trim().notEmpty().withMessage('El nombre de usuario es requerido.'),
    body('role')
      .isIn(['Client', 'Delivery'])
      .withMessage('El rol debe ser Client o Delivery.'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('La contraseña debe tener al menos 6 caracteres.'),
    body('confirmPassword').notEmpty().withMessage('La confirmación de contraseña es requerida.'),
    handleValidationErrors,
  ],
  asyncHandler(AuthController.registerClientOrDelivery)
);

router.post(
  '/register/commerce',
  uploadImage.any(),
  [
    body('commerceName').trim().notEmpty().withMessage('El nombre del comercio es requerido.'),
    body('phone').trim().notEmpty().withMessage('El teléfono es requerido.'),
    body('email').trim().isEmail().withMessage('El correo electrónico no es válido.'),
    body('openingTime').trim().notEmpty().withMessage('La hora de apertura es requerida.'),
    body('closingTime').trim().notEmpty().withMessage('La hora de cierre es requerida.'),
    body('commerceTypeId')
      .custom((val) => isValidId(val))
      .withMessage('El tipo de comercio es requerido.'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('La contraseña debe tener al menos 6 caracteres.'),
    body('confirmPassword').notEmpty().withMessage('La confirmación de contraseña es requerida.'),
    handleValidationErrors,
  ],
  asyncHandler(AuthController.registerCommerce)
);

router.post('/confirm-email', asyncHandler(AuthController.confirmEmail));
router.get('/confirm-email', asyncHandler(AuthController.confirmEmail));

router.post(
  '/forgot-password',
  [
    body('identifier').custom((_val, { req }) => {
      const identifier = String(
        req.body.identifier || req.body.userName || req.body.email || ''
      ).trim();
      if (!identifier) {
        throw new Error('El correo o nombre de usuario es requerido.');
      }
      return true;
    }),
    handleValidationErrors,
  ],
  asyncHandler(AuthController.forgotPassword)
);

router.post(
  '/reset-password',
  [
    body('token').trim().notEmpty().withMessage('El token de recuperación es requerido.'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('La contraseña debe tener al menos 6 caracteres.'),
    body('confirmPassword').notEmpty().withMessage('La confirmación de contraseña es requerida.'),
    handleValidationErrors,
  ],
  asyncHandler(AuthController.resetPassword)
);

router.get('/commerce-types', asyncHandler(AuthController.getPublicCommerceTypes));

export default router;

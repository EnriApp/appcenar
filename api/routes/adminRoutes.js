import { Router } from 'express';
import { body } from 'express-validator';
import { AdminController } from '../controllers/AdminController.js';
import { authenticateJWT, authorizeRoles } from '../middlewares/authMiddleware.js';
import { uploadImage } from '../middlewares/uploadMiddleware.js';
import { handleValidationErrors } from '../middlewares/validateMiddleware.js';
import { asyncHandler } from '../utils/queryHelpers.js';

const router = Router();

router.use(asyncHandler(authenticateJWT), authorizeRoles('Admin'));

router.get('/dashboard', asyncHandler(AdminController.getDashboard));

router.get('/clients', asyncHandler(AdminController.listClients));
router.get('/deliveries', asyncHandler(AdminController.listDeliveries));
router.get('/commerces', asyncHandler(AdminController.listCommerces));
router.get('/admins', asyncHandler(AdminController.listAdmins));
router.get('/admins/:id', asyncHandler(AdminController.getAdminById));

router.post(
  '/admins',
  [
    body('firstName').trim().notEmpty().withMessage('El nombre es requerido.'),
    body('lastName').trim().notEmpty().withMessage('El apellido es requerido.'),
    body('nationalId').trim().notEmpty().withMessage('La cédula es requerida.'),
    body('email').trim().isEmail().withMessage('El correo electrónico no es válido.'),
    body('userName').trim().notEmpty().withMessage('El usuario es requerido.'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('La contraseña debe tener al menos 6 caracteres.'),
    body('confirmPassword').notEmpty().withMessage('La confirmación de contraseña es requerida.'),
    handleValidationErrors,
  ],
  asyncHandler(AdminController.createAdmin)
);

router.put(
  '/admins/:id',
  [
    body('firstName').trim().notEmpty().withMessage('El nombre es requerido.'),
    body('lastName').trim().notEmpty().withMessage('El apellido es requerido.'),
    body('nationalId').trim().notEmpty().withMessage('La cédula es requerida.'),
    body('email').trim().isEmail().withMessage('El correo electrónico no es válido.'),
    body('userName').trim().notEmpty().withMessage('El usuario es requerido.'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('La contraseña debe tener al menos 6 caracteres.'),
    body('confirmPassword').notEmpty().withMessage('La confirmación de contraseña es requerida.'),
    handleValidationErrors,
  ],
  asyncHandler(AdminController.updateAdmin)
);

router.patch('/users/:id/status', asyncHandler(AdminController.updateUserStatus));

router.get('/configurations', asyncHandler(AdminController.listConfigurations));
router.get('/configurations/:key', asyncHandler(AdminController.getConfigurationByKey));
router.put(
  '/configurations/:key',
  [
    body('value')
      .exists({ values: 'null' })
      .withMessage('El valor de la configuración es requerido.')
      .bail()
      .custom((val) => String(val).trim() !== '')
      .withMessage('El valor de la configuración es requerido.'),
    handleValidationErrors,
  ],
  asyncHandler(AdminController.updateConfiguration)
);

router.get('/commerce-types', asyncHandler(AdminController.listCommerceTypes));
router.get('/commerce-types/:id', asyncHandler(AdminController.getCommerceTypeById));
router.post(
  '/commerce-types',
  uploadImage.any(),
  [
    body('name').trim().notEmpty().withMessage('El nombre del tipo de comercio es requerido.'),
    handleValidationErrors,
  ],
  asyncHandler(AdminController.createCommerceType)
);
router.put(
  '/commerce-types/:id',
  uploadImage.any(),
  [
    body('name').trim().notEmpty().withMessage('El nombre del tipo de comercio es requerido.'),
    handleValidationErrors,
  ],
  asyncHandler(AdminController.updateCommerceType)
);
router.delete('/commerce-types/:id', asyncHandler(AdminController.deleteCommerceType));

export default router;

import { Router } from 'express';
import { body } from 'express-validator';
import { AccountController } from '../controllers/AccountController.js';
import { authenticateJWT } from '../middlewares/authMiddleware.js';
import { uploadImage } from '../middlewares/uploadMiddleware.js';
import { handleValidationErrors } from '../middlewares/validateMiddleware.js';
import { asyncHandler } from '../utils/queryHelpers.js';

const router = Router();

router.use(asyncHandler(authenticateJWT));

router.get('/profile', asyncHandler(AccountController.getProfile));
router.put(
  '/profile',
  uploadImage.any(),
  [
    body().custom((_val, { req }) => {
      if (req.user?.role === 'Commerce') {
        const { phone, email, openingTime, closingTime } = req.body;
        if (!phone?.trim() || !email?.trim() || !openingTime?.trim() || !closingTime?.trim()) {
          throw new Error('Teléfono, correo, hora de apertura y hora de cierre son requeridos.');
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
          throw new Error('El correo electrónico no es válido.');
        }
      } else {
        const { firstName, lastName, phone } = req.body;
        if (!firstName?.trim() || !lastName?.trim() || !phone?.trim()) {
          throw new Error('Nombre, apellido y teléfono son requeridos.');
        }
      }
      return true;
    }),
    handleValidationErrors,
  ],
  asyncHandler(AccountController.updateProfile)
);

export default router;

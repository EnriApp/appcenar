import {
  extractSingleFile,
  getUploadedFileUrl,
  removeUploadedFileIfLocal,
} from '../middlewares/uploadMiddleware.js';
import { CatalogModel } from '../models/CatalogModel.js';
import { UserModel } from '../models/UserModel.js';

export const AccountController = {
  async getProfile(req, res) {
    const user = await UserModel.findById(req.user.id);
    if (!user) {
      res.status(404).json({ message: 'Usuario no encontrado.' });
      return;
    }

    const baseProfile = {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      email: user.email,
      userName: user.userName,
      profilePhoto: user.profilePhoto,
      role: user.roleName,
      isActive: Boolean(user.isActive),
      isDefaultAdmin: Boolean(user.isDefaultAdmin),
    };

    if (user.roleName === 'Commerce') {
      const commerce = await CatalogModel.findCommerceByUserId(user.id);
      res.json({
        ...baseProfile,
        commerce: commerce
          ? {
              id: commerce.id,
              name: commerce.name,
              phone: commerce.phone,
              email: commerce.email,
              logo: commerce.logo,
              openingTime: commerce.openingTime,
              closingTime: commerce.closingTime,
              commerceTypeId: commerce.commerceTypeId,
              commerceTypeName: commerce.commerceTypeName,
            }
          : null,
      });
      return;
    }

    if (user.roleName === 'Delivery') {
      res.json({
        ...baseProfile,
        isAvailable: Boolean(user.isAvailable),
      });
      return;
    }

    res.json(baseProfile);
  },

  async updateProfile(req, res) {
    const currentUser = await UserModel.findById(req.user.id);
    if (!currentUser) {
      res.status(404).json({ message: 'Usuario no encontrado.' });
      return;
    }

    const uploadedUrl = getUploadedFileUrl(extractSingleFile(req));

    if (currentUser.roleName === 'Commerce') {
      const { phone, email, openingTime, closingTime } = req.body;
      if (!phone?.trim() || !email?.trim() || !openingTime?.trim() || !closingTime?.trim()) {
        if (uploadedUrl) removeUploadedFileIfLocal(uploadedUrl);
        res.status(400).json({
          message: 'Teléfono, correo, hora de apertura y hora de cierre son requeridos.',
        });
        return;
      }

      const uniqueness = await UserModel.existsByUserNameOrEmail(
        currentUser.userName,
        email.trim(),
        currentUser.id
      );
      if (uniqueness.emailTaken) {
        if (uploadedUrl) removeUploadedFileIfLocal(uploadedUrl);
        res.status(409).json({ message: 'El correo ya está en uso por otro usuario.' });
        return;
      }

      const existingCommerce = await CatalogModel.findCommerceByUserId(currentUser.id);
      if (uploadedUrl && existingCommerce?.logo) {
        removeUploadedFileIfLocal(existingCommerce.logo);
      }

      await CatalogModel.updateCommerceProfile(currentUser.id, {
        phone: phone.trim(),
        email: email.trim(),
        openingTime: openingTime.trim(),
        closingTime: closingTime.trim(),
        logo: uploadedUrl || undefined,
      });

      await AccountController.getProfile(req, res);
      return;
    }

    const { firstName, lastName, phone } = req.body;
    if (!firstName?.trim() || !lastName?.trim() || !phone?.trim()) {
      if (uploadedUrl) removeUploadedFileIfLocal(uploadedUrl);
      res.status(400).json({ message: 'Nombre, apellido y teléfono son requeridos.' });
      return;
    }

    if (uploadedUrl && currentUser.profilePhoto) {
      removeUploadedFileIfLocal(currentUser.profilePhoto);
    }

    await UserModel.updatePersonProfile(currentUser.id, {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: phone.trim(),
      profilePhoto: uploadedUrl || undefined,
    });

    await AccountController.getProfile(req, res);
  },
};

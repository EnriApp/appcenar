import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import {
  extractSingleFile,
  getUploadedFileUrl,
  removeUploadedFileIfLocal,
} from '../middlewares/uploadMiddleware.js';
import { CatalogModel } from '../models/CatalogModel.js';
import { UserModel } from '../models/UserModel.js';
import { sendActivationEmail, sendPasswordResetEmail } from '../services/emailService.js';
import { generateSecureToken, hashPassword, verifyPassword } from '../utils/crypto.js';
import { buildPaginatedResponse, isValidId, parseListQuery } from '../utils/queryHelpers.js';

export const AuthController = {
  async getBootstrapStatus(_req, res) {
    const status = await UserModel.getBootstrapStatus();
    res.json(status);
  },

  async bootstrapAdmin(req, res) {
    const { password, confirmPassword, applyToDemoAccounts } = req.body;

    if (password !== confirmPassword) {
      res.status(400).json({ message: 'Las contraseñas no coinciden.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const claimed = await UserModel.claimInitialAdminAndDemoPasswords(
      passwordHash,
      applyToDemoAccounts !== false
    );

    if (!claimed) {
      res.status(409).json({
        message: 'La contraseña inicial del administrador ya fue configurada.',
      });
      return;
    }

    res.json({
      message: 'Acceso inicial configurado correctamente. Ya puedes iniciar sesión.',
    });
  },

  async login(req, res) {
    const identifier = String(req.body.identifier || req.body.userName || req.body.email || '').trim();
    const password = String(req.body.password || '');

    if (!identifier || !password) {
      res.status(400).json({ message: 'El correo/usuario y la contraseña son requeridos.' });
      return;
    }

    const user = await UserModel.findByUserNameOrEmail(identifier);
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ message: 'Credenciales inválidas. Verifica tu usuario y contraseña.' });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({
        message: 'Tu cuenta está inactiva. Revisa tu correo o contáctate con un administrador.',
      });
      return;
    }

    const token = jwt.sign(
      {
        sub: user.id,
        userName: user.userName,
        email: user.email,
        role: user.roleName,
      },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );

    const expiresAt = new Date(Date.now() + env.jwtExpiresInSeconds * 1000).toISOString();
    const commerce =
      user.roleName === 'Commerce' ? await CatalogModel.findCommerceByUserId(user.id) : undefined;

    res.json({
      token,
      expiresAt,
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        email: user.email,
        userName: user.userName,
        profilePhoto: user.profilePhoto,
        role: user.roleName,
        isDefaultAdmin: Boolean(user.isDefaultAdmin),
        isAvailable: user.roleName === 'Delivery' ? Boolean(user.isAvailable) : undefined,
        commerce: commerce
          ? {
              id: commerce.id,
              name: commerce.name,
              logo: commerce.logo,
              openingTime: commerce.openingTime,
              closingTime: commerce.closingTime,
              commerceTypeId: commerce.commerceTypeId,
              commerceTypeName: commerce.commerceTypeName,
            }
          : undefined,
      },
    });
  },

  async registerClientOrDelivery(req, res) {
    const profilePhoto = getUploadedFileUrl(extractSingleFile(req));
    const { firstName, lastName, phone, email, userName, role, password, confirmPassword } =
      req.body;

    if (role !== 'Client' && role !== 'Delivery') {
      if (profilePhoto) removeUploadedFileIfLocal(profilePhoto);
      res.status(400).json({ message: 'El rol debe ser Client o Delivery.' });
      return;
    }

    if (password !== confirmPassword) {
      if (profilePhoto) removeUploadedFileIfLocal(profilePhoto);
      res.status(400).json({ message: 'Las contraseñas no coinciden.' });
      return;
    }

    const uniqueness = await UserModel.existsByUserNameOrEmail(userName, email);
    if (uniqueness.userNameTaken) {
      if (profilePhoto) removeUploadedFileIfLocal(profilePhoto);
      res.status(409).json({ message: 'El nombre de usuario ya está registrado.' });
      return;
    }
    if (uniqueness.emailTaken) {
      if (profilePhoto) removeUploadedFileIfLocal(profilePhoto);
      res.status(409).json({ message: 'El correo electrónico ya está registrado.' });
      return;
    }

    const passwordHash = hashPassword(password);

    const userId = await UserModel.createUser({
      firstName,
      lastName,
      phone,
      email,
      userName,
      profilePhoto,
      passwordHash,
      roleName: role,
      isActive: false,
      isAvailable: true,
    });

    const token = generateSecureToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await UserModel.createAuthToken(userId, token, 'activation', expiresAt);

    await sendActivationEmail({
      to: email,
      name: `${firstName} ${lastName}`,
      token,
    });

    res.status(201).json({
      message:
        'Usuario registrado en estado inactivo. Revisa tu correo para activar tu cuenta o solicita activación a un administrador.',
      user: {
        id: userId,
        firstName,
        lastName,
        email,
        userName,
        role,
        isActive: false,
        isAvailable: role === 'Delivery' ? true : undefined,
      },
    });
  },

  async registerCommerce(req, res) {
    const logo = getUploadedFileUrl(extractSingleFile(req));
    const {
      commerceName,
      phone,
      email,
      userName,
      openingTime,
      closingTime,
      commerceTypeId,
      password,
      confirmPassword,
    } = req.body;

    if (password !== confirmPassword) {
      if (logo) removeUploadedFileIfLocal(logo);
      res.status(400).json({ message: 'Las contraseñas no coinciden.' });
      return;
    }

    if (!isValidId(commerceTypeId)) {
      if (logo) removeUploadedFileIfLocal(logo);
      res.status(400).json({ message: 'El tipo de comercio seleccionado no es válido.' });
      return;
    }

    const commerceType = await CatalogModel.findCommerceTypeById(commerceTypeId);
    if (!commerceType) {
      if (logo) removeUploadedFileIfLocal(logo);
      res.status(400).json({ message: 'El tipo de comercio seleccionado no existe.' });
      return;
    }

    const normalizedUserName = (userName || email.split('@')[0]).trim();
    const uniqueness = await UserModel.existsByUserNameOrEmail(normalizedUserName, email);
    if (uniqueness.userNameTaken) {
      if (logo) removeUploadedFileIfLocal(logo);
      res.status(409).json({ message: 'El nombre de usuario ya está registrado.' });
      return;
    }
    if (uniqueness.emailTaken) {
      if (logo) removeUploadedFileIfLocal(logo);
      res.status(409).json({ message: 'El correo electrónico ya está registrado.' });
      return;
    }

    const passwordHash = hashPassword(password);

    const userId = await UserModel.createUser({
      firstName: commerceName,
      lastName: 'Comercio',
      phone,
      email,
      userName: normalizedUserName,
      profilePhoto: logo,
      passwordHash,
      roleName: 'Commerce',
      isActive: false,
      isAvailable: true,
    });

    const commerceId = await CatalogModel.createCommerceProfile({
      userId,
      commerceTypeId,
      name: commerceName,
      phone,
      email,
      logo,
      openingTime,
      closingTime,
    });

    const token = generateSecureToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await UserModel.createAuthToken(userId, token, 'activation', expiresAt);

    await sendActivationEmail({
      to: email,
      name: commerceName,
      token,
    });

    res.status(201).json({
      message:
        'Comercio registrado en estado inactivo. Revisa tu correo para activar tu cuenta o solicita activación a un administrador.',
      user: {
        id: userId,
        userName: normalizedUserName,
        email,
        role: 'Commerce',
        isActive: false,
      },
      commerce: {
        id: commerceId,
        name: commerceName,
        commerceTypeId,
      },
    });
  },

  async confirmEmail(req, res) {
    const token = String(req.body?.token || req.query?.token || '').trim();
    if (!token) {
      res.status(400).json({ message: 'El token de activación es requerido.' });
      return;
    }

    const tokenRecord = await UserModel.findValidToken(token, 'activation');
    if (!tokenRecord) {
      res.status(400).json({ message: 'El token de activación es inválido o ya fue utilizado.' });
      return;
    }

    const consumed = await UserModel.consumeActivationToken(tokenRecord.id, tokenRecord.userId);
    if (!consumed) {
      res.status(400).json({ message: 'El token de activación es inválido o ya fue utilizado.' });
      return;
    }

    res.json({ message: 'Cuenta activada exitosamente. Ya puedes iniciar sesión.' });
  },

  async forgotPassword(req, res) {
    const identifier = String(req.body.identifier || req.body.userName || req.body.email || '').trim();
    if (!identifier) {
      res.status(400).json({ message: 'El correo o nombre de usuario es requerido.' });
      return;
    }

    const user = await UserModel.findByUserNameOrEmail(identifier);
    if (user) {
      const token = generateSecureToken();
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      await UserModel.createAuthToken(user.id, token, 'password_reset', expiresAt);

      await sendPasswordResetEmail({
        to: user.email,
        name: `${user.firstName} ${user.lastName}`,
        token,
      });
    }

    res.json({
      message:
        'Si el usuario o correo existe en el sistema, se ha enviado un enlace de recuperación a su correo.',
    });
  },

  async resetPassword(req, res) {
    const { token, password, confirmPassword } = req.body;

    if (password !== confirmPassword) {
      res.status(400).json({ message: 'Las contraseñas no coinciden.' });
      return;
    }

    const tokenRecord = await UserModel.findValidToken(token, 'password_reset');
    if (!tokenRecord) {
      res.status(400).json({ message: 'El token de recuperación es inválido o ha expirado.' });
      return;
    }

    const newHash = hashPassword(password);
    const consumed = await UserModel.consumePasswordResetToken(
      tokenRecord.id,
      tokenRecord.userId,
      newHash
    );
    if (!consumed) {
      res.status(400).json({ message: 'El token de recuperación es inválido o ya fue utilizado.' });
      return;
    }

    res.json({ message: 'Contraseña restablecida exitosamente.' });
  },

  async getPublicCommerceTypes(req, res) {
    const query = parseListQuery(
      req.query,
      { name: 'name', createdAt: 'createdAt' },
      'name',
      'ASC'
    );
    const result = await CatalogModel.listCommerceTypes({
      search: query.search,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
      sortOrder: query.sortOrder,
      limit: query.pageSize,
      offset: query.offset,
    });
    res.json(buildPaginatedResponse(result.rows, result.totalCount, query.page, query.pageSize));
  },
};

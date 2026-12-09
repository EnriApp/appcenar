import {
  extractSingleFile,
  getUploadedFileUrl,
  removeUploadedFileIfLocal,
} from '../middlewares/uploadMiddleware.js';
import { CatalogModel } from '../models/CatalogModel.js';
import { ConfigurationModel } from '../models/ConfigurationModel.js';
import { OrderModel } from '../models/OrderModel.js';
import { UserModel } from '../models/UserModel.js';
import { hashPassword } from '../utils/crypto.js';
import { buildPaginatedResponse, isValidId, parseListQuery } from '../utils/queryHelpers.js';

export const AdminController = {
  async getDashboard(_req, res) {
    const metrics = await OrderModel.getAdminDashboardMetrics();
    res.json(metrics);
  },

  async listClients(req, res) {
    const query = parseListQuery(
      req.query,
      {
        firstName: 'firstName',
        lastName: 'lastName',
        email: 'email',
        createdAt: 'createdAt',
        isActive: 'isActive',
      },
      'createdAt',
      'DESC'
    );

    const result = await UserModel.listAdminUsersByRole({
      roleName: 'Client',
      search: query.search,
      isActiveFilter: typeof req.query.isActive === 'string' ? req.query.isActive : undefined,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
      sortOrder: query.sortOrder,
      limit: query.pageSize,
      offset: query.offset,
    });

    res.json(buildPaginatedResponse(result.rows, result.totalCount, query.page, query.pageSize));
  },

  async listDeliveries(req, res) {
    const query = parseListQuery(
      req.query,
      {
        firstName: 'firstName',
        lastName: 'lastName',
        email: 'email',
        createdAt: 'createdAt',
        isActive: 'isActive',
      },
      'createdAt',
      'DESC'
    );

    const result = await UserModel.listAdminUsersByRole({
      roleName: 'Delivery',
      search: query.search,
      isActiveFilter: typeof req.query.isActive === 'string' ? req.query.isActive : undefined,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
      sortOrder: query.sortOrder,
      limit: query.pageSize,
      offset: query.offset,
    });

    res.json(buildPaginatedResponse(result.rows, result.totalCount, query.page, query.pageSize));
  },

  async listCommerces(req, res) {
    const query = parseListQuery(
      req.query,
      {
        name: 'commerceName',
        email: 'email',
        createdAt: 'createdAt',
        isActive: 'isActive',
      },
      'createdAt',
      'DESC'
    );

    const result = await UserModel.listAdminUsersByRole({
      roleName: 'Commerce',
      search: query.search,
      isActiveFilter: typeof req.query.isActive === 'string' ? req.query.isActive : undefined,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
      sortOrder: query.sortOrder,
      limit: query.pageSize,
      offset: query.offset,
    });

    res.json(buildPaginatedResponse(result.rows, result.totalCount, query.page, query.pageSize));
  },

  async listAdmins(req, res) {
    const query = parseListQuery(
      req.query,
      {
        firstName: 'firstName',
        lastName: 'lastName',
        userName: 'userName',
        nationalId: 'nationalId',
        email: 'email',
        isActive: 'isActive',
        createdAt: 'createdAt',
      },
      'createdAt',
      'DESC'
    );

    const result = await UserModel.listAdminUsersByRole({
      roleName: 'Admin',
      search: query.search,
      isActiveFilter: typeof req.query.isActive === 'string' ? req.query.isActive : undefined,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
      sortOrder: query.sortOrder,
      limit: query.pageSize,
      offset: query.offset,
    });

    res.json(buildPaginatedResponse(result.rows, result.totalCount, query.page, query.pageSize));
  },

  async getAdminById(req, res) {
    const id = String(req.params.id || '');
    if (!isValidId(id)) {
      res.status(404).json({ message: 'Administrador no encontrado.' });
      return;
    }
    const target = await UserModel.findById(id);
    if (!target || target.roleName !== 'Admin') {
      res.status(404).json({ message: 'Administrador no encontrado.' });
      return;
    }
    res.json({
      id: target.id,
      firstName: target.firstName,
      lastName: target.lastName,
      nationalId: target.nationalId,
      email: target.email,
      userName: target.userName,
      isActive: Boolean(target.isActive),
      isDefaultAdmin: Boolean(target.isDefaultAdmin),
    });
  },

  async createAdmin(req, res) {
    const { firstName, lastName, nationalId, email, userName, password, confirmPassword } =
      req.body;

    if (password !== confirmPassword) {
      res.status(400).json({ message: 'Las contraseñas no coinciden.' });
      return;
    }

    const uniqueness = await UserModel.existsByUserNameOrEmail(userName, email);
    if (uniqueness.userNameTaken) {
      res.status(409).json({ message: 'El nombre de usuario ya existe.' });
      return;
    }
    if (uniqueness.emailTaken) {
      res.status(409).json({ message: 'El correo ya existe.' });
      return;
    }

    const id = await UserModel.createUser({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      nationalId: nationalId.trim(),
      email: email.trim(),
      userName: userName.trim(),
      passwordHash: hashPassword(password),
      roleName: 'Admin',
      isActive: true,
      isAvailable: true,
    });

    const created = await UserModel.findById(id);
    res.status(201).json({
      id: created.id,
      firstName: created.firstName,
      lastName: created.lastName,
      nationalId: created.nationalId,
      email: created.email,
      userName: created.userName,
      isActive: Boolean(created.isActive),
      isDefaultAdmin: Boolean(created.isDefaultAdmin),
    });
  },

  async updateAdmin(req, res) {
    const targetId = String(req.params.id || '');
    if (targetId === req.user.id) {
      res.status(403).json({ message: 'No puedes editar tu propia cuenta de administrador.' });
      return;
    }

    if (!isValidId(targetId)) {
      res.status(404).json({ message: 'Administrador no encontrado.' });
      return;
    }

    const target = await UserModel.findById(targetId);
    if (!target || target.roleName !== 'Admin') {
      res.status(404).json({ message: 'Administrador no encontrado.' });
      return;
    }

    if (target.isDefaultAdmin) {
      res.status(403).json({ message: 'El administrador por defecto no puede ser editado.' });
      return;
    }

    const { firstName, lastName, nationalId, email, userName, password, confirmPassword } =
      req.body;

    if (password !== confirmPassword) {
      res.status(400).json({ message: 'Las contraseñas no coinciden.' });
      return;
    }

    const uniqueness = await UserModel.existsByUserNameOrEmail(userName, email, targetId);
    if (uniqueness.userNameTaken) {
      res.status(409).json({ message: 'El nombre de usuario ya existe.' });
      return;
    }
    if (uniqueness.emailTaken) {
      res.status(409).json({ message: 'El correo ya existe.' });
      return;
    }

    await UserModel.updateAdminUser(targetId, {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      nationalId: nationalId.trim(),
      email: email.trim(),
      userName: userName.trim(),
      passwordHash: password ? hashPassword(password) : undefined,
    });

    const updated = await UserModel.findById(targetId);
    res.json({
      id: updated.id,
      firstName: updated.firstName,
      lastName: updated.lastName,
      nationalId: updated.nationalId,
      email: updated.email,
      userName: updated.userName,
      isActive: Boolean(updated.isActive),
      isDefaultAdmin: Boolean(updated.isDefaultAdmin),
    });
  },

  async updateUserStatus(req, res) {
    const targetId = String(req.params.id || '');
    if (targetId === req.user.id) {
      res.status(403).json({ message: 'No puedes activar o inactivar tu propia cuenta.' });
      return;
    }

    if (!isValidId(targetId)) {
      res.status(404).json({ message: 'Usuario no encontrado.' });
      return;
    }

    const target = await UserModel.findById(targetId);
    if (!target) {
      res.status(404).json({ message: 'Usuario no encontrado.' });
      return;
    }

    if (target.isDefaultAdmin) {
      res.status(403).json({ message: 'El administrador por defecto no puede ser inactivado.' });
      return;
    }

    const nextIsActive =
      typeof req.body?.isActive === 'boolean' ? req.body.isActive : !target.isActive;

    await UserModel.setUserActiveStatus(targetId, nextIsActive);
    res.json({
      id: target.id,
      isActive: nextIsActive,
      message: nextIsActive ? 'Usuario activado correctamente.' : 'Usuario inactivado correctamente.',
    });
  },

  async listConfigurations(_req, res) {
    res.json(await ConfigurationModel.listAll());
  },

  async getConfigurationByKey(req, res) {
    const config = await ConfigurationModel.findByKey(req.params.key);
    if (!config) {
      res.status(404).json({ message: 'Configuración no encontrada.' });
      return;
    }
    res.json(config);
  },

  async updateConfiguration(req, res) {
    const config = await ConfigurationModel.findByKey(req.params.key);
    if (!config) {
      res.status(404).json({ message: 'Configuración no encontrada.' });
      return;
    }

    const rawValue = req.body?.value;
    if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
      res.status(400).json({ message: 'El valor de la configuración es requerido.' });
      return;
    }

    if (config.valueType === 'number') {
      const numeric = Number(rawValue);
      if (!Number.isFinite(numeric) || numeric < 0 || numeric > 100) {
        res.status(400).json({ message: 'El valor debe ser un número válido entre 0 y 100.' });
        return;
      }
      await ConfigurationModel.updateByKey(config.key, String(numeric));
    } else {
      await ConfigurationModel.updateByKey(config.key, String(rawValue).trim());
    }

    res.json(await ConfigurationModel.findByKey(config.key));
  },

  async listCommerceTypes(req, res) {
    const query = parseListQuery(
      req.query,
      { name: 'name', createdAt: 'createdAt', commerceCount: 'commerceCount' },
      'name',
      'ASC'
    );

    const result = await CatalogModel.listCommerceTypes({
      search: query.search,
      hasCommerces: typeof req.query.hasCommerces === 'string' ? req.query.hasCommerces : undefined,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
      sortOrder: query.sortOrder,
      limit: query.pageSize,
      offset: query.offset,
    });

    res.json(buildPaginatedResponse(result.rows, result.totalCount, query.page, query.pageSize));
  },

  async getCommerceTypeById(req, res) {
    const id = String(req.params.id || '');
    if (!isValidId(id)) {
      res.status(404).json({ message: 'Tipo de comercio no encontrado.' });
      return;
    }

    const commerceType = await CatalogModel.findCommerceTypeById(id);
    if (!commerceType) {
      res.status(404).json({ message: 'Tipo de comercio no encontrado.' });
      return;
    }
    res.json(commerceType);
  },

  async createCommerceType(req, res) {
    const uploadedIcon = getUploadedFileUrl(extractSingleFile(req));
    const { name, description } = req.body;

    if (!name?.trim()) {
      if (uploadedIcon) removeUploadedFileIfLocal(uploadedIcon);
      res.status(400).json({ message: 'El nombre del tipo de comercio es requerido.' });
      return;
    }

    try {
      const id = await CatalogModel.createCommerceType({
        name: name.trim(),
        description: (description || '').trim(),
        icon: uploadedIcon,
      });
      res.status(201).json(await CatalogModel.findCommerceTypeById(id));
    } catch {
      if (uploadedIcon) removeUploadedFileIfLocal(uploadedIcon);
      res.status(409).json({ message: 'Ya existe un tipo de comercio con ese nombre.' });
    }
  },

  async updateCommerceType(req, res) {
    const id = String(req.params.id || '');
    const uploadedIcon = getUploadedFileUrl(extractSingleFile(req));

    if (!isValidId(id)) {
      if (uploadedIcon) removeUploadedFileIfLocal(uploadedIcon);
      res.status(404).json({ message: 'Tipo de comercio no encontrado.' });
      return;
    }

    const existing = await CatalogModel.findCommerceTypeById(id);
    if (!existing) {
      if (uploadedIcon) removeUploadedFileIfLocal(uploadedIcon);
      res.status(404).json({ message: 'Tipo de comercio no encontrado.' });
      return;
    }

    const { name, description } = req.body;
    if (!name?.trim()) {
      if (uploadedIcon) removeUploadedFileIfLocal(uploadedIcon);
      res.status(400).json({ message: 'El nombre del tipo de comercio es requerido.' });
      return;
    }

    if (uploadedIcon && existing.icon) {
      removeUploadedFileIfLocal(existing.icon);
    }

    try {
      await CatalogModel.updateCommerceType(id, {
        name: name.trim(),
        description: (description ?? existing.description).trim(),
        icon: uploadedIcon || undefined,
      });
      res.json(await CatalogModel.findCommerceTypeById(id));
    } catch {
      res.status(409).json({ message: 'Ya existe otro tipo de comercio con ese nombre.' });
    }
  },

  async deleteCommerceType(req, res) {
    const id = String(req.params.id || '');
    if (!isValidId(id)) {
      res.status(404).json({ message: 'Tipo de comercio no encontrado.' });
      return;
    }

    const existing = await CatalogModel.findCommerceTypeById(id);
    if (!existing) {
      res.status(404).json({ message: 'Tipo de comercio no encontrado.' });
      return;
    }

    if (existing.icon) {
      removeUploadedFileIfLocal(existing.icon);
    }

    const { uploadedUrls } = await CatalogModel.hardDeleteCommerceTypeCascade(id);
    for (const fileUrl of uploadedUrls) {
      removeUploadedFileIfLocal(fileUrl);
    }
    res.json({
      message:
        'Tipo de comercio y toda la información asociada (comercios, categorías, productos y pedidos) eliminados.',
    });
  },
};

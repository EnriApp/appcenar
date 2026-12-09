import {
  extractSingleFile,
  getUploadedFileUrl,
  removeUploadedFileIfLocal,
} from '../middlewares/uploadMiddleware.js';
import { CatalogModel } from '../models/CatalogModel.js';
import { OrderModel } from '../models/OrderModel.js';
import { buildPaginatedResponse, isValidId, parseListQuery } from '../utils/queryHelpers.js';

export const CommerceController = {
  async listOrders(req, res) {
    const commerceId = req.user.commerceId;
    if (!commerceId) {
      res.status(404).json({ message: 'Perfil de comercio no encontrado.' });
      return;
    }

    const query = parseListQuery(
      req.query,
      { createdAt: 'createdAt', total: 'total', status: 'status' },
      'createdAt',
      'DESC'
    );
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;

    const result = await OrderModel.listCommerceOrders({
      commerceId,
      status,
      search: query.search,
      sortBy: req.query.sortBy ? query.sortBy : undefined,
      sortDirection: query.sortDirection,
      sortOrder: query.sortOrder,
      limit: query.pageSize,
      offset: query.offset,
    });

    res.json(buildPaginatedResponse(result.rows, result.totalCount, query.page, query.pageSize));
  },

  async getOrderDetail(req, res) {
    const commerceId = req.user.commerceId;
    if (!commerceId) {
      res.status(404).json({ message: 'Perfil de comercio no encontrado.' });
      return;
    }

    const orderId = String(req.params.id || '');
    if (!isValidId(orderId)) {
      res.status(404).json({ message: 'Pedido no encontrado para este comercio.' });
      return;
    }

    const detail = await OrderModel.findCommerceOrderDetail(orderId, commerceId);
    if (!detail) {
      res.status(404).json({ message: 'Pedido no encontrado para este comercio.' });
      return;
    }

    res.json(detail);
  },

  async assignDelivery(req, res) {
    const commerceId = req.user.commerceId;
    if (!commerceId) {
      res.status(404).json({ message: 'Perfil de comercio no encontrado.' });
      return;
    }

    const orderId = String(req.params.id || '');
    if (!isValidId(orderId)) {
      res.status(404).json({ message: 'Pedido no encontrado.' });
      return;
    }

    const rawOrder = await OrderModel.findOrderRawById(orderId);
    if (!rawOrder) {
      res.status(404).json({ message: 'Pedido no encontrado.' });
      return;
    }

    if (rawOrder.commerceId !== commerceId) {
      res.status(403).json({ message: 'Solo el comercio dueño del pedido puede asignar un delivery.' });
      return;
    }

    if (rawOrder.status !== 'Pending') {
      res.status(400).json({ message: 'Solo se puede asignar delivery a pedidos en estado Pending.' });
      return;
    }

    const assignment = await OrderModel.assignDeliveryToOrder(orderId);
    if (!assignment.success) {
      res.status(409).json({
        message: 'No hay delivery disponible en este momento, intente más tarde.',
      });
      return;
    }

    const updatedOrder = await OrderModel.findCommerceOrderDetail(orderId, commerceId);
    res.json({
      message: `Delivery ${assignment.deliveryName} asignado correctamente.`,
      order: updatedOrder,
    });
  },

  async listCategories(req, res) {
    const commerceId = req.user.commerceId;
    if (!commerceId) {
      res.status(404).json({ message: 'Perfil de comercio no encontrado.' });
      return;
    }

    const query = parseListQuery(
      req.query,
      { name: 'name', createdAt: 'createdAt' },
      'name',
      'ASC'
    );

    const result = await CatalogModel.listCategoriesByCommerce({
      commerceId,
      search: query.search,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
      sortOrder: query.sortOrder,
      limit: query.pageSize,
      offset: query.offset,
    });

    res.json(buildPaginatedResponse(result.rows, result.totalCount, query.page, query.pageSize));
  },

  async getCategoryById(req, res) {
    const commerceId = req.user.commerceId;
    const id = String(req.params.id || '');
    if (!isValidId(id)) {
      res.status(404).json({ message: 'Categoría no encontrada.' });
      return;
    }

    const category = await CatalogModel.findCategoryById(id);
    if (!category) {
      res.status(404).json({ message: 'Categoría no encontrada.' });
      return;
    }

    if (category.commerceId !== commerceId) {
      res.status(403).json({ message: 'No tienes permiso para acceder a esta categoría.' });
      return;
    }

    res.json(category);
  },

  async createCategory(req, res) {
    const commerceId = req.user.commerceId;
    if (!commerceId) {
      res.status(404).json({ message: 'Perfil de comercio no encontrado.' });
      return;
    }

    const { name, description } = req.body;
    const id = await CatalogModel.createCategory({
      commerceId,
      name: name.trim(),
      description: description.trim(),
    });

    res.status(201).json(await CatalogModel.findCategoryById(id));
  },

  async updateCategory(req, res) {
    const commerceId = req.user.commerceId;
    const id = String(req.params.id || '');
    if (!isValidId(id)) {
      res.status(404).json({ message: 'Categoría no encontrada.' });
      return;
    }

    const category = await CatalogModel.findCategoryById(id);
    if (!category) {
      res.status(404).json({ message: 'Categoría no encontrada.' });
      return;
    }

    if (category.commerceId !== commerceId) {
      res.status(403).json({ message: 'No tienes permiso para editar esta categoría.' });
      return;
    }

    const { name, description } = req.body;
    await CatalogModel.updateCategory(id, {
      name: name.trim(),
      description: description.trim(),
    });

    res.json(await CatalogModel.findCategoryById(id));
  },

  async deleteCategory(req, res) {
    const commerceId = req.user.commerceId;
    const id = String(req.params.id || '');
    if (!isValidId(id)) {
      res.status(404).json({ message: 'Categoría no encontrada.' });
      return;
    }

    const category = await CatalogModel.findCategoryById(id);
    if (!category) {
      res.status(404).json({ message: 'Categoría no encontrada.' });
      return;
    }

    if (category.commerceId !== commerceId) {
      res.status(403).json({ message: 'No tienes permiso para eliminar esta categoría.' });
      return;
    }

    const { productPhotos } = await CatalogModel.deleteCategory(id);
    for (const photoUrl of productPhotos) {
      removeUploadedFileIfLocal(photoUrl);
    }
    res.json({ message: 'Categoría eliminada correctamente.' });
  },

  async listProducts(req, res) {
    const commerceId = req.user.commerceId;
    if (!commerceId) {
      res.status(404).json({ message: 'Perfil de comercio no encontrado.' });
      return;
    }

    const query = parseListQuery(
      req.query,
      { name: 'name', price: 'price', createdAt: 'createdAt' },
      'name',
      'ASC'
    );
    const categoryId =
      typeof req.query.categoryId === 'string' && isValidId(req.query.categoryId)
        ? req.query.categoryId
        : undefined;

    const result = await CatalogModel.listProductsByCommerce({
      commerceId,
      categoryId,
      isActiveFilter: typeof req.query.isActive === 'string' ? req.query.isActive : undefined,
      search: query.search,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
      sortOrder: query.sortOrder,
      limit: query.pageSize,
      offset: query.offset,
    });

    res.json(buildPaginatedResponse(result.rows, result.totalCount, query.page, query.pageSize));
  },

  async getProductById(req, res) {
    const commerceId = req.user.commerceId;
    const id = String(req.params.id || '');
    if (!isValidId(id)) {
      res.status(404).json({ message: 'Producto no encontrado.' });
      return;
    }

    const product = await CatalogModel.findProductById(id);
    if (!product) {
      res.status(404).json({ message: 'Producto no encontrado.' });
      return;
    }

    if (product.commerceId !== commerceId) {
      res.status(403).json({ message: 'No tienes permiso para consultar este producto.' });
      return;
    }

    res.json(product);
  },

  async createProduct(req, res) {
    const commerceId = req.user.commerceId;
    if (!commerceId) {
      res.status(404).json({ message: 'Perfil de comercio no encontrado.' });
      return;
    }

    const uploadedPhoto = getUploadedFileUrl(extractSingleFile(req));
    const { name, description, price, categoryId } = req.body;

    if (!uploadedPhoto) {
      res.status(400).json({ message: 'La foto del producto es requerida.' });
      return;
    }

    const parsedPrice = Number(price);
    if (
      !name?.trim() ||
      !description?.trim() ||
      !Number.isFinite(parsedPrice) ||
      parsedPrice <= 0 ||
      !isValidId(categoryId)
    ) {
      removeUploadedFileIfLocal(uploadedPhoto);
      res.status(400).json({
        message: 'Todos los campos del producto son requeridos y el precio debe ser mayor a 0.',
      });
      return;
    }

    const category = await CatalogModel.findCategoryById(String(categoryId));
    if (!category || category.commerceId !== commerceId) {
      removeUploadedFileIfLocal(uploadedPhoto);
      res.status(400).json({ message: 'La categoría seleccionada no pertenece a este comercio.' });
      return;
    }

    const id = await CatalogModel.createProduct({
      commerceId,
      categoryId: String(categoryId),
      name: name.trim(),
      description: description.trim(),
      price: parsedPrice,
      photo: uploadedPhoto,
    });

    res.status(201).json(await CatalogModel.findProductById(id));
  },

  async updateProduct(req, res) {
    const commerceId = req.user.commerceId;
    const id = String(req.params.id || '');
    const uploadedPhoto = getUploadedFileUrl(extractSingleFile(req));

    if (!isValidId(id)) {
      if (uploadedPhoto) removeUploadedFileIfLocal(uploadedPhoto);
      res.status(404).json({ message: 'Producto no encontrado.' });
      return;
    }

    const product = await CatalogModel.findProductById(id);
    if (!product) {
      if (uploadedPhoto) removeUploadedFileIfLocal(uploadedPhoto);
      res.status(404).json({ message: 'Producto no encontrado.' });
      return;
    }

    if (product.commerceId !== commerceId) {
      if (uploadedPhoto) removeUploadedFileIfLocal(uploadedPhoto);
      res.status(403).json({ message: 'No tienes permiso para editar este producto.' });
      return;
    }

    const { name, description, price, categoryId } = req.body;
    const parsedPrice = Number(price);

    if (
      !name?.trim() ||
      !description?.trim() ||
      !Number.isFinite(parsedPrice) ||
      parsedPrice <= 0 ||
      !isValidId(categoryId)
    ) {
      if (uploadedPhoto) removeUploadedFileIfLocal(uploadedPhoto);
      res.status(400).json({
        message: 'Nombre, descripción, precio válido y categoría son requeridos.',
      });
      return;
    }

    const category = await CatalogModel.findCategoryById(String(categoryId));
    if (!category || category.commerceId !== commerceId) {
      if (uploadedPhoto) removeUploadedFileIfLocal(uploadedPhoto);
      res.status(400).json({ message: 'La categoría seleccionada no pertenece a este comercio.' });
      return;
    }

    if (uploadedPhoto && product.photo) {
      removeUploadedFileIfLocal(product.photo);
    }

    await CatalogModel.updateProduct(id, {
      categoryId: String(categoryId),
      name: name.trim(),
      description: description.trim(),
      price: parsedPrice,
      photo: uploadedPhoto || undefined,
    });

    res.json(await CatalogModel.findProductById(id));
  },

  async deleteProduct(req, res) {
    const commerceId = req.user.commerceId;
    const id = String(req.params.id || '');
    if (!isValidId(id)) {
      res.status(404).json({ message: 'Producto no encontrado.' });
      return;
    }

    const product = await CatalogModel.findProductById(id);
    if (!product) {
      res.status(404).json({ message: 'Producto no encontrado.' });
      return;
    }

    if (product.commerceId !== commerceId) {
      res.status(403).json({ message: 'No tienes permiso para eliminar este producto.' });
      return;
    }

    if (product.photo) {
      removeUploadedFileIfLocal(product.photo);
    }

    await CatalogModel.deleteProduct(id);
    res.json({ message: 'Producto eliminado correctamente.' });
  },
};

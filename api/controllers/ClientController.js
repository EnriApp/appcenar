import { AddressModel } from '../models/AddressModel.js';
import { CatalogModel } from '../models/CatalogModel.js';
import { ConfigurationModel } from '../models/ConfigurationModel.js';
import { OrderModel } from '../models/OrderModel.js';
import { buildPaginatedResponse, isValidId, parseListQuery } from '../utils/queryHelpers.js';

export const ClientController = {
  async listCommerceTypes(req, res) {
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

  async listCommerces(req, res) {
    const query = parseListQuery(
      req.query,
      { name: 'name', createdAt: 'createdAt' },
      'name',
      'ASC'
    );

    const commerceTypeId =
      typeof req.query.commerceTypeId === 'string' && isValidId(req.query.commerceTypeId)
        ? req.query.commerceTypeId
        : undefined;

    const result = await CatalogModel.listActiveCommercesForClient({
      clientId: req.user.id,
      commerceTypeId,
      search: query.search,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
      sortOrder: query.sortOrder,
      limit: query.pageSize,
      offset: query.offset,
    });

    res.json(buildPaginatedResponse(result.rows, result.totalCount, query.page, query.pageSize));
  },

  async getCommerceCatalog(req, res) {
    const commerceId = String(req.params.commerceId || '');
    if (!isValidId(commerceId)) {
      res.status(400).json({ message: 'ID de comercio inválido.' });
      return;
    }

    const catalog = await CatalogModel.getCommerceCatalogForClient(commerceId, req.user.id);
    if (!catalog) {
      res.status(404).json({ message: 'Comercio no encontrado o inactivo.' });
      return;
    }

    res.json(catalog);
  },

  async listAddresses(req, res) {
    const query = parseListQuery(
      req.query,
      { name: 'name', createdAt: 'createdAt' },
      'createdAt',
      'DESC'
    );

    const result = await AddressModel.listByClient({
      clientId: req.user.id,
      search: query.search,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
      sortOrder: query.sortOrder,
      limit: query.pageSize,
      offset: query.offset,
    });

    res.json(buildPaginatedResponse(result.rows, result.totalCount, query.page, query.pageSize));
  },

  async getAddressById(req, res) {
    const id = String(req.params.id || '');
    if (!isValidId(id)) {
      res.status(404).json({ message: 'Dirección no encontrada.' });
      return;
    }

    const address = await AddressModel.findById(id);
    if (!address) {
      res.status(404).json({ message: 'Dirección no encontrada.' });
      return;
    }
    if (address.clientId !== req.user.id) {
      res.status(403).json({ message: 'No tienes permiso para acceder a esta dirección.' });
      return;
    }
    res.json(address);
  },

  async createAddress(req, res) {
    const { name, description } = req.body;
    const id = await AddressModel.create({
      clientId: req.user.id,
      name: name.trim(),
      description: description.trim(),
    });
    const created = await AddressModel.findById(id);
    res.status(201).json(created);
  },

  async updateAddress(req, res) {
    const id = String(req.params.id || '');
    if (!isValidId(id)) {
      res.status(404).json({ message: 'Dirección no encontrada.' });
      return;
    }

    const address = await AddressModel.findById(id);
    if (!address) {
      res.status(404).json({ message: 'Dirección no encontrada.' });
      return;
    }
    if (address.clientId !== req.user.id) {
      res.status(403).json({ message: 'No tienes permiso para modificar esta dirección.' });
      return;
    }

    const { name, description } = req.body;
    await AddressModel.update(id, { name: name.trim(), description: description.trim() });
    res.json(await AddressModel.findById(id));
  },

  async deleteAddress(req, res) {
    const id = String(req.params.id || '');
    if (!isValidId(id)) {
      res.status(404).json({ message: 'Dirección no encontrada.' });
      return;
    }

    const address = await AddressModel.findById(id);
    if (!address) {
      res.status(404).json({ message: 'Dirección no encontrada.' });
      return;
    }
    if (address.clientId !== req.user.id) {
      res.status(403).json({ message: 'No tienes permiso para eliminar esta dirección.' });
      return;
    }

    await AddressModel.delete(id);
    res.json({ message: 'Dirección eliminada correctamente.' });
  },

  async listFavorites(req, res) {
    const query = parseListQuery(
      req.query,
      { name: 'name', createdAt: 'favoritedAt' },
      'name',
      'ASC'
    );

    const result = await CatalogModel.listFavoritesByClient({
      clientId: req.user.id,
      search: query.search,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
      sortOrder: query.sortOrder,
      limit: query.pageSize,
      offset: query.offset,
    });

    res.json(buildPaginatedResponse(result.rows, result.totalCount, query.page, query.pageSize));
  },

  async addFavorite(req, res) {
    const commerceId = String(req.params.commerceId || req.body?.commerceId || '');
    if (!isValidId(commerceId)) {
      res.status(400).json({ message: 'ID de comercio inválido.' });
      return;
    }

    const commerce = await CatalogModel.findActiveCommerceById(commerceId);
    if (!commerce) {
      res.status(404).json({ message: 'El comercio no existe o se encuentra inactivo.' });
      return;
    }

    const { inserted } = await CatalogModel.addFavorite(req.user.id, commerceId);
    if (!inserted) {
      res.status(409).json({ message: 'Este comercio ya está en tus favoritos.' });
      return;
    }

    res.status(201).json({ message: 'Comercio agregado a favoritos.', commerceId });
  },

  async removeFavorite(req, res) {
    const commerceId = String(req.params.commerceId || '');
    if (!isValidId(commerceId)) {
      res.status(400).json({ message: 'ID de comercio inválido.' });
      return;
    }

    const removed = await CatalogModel.removeFavorite(req.user.id, commerceId);
    if (!removed) {
      res.status(404).json({ message: 'El comercio no estaba en tus favoritos.' });
      return;
    }

    res.json({ message: 'Comercio removido de favoritos.', commerceId });
  },

  async createOrder(req, res) {
    const { addressId, items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ message: 'El pedido debe contener al menos un producto.' });
      return;
    }

    if (!isValidId(addressId)) {
      res.status(400).json({ message: 'La dirección seleccionada no es válida o no te pertenece.' });
      return;
    }

    const address = await AddressModel.findById(String(addressId));
    if (!address || address.clientId !== req.user.id) {
      res.status(400).json({ message: 'La dirección seleccionada no es válida o no te pertenece.' });
      return;
    }

    let commerceId = null;
    let subtotal = 0;
    const normalizedItems = [];

    for (const item of items) {
      const productId = String(item.productId || '');
      const quantity = Number(item.quantity);

      if (!isValidId(productId) || !Number.isInteger(quantity) || quantity <= 0) {
        res.status(400).json({
          message: 'Cada producto del pedido debe tener un ID válido y cantidad entera mayor que 0.',
        });
        return;
      }

      const product = await CatalogModel.findProductById(productId);
      if (!product || !product.isActive) {
        res.status(404).json({ message: `El producto ${productId} no existe o está inactivo.` });
        return;
      }

      const activeCommerce = await CatalogModel.findActiveCommerceById(product.commerceId);
      if (!activeCommerce) {
        res.status(400).json({ message: 'El comercio del producto no está activo.' });
        return;
      }

      if (commerceId === null) {
        commerceId = product.commerceId;
      } else if (commerceId !== product.commerceId) {
        res.status(400).json({
          message: 'Todos los productos de un pedido deben pertenecer al mismo comercio.',
        });
        return;
      }

      const lineTotal = Number((product.price * quantity).toFixed(2));
      subtotal = Number((subtotal + lineTotal).toFixed(2));
      normalizedItems.push({
        productId: product.id,
        productName: product.name,
        productPhoto: product.photo,
        unitPrice: product.price,
        quantity,
        lineTotal,
      });
    }

    if (!commerceId) {
      res.status(400).json({ message: 'No se pudo determinar el comercio del pedido.' });
      return;
    }

    const itbisRate = await ConfigurationModel.getItbisRate();
    const itbisAmount = Number(((subtotal * itbisRate) / 100).toFixed(2));
    const total = Number((subtotal + itbisAmount).toFixed(2));

    const orderId = await OrderModel.createOrder({
      clientId: req.user.id,
      commerceId,
      addressId: address.id,
      addressName: address.name,
      addressDescription: address.description,
      subtotal,
      itbisRate,
      itbisAmount,
      total,
      items: normalizedItems,
    });

    const created = await OrderModel.findClientOrderDetail(orderId, req.user.id);
    res.status(201).json(created);
  },

  async listOrders(req, res) {
    const query = parseListQuery(
      req.query,
      { createdAt: 'createdAt', total: 'total', status: 'status' },
      'createdAt',
      'DESC'
    );
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;

    const result = await OrderModel.listClientOrders({
      clientId: req.user.id,
      status,
      search: query.search,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
      sortOrder: query.sortOrder,
      limit: query.pageSize,
      offset: query.offset,
    });

    res.json(buildPaginatedResponse(result.rows, result.totalCount, query.page, query.pageSize));
  },

  async getOrderDetail(req, res) {
    const orderId = String(req.params.id || '');
    if (!isValidId(orderId)) {
      res.status(404).json({ message: 'Pedido no encontrado.' });
      return;
    }

    const order = await OrderModel.findClientOrderDetail(orderId, req.user.id);
    if (!order) {
      res.status(404).json({ message: 'Pedido no encontrado.' });
      return;
    }
    res.json(order);
  },

  async getCurrentItbis(_req, res) {
    const rate = await ConfigurationModel.getItbisRate();
    res.json({ key: 'ITBIS', value: rate });
  },
};

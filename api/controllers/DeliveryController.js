import { OrderModel } from '../models/OrderModel.js';
import { buildPaginatedResponse, isValidId, parseListQuery } from '../utils/queryHelpers.js';

export const DeliveryController = {
  async listOrders(req, res) {
    const query = parseListQuery(
      req.query,
      { createdAt: 'createdAt', status: 'status', total: 'total' },
      'createdAt',
      'DESC'
    );
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;

    const result = await OrderModel.listDeliveryOrders({
      deliveryId: req.user.id,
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
    const orderId = String(req.params.id || '');
    if (!isValidId(orderId)) {
      res.status(404).json({ message: 'Pedido no encontrado o no asignado a este delivery.' });
      return;
    }

    const detail = await OrderModel.findDeliveryOrderDetail(orderId, req.user.id);
    if (!detail) {
      res.status(404).json({ message: 'Pedido no encontrado o no asignado a este delivery.' });
      return;
    }

    res.json(detail);
  },

  async completeOrder(req, res) {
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

    if (rawOrder.deliveryId !== req.user.id) {
      res.status(403).json({ message: 'Solo el delivery asignado puede completar este pedido.' });
      return;
    }

    if (rawOrder.status !== 'InProgress') {
      res.status(400).json({ message: 'Solo se pueden completar pedidos en estado InProgress.' });
      return;
    }

    await OrderModel.completeOrderByDelivery(orderId, req.user.id);
    const updated = await OrderModel.findDeliveryOrderDetail(orderId, req.user.id);
    res.json({
      message: 'Pedido completado. Ahora estás disponible para nuevas asignaciones.',
      order: updated,
    });
  },
};

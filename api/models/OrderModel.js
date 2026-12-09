import { escapeRegex, isValidId, toObjectId } from '../utils/queryHelpers.js';
import { Commerce, Order, Product, User } from './schemas.js';

function mapOrderItem(item) {
  return {
    id: item._id.toString(),
    productId: item.productId.toString(),
    productName: item.productName,
    productPhoto: item.productPhoto || '',
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    lineTotal: item.lineTotal,
  };
}

function sumOrderProductCount(items = []) {
  return items.reduce((acc, item) => acc + (Number(item.quantity) || 0), 0);
}

export const OrderModel = {
  async createOrder(data) {
    const created = await Order.create({
      clientId: toObjectId(data.clientId),
      commerceId: toObjectId(data.commerceId),
      deliveryId: null,
      addressId: data.addressId ? toObjectId(data.addressId) : null,
      addressName: data.addressName,
      addressDescription: data.addressDescription,
      status: 'Pending',
      subtotal: data.subtotal,
      itbisRate: data.itbisRate,
      itbisAmount: data.itbisAmount,
      total: data.total,
      items: data.items.map((item) => ({
        productId: toObjectId(item.productId),
        productName: item.productName,
        productPhoto: item.productPhoto || '',
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        lineTotal: item.lineTotal,
      })),
    });
    return created._id.toString();
  },

  async listClientOrders(params) {
    const filter = { clientId: toObjectId(params.clientId) };
    if (params.status) {
      filter.status = params.status;
    }

    if (params.search) {
      const matchingCommerces = await Commerce.find({
        name: new RegExp(escapeRegex(params.search), 'i'),
      })
        .select('_id')
        .lean();
      filter.commerceId = { $in: matchingCommerces.map((c) => c._id) };
    }

    const [totalCount, orders] = await Promise.all([
      Order.countDocuments(filter),
      Order.find(filter)
        .sort({ [params.sortBy]: params.sortOrder, _id: -1 })
        .skip(params.offset)
        .limit(params.limit)
        .lean(),
    ]);

    const commerceIds = [...new Set(orders.map((o) => o.commerceId))];
    const commerces = commerceIds.length
      ? await Commerce.find({ _id: { $in: commerceIds } }).select('name logo').lean()
      : [];
    const commerceMap = new Map(commerces.map((c) => [c._id.toString(), c]));

    const rows = orders.map((o) => {
      const comp = commerceMap.get(o.commerceId.toString());
      return {
        id: o._id.toString(),
        status: o.status,
        subtotal: o.subtotal,
        itbisRate: o.itbisRate,
        itbisAmount: o.itbisAmount,
        total: o.total,
        createdAt: o.createdAt instanceof Date ? o.createdAt.toISOString() : o.createdAt,
        commerceId: o.commerceId.toString(),
        commerceName: comp?.name || '',
        commerceLogo: comp?.logo || '',
        productCount: sumOrderProductCount(o.items),
      };
    });

    return { totalCount, rows };
  },

  async findClientOrderDetail(orderId, clientId) {
    if (!isValidId(orderId)) return null;
    const order = await Order.findOne({
      _id: toObjectId(orderId),
      clientId: toObjectId(clientId),
    }).lean();
    if (!order) return null;

    const commerce = await Commerce.findById(order.commerceId).select('name logo').lean();
    return {
      id: order._id.toString(),
      clientId: order.clientId.toString(),
      commerceId: order.commerceId.toString(),
      status: order.status,
      addressName: order.addressName,
      addressDescription: order.addressDescription,
      subtotal: order.subtotal,
      itbisRate: order.itbisRate,
      itbisAmount: order.itbisAmount,
      total: order.total,
      createdAt: order.createdAt instanceof Date ? order.createdAt.toISOString() : order.createdAt,
      commerceName: commerce?.name || '',
      commerceLogo: commerce?.logo || '',
      items: (order.items || []).map(mapOrderItem),
    };
  },

  async listCommerceOrders(params) {
    const filter = { commerceId: toObjectId(params.commerceId) };
    if (params.status) {
      filter.status = params.status;
    }

    if (params.search) {
      const regex = new RegExp(escapeRegex(params.search), 'i');
      const matchingUsers = await User.find({
        roleName: 'Client',
        $or: [{ firstName: regex }, { lastName: regex }],
      })
        .select('_id')
        .lean();
      filter.clientId = { $in: matchingUsers.map((u) => u._id) };
    }

    const sortSpec = params.sortBy
      ? { [params.sortBy]: params.sortOrder, _id: -1 }
      : { createdAt: -1, _id: -1 };

    const [totalCount, orders, availableDelivery] = await Promise.all([
      Order.countDocuments(filter),
      Order.find(filter).sort(sortSpec).skip(params.offset).limit(params.limit).lean(),
      User.findOne({ roleName: 'Delivery', isActive: true, isAvailable: true })
        .select('_id')
        .lean(),
    ]);

    const hasAvailableDelivery = Boolean(availableDelivery);
    const clientIds = [...new Set(orders.map((o) => o.clientId))];
    const [commerce, clients] = await Promise.all([
      Commerce.findById(params.commerceId).select('name logo').lean(),
      clientIds.length
        ? User.find({ _id: { $in: clientIds } }).select('firstName lastName').lean()
        : Promise.resolve([]),
    ]);
    const clientMap = new Map(clients.map((u) => [u._id.toString(), `${u.firstName} ${u.lastName}`]));

    const rows = orders.map((o) => ({
      id: o._id.toString(),
      status: o.status,
      subtotal: o.subtotal,
      itbisRate: o.itbisRate,
      itbisAmount: o.itbisAmount,
      total: o.total,
      createdAt: o.createdAt instanceof Date ? o.createdAt.toISOString() : o.createdAt,
      commerceId: o.commerceId.toString(),
      commerceName: commerce?.name || '',
      commerceLogo: commerce?.logo || '',
      clientName: clientMap.get(o.clientId.toString()) || '',
      productCount: sumOrderProductCount(o.items),
      canAssignDelivery: o.status === 'Pending' && hasAvailableDelivery,
      hasAvailableDelivery,
    }));

    return { totalCount, rows };
  },

  async findCommerceOrderDetail(orderId, commerceId) {
    if (!isValidId(orderId)) return null;
    const order = await Order.findOne({
      _id: toObjectId(orderId),
      commerceId: toObjectId(commerceId),
    }).lean();
    if (!order) return null;

    const [commerce, client, delivery, availableDelivery] = await Promise.all([
      Commerce.findById(order.commerceId).select('name logo').lean(),
      User.findById(order.clientId).select('firstName lastName').lean(),
      order.deliveryId ? User.findById(order.deliveryId).select('firstName lastName').lean() : null,
      User.findOne({ roleName: 'Delivery', isActive: true, isAvailable: true })
        .select('_id')
        .lean(),
    ]);

    return {
      id: order._id.toString(),
      commerceId: order.commerceId.toString(),
      deliveryId: order.deliveryId ? order.deliveryId.toString() : null,
      status: order.status,
      addressName: order.addressName,
      addressDescription: order.addressDescription,
      subtotal: order.subtotal,
      itbisRate: order.itbisRate,
      itbisAmount: order.itbisAmount,
      total: order.total,
      createdAt: order.createdAt instanceof Date ? order.createdAt.toISOString() : order.createdAt,
      commerceName: commerce?.name || '',
      commerceLogo: commerce?.logo || '',
      clientName: client ? `${client.firstName} ${client.lastName}` : '',
      deliveryName: delivery ? `${delivery.firstName} ${delivery.lastName}` : null,
      canAssignDelivery: order.status === 'Pending' && Boolean(availableDelivery),
      hasAvailableDelivery: Boolean(availableDelivery),
      items: (order.items || []).map(mapOrderItem),
    };
  },

  async findOrderRawById(orderId) {
    if (!isValidId(orderId)) return null;
    const doc = await Order.findById(orderId).lean();
    if (!doc) return null;
    return {
      ...doc,
      id: doc._id.toString(),
      clientId: doc.clientId.toString(),
      commerceId: doc.commerceId.toString(),
      deliveryId: doc.deliveryId ? doc.deliveryId.toString() : null,
    };
  },

  async assignDeliveryToOrder(orderId) {
    // Atomically reserve the earliest active available delivery user
    const delivery = await User.findOneAndUpdate(
      { roleName: 'Delivery', isActive: true, isAvailable: true },
      { $set: { isAvailable: false, updatedAt: new Date() } },
      { sort: { _id: 1 }, returnDocument: 'before' }
    ).lean();

    if (!delivery) {
      return { success: false, reason: 'NO_DELIVERY' };
    }

    const updatedOrder = await Order.findOneAndUpdate(
      { _id: orderId, status: 'Pending' },
      { $set: { deliveryId: delivery._id, status: 'InProgress', updatedAt: new Date() } },
      { returnDocument: 'after' }
    ).lean();

    if (!updatedOrder) {
      // Restore delivery availability if order state changed concurrently
      await User.updateOne(
        { _id: delivery._id },
        { $set: { isAvailable: true, updatedAt: new Date() } }
      );
      return { success: false, reason: 'ORDER_NOT_PENDING' };
    }

    return {
      success: true,
      deliveryId: delivery._id.toString(),
      deliveryName: `${delivery.firstName} ${delivery.lastName}`,
    };
  },

  async listDeliveryOrders(params) {
    const filter = { deliveryId: toObjectId(params.deliveryId) };
    if (params.status) {
      filter.status = params.status;
    }

    if (params.search) {
      const matchingCommerces = await Commerce.find({
        name: new RegExp(escapeRegex(params.search), 'i'),
      })
        .select('_id')
        .lean();
      filter.commerceId = { $in: matchingCommerces.map((c) => c._id) };
    }

    const sortSpec = params.sortBy
      ? { [params.sortBy]: params.sortOrder, _id: -1 }
      : { createdAt: -1, _id: -1 };

    const [totalCount, orders] = await Promise.all([
      Order.countDocuments(filter),
      Order.find(filter).sort(sortSpec).skip(params.offset).limit(params.limit).lean(),
    ]);

    const commerceIds = [...new Set(orders.map((o) => o.commerceId))];
    const commerces = commerceIds.length
      ? await Commerce.find({ _id: { $in: commerceIds } }).select('name logo').lean()
      : [];
    const commerceMap = new Map(commerces.map((c) => [c._id.toString(), c]));

    const rows = orders.map((o) => {
      const comp = commerceMap.get(o.commerceId.toString());
      return {
        id: o._id.toString(),
        status: o.status,
        total: o.total,
        createdAt: o.createdAt instanceof Date ? o.createdAt.toISOString() : o.createdAt,
        commerceId: o.commerceId.toString(),
        commerceName: comp?.name || '',
        commerceLogo: comp?.logo || '',
        productCount: sumOrderProductCount(o.items),
      };
    });

    return { totalCount, rows };
  },

  async findDeliveryOrderDetail(orderId, deliveryId) {
    if (!isValidId(orderId)) return null;
    const order = await Order.findOne({
      _id: toObjectId(orderId),
      deliveryId: toObjectId(deliveryId),
    }).lean();
    if (!order) return null;

    const commerce = await Commerce.findById(order.commerceId).select('name logo').lean();
    const isInProgress = order.status === 'InProgress';

    return {
      id: order._id.toString(),
      deliveryId: order.deliveryId.toString(),
      status: order.status,
      subtotal: order.subtotal,
      itbisRate: order.itbisRate,
      itbisAmount: order.itbisAmount,
      total: order.total,
      createdAt: order.createdAt instanceof Date ? order.createdAt.toISOString() : order.createdAt,
      commerceName: commerce?.name || '',
      commerceLogo: commerce?.logo || '',
      deliveryAddress: isInProgress
        ? {
            name: order.addressName,
            description: order.addressDescription,
          }
        : null,
      items: (order.items || []).map(mapOrderItem),
    };
  },

  async completeOrderByDelivery(orderId, deliveryId) {
    await Order.updateOne(
      { _id: orderId, deliveryId: toObjectId(deliveryId) },
      { $set: { status: 'Completed', updatedAt: new Date() } }
    );
    await User.updateOne(
      { _id: deliveryId },
      { $set: { isAvailable: true, updatedAt: new Date() } }
    );
  },

  async getAdminDashboardMetrics() {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [totalOrders, todayOrders, roleCountsAgg, totalProducts] = await Promise.all([
      Order.countDocuments(),
      Order.countDocuments({ createdAt: { $gte: startOfToday } }),
      User.aggregate([
        {
          $group: {
            _id: { roleName: '$roleName', isActive: '$isActive' },
            count: { $sum: 1 },
          },
        },
      ]),
      Product.countDocuments(),
    ]);

    const getCounts = (roleName) => {
      const active =
        roleCountsAgg.find((r) => r._id.roleName === roleName && r._id.isActive === true)?.count || 0;
      const inactive =
        roleCountsAgg.find((r) => r._id.roleName === roleName && r._id.isActive === false)?.count ||
        0;
      return { active, inactive };
    };

    return {
      totalOrders,
      todayOrders,
      commerces: getCounts('Commerce'),
      clients: getCounts('Client'),
      deliveries: getCounts('Delivery'),
      totalProducts,
    };
  },
};

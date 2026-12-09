import { escapeRegex, isValidId, toObjectId } from '../utils/queryHelpers.js';
import {
  AuthToken,
  Category,
  Commerce,
  CommerceType,
  Favorite,
  Order,
  Product,
  User,
} from './schemas.js';

function mapCommerceType(doc, counts = {}) {
  if (!doc) return null;
  const id = doc._id.toString();
  return {
    id,
    name: doc.name,
    description: doc.description || '',
    icon: doc.icon || '',
    commerceCount: counts.commerceCount ?? 0,
    activeCommerceCount: counts.activeCommerceCount ?? 0,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : doc.updatedAt,
  };
}

function mapCategory(doc, productCount = 0) {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    commerceId: doc.commerceId.toString(),
    name: doc.name,
    description: doc.description,
    productCount,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : doc.updatedAt,
  };
}

function mapProduct(doc, categoryName = '') {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    commerceId: doc.commerceId.toString(),
    categoryId: doc.categoryId.toString(),
    categoryName,
    name: doc.name,
    description: doc.description,
    price: doc.price,
    photo: doc.photo || '',
    isActive: Boolean(doc.isActive),
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : doc.updatedAt,
  };
}

export const CatalogModel = {
  async listCommerceTypes(params) {
    const filter = {};
    if (params.search) {
      const regex = new RegExp(escapeRegex(params.search), 'i');
      filter.$or = [{ name: regex }, { description: regex }];
    }

    const [allTypes, allCommerces, activeUsers] = await Promise.all([
      CommerceType.find(filter).lean(),
      Commerce.find().select('commerceTypeId userId').lean(),
      User.find({ roleName: 'Commerce', isActive: true }).select('_id').lean(),
    ]);

    const activeUserSet = new Set(activeUsers.map((u) => u._id.toString()));
    const countMap = new Map();
    const activeCountMap = new Map();

    for (const c of allCommerces) {
      const tid = c.commerceTypeId.toString();
      countMap.set(tid, (countMap.get(tid) || 0) + 1);
      if (activeUserSet.has(c.userId.toString())) {
        activeCountMap.set(tid, (activeCountMap.get(tid) || 0) + 1);
      }
    }

    let mapped = allTypes.map((t) =>
      mapCommerceType(t, {
        commerceCount: countMap.get(t._id.toString()) || 0,
        activeCommerceCount: activeCountMap.get(t._id.toString()) || 0,
      })
    );

    if (params.hasCommerces === 'true' || params.hasCommerces === '1') {
      mapped = mapped.filter((t) => t.commerceCount > 0);
    } else if (params.hasCommerces === 'false' || params.hasCommerces === '0') {
      mapped = mapped.filter((t) => t.commerceCount === 0);
    }

    const dir = params.sortOrder || 1;
    mapped.sort((a, b) => {
      if (params.sortBy === 'commerceCount') {
        return dir * (a.commerceCount - b.commerceCount) || a.name.localeCompare(b.name);
      }
      if (params.sortBy === 'createdAt') {
        return dir * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      }
      return dir * a.name.localeCompare(b.name);
    });

    const totalCount = mapped.length;
    const rows = mapped.slice(params.offset, params.offset + params.limit);
    return { totalCount, rows };
  },

  async findCommerceTypeById(id) {
    if (!isValidId(id)) return null;
    const doc = await CommerceType.findById(id).lean();
    if (!doc) return null;
    const commerceCount = await Commerce.countDocuments({ commerceTypeId: doc._id });
    return mapCommerceType(doc, { commerceCount });
  },

  async createCommerceType(data) {
    const created = await CommerceType.create({
      name: String(data.name).trim(),
      description: String(data.description || '').trim(),
      icon: data.icon || '',
    });
    return created._id.toString();
  },

  async updateCommerceType(id, data) {
    if (!isValidId(id)) return;
    const setFields = {
      name: String(data.name).trim(),
      description: String(data.description ?? '').trim(),
      updatedAt: new Date(),
    };
    if (data.icon) {
      setFields.icon = data.icon;
    }
    await CommerceType.updateOne({ _id: id }, { $set: setFields });
  },

  async hardDeleteCommerceTypeCascade(id) {
    if (!isValidId(id)) return { uploadedUrls: [] };
    const typeObjectId = toObjectId(id);

    const commerces = await Commerce.find({ commerceTypeId: typeObjectId }).lean();
    const commerceIds = commerces.map((c) => c._id);
    const commerceUserIds = commerces.map((c) => c.userId);

    const products = commerceIds.length
      ? await Product.find({ commerceId: { $in: commerceIds } }).select('photo').lean()
      : [];
    const productPhotos = products.map((p) => p.photo).filter(Boolean);

    const inProgressOrders = commerceIds.length
      ? await Order.find({
          commerceId: { $in: commerceIds },
          status: 'InProgress',
          deliveryId: { $ne: null },
        })
          .select('deliveryId')
          .lean()
      : [];
    const deliveryIds = [...new Set(inProgressOrders.map((o) => o.deliveryId))];

    if (commerceIds.length > 0) {
      await Promise.all([
        Order.deleteMany({ commerceId: { $in: commerceIds } }),
        Favorite.deleteMany({ commerceId: { $in: commerceIds } }),
        Product.deleteMany({ commerceId: { $in: commerceIds } }),
        Category.deleteMany({ commerceId: { $in: commerceIds } }),
        Commerce.deleteMany({ _id: { $in: commerceIds } }),
      ]);
    }

    if (commerceUserIds.length > 0) {
      await Promise.all([
        AuthToken.deleteMany({ userId: { $in: commerceUserIds } }),
        User.deleteMany({ _id: { $in: commerceUserIds } }),
      ]);
    }

    if (deliveryIds.length > 0) {
      await User.updateMany(
        { _id: { $in: deliveryIds } },
        { $set: { isAvailable: true, updatedAt: new Date() } }
      );
    }

    await CommerceType.deleteOne({ _id: typeObjectId });

    const uploadedUrls = [
      ...commerces.map((c) => c.logo).filter(Boolean),
      ...productPhotos,
    ];
    return { uploadedUrls };
  },

  async createCommerceProfile(data) {
    const created = await Commerce.create({
      userId: toObjectId(data.userId),
      commerceTypeId: toObjectId(data.commerceTypeId),
      name: String(data.name).trim(),
      phone: String(data.phone).trim(),
      email: String(data.email).trim(),
      logo: data.logo || '',
      openingTime: String(data.openingTime).trim(),
      closingTime: String(data.closingTime).trim(),
    });
    return created._id.toString();
  },

  async findCommerceByUserId(userId) {
    if (!isValidId(userId)) return null;
    const commerce = await Commerce.findOne({ userId: toObjectId(userId) }).lean();
    if (!commerce) return null;
    const [ct, user] = await Promise.all([
      CommerceType.findById(commerce.commerceTypeId).lean(),
      User.findById(commerce.userId).select('isActive').lean(),
    ]);
    return {
      id: commerce._id.toString(),
      userId: commerce.userId.toString(),
      commerceTypeId: commerce.commerceTypeId.toString(),
      commerceTypeName: ct?.name || '',
      name: commerce.name,
      phone: commerce.phone,
      email: commerce.email,
      logo: commerce.logo || '',
      openingTime: commerce.openingTime,
      closingTime: commerce.closingTime,
      userIsActive: Boolean(user?.isActive),
    };
  },

  async findActiveCommerceById(commerceId) {
    if (!isValidId(commerceId)) return null;
    const commerce = await Commerce.findById(commerceId).lean();
    if (!commerce) return null;
    const user = await User.findOne({ _id: commerce.userId, isActive: true }).select('_id').lean();
    if (!user) return null;
    const ct = await CommerceType.findById(commerce.commerceTypeId).lean();
    return {
      id: commerce._id.toString(),
      userId: commerce.userId.toString(),
      commerceTypeId: commerce.commerceTypeId.toString(),
      commerceTypeName: ct?.name || '',
      name: commerce.name,
      phone: commerce.phone,
      email: commerce.email,
      logo: commerce.logo || '',
      openingTime: commerce.openingTime,
      closingTime: commerce.closingTime,
    };
  },

  async updateCommerceProfile(userId, data) {
    if (!isValidId(userId)) return;
    const email = String(data.email).trim();
    const phone = String(data.phone).trim();

    await User.updateOne(
      { _id: userId },
      {
        $set: {
          phone,
          email,
          emailLower: email.toLowerCase(),
          updatedAt: new Date(),
        },
      }
    );

    const setCommerce = {
      phone,
      email,
      openingTime: String(data.openingTime).trim(),
      closingTime: String(data.closingTime).trim(),
      updatedAt: new Date(),
    };
    if (data.logo) {
      setCommerce.logo = data.logo;
    }

    await Commerce.updateOne({ userId: toObjectId(userId) }, { $set: setCommerce });
  },

  async listActiveCommercesForClient(params) {
    const activeUsers = await User.find({ roleName: 'Commerce', isActive: true })
      .select('_id')
      .lean();
    const activeUserIds = activeUsers.map((u) => u._id);

    const filter = { userId: { $in: activeUserIds } };
    if (params.commerceTypeId) {
      if (!isValidId(params.commerceTypeId)) {
        return { totalCount: 0, rows: [] };
      }
      filter.commerceTypeId = toObjectId(params.commerceTypeId);
    }

    if (params.search) {
      filter.name = new RegExp(escapeRegex(params.search), 'i');
    }

    const [totalCount, commerces, favorites, types] = await Promise.all([
      Commerce.countDocuments(filter),
      Commerce.find(filter)
        .sort({ [params.sortBy]: params.sortOrder, _id: 1 })
        .skip(params.offset)
        .limit(params.limit)
        .lean(),
      Favorite.find({ clientId: toObjectId(params.clientId) })
        .select('commerceId')
        .lean(),
      CommerceType.find().select('name').lean(),
    ]);

    const favSet = new Set(favorites.map((f) => f.commerceId.toString()));
    const typeMap = new Map(types.map((t) => [t._id.toString(), t.name]));

    const rows = commerces.map((c) => {
      const id = c._id.toString();
      return {
        id,
        name: c.name,
        phone: c.phone,
        email: c.email,
        logo: c.logo || '',
        openingTime: c.openingTime,
        closingTime: c.closingTime,
        commerceTypeId: c.commerceTypeId.toString(),
        commerceTypeName: typeMap.get(c.commerceTypeId.toString()) || '',
        isFavorite: favSet.has(id),
      };
    });

    return { totalCount, rows };
  },

  async getCommerceCatalogForClient(commerceId, clientId) {
    const commerce = await this.findActiveCommerceById(commerceId);
    if (!commerce) return null;

    const [fav, categories, activeProducts] = await Promise.all([
      Favorite.findOne({
        clientId: toObjectId(clientId),
        commerceId: toObjectId(commerceId),
      })
        .select('_id')
        .lean(),
      Category.find({ commerceId: toObjectId(commerceId) }).sort({ name: 1 }).lean(),
      Product.find({ commerceId: toObjectId(commerceId), isActive: true }).sort({ name: 1 }).lean(),
    ]);

    const groupedCategories = categories
      .map((category) => {
        const catId = category._id.toString();
        const products = activeProducts
          .filter((p) => p.categoryId.toString() === catId)
          .map((p) => ({
            id: p._id.toString(),
            categoryId: catId,
            name: p.name,
            description: p.description,
            price: p.price,
            photo: p.photo || '',
          }));
        return {
          id: catId,
          name: category.name,
          description: category.description,
          products,
        };
      })
      .filter((cat) => cat.products.length > 0);

    return {
      commerce: {
        ...commerce,
        isFavorite: Boolean(fav),
      },
      categories: groupedCategories,
    };
  },

  async listCategoriesByCommerce(params) {
    const filter = { commerceId: toObjectId(params.commerceId) };
    if (params.search) {
      const regex = new RegExp(escapeRegex(params.search), 'i');
      filter.$or = [{ name: regex }, { description: regex }];
    }

    const [totalCount, docs] = await Promise.all([
      Category.countDocuments(filter),
      Category.find(filter)
        .sort({ [params.sortBy]: params.sortOrder, _id: 1 })
        .skip(params.offset)
        .limit(params.limit)
        .lean(),
    ]);

    const catIds = docs.map((d) => d._id);
    const countsAgg = catIds.length
      ? await Product.aggregate([
          { $match: { categoryId: { $in: catIds } } },
          { $group: { _id: '$categoryId', count: { $sum: 1 } } },
        ])
      : [];
    const countMap = new Map(countsAgg.map((r) => [r._id.toString(), r.count]));

    return {
      totalCount,
      rows: docs.map((d) => mapCategory(d, countMap.get(d._id.toString()) || 0)),
    };
  },

  async findCategoryById(id) {
    if (!isValidId(id)) return null;
    const doc = await Category.findById(id).lean();
    if (!doc) return null;
    const productCount = await Product.countDocuments({ categoryId: doc._id });
    return mapCategory(doc, productCount);
  },

  async createCategory(data) {
    const created = await Category.create({
      commerceId: toObjectId(data.commerceId),
      name: String(data.name).trim(),
      description: String(data.description).trim(),
    });
    return created._id.toString();
  },

  async updateCategory(id, data) {
    if (!isValidId(id)) return;
    await Category.updateOne(
      { _id: id },
      {
        $set: {
          name: String(data.name).trim(),
          description: String(data.description).trim(),
          updatedAt: new Date(),
        },
      }
    );
  },

  async deleteCategory(id) {
    if (!isValidId(id)) return { productPhotos: [] };
    const products = await Product.find({ categoryId: toObjectId(id) }).select('photo').lean();
    const productPhotos = products.map((p) => p.photo).filter(Boolean);
    await Promise.all([
      Product.deleteMany({ categoryId: toObjectId(id) }),
      Category.deleteOne({ _id: id }),
    ]);
    return { productPhotos };
  },

  async listProductsByCommerce(params) {
    const filter = { commerceId: toObjectId(params.commerceId) };
    if (params.categoryId && isValidId(params.categoryId)) {
      filter.categoryId = toObjectId(params.categoryId);
    }

    if (params.isActiveFilter === 'true' || params.isActiveFilter === '1') {
      filter.isActive = true;
    } else if (params.isActiveFilter === 'false' || params.isActiveFilter === '0') {
      filter.isActive = false;
    }

    if (params.search) {
      const regex = new RegExp(escapeRegex(params.search), 'i');
      filter.$or = [{ name: regex }, { description: regex }];
    }

    const [totalCount, docs, categories] = await Promise.all([
      Product.countDocuments(filter),
      Product.find(filter)
        .sort({ [params.sortBy]: params.sortOrder, _id: 1 })
        .skip(params.offset)
        .limit(params.limit)
        .lean(),
      Category.find({ commerceId: toObjectId(params.commerceId) }).select('name').lean(),
    ]);

    const catMap = new Map(categories.map((c) => [c._id.toString(), c.name]));
    return {
      totalCount,
      rows: docs.map((p) => mapProduct(p, catMap.get(p.categoryId.toString()) || '')),
    };
  },

  async findProductById(id) {
    if (!isValidId(id)) return undefined;
    const doc = await Product.findById(id).lean();
    if (!doc) return undefined;
    const cat = await Category.findById(doc.categoryId).select('name').lean();
    return mapProduct(doc, cat?.name || '');
  },

  async createProduct(data) {
    const created = await Product.create({
      commerceId: toObjectId(data.commerceId),
      categoryId: toObjectId(data.categoryId),
      name: String(data.name).trim(),
      description: String(data.description).trim(),
      price: Number(data.price),
      photo: data.photo || '',
      isActive: true,
    });
    return created._id.toString();
  },

  async updateProduct(id, data) {
    if (!isValidId(id)) return;
    const setFields = {
      categoryId: toObjectId(data.categoryId),
      name: String(data.name).trim(),
      description: String(data.description).trim(),
      price: Number(data.price),
      updatedAt: new Date(),
    };
    if (data.photo) {
      setFields.photo = data.photo;
    }
    await Product.updateOne({ _id: id }, { $set: setFields });
  },

  async deleteProduct(id) {
    if (!isValidId(id)) return;
    await Product.deleteOne({ _id: id });
  },

  async listFavoritesByClient(params) {
    const [favorites, activeUsers] = await Promise.all([
      Favorite.find({ clientId: toObjectId(params.clientId) }).lean(),
      User.find({ roleName: 'Commerce', isActive: true }).select('_id').lean(),
    ]);
    const activeUserSet = new Set(activeUsers.map((u) => u._id.toString()));
    const favMap = new Map(favorites.map((f) => [f.commerceId.toString(), f.createdAt]));
    const commerceIds = favorites.map((f) => f.commerceId);

    const commerceFilter = { _id: { $in: commerceIds } };
    if (params.search) {
      commerceFilter.name = new RegExp(escapeRegex(params.search), 'i');
    }

    const [commerces, types] = await Promise.all([
      Commerce.find(commerceFilter).lean(),
      CommerceType.find().select('name').lean(),
    ]);
    const typeMap = new Map(types.map((t) => [t._id.toString(), t.name]));

    const activeList = commerces
      .filter((c) => activeUserSet.has(c.userId.toString()))
      .map((c) => {
        const cid = c._id.toString();
        const favAt = favMap.get(cid);
        return {
          commerceId: cid,
          name: c.name,
          logo: c.logo || '',
          openingTime: c.openingTime,
          closingTime: c.closingTime,
          commerceTypeName: typeMap.get(c.commerceTypeId.toString()) || '',
          favoritedAt: favAt instanceof Date ? favAt.toISOString() : favAt,
        };
      });

    const dir = params.sortOrder || 1;
    activeList.sort((a, b) => {
      if (params.sortBy === 'favoritedAt') {
        return dir * (new Date(a.favoritedAt).getTime() - new Date(b.favoritedAt).getTime());
      }
      return dir * a.name.localeCompare(b.name);
    });

    const totalCount = activeList.length;
    const rows = activeList.slice(params.offset, params.offset + params.limit);
    return { totalCount, rows };
  },

  async addFavorite(clientId, commerceId) {
    try {
      await Favorite.create({
        clientId: toObjectId(clientId),
        commerceId: toObjectId(commerceId),
      });
      return { inserted: true };
    } catch (error) {
      if (error.code === 11000) {
        return { inserted: false };
      }
      throw error;
    }
  },

  async removeFavorite(clientId, commerceId) {
    if (!isValidId(commerceId)) return false;
    const result = await Favorite.deleteOne({
      clientId: toObjectId(clientId),
      commerceId: toObjectId(commerceId),
    });
    return result.deletedCount > 0;
  },
};

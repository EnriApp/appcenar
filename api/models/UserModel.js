import { escapeRegex, isValidId } from '../utils/queryHelpers.js';
import { AuthToken, Commerce, CommerceType, Order, Role, User } from './schemas.js';

function mapUser(doc) {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    firstName: doc.firstName,
    lastName: doc.lastName,
    phone: doc.phone || '',
    email: doc.email,
    userName: doc.userName,
    nationalId: doc.nationalId || '',
    profilePhoto: doc.profilePhoto || '',
    passwordHash: doc.passwordHash || '',
    roleId: doc.roleId?.toString() || '',
    roleName: doc.roleName,
    isActive: Boolean(doc.isActive),
    isDefaultAdmin: Boolean(doc.isDefaultAdmin),
    isAvailable: Boolean(doc.isAvailable),
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : doc.updatedAt,
  };
}

export const UserModel = {
  async findRoleByName(roleName) {
    const role = await Role.findOne({ name: roleName }).lean();
    return role ? { id: role._id.toString(), name: role.name } : null;
  },

  async findById(id) {
    if (!isValidId(id)) return null;
    const doc = await User.findById(id).lean();
    return mapUser(doc);
  },

  async findByUserNameOrEmail(identifier) {
    const normalized = String(identifier || '').trim().toLowerCase();
    if (!normalized) return null;
    const doc = await User.findOne({
      $or: [{ emailLower: normalized }, { userNameLower: normalized }],
    }).lean();
    return mapUser(doc);
  },

  async existsByUserNameOrEmail(userName, email, excludeUserId) {
    const normUser = String(userName || '').trim().toLowerCase();
    const normEmail = String(email || '').trim().toLowerCase();
    const excludeClause =
      excludeUserId && isValidId(excludeUserId) ? { _id: { $ne: excludeUserId } } : {};

    const [byUserName, byEmail] = await Promise.all([
      User.findOne({ userNameLower: normUser, ...excludeClause }).select('_id').lean(),
      User.findOne({ emailLower: normEmail, ...excludeClause }).select('_id').lean(),
    ]);

    return {
      userNameTaken: Boolean(byUserName),
      emailTaken: Boolean(byEmail),
    };
  },

  async getBootstrapStatus() {
    const defaultAdmin = await User.findOne({ isDefaultAdmin: true }).select('passwordHash').lean();
    const hasHash = Boolean(defaultAdmin && defaultAdmin.passwordHash);
    return {
      needsAdminSetup: !hasHash,
      hasEnvOverride: Boolean(process.env.DEFAULT_ADMIN_PASSCODE),
    };
  },

  async claimInitialAdminAndDemoPasswords(passwordHash, applyToDemoAccounts) {
    const claimedAdmin = await User.findOneAndUpdate(
      { isDefaultAdmin: true, passwordHash: '' },
      { $set: { passwordHash, updatedAt: new Date() } },
      { returnDocument: 'after' }
    ).lean();

    if (!claimedAdmin) {
      return false;
    }

    if (applyToDemoAccounts) {
      await User.updateMany(
        { isDefaultAdmin: false, passwordHash: '' },
        { $set: { passwordHash, updatedAt: new Date() } }
      );
    }

    return true;
  },

  async createUser(data) {
    const role = await Role.findOne({ name: data.roleName }).lean();
    if (!role) {
      throw new Error(`Role ${data.roleName} not found.`);
    }

    const email = String(data.email).trim();
    const userName = String(data.userName).trim();

    const created = await User.create({
      firstName: String(data.firstName).trim(),
      lastName: String(data.lastName).trim(),
      phone: String(data.phone || '').trim(),
      email,
      emailLower: email.toLowerCase(),
      userName,
      userNameLower: userName.toLowerCase(),
      nationalId: String(data.nationalId || '').trim(),
      profilePhoto: data.profilePhoto || '',
      passwordHash: data.passwordHash || '',
      roleId: role._id,
      roleName: role.name,
      isActive: Boolean(data.isActive),
      isDefaultAdmin: Boolean(data.isDefaultAdmin),
      isAvailable: data.isAvailable !== undefined ? Boolean(data.isAvailable) : true,
    });

    return created._id.toString();
  },

  async createAuthToken(userId, token, type, expiresAt) {
    await AuthToken.create({
      userId,
      token,
      type,
      expiresAt: expiresAt instanceof Date ? expiresAt : new Date(expiresAt),
    });
  },

  async findValidToken(token, type) {
    const doc = await AuthToken.findOne({
      token: String(token),
      type,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    }).lean();
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      userId: doc.userId.toString(),
      token: doc.token,
      type: doc.type,
      expiresAt: doc.expiresAt.toISOString(),
    };
  },

  async consumeActivationToken(tokenId, userId) {
    const updatedToken = await AuthToken.findOneAndUpdate(
      { _id: tokenId, usedAt: null },
      { $set: { usedAt: new Date() } }
    );
    if (!updatedToken) return false;
    await User.updateOne({ _id: userId }, { $set: { isActive: true, updatedAt: new Date() } });
    return true;
  },

  async consumePasswordResetToken(tokenId, userId, newPasswordHash) {
    const updatedToken = await AuthToken.findOneAndUpdate(
      { _id: tokenId, usedAt: null },
      { $set: { usedAt: new Date() } }
    );
    if (!updatedToken) return false;
    await User.updateOne(
      { _id: userId },
      { $set: { passwordHash: newPasswordHash, updatedAt: new Date() } }
    );
    return true;
  },

  async updatePersonProfile(userId, data) {
    if (!isValidId(userId)) return;
    const setFields = {
      firstName: String(data.firstName).trim(),
      lastName: String(data.lastName).trim(),
      phone: String(data.phone).trim(),
      updatedAt: new Date(),
    };
    if (data.profilePhoto) {
      setFields.profilePhoto = data.profilePhoto;
    }
    await User.updateOne({ _id: userId }, { $set: setFields });
  },

  async updateAdminUser(id, data) {
    if (!isValidId(id)) return;
    const email = String(data.email).trim();
    const userName = String(data.userName).trim();
    const setFields = {
      firstName: String(data.firstName).trim(),
      lastName: String(data.lastName).trim(),
      nationalId: String(data.nationalId).trim(),
      email,
      emailLower: email.toLowerCase(),
      userName,
      userNameLower: userName.toLowerCase(),
      updatedAt: new Date(),
    };
    if (data.passwordHash) {
      setFields.passwordHash = data.passwordHash;
    }
    await User.updateOne({ _id: id }, { $set: setFields });
  },

  async setUserActiveStatus(id, isActive) {
    if (!isValidId(id)) return;
    await User.updateOne(
      { _id: id },
      { $set: { isActive: Boolean(isActive), updatedAt: new Date() } }
    );
  },

  async listAdminUsersByRole(params) {
    const filter = { roleName: params.roleName };

    if (params.isActiveFilter === 'true' || params.isActiveFilter === '1') {
      filter.isActive = true;
    } else if (params.isActiveFilter === 'false' || params.isActiveFilter === '0') {
      filter.isActive = false;
    }

    if (params.search) {
      const regex = new RegExp(escapeRegex(params.search), 'i');
      if (params.roleName === 'Commerce') {
        const matchingCommerces = await Commerce.find({ name: regex }).select('userId').lean();
        const commerceUserIds = matchingCommerces.map((c) => c.userId);
        filter.$or = [
          { firstName: regex },
          { lastName: regex },
          { email: regex },
          { userName: regex },
          { _id: { $in: commerceUserIds } },
        ];
      } else {
        filter.$or = [
          { firstName: regex },
          { lastName: regex },
          { email: regex },
          { userName: regex },
          { nationalId: regex },
        ];
      }
    }

    const totalCount = await User.countDocuments(filter);

    let usersDocs;
    if (params.roleName === 'Commerce' && params.sortBy === 'commerceName') {
      const allUsers = await User.find(filter).lean();
      const userIds = allUsers.map((u) => u._id);
      const commerces = await Commerce.find({ userId: { $in: userIds } }).lean();
      const commerceByUser = new Map(commerces.map((c) => [c.userId.toString(), c]));
      allUsers.sort((a, b) => {
        const ca = commerceByUser.get(a._id.toString())?.name || a.firstName;
        const cb = commerceByUser.get(b._id.toString())?.name || b.firstName;
        return params.sortOrder * ca.localeCompare(cb);
      });
      usersDocs = allUsers.slice(params.offset, params.offset + params.limit);
    } else {
      const sortField = params.sortBy || 'createdAt';
      usersDocs = await User.find(filter)
        .sort({ [sortField]: params.sortOrder, _id: 1 })
        .skip(params.offset)
        .limit(params.limit)
        .lean();
    }

    const userIds = usersDocs.map((u) => u._id);

    const [commerces, clientOrdersAgg, deliveryOrdersAgg] = await Promise.all([
      params.roleName === 'Commerce'
        ? Commerce.find({ userId: { $in: userIds } }).lean()
        : Promise.resolve([]),
      params.roleName === 'Client'
        ? Order.aggregate([
            { $match: { clientId: { $in: userIds } } },
            { $group: { _id: '$clientId', count: { $sum: 1 } } },
          ])
        : Promise.resolve([]),
      params.roleName === 'Delivery'
        ? Order.aggregate([
            { $match: { deliveryId: { $in: userIds }, status: 'Completed' } },
            { $group: { _id: '$deliveryId', count: { $sum: 1 } } },
          ])
        : Promise.resolve([]),
    ]);

    const commerceByUserId = new Map(commerces.map((c) => [c.userId.toString(), c]));
    const commerceIds = commerces.map((c) => c._id);
    const commerceTypeIds = commerces.map((c) => c.commerceTypeId);

    const [commerceTypes, commerceOrdersAgg] =
      params.roleName === 'Commerce' && commerceIds.length > 0
        ? await Promise.all([
            CommerceType.find({ _id: { $in: commerceTypeIds } }).lean(),
            Order.aggregate([
              { $match: { commerceId: { $in: commerceIds } } },
              { $group: { _id: '$commerceId', count: { $sum: 1 } } },
            ]),
          ])
        : [[], []];

    const typeMap = new Map(commerceTypes.map((t) => [t._id.toString(), t.name]));
    const clientOrderMap = new Map(clientOrdersAgg.map((r) => [r._id.toString(), r.count]));
    const deliveryOrderMap = new Map(deliveryOrdersAgg.map((r) => [r._id.toString(), r.count]));
    const commerceOrderMap = new Map(commerceOrdersAgg.map((r) => [r._id.toString(), r.count]));

    const rows = usersDocs.map((u) => {
      const uid = u._id.toString();
      const comp = commerceByUserId.get(uid);
      const cid = comp?._id?.toString() || null;

      return {
        ...mapUser(u),
        commerceId: cid,
        commerceName: comp?.name || null,
        commerceLogo: comp?.logo || null,
        openingTime: comp?.openingTime || null,
        closingTime: comp?.closingTime || null,
        commerceTypeName: comp ? typeMap.get(comp.commerceTypeId.toString()) || null : null,
        clientOrderCount: clientOrderMap.get(uid) || 0,
        deliveryCompletedCount: deliveryOrderMap.get(uid) || 0,
        commerceOrderCount: cid ? commerceOrderMap.get(cid) || 0 : 0,
      };
    });

    return { totalCount, rows };
  },
};

import { escapeRegex, isValidId, toObjectId } from '../utils/queryHelpers.js';
import { Address } from './schemas.js';

function mapAddress(doc) {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    clientId: doc.clientId.toString(),
    name: doc.name,
    description: doc.description,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : doc.updatedAt,
  };
}

export const AddressModel = {
  async listByClient(params) {
    const filter = { clientId: toObjectId(params.clientId) };
    if (params.search) {
      const regex = new RegExp(escapeRegex(params.search), 'i');
      filter.$or = [{ name: regex }, { description: regex }];
    }

    const [totalCount, docs] = await Promise.all([
      Address.countDocuments(filter),
      Address.find(filter)
        .sort({ [params.sortBy]: params.sortOrder, _id: 1 })
        .skip(params.offset)
        .limit(params.pageSize || params.limit || 20)
        .lean(),
    ]);

    return {
      totalCount,
      rows: docs.map(mapAddress),
    };
  },

  async findById(id) {
    if (!isValidId(id)) return null;
    const doc = await Address.findById(id).lean();
    return mapAddress(doc);
  },

  async create(data) {
    const created = await Address.create({
      clientId: toObjectId(data.clientId),
      name: String(data.name).trim(),
      description: String(data.description).trim(),
    });
    return created._id.toString();
  },

  async update(id, data) {
    if (!isValidId(id)) return;
    await Address.updateOne(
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

  async delete(id) {
    if (!isValidId(id)) return;
    await Address.deleteOne({ _id: id });
  },
};

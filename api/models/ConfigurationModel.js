import { Configuration } from './schemas.js';

function mapConfig(doc) {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    key: doc.key,
    value: doc.value,
    valueType: doc.valueType,
    description: doc.description,
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : doc.updatedAt,
  };
}

export const ConfigurationModel = {
  async listAll() {
    const docs = await Configuration.find().sort({ key: 1 }).lean();
    return docs.map(mapConfig);
  },

  async findByKey(key) {
    const normalized = String(key || '').trim().toUpperCase();
    const doc = await Configuration.findOne({ keyUpper: normalized }).lean();
    return mapConfig(doc);
  },

  async updateByKey(key, value) {
    const normalized = String(key || '').trim().toUpperCase();
    await Configuration.updateOne(
      { keyUpper: normalized },
      { $set: { value: String(value), updatedAt: new Date() } }
    );
  },

  async getItbisRate() {
    const row = await this.findByKey('ITBIS');
    const parsed = row ? Number(row.value) : 18;
    return Number.isFinite(parsed) ? parsed : 18;
  },
};

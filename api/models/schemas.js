import mongoose from 'mongoose';

const { Schema } = mongoose;

const roleSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      enum: ['Admin', 'Client', 'Delivery', 'Commerce'],
    },
  },
  { timestamps: false, versionKey: false }
);

const userSchema = new Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    phone: { type: String, default: '', trim: true },
    email: { type: String, required: true, trim: true },
    emailLower: { type: String, required: true, unique: true, lowercase: true, trim: true },
    userName: { type: String, required: true, trim: true },
    userNameLower: { type: String, required: true, unique: true, lowercase: true, trim: true },
    nationalId: { type: String, default: '', trim: true },
    profilePhoto: { type: String, default: '' },
    passwordHash: { type: String, default: '' },
    roleId: { type: Schema.Types.ObjectId, ref: 'Role', required: true, index: true },
    roleName: {
      type: String,
      required: true,
      enum: ['Admin', 'Client', 'Delivery', 'Commerce'],
      index: true,
    },
    isActive: { type: Boolean, default: false, index: true },
    isDefaultAdmin: { type: Boolean, default: false, index: true },
    isAvailable: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, versionKey: false }
);

const commerceTypeSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '', trim: true },
    icon: { type: String, default: '' },
  },
  { timestamps: true, versionKey: false }
);

const commerceSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    commerceTypeId: {
      type: Schema.Types.ObjectId,
      ref: 'CommerceType',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    logo: { type: String, default: '' },
    openingTime: { type: String, required: true, trim: true },
    closingTime: { type: String, required: true, trim: true },
  },
  { timestamps: true, versionKey: false }
);

const categorySchema = new Schema(
  {
    commerceId: { type: Schema.Types.ObjectId, ref: 'Commerce', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
  },
  { timestamps: true, versionKey: false }
);

const productSchema = new Schema(
  {
    commerceId: { type: Schema.Types.ObjectId, ref: 'Commerce', required: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0.01 },
    photo: { type: String, default: '' },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, versionKey: false }
);

const addressSchema = new Schema(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
  },
  { timestamps: true, versionKey: false }
);

const favoriteSchema = new Schema(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    commerceId: { type: Schema.Types.ObjectId, ref: 'Commerce', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);
favoriteSchema.index({ clientId: 1, commerceId: 1 }, { unique: true });

const orderItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true },
    productPhoto: { type: String, default: '' },
    unitPrice: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true },
  },
  { _id: true, versionKey: false }
);

const orderSchema = new Schema(
  {
    clientId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    commerceId: { type: Schema.Types.ObjectId, ref: 'Commerce', required: true, index: true },
    deliveryId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    addressId: { type: Schema.Types.ObjectId, ref: 'Address', default: null },
    addressName: { type: String, required: true },
    addressDescription: { type: String, required: true },
    status: {
      type: String,
      required: true,
      enum: ['Pending', 'InProgress', 'Completed'],
      default: 'Pending',
      index: true,
    },
    subtotal: { type: Number, required: true },
    itbisRate: { type: Number, required: true },
    itbisAmount: { type: Number, required: true },
    total: { type: Number, required: true },
    items: { type: [orderItemSchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

const configurationSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    keyUpper: { type: String, required: true, unique: true, uppercase: true, trim: true },
    value: { type: String, required: true },
    valueType: { type: String, default: 'number' },
    description: { type: String, default: '' },
  },
  { timestamps: { createdAt: false, updatedAt: true }, versionKey: false }
);

const authTokenSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    token: { type: String, required: true, unique: true },
    type: { type: String, required: true, enum: ['activation', 'password_reset'] },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

export const Role = mongoose.models.Role || mongoose.model('Role', roleSchema);
export const User = mongoose.models.User || mongoose.model('User', userSchema);
export const CommerceType =
  mongoose.models.CommerceType || mongoose.model('CommerceType', commerceTypeSchema);
export const Commerce = mongoose.models.Commerce || mongoose.model('Commerce', commerceSchema);
export const Category = mongoose.models.Category || mongoose.model('Category', categorySchema);
export const Product = mongoose.models.Product || mongoose.model('Product', productSchema);
export const Address = mongoose.models.Address || mongoose.model('Address', addressSchema);
export const Favorite = mongoose.models.Favorite || mongoose.model('Favorite', favoriteSchema);
export const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);
export const Configuration =
  mongoose.models.Configuration || mongoose.model('Configuration', configurationSchema);
export const AuthToken = mongoose.models.AuthToken || mongoose.model('AuthToken', authTokenSchema);

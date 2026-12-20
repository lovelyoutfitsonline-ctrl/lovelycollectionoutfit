const mongoose = require('mongoose');

const likedItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true },
    name: { type: String, default: '' },
    price: { type: Number, default: 0 },
    originalPrice: { type: Number, default: null },
    category: { type: String, default: '' },
    image: { type: String, default: '' },
    thumbnailUrl: { type: String, default: '' },
    mediaIds: [{ type: String }],
    likedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const bagItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true },
    name: { type: String, default: '' },
    price: { type: Number, default: 0 },
    originalPrice: { type: Number, default: null },
    category: { type: String, default: '' },
    selectedSize: { type: String, default: 'M' },
    quantity: { type: Number, default: 1, min: 1 },
    combo_group: { type: String, default: null },
    image: { type: String, default: '' },
    thumbnailUrl: { type: String, default: '' },
    mediaIds: [{ type: String }],
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 32,
    },
    usernameLower: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    passwordEncrypted: {
      type: String,
      default: '',
      select: false,
    },
    name: { type: String, default: '', trim: true },
    phone: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    city: { type: String, default: '', trim: true },
    state: { type: String, default: '', trim: true },
    pincode: { type: String, default: '', trim: true },
    landmark: { type: String, default: '', trim: true },
    likedItems: {
      type: [likedItemSchema],
      default: [],
    },
    bagItems: {
      type: [bagItemSchema],
      default: [],
    },
    lastLoginAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    _id: String(this._id),
    username: this.username,
    name: this.name || this.username,
    phone: this.phone || '',
    address: this.address || '',
    city: this.city || '',
    state: this.state || '',
    pincode: this.pincode || '',
    landmark: this.landmark || '',
    likedItems: (this.likedItems || []).map((item) => ({
      _id: item.productId,
      id: item.productId,
      productId: item.productId,
      name: item.name,
      price: item.price,
      originalPrice: item.originalPrice,
      category: item.category,
      image: item.image,
      thumbnailUrl: item.thumbnailUrl || item.image,
      mediaIds: item.mediaIds || [],
      likedAt: item.likedAt,
    })),
    bagItems: (this.bagItems || []).map((item) => ({
      _id: item.productId,
      id: item.productId,
      productId: item.productId,
      name: item.name,
      price: item.price,
      originalPrice: item.originalPrice,
      category: item.category,
      selectedSize: item.selectedSize || 'M',
      quantity: Number(item.quantity) || 1,
      combo_group: item.combo_group || null,
      image: item.image,
      thumbnailUrl: item.thumbnailUrl || item.image,
      mediaIds: item.mediaIds || [],
      addedAt: item.addedAt,
    })),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
    lastLoginAt: this.lastLoginAt,
  };
};

module.exports = mongoose.model('User', userSchema);

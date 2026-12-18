const mongoose = require('mongoose');

const mediaSchema = new mongoose.Schema(
  {
    fileName: { type: String, required: true, trim: true },
    originalName: { type: String, trim: true },
    driveFileId: { type: String, required: true, index: true },
    thumbnailDriveFileId: { type: String, default: null },
    mediaUrl: { type: String, required: true },
    thumbnailUrl: { type: String, default: null },
    mimeType: { type: String, required: true },
    fileSize: { type: Number, required: true },
    mediaType: {
      type: String,
      enum: ['product', 'video', 'banner', 'category', 'logo', 'about', 'website', 'other'],
      default: 'product',
      index: true,
    },
    folder: { type: String, required: true, index: true },
    category: { type: String, default: null },
    provider: {
      type: String,
      enum: ['google_drive', 'local', 'cloudinary', 'cloudflare_r2'],
      default: 'google_drive',
    },
    sha256: { type: String, index: true },
    isPublic: { type: Boolean, default: true },
    linkedEntityType: {
      type: String,
      enum: ['Product', 'Banner', 'Category', null],
      default: null,
    },
    linkedEntityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      index: true,
    },
    assetKey: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
  },
  { timestamps: true }
);

mediaSchema.index({ sha256: 1, folder: 1 });

module.exports = mongoose.model('Media', mediaSchema);

const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Media = require('../models/Media');
const Banner = require('../models/Banner');
const Category = require('../models/Category');
const { getStorageProvider } = require('../services/storageProvider');
const { triggerDriveSync, triggerProductDriveSync } = require('../services/driveDataSyncService');

function sanitizeObjectIdArray(ids) {
  if (!Array.isArray(ids)) return [];
  return ids.filter((id) => mongoose.Types.ObjectId.isValid(id));
}

async function linkProductMedia(product) {
  const allMediaIds = [
    ...sanitizeObjectIdArray(product.mediaIds),
    ...(product.videoMediaId && mongoose.Types.ObjectId.isValid(product.videoMediaId)
      ? [product.videoMediaId]
      : []),
  ];
  if (allMediaIds.length > 0) {
    await Media.updateMany(
      { _id: { $in: allMediaIds }, linkedEntityId: null },
      { $set: { linkedEntityType: 'Product', linkedEntityId: product._id } }
    );
  }
}

async function cleanupOrphanedProductMedia(product) {
  const candidateIds = [
    ...sanitizeObjectIdArray(product.mediaIds),
    ...(product.videoMediaId && mongoose.Types.ObjectId.isValid(product.videoMediaId)
      ? [product.videoMediaId]
      : []),
  ];
  if (candidateIds.length === 0) return;

  for (const mediaId of candidateIds) {
    try {
      const mediaDoc = await Media.findById(mediaId);
      if (!mediaDoc) continue;

      // Ensure NO other product, banner, or category references this media before deleting
      const [otherProductCount, bannerCount, categoryCount] = await Promise.all([
        Product.countDocuments({
          _id: { $ne: product._id },
          $or: [
            { mediaIds: mediaDoc._id },
            { videoMediaId: mediaDoc._id },
            { image: mediaDoc.mediaUrl },
            { images: mediaDoc.mediaUrl },
            { video: mediaDoc.mediaUrl },
          ],
        }),
        Banner.countDocuments({
          $or: [{ mediaId: mediaDoc._id }, { image: mediaDoc.mediaUrl }],
        }),
        Category.countDocuments({
          $or: [{ mediaId: mediaDoc._id }, { image: mediaDoc.mediaUrl }],
        }),
      ]);

      if (otherProductCount > 0 || bannerCount > 0 || categoryCount > 0) {
        continue;
      }

      const storage = getStorageProvider(mediaDoc.provider);
      await storage.deleteFile(mediaDoc.driveFileId);
      if (mediaDoc.thumbnailDriveFileId) {
        await storage.deleteFile(mediaDoc.thumbnailDriveFileId);
      }
      await Media.findByIdAndDelete(mediaDoc._id);
    } catch (cleanupErr) {
      console.warn(`[PRODUCT DELETE] Media cleanup warning for ${mediaId}:`, cleanupErr.message);
    }
  }
}

// Get all products
router.get('/', async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Add a new product
router.post('/', async (req, res) => {
  const reqImages = Array.isArray(req.body.images) && req.body.images.length > 0
    ? req.body.images.filter(Boolean)
    : (req.body.image ? [req.body.image] : []);

  if (reqImages.length === 0) {
    return res.status(400).json({ message: 'At least one product image URL is required.' });
  }

  const mediaIds = sanitizeObjectIdArray(req.body.mediaIds);
  const videoMediaId =
    req.body.videoMediaId && mongoose.Types.ObjectId.isValid(req.body.videoMediaId)
      ? req.body.videoMediaId
      : null;

  const product = new Product({
    name: req.body.name,
    price: req.body.price,
    originalPrice: req.body.originalPrice,
    image: reqImages[0],
    images: reqImages,
    thumbnailUrl: req.body.thumbnailUrl || reqImages[0],
    video: req.body.video || undefined,
    mediaIds,
    videoMediaId,
    category: req.body.category,
    description: req.body.description,
    sizes: req.body.sizes || [],
    combo_group: req.body.combo_group || null,
    trending: req.body.trending || false,
  });

  try {
    const newProduct = await product.save();
    await linkProductMedia(newProduct);
    triggerProductDriveSync(newProduct);
    const io = req.app.get('io');
    if (io) io.emit('products-updated', { productIds: [String(newProduct._id)] });
    res.status(201).json(newProduct);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Get a single product
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid product ID' });
    }
    const product = await Product.findById(req.params.id)
      .populate('mediaIds')
      .populate('videoMediaId');
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json(product);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Update a product
router.put('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid product ID' });
    }
    const updateData = { ...req.body };
    if (Array.isArray(updateData.images) && updateData.images.length > 0) {
      updateData.images = updateData.images.filter(Boolean);
      if (!updateData.image || !updateData.images.includes(updateData.image)) {
        updateData.image = updateData.images[0];
      }
    } else if (updateData.image && (!updateData.images || updateData.images.length === 0)) {
      updateData.images = [updateData.image];
    }

    if (updateData.mediaIds !== undefined) {
      updateData.mediaIds = sanitizeObjectIdArray(updateData.mediaIds);
    }
    if (updateData.videoMediaId !== undefined) {
      updateData.videoMediaId =
        updateData.videoMediaId && mongoose.Types.ObjectId.isValid(updateData.videoMediaId)
          ? updateData.videoMediaId
          : null;
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true, runValidators: true }
    );
    if (!updatedProduct) return res.status(404).json({ message: 'Product not found' });
    await linkProductMedia(updatedProduct);
    triggerProductDriveSync(updatedProduct);
    const io = req.app.get('io');
    if (io) io.emit('products-updated', { productIds: [String(updatedProduct._id)] });
    res.json(updatedProduct);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete a product (safely cleans up ONLY exclusively linked media; never deletes unrelated/shared media)
router.delete('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid product ID' });
    }
    const deletedProduct = await Product.findByIdAndDelete(req.params.id);
    if (!deletedProduct) return res.status(404).json({ message: 'Product not found' });

    if (req.query.deleteMedia === 'true') {
      await cleanupOrphanedProductMedia(deletedProduct);
    } else {
      // Detach product references so media remains intact unless explicitly requested
      const linkedIds = [
        ...sanitizeObjectIdArray(deletedProduct.mediaIds),
        ...(deletedProduct.videoMediaId ? [deletedProduct.videoMediaId] : []),
      ];
      if (linkedIds.length > 0) {
        await Media.updateMany(
          { _id: { $in: linkedIds }, linkedEntityId: deletedProduct._id },
          { $set: { linkedEntityType: null, linkedEntityId: null } }
        );
      }
    }

    triggerDriveSync('products');
    const io = req.app.get('io');
    if (io) io.emit('products-updated', { deletedId: String(deletedProduct._id) });
    res.json({ message: 'Product deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

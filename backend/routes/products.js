const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Media = require('../models/Media');
const Banner = require('../models/Banner');
const Category = require('../models/Category');
const { getStorageProvider } = require('../services/storageProvider');
const { triggerDriveSync, triggerProductDriveSync } = require('../services/driveDataSyncService');
const { getCachedProducts, invalidateProductsCache } = require('../services/catalogCache');
const { requireAdminAuth } = require('../middleware/adminAuth');
const { sendSafeServerError } = require('../middleware/securityMiddleware');

function sanitizeSizesArray(rawSizes) {
  if (!Array.isArray(rawSizes)) return [];
  return rawSizes
    .map((s) => {
      if (typeof s === 'string' && s.trim()) {
        return { size: s.trim().slice(0, 30), stock: 0 };
      }
      if (s && typeof s === 'object' && String(s.size || '').trim()) {
        return {
          size: String(s.size).trim().slice(0, 30),
          stock: Math.max(0, Math.floor(Number(s.stock) || 0)),
        };
      }
      return null;
    })
    .filter(Boolean);
}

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

// Get all products (served from in-memory catalog cache)
router.get('/', async (req, res) => {
  try {
    const products = await getCachedProducts();
    res.setHeader('Cache-Control', 'public, max-age=10, stale-while-revalidate=60');
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Add a new product (Admin/Seller only)
router.post('/', requireAdminAuth, async (req, res) => {
  const reqImages = Array.isArray(req.body.images) && req.body.images.length > 0
    ? req.body.images.filter(Boolean)
    : (req.body.image ? [req.body.image] : []);

  if (reqImages.length === 0) {
    return res.status(400).json({ message: 'At least one product image URL is required.' });
  }

  const price = Number(req.body.price);
  if (Number.isNaN(price) || price < 0) {
    return res.status(400).json({ message: 'Valid non-negative price is required.' });
  }

  const mediaIds = sanitizeObjectIdArray(req.body.mediaIds);
  const videoMediaId =
    req.body.videoMediaId && mongoose.Types.ObjectId.isValid(req.body.videoMediaId)
      ? req.body.videoMediaId
      : null;

  const product = new Product({
    name: String(req.body.name || '').trim().slice(0, 150),
    price,
    originalPrice: req.body.originalPrice ? Math.max(0, Number(req.body.originalPrice)) : undefined,
    image: reqImages[0],
    images: reqImages,
    thumbnailUrl: req.body.thumbnailUrl || reqImages[0],
    video: req.body.video || undefined,
    mediaIds,
    videoMediaId,
    category: String(req.body.category || '').trim().slice(0, 80),
    description: String(req.body.description || '').trim().slice(0, 4000),
    sizes: sanitizeSizesArray(req.body.sizes),
    combo_group: req.body.combo_group || null,
    trending: Boolean(req.body.trending),
  });

  try {
    const newProduct = await product.save();
    invalidateProductsCache();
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

// Update a product (Admin/Seller only; explicit field allowlist prevents mass assignment)
router.put('/:id', requireAdminAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid product ID' });
    }

    const updateData = {};
    if (req.body.name !== undefined) updateData.name = String(req.body.name).trim().slice(0, 150);
    if (req.body.description !== undefined) {
      updateData.description = String(req.body.description).trim().slice(0, 4000);
    }
    if (req.body.category !== undefined) {
      updateData.category = String(req.body.category).trim().slice(0, 80);
    }
    if (req.body.price !== undefined) {
      const p = Number(req.body.price);
      if (Number.isNaN(p) || p < 0) {
        return res.status(400).json({ message: 'Valid non-negative price is required.' });
      }
      updateData.price = p;
    }
    if (req.body.originalPrice !== undefined) {
      updateData.originalPrice = req.body.originalPrice ? Math.max(0, Number(req.body.originalPrice)) : undefined;
    }
    if (req.body.sizes !== undefined) {
      updateData.sizes = sanitizeSizesArray(req.body.sizes);
    }
    if (req.body.combo_group !== undefined) {
      updateData.combo_group = req.body.combo_group || null;
    }
    if (req.body.trending !== undefined) {
      updateData.trending = Boolean(req.body.trending);
    }
    if (req.body.thumbnailUrl !== undefined) {
      updateData.thumbnailUrl = req.body.thumbnailUrl || null;
    }
    if (req.body.video !== undefined) {
      updateData.video = req.body.video || '';
    }

    if (Array.isArray(req.body.images) && req.body.images.length > 0) {
      updateData.images = req.body.images.filter(Boolean);
      updateData.image =
        req.body.image && updateData.images.includes(req.body.image)
          ? req.body.image
          : updateData.images[0];
    } else if (req.body.image) {
      updateData.image = req.body.image;
      updateData.images = [req.body.image];
    }

    if (req.body.mediaIds !== undefined) {
      updateData.mediaIds = sanitizeObjectIdArray(req.body.mediaIds);
    }
    if (req.body.videoMediaId !== undefined) {
      updateData.videoMediaId =
        req.body.videoMediaId && mongoose.Types.ObjectId.isValid(req.body.videoMediaId)
          ? req.body.videoMediaId
          : null;
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true, runValidators: true }
    );
    if (!updatedProduct) return res.status(404).json({ message: 'Product not found' });
    invalidateProductsCache();
    await linkProductMedia(updatedProduct);
    triggerProductDriveSync(updatedProduct);
    const io = req.app.get('io');
    if (io) io.emit('products-updated', { productIds: [String(updatedProduct._id)] });
    res.json(updatedProduct);
  } catch (err) {
    return sendSafeServerError(res, err, 'Failed to update product.');
  }
});

// Delete a product (Admin/Seller only; safely cleans up ONLY exclusively linked media)
router.delete('/:id', requireAdminAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid product ID' });
    }
    const deletedProduct = await Product.findByIdAndDelete(req.params.id);
    if (!deletedProduct) return res.status(404).json({ message: 'Product not found' });
    invalidateProductsCache();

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

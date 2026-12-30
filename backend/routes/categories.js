const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Category = require('../models/Category');
const Media = require('../models/Media');
const { requireAdminAuth } = require('../middleware/adminAuth');
const { isSafeHttpUrl, sendSafeServerError } = require('../middleware/securityMiddleware');
const { triggerDriveSync, triggerCategoryDriveSync } = require('../services/driveDataSyncService');
const { getCachedCategories, invalidateCategoriesCache } = require('../services/catalogCache');

// Get all categories (served from in-memory catalog cache)
router.get('/', async (req, res) => {
  try {
    const categories = await getCachedCategories();
    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    res.json(categories);
  } catch (err) {
    return sendSafeServerError(res, err, 'Failed to fetch categories.');
  }
});

// Create a new category (Admin/Seller only)
router.post('/', requireAdminAuth, async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 80);
  if (!name) {
    return res.status(400).json({ message: 'Category name is required.' });
  }

  const rawImage = req.body.image !== undefined ? String(req.body.image || '').trim() : '';
  if (rawImage && !rawImage.startsWith('/') && !isSafeHttpUrl(rawImage)) {
    return res.status(400).json({ message: 'Invalid category image URL.' });
  }

  const mediaId =
    req.body.mediaId && mongoose.Types.ObjectId.isValid(req.body.mediaId)
      ? req.body.mediaId
      : null;

  const category = new Category({
    name,
    image: rawImage || undefined,
    mediaId,
  });

  try {
    const newCategory = await category.save();
    invalidateCategoriesCache();
    if (mediaId) {
      await Media.findByIdAndUpdate(mediaId, {
        $set: { linkedEntityType: 'Category', linkedEntityId: newCategory._id },
      });
    }
    triggerCategoryDriveSync(newCategory);
    res.status(201).json(newCategory);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete a category by name (Admin/Seller only)
router.delete('/:name', requireAdminAuth, async (req, res) => {
  try {
    const targetName = String(req.params.name || '').trim();
    if (!targetName) {
      return res.status(400).json({ message: 'Category name is required.' });
    }
    const deletedCategory = await Category.findOneAndDelete({ name: targetName });
    if (!deletedCategory) {
      return res.status(404).json({ message: 'Category not found' });
    }
    invalidateCategoriesCache();
    if (deletedCategory.mediaId) {
      await Media.updateOne(
        { _id: deletedCategory.mediaId, linkedEntityId: deletedCategory._id },
        { $set: { linkedEntityType: null, linkedEntityId: null } }
      );
    }
    triggerDriveSync('categories');
    res.json({ message: 'Category deleted successfully' });
  } catch (err) {
    return sendSafeServerError(res, err, 'Failed to delete category.');
  }
});

module.exports = router;

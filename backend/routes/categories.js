const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Category = require('../models/Category');
const Media = require('../models/Media');
const { triggerDriveSync, triggerCategoryDriveSync } = require('../services/driveDataSyncService');

// Get all categories
router.get('/', async (req, res) => {
  try {
    const categories = await Category.find();
    res.json(categories);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Create a new category
router.post('/', async (req, res) => {
  const mediaId =
    req.body.mediaId && mongoose.Types.ObjectId.isValid(req.body.mediaId)
      ? req.body.mediaId
      : null;

  const category = new Category({
    name: req.body.name,
    image: req.body.image,
    mediaId,
  });

  try {
    const newCategory = await category.save();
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

// Delete a category by name
router.delete('/:name', async (req, res) => {
  try {
    const deletedCategory = await Category.findOneAndDelete({ name: req.params.name });
    if (!deletedCategory) {
      return res.status(404).json({ message: 'Category not found' });
    }
    if (deletedCategory.mediaId) {
      await Media.updateOne(
        { _id: deletedCategory.mediaId, linkedEntityId: deletedCategory._id },
        { $set: { linkedEntityType: null, linkedEntityId: null } }
      );
    }
    triggerDriveSync('categories');
    res.json({ message: 'Category deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

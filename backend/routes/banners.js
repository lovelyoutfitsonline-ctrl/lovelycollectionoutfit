const express = require('express');
const router = express.Router();
const Banner = require('../models/Banner');

// Get banners (active by default; pass ?all=true for seller management)
router.get('/', async (req, res) => {
  try {
    const filter = req.query.all === 'true' ? {} : { active: true };
    const banners = await Banner.find(filter).sort({ createdAt: -1 });
    res.json(banners);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Add a new banner
router.post('/', async (req, res) => {
  if (!req.body.image) {
    return res.status(400).json({ message: 'Banner image is required.' });
  }

  const banner = new Banner({
    title: (req.body.title && req.body.title.trim()) || 'Store Banner',
    subtitle: req.body.subtitle ? req.body.subtitle.trim() : '',
    image: req.body.image,
    bgColor: req.body.bgColor || 'bg-gradient-to-r from-blue-600 to-sky-400',
    active: req.body.active !== undefined ? req.body.active : true,
  });

  try {
    const newBanner = await banner.save();
    const io = req.app.get('io');
    if (io) io.emit('banners-updated');
    res.status(201).json(newBanner);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Update an existing banner (image, title, subtitle, or active status)
router.put('/:id', async (req, res) => {
  try {
    const updateData = {};
    if (req.body.title !== undefined) updateData.title = req.body.title.trim() || 'Store Banner';
    if (req.body.subtitle !== undefined) updateData.subtitle = req.body.subtitle.trim();
    if (req.body.image !== undefined) updateData.image = req.body.image;
    if (req.body.bgColor !== undefined) updateData.bgColor = req.body.bgColor;
    if (req.body.active !== undefined) updateData.active = req.body.active;

    const updatedBanner = await Banner.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    if (!updatedBanner) {
      return res.status(404).json({ message: 'Banner not found' });
    }

    const io = req.app.get('io');
    if (io) io.emit('banners-updated');
    res.json(updatedBanner);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete a banner
router.delete('/:id', async (req, res) => {
  try {
    const deletedBanner = await Banner.findByIdAndDelete(req.params.id);
    if (!deletedBanner) {
      return res.status(404).json({ message: 'Banner not found' });
    }

    const io = req.app.get('io');
    if (io) io.emit('banners-updated');
    res.json({ message: 'Banner deleted successfully', id: req.params.id });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

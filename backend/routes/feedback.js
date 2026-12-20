const express = require('express');
const router = express.Router();
const Feedback = require('../models/Feedback');
const {
  triggerFeedbackDriveSync,
  triggerFeedbackDeleteDriveSync,
} = require('../services/driveDataSyncService');

// Get all feedback
router.get('/', async (req, res) => {
  try {
    const feedback = await Feedback.find().sort({ createdAt: -1 });
    res.json(feedback);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Post feedback (from customer)
router.post('/', async (req, res) => {
  const feedback = new Feedback({
    customerName: String(req.body.customerName || '').trim() || 'Customer',
    rating: Math.min(5, Math.max(1, Number(req.body.rating) || 5)),
    comment: String(req.body.comment || '').trim(),
    productId: req.body.productId || undefined,
  });
  try {
    const newFeedback = await feedback.save();
    triggerFeedbackDriveSync(newFeedback);
    const io = req.app.get('io');
    if (io) io.emit('feedback-updated', newFeedback);
    res.status(201).json(newFeedback);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Reply to feedback (from seller)
router.put('/:id/reply', async (req, res) => {
  try {
    const feedback = await Feedback.findById(req.params.id);
    if (!feedback) return res.status(404).json({ message: 'Feedback not found' });

    feedback.reply = req.body.reply;
    const updatedFeedback = await feedback.save();
    triggerFeedbackDriveSync(updatedFeedback);
    const io = req.app.get('io');
    if (io) io.emit('feedback-updated', updatedFeedback);
    res.json(updatedFeedback);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete feedback (from seller moderation)
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await Feedback.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Feedback not found' });

    triggerFeedbackDeleteDriveSync(deleted);
    const io = req.app.get('io');
    if (io) io.emit('feedback-updated', { deletedId: String(deleted._id) });

    res.json({ deleted: true, id: String(deleted._id) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Feedback = require('../models/Feedback');
const { requireAdminAuth } = require('../middleware/adminAuth');
const { feedbackLimiter } = require('../middleware/rateLimitMiddleware');
const { sendSafeServerError } = require('../middleware/securityMiddleware');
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
    return sendSafeServerError(res, err, 'Failed to fetch feedback.');
  }
});

// Post feedback (from customer — rate limited & validated)
router.post('/', feedbackLimiter, async (req, res) => {
  const comment = String(req.body.comment || '').trim().slice(0, 1000);
  if (!comment) {
    return res.status(400).json({ message: 'Feedback comment is required.' });
  }

  const customerName = String(req.body.customerName || '').trim().slice(0, 80) || 'Customer';
  const productId =
    req.body.productId && mongoose.Types.ObjectId.isValid(req.body.productId)
      ? req.body.productId
      : undefined;

  const feedback = new Feedback({
    customerName,
    rating: Math.min(5, Math.max(1, Number(req.body.rating) || 5)),
    comment,
    productId,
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

// Reply to feedback (Admin/Seller only)
router.put('/:id/reply', requireAdminAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid feedback ID.' });
    }
    const feedback = await Feedback.findById(req.params.id);
    if (!feedback) return res.status(404).json({ message: 'Feedback not found' });

    feedback.reply = String(req.body.reply || '').trim().slice(0, 1000);
    const updatedFeedback = await feedback.save();
    triggerFeedbackDriveSync(updatedFeedback);
    const io = req.app.get('io');
    if (io) io.emit('feedback-updated', updatedFeedback);
    res.json(updatedFeedback);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete feedback (Admin/Seller moderation only)
router.delete('/:id', requireAdminAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid feedback ID.' });
    }
    const deleted = await Feedback.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Feedback not found' });

    triggerFeedbackDeleteDriveSync(deleted);
    const io = req.app.get('io');
    if (io) io.emit('feedback-updated', { deletedId: String(deleted._id) });

    res.json({ deleted: true, id: String(deleted._id) });
  } catch (err) {
    return sendSafeServerError(res, err, 'Failed to delete feedback.');
  }
});

module.exports = router;

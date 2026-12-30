const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const { sendSafeServerError } = require('../middleware/securityMiddleware');

// Get all notifications
router.get('/', async (req, res) => {
  try {
    const notifications = await Notification.find().sort({ date: -1 });
    res.json(notifications);
  } catch (err) {
    return sendSafeServerError(res, err, 'Failed to fetch notifications.');
  }
});

// Mark all as read
router.put('/read-all', async (req, res) => {
  try {
    await Notification.updateMany({ read: false }, { $set: { read: true } });
    res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    return sendSafeServerError(res, err, 'Failed to update notifications.');
  }
});

module.exports = router;

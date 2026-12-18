const express = require('express');
const router = express.Router();
const { requireAdminAuth, issueAdminToken } = require('../middleware/adminAuth');
const { uploadSingleMiddleware, uploadMultipleMiddleware } = require('../middleware/uploadMiddleware');
const { mediaUploadLimiter, adminLoginLimiter } = require('../middleware/rateLimitMiddleware');
const {
  uploadSingleMedia,
  uploadMultipleMedia,
  listMedia,
  getMediaById,
  streamMediaById,
  replaceMedia,
  deleteMedia,
  getStorageStatus,
} = require('../controllers/mediaController');

// Admin authentication endpoint (issues short-lived JWT; never exposes Drive secrets)
router.post('/admin/login', adminLoginLimiter, issueAdminToken);

// Storage status & folder health (safe, no secrets returned)
router.get('/status', getStorageStatus);

// Upload single media file (image or video) to Google Drive
router.post('/upload', mediaUploadLimiter, requireAdminAuth, uploadSingleMiddleware, uploadSingleMedia);

// Upload multiple media files simultaneously to Google Drive
router.post('/upload-multiple', mediaUploadLimiter, requireAdminAuth, uploadMultipleMiddleware, uploadMultipleMedia);

// List media records (filterable by mediaType, folder, category, linkedEntityId)
router.get('/', listMedia);

// Stream file directly from Google Drive (supports HTTP Range for videos + CORS-safe fallback for images)
router.get('/:id/stream', streamMediaById);

// Get single media metadata record
router.get('/:id', getMediaById);

// Replace an existing media file on Google Drive
router.put('/:id', mediaUploadLimiter, requireAdminAuth, uploadSingleMiddleware, replaceMedia);

// Delete media from Google Drive and MongoDB
router.delete('/:id', mediaUploadLimiter, requireAdminAuth, deleteMedia);

module.exports = router;

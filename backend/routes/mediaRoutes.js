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
  zoomEnhanceMediaById,
  replaceMedia,
  deleteMedia,
  getSiteAssets,
  syncCatalogToDrive,
  getStorageStatus,
} = require('../controllers/mediaController');

// Admin authentication endpoint (issues short-lived JWT; never exposes Drive secrets)
router.post('/admin/login', adminLoginLimiter, issueAdminToken);

// Storage status & folder health (safe, no secrets returned)
router.get('/status', getStorageStatus);

// Public website assets stored in Google Drive (hero video, offer posters, logo)
router.get('/site-assets', getSiteAssets);

// Force sync of products, banners, categories, and site assets JSON into ECOMMERCE_STORAGE/DATA
router.post('/sync-data', requireAdminAuth, syncCatalogToDrive);

// Upload single media file (image or video) to Google Drive
router.post('/upload', mediaUploadLimiter, requireAdminAuth, uploadSingleMiddleware, uploadSingleMedia);

// Upload multiple media files simultaneously to Google Drive
router.post('/upload-multiple', mediaUploadLimiter, requireAdminAuth, uploadMultipleMiddleware, uploadMultipleMedia);

// List media records (filterable by mediaType, folder, category, linkedEntityId)
router.get('/', listMedia);

// Stream file directly from Google Drive (supports HTTP Range for videos + CORS-safe fallback for images)
router.get('/:id/stream', streamMediaById);

// High-resolution zoomed region crop + Lanczos3 upscaling & color-accurate detail enhancement
router.get('/:id/zoom', zoomEnhanceMediaById);

// Get single media metadata record
router.get('/:id', getMediaById);

// Replace an existing media file on Google Drive
router.put('/:id', mediaUploadLimiter, requireAdminAuth, uploadSingleMiddleware, replaceMedia);

// Delete media from Google Drive and MongoDB
router.delete('/:id', mediaUploadLimiter, requireAdminAuth, deleteMedia);

module.exports = router;

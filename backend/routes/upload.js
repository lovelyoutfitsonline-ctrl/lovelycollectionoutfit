const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { isGoogleDriveConfigured } = require('../config/googleDrive');
const { processAndStoreFile } = require('../controllers/mediaController');
const { requireAdminAuth } = require('../middleware/adminAuth');
const { mediaUploadLimiter } = require('../middleware/rateLimitMiddleware');
const { uploadSingleMiddleware, uploadMultipleMiddleware } = require('../middleware/uploadMiddleware');
const { safeUnlink } = require('../services/imageProcessor');
const { sendSafeServerError } = require('../middleware/securityMiddleware');

// Local fallback directory (used only when Google Drive credentials are not yet configured)
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

function buildLocalUrl(req, filename) {
  const rawProto = req.headers['x-forwarded-proto'] || req.protocol;
  const protocol = String(rawProto).split(',')[0].trim();
  const host = req.get('host');
  return `${protocol}://${host}/uploads/${filename}`;
}

function moveValidatedTempToLocalUploads(file) {
  const ext = path
    .extname(file.originalname || file.filename || '')
    .toLowerCase()
    .replace(/[^a-z0-9.]/g, '');
  const safeName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
  const targetPath = path.join(uploadDir, safeName);
  fs.copyFileSync(file.path, targetPath);
  safeUnlink(file.path);
  return safeName;
}

// Legacy single-file upload endpoint — Admin only, strictly validated, routes to Google Drive when configured
router.post('/', mediaUploadLimiter, requireAdminAuth, uploadSingleMiddleware, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No file uploaded.' });
  }

  if (isGoogleDriveConfigured()) {
    try {
      const { media } = await processAndStoreFile(req.file, req);
      return res.status(201).json({
        imageUrl: media.mediaUrl,
        mediaUrl: media.mediaUrl,
        driveFileId: media.driveFileId,
        mediaId: media._id,
        media,
      });
    } catch (err) {
      console.error('[LEGACY UPLOAD -> DRIVE ERROR]', err);
      return sendSafeServerError(res, err, 'Failed to upload media to cloud storage.');
    }
  }

  try {
    const filename = moveValidatedTempToLocalUploads(req.file);
    const imageUrl = buildLocalUrl(req, filename);
    return res.status(201).json({ imageUrl, mediaUrl: imageUrl });
  } catch (err) {
    safeUnlink(req.file.path);
    return sendSafeServerError(res, err, 'Failed to store uploaded file.');
  }
});

// Legacy multiple-file upload endpoint — Admin only, strictly validated, routes to Google Drive when configured
router.post(
  '/multiple',
  mediaUploadLimiter,
  requireAdminAuth,
  uploadMultipleMiddleware,
  async (req, res) => {
    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length === 0) {
      return res.status(400).json({ message: 'No files uploaded.' });
    }

    if (isGoogleDriveConfigured()) {
      try {
        const mediaItems = [];
        for (const file of files) {
          const { media } = await processAndStoreFile(file, req);
          mediaItems.push(media);
        }
        return res.status(201).json({
          imageUrls: mediaItems.map((m) => m.mediaUrl),
          media: mediaItems,
        });
      } catch (err) {
        console.error('[LEGACY MULTI UPLOAD -> DRIVE ERROR]', err);
        return sendSafeServerError(res, err, 'Failed to upload media to cloud storage.');
      }
    }

    try {
      const imageUrls = files.map((file) => {
        const filename = moveValidatedTempToLocalUploads(file);
        return buildLocalUrl(req, filename);
      });
      return res.status(201).json({ imageUrls });
    } catch (err) {
      for (const file of files) safeUnlink(file.path);
      return sendSafeServerError(res, err, 'Failed to store uploaded files.');
    }
  }
);

module.exports = router;

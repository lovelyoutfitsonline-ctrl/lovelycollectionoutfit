const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { isGoogleDriveConfigured } = require('../config/googleDrive');
const { processAndStoreFile } = require('../controllers/mediaController');
const { uploadSingleMiddleware, uploadMultipleMiddleware } = require('../middleware/uploadMiddleware');

// Local fallback directory (used only when Google Drive credentials are not yet configured)
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const localStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname));
  },
});

const localUpload = multer({ storage: localStorage });

function buildLocalUrl(req, filename) {
  const rawProto = req.headers['x-forwarded-proto'] || req.protocol;
  const protocol = String(rawProto).split(',')[0].trim();
  const host = req.get('host');
  return `${protocol}://${host}/uploads/${filename}`;
}

// Legacy single-file upload endpoint — routes to Google Drive when configured
router.post('/', (req, res, next) => {
  if (isGoogleDriveConfigured()) {
    return uploadSingleMiddleware(req, res, async () => {
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded.' });
      }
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
        return res.status(err.statusCode || 502).json({ message: err.message });
      }
    });
  }

  return localUpload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'video', maxCount: 1 },
    { name: 'file', maxCount: 1 },
  ])(req, res, (err) => {
    if (err) return res.status(400).json({ message: err.message });
    const uploaded =
      (req.files?.image && req.files.image[0]) ||
      (req.files?.video && req.files.video[0]) ||
      (req.files?.file && req.files.file[0]) ||
      null;
    if (!uploaded) return res.status(400).json({ message: 'No file uploaded.' });
    const imageUrl = buildLocalUrl(req, uploaded.filename);
    return res.status(201).json({ imageUrl, mediaUrl: imageUrl });
  });
});

// Legacy multiple-file upload endpoint — routes to Google Drive when configured
router.post('/multiple', (req, res) => {
  if (isGoogleDriveConfigured()) {
    return uploadMultipleMiddleware(req, res, async () => {
      const files = Array.isArray(req.files) ? req.files : [];
      if (files.length === 0) {
        return res.status(400).json({ message: 'No files uploaded.' });
      }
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
        return res.status(err.statusCode || 502).json({ message: err.message });
      }
    });
  }

  return localUpload.array('images', 10)(req, res, (err) => {
    if (err) return res.status(400).json({ message: err.message });
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No files uploaded.' });
    }
    const imageUrls = req.files.map((file) => buildLocalUrl(req, file.filename));
    return res.status(201).json({ imageUrls });
  });
});

module.exports = router;

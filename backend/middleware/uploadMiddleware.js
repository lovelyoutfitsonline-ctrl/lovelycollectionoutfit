const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { safeUnlink } = require('../services/imageProcessor');

const TMP_DIR = path.join(__dirname, '..', 'tmp');
if (!fs.existsSync(TMP_DIR)) {
  fs.mkdirSync(TMP_DIR, { recursive: true });
}

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);
const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov']);

function getMaxImageBytes() {
  const mb = Number(process.env.MAX_IMAGE_SIZE_MB) || 10;
  return mb * 1024 * 1024;
}

function getMaxVideoBytes() {
  const mb = Number(process.env.MAX_VIDEO_SIZE_MB) || 50;
  return mb * 1024 * 1024;
}

function isAllowedFile(mimeType, originalName) {
  const ext = path.extname(originalName || '').toLowerCase();
  if (ALLOWED_IMAGE_MIMES.has(mimeType) && ALLOWED_IMAGE_EXTS.has(ext)) {
    return { valid: true, kind: 'image' };
  }
  if (ALLOWED_VIDEO_MIMES.has(mimeType) && ALLOWED_VIDEO_EXTS.has(ext)) {
    return { valid: true, kind: 'video' };
  }
  return { valid: false, kind: null };
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    if (!fs.existsSync(TMP_DIR)) {
      fs.mkdirSync(TMP_DIR, { recursive: true });
    }
    cb(null, TMP_DIR);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    cb(null, `upload-${unique}${ext}`);
  },
});

function createMulterInstance() {
  return multer({
    storage,
    limits: {
      fileSize: getMaxVideoBytes(),
      files: 10,
    },
    fileFilter: (req, file, cb) => {
      const check = isAllowedFile(file.mimetype, file.originalname);
      if (!check.valid) {
        const err = new Error(
          `Invalid file type "${file.mimetype}" (${file.originalname}). Allowed: JPG, PNG, WebP, GIF, AVIF images and MP4, WebM, MOV videos.`
        );
        err.code = 'INVALID_FILE_TYPE';
        err.statusCode = 400;
        return cb(err);
      }
      cb(null, true);
    },
  });
}

function enforcePerTypeSizeLimits(files) {
  const maxImage = getMaxImageBytes();
  const maxVideo = getMaxVideoBytes();

  for (const file of files) {
    const isVideo = ALLOWED_VIDEO_MIMES.has(file.mimetype);
    const limit = isVideo ? maxVideo : maxImage;
    if (file.size > limit) {
      const limitMb = (limit / (1024 * 1024)).toFixed(1).replace(/\.0$/, '');
      const err = new Error(
        `File "${file.originalname}" exceeds the ${limitMb} MB ${isVideo ? 'video' : 'image'} size limit.`
      );
      err.code = 'FILE_TOO_LARGE';
      err.statusCode = 413;
      return err;
    }
  }
  return null;
}

function cleanupRequestFiles(req) {
  if (req.file?.path) safeUnlink(req.file.path);
  if (Array.isArray(req.files)) {
    for (const f of req.files) {
      if (f?.path) safeUnlink(f.path);
    }
  }
}

function wrapMulterMiddleware(multerMiddleware) {
  return (req, res, next) => {
    multerMiddleware(req, res, (err) => {
      if (err) {
        cleanupRequestFiles(req);
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({
              success: false,
              code: 'FILE_TOO_LARGE',
              message: `File exceeds the maximum allowed upload size (${Math.round(getMaxVideoBytes() / (1024 * 1024))} MB).`,
            });
          }
          if (err.code === 'LIMIT_FILE_COUNT') {
            return res.status(400).json({
              success: false,
              code: 'TOO_MANY_FILES',
              message: 'You can upload up to 10 files at once.',
            });
          }
          return res.status(400).json({
            success: false,
            code: err.code,
            message: err.message,
          });
        }

        return res.status(err.statusCode || 400).json({
          success: false,
          code: err.code || 'UPLOAD_VALIDATION_ERROR',
          message: err.message || 'Upload validation failed.',
        });
      }

      const files = req.file ? [req.file] : Array.isArray(req.files) ? req.files : [];
      const sizeErr = enforcePerTypeSizeLimits(files);
      if (sizeErr) {
        cleanupRequestFiles(req);
        return res.status(sizeErr.statusCode).json({
          success: false,
          code: sizeErr.code,
          message: sizeErr.message,
        });
      }

      return next();
    });
  };
}

// Accepts field name 'file' or 'image' for single uploads
function uploadSingleMiddleware(req, res, next) {
  const uploader = createMulterInstance().fields([
    { name: 'file', maxCount: 1 },
    { name: 'image', maxCount: 1 },
    { name: 'video', maxCount: 1 },
  ]);

  wrapMulterMiddleware((r, s, cb) => {
    uploader(r, s, (err) => {
      if (!err && r.files && !Array.isArray(r.files)) {
        const picked =
          (r.files.file && r.files.file[0]) ||
          (r.files.image && r.files.image[0]) ||
          (r.files.video && r.files.video[0]) ||
          null;
        r.file = picked;
        r.files = picked ? [picked] : [];
      }
      cb(err);
    });
  })(req, res, next);
}

// Accepts field name 'files' or 'images' for multiple uploads
function uploadMultipleMiddleware(req, res, next) {
  const uploader = createMulterInstance().fields([
    { name: 'files', maxCount: 10 },
    { name: 'images', maxCount: 10 },
  ]);

  wrapMulterMiddleware((r, s, cb) => {
    uploader(r, s, (err) => {
      if (!err && r.files && !Array.isArray(r.files)) {
        r.files = [...(r.files.files || []), ...(r.files.images || [])];
      }
      cb(err);
    });
  })(req, res, next);
}

module.exports = {
  TMP_DIR,
  ALLOWED_IMAGE_MIMES,
  ALLOWED_VIDEO_MIMES,
  getMaxImageBytes,
  getMaxVideoBytes,
  cleanupRequestFiles,
  uploadSingleMiddleware,
  uploadMultipleMiddleware,
};

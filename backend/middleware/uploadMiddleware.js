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
  'video/x-m4v',
  'video/3gpp',
  'video/x-matroska',
]);

const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);
const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.m4v', '.3gp', '.mkv']);

const EXT_TO_MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/mp4',
  '.3gp': 'video/3gpp',
  '.mkv': 'video/x-matroska',
};

function getMaxImageBytes() {
  const mb = Number(process.env.MAX_IMAGE_SIZE_MB) || 10;
  return mb * 1024 * 1024;
}

function getMaxVideoBytes() {
  const mb = Number(process.env.MAX_VIDEO_SIZE_MB) || 50;
  return mb * 1024 * 1024;
}

function resolveEffectiveMime(mimeType, originalName) {
  const lowerMime = String(mimeType || '').toLowerCase().trim();
  const ext = path.extname(originalName || '').toLowerCase();

  // Mobile clients (Flutter MultipartFile.fromBytes / Android content URIs) often send application/octet-stream
  if (
    (!lowerMime || lowerMime === 'application/octet-stream' || lowerMime === 'binary/octet-stream') &&
    EXT_TO_MIME[ext]
  ) {
    return EXT_TO_MIME[ext];
  }
  return lowerMime;
}

function isAllowedFile(mimeType, originalName) {
  const ext = path.extname(originalName || '').toLowerCase();
  const effectiveMime = resolveEffectiveMime(mimeType, originalName);
  if (ALLOWED_IMAGE_MIMES.has(effectiveMime) && ALLOWED_IMAGE_EXTS.has(ext)) {
    return { valid: true, kind: 'image', effectiveMime };
  }
  if (ALLOWED_VIDEO_MIMES.has(effectiveMime) && ALLOWED_VIDEO_EXTS.has(ext)) {
    return { valid: true, kind: 'video', effectiveMime };
  }
  return { valid: false, kind: null, effectiveMime };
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
      if (check.effectiveMime) {
        file.mimetype = check.effectiveMime;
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

function validateFileMagicBytes(filePath, expectedKind) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, buf, 0, 16, 0);
    if (bytesRead < 4) return false;

    const headAscii = buf.subarray(0, Math.min(bytesRead, 16)).toString('ascii').trimStart().toLowerCase();
    if (
      headAscii.startsWith('<svg') ||
      headAscii.startsWith('<!doc') ||
      headAscii.startsWith('<html') ||
      headAscii.startsWith('<scri') ||
      headAscii.startsWith('<?xml') ||
      headAscii.startsWith('<?php') ||
      headAscii.startsWith('#!')
    ) {
      return false;
    }

    if (expectedKind === 'image') {
      // JPEG: FF D8 FF
      if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
      // PNG: 89 50 4E 47 0D 0A 1A 0A
      if (
        bytesRead >= 8 &&
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
      ) {
        return true;
      }
      // GIF87a / GIF89a
      if (bytesRead >= 6) {
        const sig = buf.subarray(0, 6).toString('ascii');
        if (sig === 'GIF87a' || sig === 'GIF89a') return true;
      }
      // WebP: RIFF....WEBP
      if (
        bytesRead >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      ) {
        return true;
      }
      // AVIF / HEIF ISOBMFF box
      if (bytesRead >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
        const brand = buf.subarray(8, 12).toString('ascii').toLowerCase();
        if (brand === 'avif' || brand === 'avis' || brand === 'mif1' || brand === 'msf1') {
          return true;
        }
      }
      return false;
    }

    if (expectedKind === 'video') {
      // MP4 / MOV / M4V / 3GP (ISOBMFF / QuickTime atoms at offset 4)
      if (bytesRead >= 8) {
        const atom = buf.subarray(4, 8).toString('ascii');
        if (atom === 'ftyp' || atom === 'moov' || atom === 'mdat' || atom === 'wide' || atom === 'free') {
          return true;
        }
      }
      // WebM / MKV (EBML header: 1A 45 DF A3)
      if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
        return true;
      }
      return false;
    }

    return false;
  } catch {
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // Ignore close error
      }
    }
  }
}

function enforceMagicBytes(files) {
  for (const file of files) {
    if (!file?.path) continue;
    const isVideo = ALLOWED_VIDEO_MIMES.has(file.mimetype);
    const expectedKind = isVideo ? 'video' : 'image';
    if (!validateFileMagicBytes(file.path, expectedKind)) {
      const err = new Error(
        `File "${file.originalname}" content does not match a valid ${expectedKind} format.`
      );
      err.code = 'INVALID_FILE_SIGNATURE';
      err.statusCode = 400;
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

      const magicErr = enforceMagicBytes(files);
      if (magicErr) {
        cleanupRequestFiles(req);
        return res.status(magicErr.statusCode).json({
          success: false,
          code: magicErr.code,
          message: magicErr.message,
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
  validateFileMagicBytes,
  cleanupRequestFiles,
  uploadSingleMiddleware,
  uploadMultipleMiddleware,
};

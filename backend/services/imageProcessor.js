const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

let sharp = null;
try {
  sharp = require('sharp');
} catch (_) {
  sharp = null;
}

const OPTIMIZABLE_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

function computeFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function sanitizeBaseName(originalName) {
  const base = path.basename(originalName || 'file', path.extname(originalName || ''));
  const cleaned = base.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  return (cleaned || 'media').slice(0, 60).toLowerCase();
}

function safeUnlink(filePath) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.warn(`[TEMP CLEANUP] Failed to delete ${filePath}:`, err.message);
  }
}

/**
 * Optimizes uploaded images (compress + convert to WebP when supported) and creates a thumbnail.
 * Videos and non-optimizable formats pass through untouched.
 */
async function processUploadedMedia({ filePath, originalName, mimeType, mediaType, tmpDir }) {
  const tempFilesCreated = [];
  const baseName = sanitizeBaseName(originalName);
  const stamp = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const isImage = typeof mimeType === 'string' && mimeType.startsWith('image/');
  const isVideo = typeof mimeType === 'string' && mimeType.startsWith('video/');

  const originalHash = await computeFileSha256(filePath);

  if (!isImage || !sharp || !OPTIMIZABLE_IMAGE_MIMES.has(mimeType)) {
    const stats = fs.statSync(filePath);
    const ext = path.extname(originalName || '').toLowerCase() || (isVideo ? '.mp4' : '');
    return {
      processedPath: filePath,
      fileName: `${baseName}-${stamp}${ext}`,
      mimeType,
      fileSize: stats.size,
      sha256: originalHash,
      thumbnail: null,
      tempFilesCreated,
    };
  }

  // Preserve high resolution for crisp product pinch-to-zoom detail inspection
  const maxWidth = mediaType === 'banner' ? 1920 : mediaType === 'logo' ? 800 : 2048;
  const quality = mediaType === 'banner' ? 85 : 86;

  const webpFileName = `${baseName}-${stamp}.webp`;
  const webpPath = path.join(tmpDir, webpFileName);

  try {
    await sharp(filePath)
      .rotate()
      .resize({ width: maxWidth, withoutEnlargement: true })
      .webp({ quality })
      .toFile(webpPath);

    tempFilesCreated.push(webpPath);
    const webpStats = fs.statSync(webpPath);

    // Generate lightweight thumbnail (400px wide WebP) for product/banner/category images
    let thumbnail = null;
    if (mediaType === 'product' || mediaType === 'banner' || mediaType === 'category') {
      const thumbFileName = `${baseName}-${stamp}-thumb.webp`;
      const thumbPath = path.join(tmpDir, thumbFileName);
      try {
        await sharp(filePath)
          .rotate()
          .resize({ width: 400, withoutEnlargement: true })
          .webp({ quality: 72 })
          .toFile(thumbPath);

        tempFilesCreated.push(thumbPath);
        const thumbStats = fs.statSync(thumbPath);
        thumbnail = {
          filePath: thumbPath,
          fileName: thumbFileName,
          mimeType: 'image/webp',
          fileSize: thumbStats.size,
        };
      } catch (thumbErr) {
        console.warn('[IMAGE PROCESSOR] Thumbnail generation skipped:', thumbErr.message);
      }
    }

    return {
      processedPath: webpPath,
      fileName: webpFileName,
      mimeType: 'image/webp',
      fileSize: webpStats.size,
      sha256: originalHash,
      thumbnail,
      tempFilesCreated,
    };
  } catch (err) {
    // Reject corrupt or spoofed images rather than uploading unverified raw bytes
    console.warn('[IMAGE PROCESSOR] Rejecting undecodable image:', err.message);
    safeUnlink(webpPath);
    const invalidErr = new Error('Uploaded file is not a valid or decodable image.');
    invalidErr.statusCode = 400;
    invalidErr.code = 'INVALID_IMAGE';
    throw invalidErr;
  }
}

module.exports = {
  processUploadedMedia,
  computeFileSha256,
  sanitizeBaseName,
  safeUnlink,
};

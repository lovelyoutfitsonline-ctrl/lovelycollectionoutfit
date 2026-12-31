const mongoose = require('mongoose');
let sharp = null;
try {
  sharp = require('sharp');
} catch (_) {
  sharp = null;
}
const Media = require('../models/Media');
const Product = require('../models/Product');
const Banner = require('../models/Banner');
const Category = require('../models/Category');
const { getStorageProvider } = require('../services/storageProvider');
const { processUploadedMedia, safeUnlink } = require('../services/imageProcessor');
const { TMP_DIR, ALLOWED_VIDEO_MIMES } = require('../middleware/uploadMiddleware');
const { isAdminRequest } = require('../middleware/adminAuth');
const { sendSafeServerError } = require('../middleware/securityMiddleware');
const { syncAllDataToDrive, triggerDriveSync } = require('../services/driveDataSyncService');
const { invalidateAllCatalogCache } = require('../services/catalogCache');

const VALID_MEDIA_TYPES = new Set([
  'product',
  'video',
  'banner',
  'category',
  'logo',
  'about',
  'website',
  'other',
]);

function getPublicBaseUrl(req) {
  const rawProto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const protocol = String(rawProto).split(',')[0].trim();
  const host = req.get('host');
  return host ? `${protocol}://${host}` : '';
}

function normalizeMediaType(rawType, mimeType) {
  const lower = String(rawType || '').trim().toLowerCase();
  if (ALLOWED_VIDEO_MIMES.has(mimeType)) {
    return 'video';
  }
  if (VALID_MEDIA_TYPES.has(lower)) {
    return lower;
  }
  return 'product';
}

async function linkMediaToEntity(mediaDoc, { productId, bannerId, categoryId }) {
  if (productId && mongoose.Types.ObjectId.isValid(productId)) {
    const isVideo = mediaDoc.mediaType === 'video' || mediaDoc.mimeType.startsWith('video/');
    const update = isVideo
      ? {
          $set: { video: mediaDoc.mediaUrl, videoMediaId: mediaDoc._id },
        }
      : {
          $addToSet: { mediaIds: mediaDoc._id, images: mediaDoc.mediaUrl },
        };

    const product = await Product.findById(productId);
    if (product) {
      if (!isVideo && !product.image) {
        update.$set = {
          ...(update.$set || {}),
          image: mediaDoc.mediaUrl,
          thumbnailUrl: mediaDoc.thumbnailUrl || mediaDoc.mediaUrl,
        };
      }
      await Product.findByIdAndUpdate(productId, update);
      mediaDoc.linkedEntityType = 'Product';
      mediaDoc.linkedEntityId = product._id;
      await mediaDoc.save();
      invalidateAllCatalogCache();
    }
  } else if (bannerId && mongoose.Types.ObjectId.isValid(bannerId)) {
    const banner = await Banner.findByIdAndUpdate(bannerId, {
      $set: { image: mediaDoc.mediaUrl, mediaId: mediaDoc._id },
    });
    if (banner) {
      mediaDoc.linkedEntityType = 'Banner';
      mediaDoc.linkedEntityId = banner._id;
      await mediaDoc.save();
      invalidateAllCatalogCache();
    }
  } else if (categoryId && mongoose.Types.ObjectId.isValid(categoryId)) {
    const category = await Category.findByIdAndUpdate(categoryId, {
      $set: { image: mediaDoc.mediaUrl, mediaId: mediaDoc._id },
    });
    if (category) {
      mediaDoc.linkedEntityType = 'Category';
      mediaDoc.linkedEntityId = category._id;
      await mediaDoc.save();
      invalidateAllCatalogCache();
    }
  }
}

async function processAndStoreFile(file, req) {
  const storage = getStorageProvider();
  const mediaType = normalizeMediaType(req.body?.mediaType, file.mimetype);
  const category = (req.body?.category || '').trim();
  const productName = (req.body?.productName || '').trim();
  const folderPath = storage.resolveFolderPath({
    mediaType,
    category,
    productName,
    folder: req.body?.folder,
  });
  const isPublic = req.body?.isPublic === 'false' || req.body?.isPublic === false ? false : true;
  const allowDuplicate = req.body?.allowDuplicate === 'true' || req.body?.allowDuplicate === true;

  let tempFiles = [file.path];

  try {
    const processed = await processUploadedMedia({
      filePath: file.path,
      originalName: file.originalname,
      mimeType: file.mimetype,
      mediaType,
      tmpDir: TMP_DIR,
    });
    tempFiles = [...tempFiles, ...processed.tempFilesCreated];

    // Prevent duplicate uploads within the same folder unless explicitly allowed
    if (!allowDuplicate && processed.sha256) {
      const existing = await Media.findOne({
        sha256: processed.sha256,
        folder: folderPath,
      });
      if (existing) {
        await linkMediaToEntity(existing, {
          productId: req.body?.productId,
          bannerId: req.body?.bannerId,
          categoryId: req.body?.categoryId,
        });
        return { media: existing, deduplicated: true };
      }
    }

    // Upload main file to storage provider (Google Drive)
    const uploadedMain = await storage.uploadFile({
      filePath: processed.processedPath,
      fileName: processed.fileName,
      mimeType: processed.mimeType,
      folderPath,
      makePublic: isPublic,
    });

    // Upload compressed thumbnail if generated
    let uploadedThumb = null;
    if (processed.thumbnail) {
      try {
        uploadedThumb = await storage.uploadFile({
          filePath: processed.thumbnail.filePath,
          fileName: processed.thumbnail.fileName,
          mimeType: processed.thumbnail.mimeType,
          folderPath,
          makePublic: isPublic,
        });
      } catch (thumbErr) {
        console.warn('[MEDIA] Thumbnail upload failed, using Drive thumbnail URL:', thumbErr.message);
      }
    }

    const mediaId = new mongoose.Types.ObjectId();
    const baseUrl = getPublicBaseUrl(req);
    const streamUrl = baseUrl
      ? `${baseUrl}/api/media/${mediaId}/stream`
      : `/api/media/${mediaId}/stream`;

    const isVideo = processed.mimeType.startsWith('video/');
    const resolvedMediaUrl = isVideo
      ? streamUrl
      : uploadedMain.mediaUrl && storage.isValidMediaUrl(uploadedMain.mediaUrl)
        ? uploadedMain.mediaUrl
        : streamUrl;

    const resolvedThumbUrl = isVideo
      ? null
      : (uploadedThumb && uploadedThumb.mediaUrl) || uploadedMain.thumbnailUrl || resolvedMediaUrl;

    const mediaDoc = new Media({
      _id: mediaId,
      fileName: uploadedMain.fileName,
      originalName: file.originalname,
      driveFileId: uploadedMain.driveFileId,
      thumbnailDriveFileId: uploadedThumb ? uploadedThumb.driveFileId : null,
      mediaUrl: resolvedMediaUrl,
      thumbnailUrl: resolvedThumbUrl,
      mimeType: uploadedMain.mimeType,
      fileSize: uploadedMain.fileSize,
      mediaType,
      folder: uploadedMain.folder,
      category: category || null,
      provider: uploadedMain.provider || 'google_drive',
      sha256: processed.sha256,
      isPublic,
      assetKey: req.body?.assetKey ? String(req.body.assetKey).trim() : null,
    });

    await mediaDoc.save();
    if (mediaDoc.assetKey) {
      triggerDriveSync('site-assets');
    }

    await linkMediaToEntity(mediaDoc, {
      productId: req.body?.productId,
      bannerId: req.body?.bannerId,
      categoryId: req.body?.categoryId,
    });

    return { media: mediaDoc, deduplicated: false };
  } finally {
    for (const p of tempFiles) {
      safeUnlink(p);
    }
  }
}

async function uploadSingleMedia(req, res) {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      code: 'NO_FILE',
      message: 'No file provided. Send a file under the "file" or "image" multipart field.',
    });
  }

  try {
    const { media, deduplicated } = await processAndStoreFile(req.file, req);
    return res.status(deduplicated ? 200 : 201).json({
      success: true,
      deduplicated,
      media,
      // Legacy-compatible convenience fields
      imageUrl: media.mediaUrl,
      mediaUrl: media.mediaUrl,
      driveFileId: media.driveFileId,
    });
  } catch (err) {
    console.error('[MEDIA UPLOAD ERROR]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      code: err.code || 'UPLOAD_FAILED',
      message: err.message || 'Failed to upload media to cloud storage.',
    });
  }
}

async function uploadMultipleMedia(req, res) {
  const files = Array.isArray(req.files) ? req.files : [];
  if (files.length === 0) {
    return res.status(400).json({
      success: false,
      code: 'NO_FILES',
      message: 'No files provided. Send files under the "files" or "images" multipart field.',
    });
  }

  const uploaded = [];
  const errors = [];

  for (const file of files) {
    try {
      const { media, deduplicated } = await processAndStoreFile(file, req);
      uploaded.push({ media, deduplicated });
    } catch (err) {
      errors.push({
        originalName: file.originalname,
        message: err.message || 'Upload failed',
        code: err.code || 'UPLOAD_FAILED',
      });
    }
  }

  if (uploaded.length === 0) {
    return res.status(502).json({
      success: false,
      code: 'ALL_UPLOADS_FAILED',
      message: errors[0]?.message || 'All file uploads failed.',
      errors,
    });
  }

  const mediaRecords = uploaded.map((u) => u.media);
  return res.status(errors.length > 0 ? 207 : 201).json({
    success: errors.length === 0,
    count: mediaRecords.length,
    media: mediaRecords,
    imageUrls: mediaRecords.map((m) => m.mediaUrl),
    errors,
  });
}

async function listMedia(req, res) {
  try {
    const query = {};
    if (!isAdminRequest(req)) {
      query.isPublic = { $ne: false };
    }
    if (req.query.mediaType && VALID_MEDIA_TYPES.has(String(req.query.mediaType).toLowerCase())) {
      query.mediaType = String(req.query.mediaType).toLowerCase();
    }
    if (req.query.folder) {
      query.folder = String(req.query.folder).trim().toUpperCase();
    }
    if (req.query.category) {
      query.category = String(req.query.category).trim();
    }
    if (req.query.linkedEntityId && mongoose.Types.ObjectId.isValid(req.query.linkedEntityId)) {
      query.linkedEntityId = req.query.linkedEntityId;
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Media.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Media.countDocuments(query),
    ]);

    return res.json({
      success: true,
      total,
      page,
      limit,
      media: items,
    });
  } catch (err) {
    return sendSafeServerError(res, err, 'Failed to fetch media list.');
  }
}

async function getMediaById(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid media ID.' });
    }
    const media = await Media.findById(req.params.id).lean();
    if (!media) {
      return res.status(404).json({ success: false, message: 'Media not found.' });
    }
    const adminAccess = isAdminRequest(req);
    if (media.isPublic === false && !adminAccess) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: private media requires admin access.',
      });
    }

    let driveMetadata = null;
    if (req.query.refreshMetadata === 'true' && adminAccess) {
      try {
        const storage = getStorageProvider(media.provider);
        driveMetadata = await storage.getFileMetadata(media.driveFileId);
      } catch (metaErr) {
        driveMetadata = { error: metaErr.message };
      }
    }

    return res.json({
      success: true,
      media,
      ...(driveMetadata ? { driveMetadata } : {}),
    });
  } catch (err) {
    return sendSafeServerError(res, err, 'Failed to fetch media.');
  }
}

function readResponseHeader(headers, name) {
  if (!headers) return null;
  if (typeof headers.get === 'function') {
    return headers.get(name) || headers.get(name.toLowerCase()) || null;
  }
  return headers[name] || headers[name.toLowerCase()] || null;
}

async function streamMediaById(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid media ID.' });
    }
    const media = await Media.findById(req.params.id).lean();
    if (!media) {
      return res.status(404).json({ success: false, message: 'Media not found.' });
    }
    if (media.isPublic === false && !isAdminRequest(req)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: private media requires admin access.',
      });
    }

    const storage = getStorageProvider(media.provider);
    const range = req.headers.range || null;
    const { stream, headers, status } = await storage.getFileStream(media.driveFileId, range);

    const contentType = readResponseHeader(headers, 'content-type') || media.mimeType;
    const contentLength = readResponseHeader(headers, 'content-length');
    const contentRange = readResponseHeader(headers, 'content-range');

    res.status(status);
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Cache-Control',
      media.isPublic === false
        ? 'private, no-store'
        : 'public, max-age=86400, stale-while-revalidate=604800'
    );
    res.setHeader('Accept-Ranges', 'bytes');
    if (contentLength) {
      res.setHeader('Content-Length', contentLength);
    }
    if (contentRange) {
      res.setHeader('Content-Range', contentRange);
    }

    stream.on('error', (streamErr) => {
      console.error('[MEDIA STREAM ERROR]', streamErr.message);
      if (!res.headersSent) {
        res.status(502).json({ success: false, message: 'Failed to stream media from Google Drive.' });
      } else {
        res.end();
      }
    });

    return stream.pipe(res);
  } catch (err) {
    console.error('[MEDIA STREAM ERROR]', err.message);
    return res.status(err.statusCode || 502).json({
      success: false,
      message: 'Failed to retrieve media content from cloud storage.',
    });
  }
}

// Bounded in-memory LRU cache of raw source image buffers for instant region zoom & upscaling
const ZOOM_SOURCE_CACHE = new Map();
const ZOOM_SOURCE_CACHE_MAX = 20;
const ZOOM_SOURCE_CACHE_TTL_MS = 10 * 60 * 1000;

async function readStreamToBuffer(stream, maxBytes = 25 * 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of stream) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new Error('Source image exceeds zoom processing size limit.');
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

async function getCachedSourceImageBuffer(media) {
  const key = String(media.driveFileId || media._id);
  const cached = ZOOM_SOURCE_CACHE.get(key);
  if (cached && Date.now() < cached.expiresAt) {
    // Refresh LRU order
    ZOOM_SOURCE_CACHE.delete(key);
    ZOOM_SOURCE_CACHE.set(key, cached);
    return cached.buffer;
  }

  const storage = getStorageProvider(media.provider);
  const { stream } = await storage.getFileStream(media.driveFileId, null);
  const buffer = await readStreamToBuffer(stream);

  ZOOM_SOURCE_CACHE.set(key, {
    buffer,
    expiresAt: Date.now() + ZOOM_SOURCE_CACHE_TTL_MS,
  });

  while (ZOOM_SOURCE_CACHE.size > ZOOM_SOURCE_CACHE_MAX) {
    const oldestKey = ZOOM_SOURCE_CACHE.keys().next().value;
    ZOOM_SOURCE_CACHE.delete(oldestKey);
  }

  return buffer;
}

/**
 * High-resolution zoomed region crop + Lanczos3 super-resolution upscaling & color-accurate
 * fabric/texture detail enhancement.
 * GET /api/media/:id/zoom?x=0..1&y=0..1&w=0.1..1&h=0.1..1&scale=1.5..4
 */
async function zoomEnhanceMediaById(req, res) {
  try {
    if (!sharp) {
      return res.status(503).json({
        success: false,
        message: 'Image enhancement engine is unavailable.',
      });
    }

    const rawId = String(req.params.id || '').trim();
    let media = null;
    if (mongoose.Types.ObjectId.isValid(rawId)) {
      media = await Media.findById(rawId).lean();
    } else if (/^[a-zA-Z0-9_-]{10,80}$/.test(rawId)) {
      media = await Media.findOne({ driveFileId: rawId }).lean();
    } else {
      return res.status(400).json({ success: false, message: 'Invalid media identifier.' });
    }

    if (!media) {
      return res.status(404).json({ success: false, message: 'Media not found.' });
    }
    if (media.isPublic === false && !isAdminRequest(req)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: private media requires admin access.',
      });
    }
    if (!String(media.mimeType || '').startsWith('image/')) {
      return res.status(400).json({ success: false, message: 'Zoom enhancement is only supported for images.' });
    }

    const nx = Math.max(0, Math.min(0.95, Number(req.query.x) || 0));
    const ny = Math.max(0, Math.min(0.95, Number(req.query.y) || 0));
    const nw = Math.max(0.08, Math.min(1 - nx, Number(req.query.w) || 1));
    const nh = Math.max(0.08, Math.min(1 - ny, Number(req.query.h) || 1));
    const requestedScale = Math.max(1, Math.min(4, Number(req.query.scale) || 2));

    const sourceBuffer = await getCachedSourceImageBuffer(media);

    // Normalize orientation once and inspect real dimensions
    const oriented = sharp(sourceBuffer).rotate();
    const meta = await oriented.metadata();
    const srcW = meta.width || 0;
    const srcH = meta.height || 0;
    if (srcW < 16 || srcH < 16) {
      return res.status(400).json({ success: false, message: 'Source image dimensions are too small.' });
    }

    const left = Math.max(0, Math.min(srcW - 1, Math.floor(nx * srcW)));
    const top = Math.max(0, Math.min(srcH - 1, Math.floor(ny * srcH)));
    const cropW = Math.max(16, Math.min(srcW - left, Math.ceil(nw * srcW)));
    const cropH = Math.max(16, Math.min(srcH - top, Math.ceil(nh * srcH)));

    // Upscale selected region with Lanczos3 + edge-aware texture sharpening while preserving exact sRGB color fidelity
    const targetWidth = Math.min(
      1600,
      Math.max(960, cropW, Math.round(cropW * Math.min(3.5, requestedScale)))
    );
    const sigma = requestedScale >= 2.6 ? 1.25 : 1.0;

    const enhancedBuffer = await sharp(sourceBuffer)
      .rotate()
      .extract({ left, top, width: cropW, height: cropH })
      .resize({
        width: targetWidth,
        kernel: sharp.kernel.lanczos3,
        withoutEnlargement: false,
      })
      .sharpen({
        sigma,
        m1: 0.6,
        m2: 2.2,
        x1: 2,
        y2: 10,
        y3: 18,
      })
      .toColorspace('srgb')
      .webp({ quality: 92, smartSubsample: false })
      .toBuffer();

    res.status(200);
    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Cache-Control',
      media.isPublic === false
        ? 'private, no-store'
        : 'public, max-age=86400, stale-while-revalidate=604800'
    );
    return res.send(enhancedBuffer);
  } catch (err) {
    console.error('[MEDIA ZOOM ENHANCE ERROR]', err.message);
    return sendSafeServerError(res, err, 'Failed to generate high-resolution zoomed view.');
  }
}

async function replaceMedia(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    if (req.file?.path) safeUnlink(req.file.path);
    return res.status(400).json({ success: false, message: 'Invalid media ID.' });
  }
  if (!req.file) {
    return res.status(400).json({
      success: false,
      code: 'NO_FILE',
      message: 'Replacement file is required under field "file" or "image".',
    });
  }

  let tempFiles = [req.file.path];

  try {
    const existing = await Media.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Media record not found.' });
    }

    const storage = getStorageProvider(existing.provider);
    const mediaType = normalizeMediaType(req.body?.mediaType || existing.mediaType, req.file.mimetype);

    const processed = await processUploadedMedia({
      filePath: req.file.path,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      mediaType,
      tmpDir: TMP_DIR,
    });
    tempFiles = [...tempFiles, ...processed.tempFilesCreated];

    const oldMediaUrl = existing.mediaUrl;
    const replacedMain = await storage.replaceFile({
      driveFileId: existing.driveFileId,
      filePath: processed.processedPath,
      fileName: processed.fileName,
      mimeType: processed.mimeType,
    });

    // Update or create thumbnail
    let newThumbDriveId = existing.thumbnailDriveFileId;
    let newThumbUrl = existing.thumbnailUrl;
    if (processed.thumbnail) {
      try {
        if (existing.thumbnailDriveFileId) {
          const replacedThumb = await storage.replaceFile({
            driveFileId: existing.thumbnailDriveFileId,
            filePath: processed.thumbnail.filePath,
            fileName: processed.thumbnail.fileName,
            mimeType: processed.thumbnail.mimeType,
          });
          newThumbUrl = replacedThumb.mediaUrl;
        } else {
          const uploadedThumb = await storage.uploadFile({
            filePath: processed.thumbnail.filePath,
            fileName: processed.thumbnail.fileName,
            mimeType: processed.thumbnail.mimeType,
            folderPath: existing.folder,
            makePublic: existing.isPublic,
          });
          newThumbDriveId = uploadedThumb.driveFileId;
          newThumbUrl = uploadedThumb.mediaUrl;
        }
      } catch (thumbErr) {
        console.warn('[MEDIA REPLACE] Thumbnail replacement skipped:', thumbErr.message);
      }
    }

    const baseUrl = getPublicBaseUrl(req);
    const streamUrl = baseUrl
      ? `${baseUrl}/api/media/${existing._id}/stream`
      : `/api/media/${existing._id}/stream`;
    const isVideo = processed.mimeType.startsWith('video/');
    const cacheBust = `?v=${Date.now()}`;
    const newMediaUrl = isVideo
      ? `${streamUrl}${cacheBust}`
      : `${replacedMain.mediaUrl || streamUrl}${cacheBust}`;

    existing.fileName = replacedMain.fileName;
    existing.originalName = req.file.originalname;
    existing.mimeType = replacedMain.mimeType;
    existing.fileSize = replacedMain.fileSize;
    existing.mediaType = mediaType;
    existing.mediaUrl = newMediaUrl;
    existing.thumbnailDriveFileId = newThumbDriveId;
    existing.thumbnailUrl = isVideo ? null : (newThumbUrl ? `${newThumbUrl.split('?')[0]}${cacheBust}` : newMediaUrl);
    existing.sha256 = processed.sha256;
    await existing.save();

    // Propagate updated URL to linked Product/Banner/Category records
    if (oldMediaUrl !== newMediaUrl) {
      await Promise.all([
        Product.updateMany({ image: oldMediaUrl }, { $set: { image: newMediaUrl } }),
        Product.updateMany({ video: oldMediaUrl }, { $set: { video: newMediaUrl } }),
        Product.updateMany(
          { images: oldMediaUrl },
          { $set: { 'images.$[el]': newMediaUrl } },
          { arrayFilters: [{ el: oldMediaUrl }] }
        ),
        Banner.updateMany({ mediaId: existing._id }, { $set: { image: newMediaUrl } }),
        Category.updateMany({ mediaId: existing._id }, { $set: { image: newMediaUrl } }),
      ]);
      invalidateAllCatalogCache();
    }

    return res.json({
      success: true,
      media: existing,
      mediaUrl: existing.mediaUrl,
    });
  } catch (err) {
    console.error('[MEDIA REPLACE ERROR]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      code: err.code || 'REPLACE_FAILED',
      message: err.message || 'Failed to replace media.',
    });
  } finally {
    for (const p of tempFiles) {
      safeUnlink(p);
    }
  }
}

async function deleteMedia(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid media ID.' });
    }
    const existing = await Media.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Media record not found.' });
    }

    const storage = getStorageProvider(existing.provider);
    await storage.deleteFile(existing.driveFileId);
    if (existing.thumbnailDriveFileId) {
      await storage.deleteFile(existing.thumbnailDriveFileId);
    }

    // Detach deleted media from Products without deleting unrelated media
    const productsWithMedia = await Product.find({
      $or: [
        { mediaIds: existing._id },
        { videoMediaId: existing._id },
        { image: existing.mediaUrl },
        { images: existing.mediaUrl },
        { video: existing.mediaUrl },
      ],
    });

    for (const prod of productsWithMedia) {
      prod.mediaIds = (prod.mediaIds || []).filter((id) => String(id) !== String(existing._id));
      prod.images = (prod.images || []).filter((url) => url !== existing.mediaUrl);
      if (prod.image === existing.mediaUrl) {
        prod.image = prod.images[0] || '';
      }
      if (String(prod.videoMediaId) === String(existing._id) || prod.video === existing.mediaUrl) {
        prod.video = undefined;
        prod.videoMediaId = null;
      }
      await prod.save({ validateBeforeSave: false });
    }

    await Banner.updateMany({ mediaId: existing._id }, { $set: { mediaId: null } });
    await Category.updateMany({ mediaId: existing._id }, { $set: { mediaId: null } });

    await Media.findByIdAndDelete(existing._id);
    invalidateAllCatalogCache();

    return res.json({
      success: true,
      message: 'Media deleted from cloud storage and database.',
      id: existing._id,
      driveFileId: existing.driveFileId,
    });
  } catch (err) {
    console.error('[MEDIA DELETE ERROR]', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      code: err.code || 'DELETE_FAILED',
      message: err.message || 'Failed to delete media.',
    });
  }
}

async function getSiteAssets(req, res) {
  try {
    const records = await Media.find({ assetKey: { $ne: null }, isPublic: { $ne: false } })
      .sort({ updatedAt: -1 })
      .lean();
    const assets = {};
    for (const item of records) {
      if (item.assetKey && !assets[item.assetKey]) {
        assets[item.assetKey] = {
          mediaId: String(item._id),
          driveFileId: item.driveFileId,
          mediaUrl: item.mediaUrl,
          thumbnailUrl: item.thumbnailUrl,
          mimeType: item.mimeType,
          fileSize: item.fileSize,
          folder: item.folder,
        };
      }
    }
    return res.json({ success: true, assets });
  } catch (err) {
    return sendSafeServerError(res, err, 'Failed to fetch site assets.');
  }
}

async function syncCatalogToDrive(req, res) {
  try {
    const result = await syncAllDataToDrive();
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(502).json({ success: false, message: err.message });
  }
}

async function getStorageStatus(req, res) {
  try {
    const storage = getStorageProvider();
    const status = storage.getProviderStatus();
    const totalMediaCount = await Media.countDocuments();
    return res.json({
      success: true,
      ...status,
      totalMediaCount,
      folders: storage.REQUIRED_FOLDERS || [],
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
}

module.exports = {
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
  processAndStoreFile,
};

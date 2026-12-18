const fs = require('fs');
const { Readable } = require('stream');
const {
  getDriveClient,
  getGoogleDriveCredentials,
  getAuthMode,
  isGoogleDriveConfigured,
} = require('../config/googleDrive');

const ROOT_FOLDER_NAME = 'ECOMMERCE_STORAGE';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

// Required base folder tree inside ECOMMERCE_STORAGE
const REQUIRED_FOLDERS = [
  'PRODUCTS',
  'PRODUCTS/MEN',
  'PRODUCTS/WOMEN',
  'PRODUCTS/KIDS',
  'BANNERS',
  'CATEGORIES',
  'LOGOS',
  'WEBSITE_MEDIA',
  'PRODUCT_VIDEOS',
  'DATA',
  'CUSTOMER_FEEDBACK',
  'CUSTOMER_ORDERS',
];

const folderCache = new Map();
let injectedMockDriveClient = null;
let folderBootstrapDone = false;

function setDriveClientForTesting(mockClient) {
  injectedMockDriveClient = mockClient;
  folderCache.clear();
  folderBootstrapDone = false;
}

function clearFolderCache() {
  folderCache.clear();
  folderBootstrapDone = false;
}

function activeDriveClient() {
  return injectedMockDriveClient || getDriveClient();
}

function isRetryableDriveError(err) {
  const status = err?.code || err?.response?.status || err?.status;
  if ([408, 429, 500, 502, 503, 504].includes(Number(status))) {
    return true;
  }
  const code = String(err?.code || '');
  return ['ETIMEDOUT', 'ECONNRESET', 'ENOTFOUND', 'EAI_AGAIN', 'EPIPE'].includes(code);
}

async function withRetry(operation, { retries = 3, baseDelayMs = 400, label = 'Drive API' } = {}) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await operation(attempt);
    } catch (err) {
      lastErr = err;
      if (attempt >= retries || !isRetryableDriveError(err)) {
        break;
      }
      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      console.warn(`[GOOGLE DRIVE] ${label} attempt ${attempt} failed (${err.message}). Retrying in ${delay}ms...`);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  const wrapped = new Error(`Google Drive error during ${label}: ${lastErr?.message || 'Unknown error'}`);
  wrapped.statusCode = Number(lastErr?.code || lastErr?.response?.status) >= 400 && Number(lastErr?.code || lastErr?.response?.status) < 500
    ? Number(lastErr?.code || lastErr?.response?.status)
    : 502;
  wrapped.cause = lastErr;
  throw wrapped;
}

function escapeDriveQueryValue(val) {
  return String(val).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function findOrCreateFolder(folderName, parentId = null) {
  const cacheKey = `${parentId || 'ROOT'}::${folderName}`;
  if (folderCache.has(cacheKey)) {
    return folderCache.get(cacheKey);
  }

  const drive = activeDriveClient();
  const safeName = escapeDriveQueryValue(folderName);
  const parentClause = parentId ? ` and '${escapeDriveQueryValue(parentId)}' in parents` : '';
  const query = `name='${safeName}' and mimeType='${FOLDER_MIME}' and trashed=false${parentClause}`;

  const existingId = await withRetry(
    async () => {
      const res = await drive.files.list({
        q: query,
        fields: 'files(id, name)',
        spaces: 'drive',
        supportsAllDrives: true,
        includeItemsFromAllDrives: true,
        pageSize: 1,
      });
      return res?.data?.files?.[0]?.id || null;
    },
    { label: `findFolder(${folderName})` }
  );

  if (existingId) {
    folderCache.set(cacheKey, existingId);
    return existingId;
  }

  const createdId = await withRetry(
    async () => {
      const requestBody = {
        name: folderName,
        mimeType: FOLDER_MIME,
      };
      if (parentId) {
        requestBody.parents = [parentId];
      }
      const res = await drive.files.create({
        requestBody,
        fields: 'id, name',
        supportsAllDrives: true,
      });
      return res.data.id;
    },
    { label: `createFolder(${folderName})` }
  );

  folderCache.set(cacheKey, createdId);
  return createdId;
}

async function getRootStorageFolderId() {
  const { rootFolderId } = getGoogleDriveCredentials();
  if (rootFolderId) {
    // Use the user-shared root folder directly, creating ECOMMERCE_STORAGE inside it
    return findOrCreateFolder(ROOT_FOLDER_NAME, rootFolderId);
  }
  return findOrCreateFolder(ROOT_FOLDER_NAME, null);
}

async function ensureFolderPath(relativeFolderPath) {
  const cleanSegments = String(relativeFolderPath || 'WEBSITE_MEDIA')
    .split('/')
    .map((s) => s.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '_'))
    .filter(Boolean);

  let currentParentId = await getRootStorageFolderId();
  for (const segment of cleanSegments) {
    currentParentId = await findOrCreateFolder(segment, currentParentId);
  }
  return {
    folderId: currentParentId,
    normalizedPath: cleanSegments.join('/'),
  };
}

/**
 * Ensures the entire ECOMMERCE_STORAGE directory tree exists on Google Drive.
 */
async function ensureFolderStructure() {
  const result = {};
  const rootId = await getRootStorageFolderId();
  result[ROOT_FOLDER_NAME] = rootId;

  for (const folderPath of REQUIRED_FOLDERS) {
    const { folderId, normalizedPath } = await ensureFolderPath(folderPath);
    result[normalizedPath] = folderId;
  }

  folderBootstrapDone = true;
  return result;
}

function sanitizeFolderSegment(value, maxLen = 60) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, maxLen);
}

function normalizeCategorySegment(category) {
  const cleaned = sanitizeFolderSegment(category);
  if (!cleaned) return '';
  if (cleaned === 'MEN' || cleaned === 'MENS') return 'MEN';
  if (cleaned === 'WOMEN' || cleaned === 'WOMENS') return 'WOMEN';
  if (cleaned === 'KIDS' || cleaned === 'KID') return 'KIDS';
  return cleaned;
}

/**
 * Maps mediaType + optional category/productName/folder to the standardized Google Drive subfolder.
 * - New categories get CATEGORIES/<CATEGORY> and PRODUCTS/<CATEGORY>.
 * - Products under a category store images, videos, and details together inside PRODUCTS/<CATEGORY>/<PRODUCT_NAME>.
 */
function resolveFolderPath({ mediaType = 'product', category = '', productName = '', folder = '' } = {}) {
  if (folder && typeof folder === 'string' && folder.trim()) {
    const cleaned = folder
      .trim()
      .toUpperCase()
      .replace(/^ECOMMERCE_STORAGE\//, '')
      .replace(/[^A-Z0-9_/-]/g, '_');
    if (cleaned) return cleaned;
  }

  const normalizedType = String(mediaType || 'product').toLowerCase();
  const catSeg = normalizeCategorySegment(category);
  const prodSeg = sanitizeFolderSegment(productName);

  if (normalizedType === 'video') {
    if (catSeg && prodSeg) return `PRODUCTS/${catSeg}/${prodSeg}`;
    if (catSeg) return `PRODUCTS/${catSeg}`;
    return 'PRODUCT_VIDEOS';
  }
  if (normalizedType === 'banner') return 'BANNERS';
  if (normalizedType === 'category') {
    return catSeg ? `CATEGORIES/${catSeg}` : 'CATEGORIES';
  }
  if (normalizedType === 'logo') return 'LOGOS';
  if (normalizedType === 'about' || normalizedType === 'website') return 'WEBSITE_MEDIA';

  if (normalizedType === 'product') {
    if (catSeg && prodSeg) return `PRODUCTS/${catSeg}/${prodSeg}`;
    if (catSeg) return `PRODUCTS/${catSeg}`;
    return 'PRODUCTS';
  }

  return 'WEBSITE_MEDIA';
}

function buildPublicImageUrl(fileId) {
  return `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}`;
}

function buildThumbnailUrl(fileId, width = 400) {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w${width}`;
}

function isValidMediaUrl(url) {
  if (!url || typeof url !== 'string') return false;
  if (url.startsWith('/api/media/') || url.startsWith('/uploads/') || url.startsWith('/')) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Sets public read-only permission on a specific file (NEVER writer, NEVER on root folder).
 */
async function setPublicReadPermission(fileId) {
  const drive = activeDriveClient();
  await withRetry(
    async () => {
      await drive.permissions.create({
        fileId,
        requestBody: {
          role: 'reader',
          type: 'anyone',
        },
        supportsAllDrives: true,
      });
    },
    { label: `setPublicReadPermission(${fileId})` }
  );
}

/**
 * Uploads a file from local temp path to Google Drive using a stream (low memory footprint).
 */
async function uploadFile({ filePath, fileName, mimeType, folderPath, makePublic = true }) {
  if (!folderBootstrapDone) {
    try {
      await ensureFolderStructure();
    } catch (err) {
      // If root bootstrapping fails, propagate clearly
      throw err;
    }
  }

  const { folderId, normalizedPath } = await ensureFolderPath(folderPath);
  const drive = activeDriveClient();

  const uploaded = await withRetry(
    async () => {
      const res = await drive.files.create({
        requestBody: {
          name: fileName,
          parents: [folderId],
        },
        media: {
          mimeType,
          body: fs.createReadStream(filePath),
        },
        fields: 'id, name, mimeType, size, webViewLink, webContentLink, thumbnailLink',
        supportsAllDrives: true,
      });
      return res.data;
    },
    { label: `uploadFile(${fileName})` }
  );

  if (makePublic) {
    await setPublicReadPermission(uploaded.id);
  }

  const isVideo = typeof mimeType === 'string' && mimeType.startsWith('video/');

  return {
    driveFileId: uploaded.id,
    fileName: uploaded.name || fileName,
    mimeType: uploaded.mimeType || mimeType,
    fileSize: Number(uploaded.size) || fs.statSync(filePath).size,
    folder: normalizedPath,
    mediaUrl: isVideo ? null : buildPublicImageUrl(uploaded.id),
    thumbnailUrl: isVideo ? null : buildThumbnailUrl(uploaded.id, 400),
    webViewLink: uploaded.webViewLink || null,
    provider: 'google_drive',
  };
}

/**
 * Replaces file contents in-place on Google Drive (preserves file ID & permissions).
 */
async function replaceFile({ driveFileId, filePath, fileName, mimeType }) {
  const drive = activeDriveClient();
  const updated = await withRetry(
    async () => {
      const res = await drive.files.update({
        fileId: driveFileId,
        requestBody: {
          name: fileName,
        },
        media: {
          mimeType,
          body: fs.createReadStream(filePath),
        },
        fields: 'id, name, mimeType, size, webViewLink, thumbnailLink',
        supportsAllDrives: true,
      });
      return res.data;
    },
    { label: `replaceFile(${driveFileId})` }
  );

  const isVideo = typeof mimeType === 'string' && mimeType.startsWith('video/');
  return {
    driveFileId: updated.id,
    fileName: updated.name || fileName,
    mimeType: updated.mimeType || mimeType,
    fileSize: Number(updated.size) || fs.statSync(filePath).size,
    mediaUrl: isVideo ? null : buildPublicImageUrl(updated.id),
    thumbnailUrl: isVideo ? null : buildThumbnailUrl(updated.id, 400),
    provider: 'google_drive',
  };
}

async function getFileMetadata(driveFileId) {
  const drive = activeDriveClient();
  return withRetry(
    async () => {
      const res = await drive.files.get({
        fileId: driveFileId,
        fields: 'id, name, mimeType, size, createdTime, modifiedTime, parents, webViewLink, thumbnailLink',
        supportsAllDrives: true,
      });
      return res.data;
    },
    { label: `getFileMetadata(${driveFileId})` }
  );
}

async function deleteFile(driveFileId) {
  if (!driveFileId) return { deleted: false };
  const drive = activeDriveClient();
  try {
    await withRetry(
      async () => {
        await drive.files.delete({
          fileId: driveFileId,
          supportsAllDrives: true,
        });
      },
      { label: `deleteFile(${driveFileId})` }
    );
    return { deleted: true };
  } catch (err) {
    // Treat already-deleted (404) as safely removed
    if (err.statusCode === 404 || err?.cause?.code === 404 || err?.cause?.response?.status === 404) {
      return { deleted: true, alreadyMissing: true };
    }
    throw err;
  }
}

/**
 * Streams a file from Google Drive (supports HTTP Range header for video seeking & reliable image fallback).
 */
async function getFileStream(driveFileId, rangeHeader = null) {
  const drive = activeDriveClient();
  const options = {
    responseType: 'stream',
  };
  if (rangeHeader) {
    options.headers = { Range: rangeHeader };
  }
  const response = await drive.files.get(
    {
      fileId: driveFileId,
      alt: 'media',
      supportsAllDrives: true,
    },
    options
  );
  return {
    stream: response.data,
    headers: response.headers || {},
    status: response.status || 200,
  };
}

/**
 * Creates or updates a JSON file in-place inside ECOMMERCE_STORAGE/<folderPath> on Google Drive.
 * Used to mirror product details, descriptions, banners, categories, and site-asset metadata in Drive.
 */
async function upsertJsonFile({ fileName, data, folderPath = 'DATA' }) {
  const { folderId, normalizedPath } = await ensureFolderPath(folderPath);
  const drive = activeDriveClient();
  const safeName = escapeDriveQueryValue(fileName);
  const query = `name='${safeName}' and '${escapeDriveQueryValue(folderId)}' in parents and trashed=false`;

  const existingId = await withRetry(
    async () => {
      const res = await drive.files.list({
        q: query,
        fields: 'files(id, name)',
        spaces: 'drive',
        supportsAllDrives: true,
        includeItemsFromAllDrives: true,
        pageSize: 1,
      });
      return res?.data?.files?.[0]?.id || null;
    },
    { label: `findJsonFile(${fileName})` }
  );

  const jsonBuffer = Buffer.from(JSON.stringify(data, null, 2), 'utf8');

  if (existingId) {
    const updated = await withRetry(
      async () => {
        const res = await drive.files.update({
          fileId: existingId,
          requestBody: { name: fileName },
          media: {
            mimeType: 'application/json',
            body: Readable.from([jsonBuffer]),
          },
          fields: 'id, name, size, modifiedTime',
          supportsAllDrives: true,
        });
        return res.data;
      },
      { label: `updateJsonFile(${fileName})` }
    );
    return {
      driveFileId: updated.id,
      fileName: updated.name || fileName,
      folder: normalizedPath,
      fileSize: Number(updated.size) || jsonBuffer.length,
      updated: true,
    };
  }

  const created = await withRetry(
    async () => {
      const res = await drive.files.create({
        requestBody: {
          name: fileName,
          parents: [folderId],
        },
        media: {
          mimeType: 'application/json',
          body: Readable.from([jsonBuffer]),
        },
        fields: 'id, name, size, modifiedTime',
        supportsAllDrives: true,
      });
      return res.data;
    },
    { label: `createJsonFile(${fileName})` }
  );

  return {
    driveFileId: created.id,
    fileName: created.name || fileName,
    folder: normalizedPath,
    fileSize: Number(created.size) || jsonBuffer.length,
    updated: false,
  };
}

function getProviderStatus() {
  const { clientEmail, rootFolderId } = getGoogleDriveCredentials();
  const authMode = injectedMockDriveClient ? 'mock' : getAuthMode();
  return {
    provider: 'google_drive',
    authMode,
    configured: Boolean(injectedMockDriveClient || isGoogleDriveConfigured()),
    serviceAccountSet: Boolean(clientEmail),
    rootFolderConfigured: Boolean(rootFolderId),
    foldersCached: folderCache.size,
  };
}

module.exports = {
  ROOT_FOLDER_NAME,
  REQUIRED_FOLDERS,
  ensureFolderStructure,
  ensureFolderPath,
  resolveFolderPath,
  buildPublicImageUrl,
  buildThumbnailUrl,
  isValidMediaUrl,
  setPublicReadPermission,
  uploadFile,
  replaceFile,
  getFileMetadata,
  deleteFile,
  getFileStream,
  upsertJsonFile,
  getProviderStatus,
  setDriveClientForTesting,
  clearFolderCache,
};

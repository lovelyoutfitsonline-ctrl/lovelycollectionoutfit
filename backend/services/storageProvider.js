const googleDriveService = require('./googleDriveService');

/**
 * Storage provider abstraction.
 * Controllers depend ONLY on this interface so providers (Google Drive, Cloudinary, Cloudflare R2)
 * can be swapped via MEDIA_STORAGE_PROVIDER without modifying product/media controllers or frontend code.
 */
const providers = {
  google_drive: googleDriveService,
};

function registerProvider(name, implementation) {
  providers[name] = implementation;
}

function getStorageProvider(providerName) {
  const selected = (providerName || process.env.MEDIA_STORAGE_PROVIDER || 'google_drive').trim().toLowerCase();
  const provider = providers[selected];
  if (!provider) {
    const err = new Error(`Unsupported media storage provider: "${selected}"`);
    err.statusCode = 500;
    throw err;
  }
  return provider;
}

module.exports = {
  getStorageProvider,
  registerProvider,
};

const Product = require('../models/Product');
const Banner = require('../models/Banner');
const Category = require('../models/Category');
const Media = require('../models/Media');
const Feedback = require('../models/Feedback');
const Order = require('../models/Order');
const { isGoogleDriveConfigured } = require('../config/googleDrive');
const googleDriveService = require('./googleDriveService');

function safeFilePart(value, maxLen = 40) {
  return String(value || 'item')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen) || 'item';
}

function extractPlaceAndPincode(order) {
  const rawAddr = String(order?.customerAddress || '').trim();
  let pincode = String(order?.customerPincode || '').trim();
  if (!pincode) {
    const pinMatch = rawAddr.match(/(?:pincode\s*[:\-]?\s*)(\d{6})/i) || rawAddr.match(/\b(\d{6})\b/);
    if (pinMatch) pincode = pinMatch[1];
  }

  let placeParts = [];
  if (order?.customerCity) placeParts.push(String(order.customerCity).trim());
  if (order?.customerState) placeParts.push(String(order.customerState).trim());

  if (placeParts.length === 0 && rawAddr) {
    // Strip explicit Landmark / Pincode tags and take clean locality/city segments
    const cleaned = rawAddr
      .replace(/pincode\s*[:\-]?\s*\d{0,6}/gi, '')
      .replace(/landmark\s*[:\-]?\s*[^,]*/gi, '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !/^\d{6}$/.test(s));

    if (cleaned.length >= 2) {
      placeParts = cleaned.slice(-2);
    } else if (cleaned.length === 1) {
      placeParts = [cleaned[0]];
    }
  }

  const place = placeParts.filter(Boolean).join(', ');
  return {
    place: place || 'India',
    pincode: pincode || '',
  };
}

async function syncProductsToDrive() {
  if (!isGoogleDriveConfigured()) return null;
  const products = await Product.find().sort({ createdAt: -1 }).lean();
  const payload = {
    updatedAt: new Date().toISOString(),
    count: products.length,
    products: products.map((p) => ({
      id: String(p._id),
      name: p.name,
      description: p.description,
      price: p.price,
      originalPrice: p.originalPrice || null,
      category: p.category,
      sizes: p.sizes || [],
      combo_group: p.combo_group || null,
      trending: Boolean(p.trending),
      image: p.image,
      images: p.images || [],
      thumbnailUrl: p.thumbnailUrl || p.image,
      video: p.video || null,
      mediaIds: (p.mediaIds || []).map(String),
      videoMediaId: p.videoMediaId ? String(p.videoMediaId) : null,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    })),
  };
  return googleDriveService.upsertJsonFile({
    fileName: 'products.json',
    data: payload,
    folderPath: 'DATA',
  });
}

async function syncBannersToDrive() {
  if (!isGoogleDriveConfigured()) return null;
  const banners = await Banner.find().sort({ createdAt: -1 }).lean();
  const payload = {
    updatedAt: new Date().toISOString(),
    count: banners.length,
    banners: banners.map((b) => ({
      id: String(b._id),
      title: b.title,
      subtitle: b.subtitle || '',
      image: b.image,
      mediaId: b.mediaId ? String(b.mediaId) : null,
      active: b.active !== false,
      createdAt: b.createdAt,
      updatedAt: b.updatedAt,
    })),
  };
  return googleDriveService.upsertJsonFile({
    fileName: 'banners.json',
    data: payload,
    folderPath: 'DATA',
  });
}

async function syncCategoriesToDrive() {
  if (!isGoogleDriveConfigured()) return null;
  const categories = await Category.find().sort({ createdAt: -1 }).lean();
  const payload = {
    updatedAt: new Date().toISOString(),
    count: categories.length,
    categories: categories.map((c) => ({
      id: String(c._id),
      name: c.name,
      image: c.image,
      mediaId: c.mediaId ? String(c.mediaId) : null,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    })),
  };
  return googleDriveService.upsertJsonFile({
    fileName: 'categories.json',
    data: payload,
    folderPath: 'DATA',
  });
}

async function syncSiteAssetsToDrive() {
  if (!isGoogleDriveConfigured()) return null;
  const assets = await Media.find({ assetKey: { $ne: null } }).sort({ updatedAt: -1 }).lean();
  const map = {};
  for (const item of assets) {
    if (item.assetKey && !map[item.assetKey]) {
      map[item.assetKey] = {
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
  return googleDriveService.upsertJsonFile({
    fileName: 'site-assets.json',
    data: {
      updatedAt: new Date().toISOString(),
      assets: map,
    },
    folderPath: 'DATA',
  });
}

async function syncFeedbackListToDrive() {
  if (!isGoogleDriveConfigured()) return null;
  const list = await Feedback.find().sort({ createdAt: -1 }).lean();
  return googleDriveService.upsertJsonFile({
    fileName: 'all-feedback.json',
    folderPath: 'CUSTOMER_FEEDBACK',
    data: {
      updatedAt: new Date().toISOString(),
      count: list.length,
      feedback: list.map((f) => ({
        id: String(f._id),
        customerName: f.customerName,
        rating: f.rating,
        comment: f.comment,
        reply: f.reply || '',
        productId: f.productId ? String(f.productId) : null,
        date: f.date || f.createdAt,
      })),
    },
  });
}

async function syncSingleFeedbackToDrive(feedbackDoc) {
  if (!isGoogleDriveConfigured() || !feedbackDoc) return null;
  const shortId = String(feedbackDoc._id || Date.now()).slice(-6);
  const fileName = `feedback-${safeFilePart(feedbackDoc.customerName)}-${shortId}.json`;
  return googleDriveService.upsertJsonFile({
    fileName,
    folderPath: 'CUSTOMER_FEEDBACK',
    data: {
      id: String(feedbackDoc._id || ''),
      customerName: feedbackDoc.customerName,
      rating: feedbackDoc.rating,
      comment: feedbackDoc.comment,
      reply: feedbackDoc.reply || '',
      productId: feedbackDoc.productId ? String(feedbackDoc.productId) : null,
      date: feedbackDoc.date || feedbackDoc.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  });
}

async function syncOrdersListToDrive() {
  if (!isGoogleDriveConfigured()) return null;
  const list = await Order.find().sort({ createdAt: -1 }).lean();
  return googleDriveService.upsertJsonFile({
    fileName: 'all-orders.json',
    folderPath: 'CUSTOMER_ORDERS',
    data: {
      updatedAt: new Date().toISOString(),
      count: list.length,
      orders: list.map((o) => {
        const { place, pincode } = extractPlaceAndPincode(o);
        return {
          id: String(o._id),
          orderId: o.orderId,
          customerName: o.customerName,
          place,
          pincode,
          total: o.total,
          subtotal: o.subtotal,
          savings: o.savings || 0,
          shipping: o.shipping || 0,
          items: (o.items || []).map((i) => ({
            name: i.name,
            size: i.size,
            quantity: i.quantity,
            price: i.price,
          })),
          orderStatus: o.orderStatus || o.status || 'CONFIRMED',
          paymentStatus: o.paymentStatus || 'PAID',
          orderDate: o.orderDate || o.createdAt,
        };
      }),
    },
  });
}

async function syncSingleOrderToDrive(orderDoc) {
  if (!isGoogleDriveConfigured() || !orderDoc) return null;
  const { place, pincode } = extractPlaceAndPincode(orderDoc);
  const fileName = `order-${safeFilePart(orderDoc.orderId || orderDoc._id)}-${safeFilePart(orderDoc.customerName)}.json`;
  return googleDriveService.upsertJsonFile({
    fileName,
    folderPath: 'CUSTOMER_ORDERS',
    data: {
      id: String(orderDoc._id || ''),
      orderId: orderDoc.orderId,
      customerName: orderDoc.customerName,
      place,
      pincode,
      customerAddress: orderDoc.customerAddress || '',
      total: orderDoc.total,
      subtotal: orderDoc.subtotal,
      savings: orderDoc.savings || 0,
      shipping: orderDoc.shipping || 0,
      items: (orderDoc.items || []).map((i) => ({
        name: i.name,
        size: i.size,
        quantity: i.quantity,
        price: i.price,
      })),
      orderStatus: orderDoc.orderStatus || orderDoc.status || 'CONFIRMED',
      paymentStatus: orderDoc.paymentStatus || 'PAID',
      trackingLink: orderDoc.trackingLink || '',
      orderDate: orderDoc.orderDate || orderDoc.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  });
}

async function ensureCategoryFoldersInDrive(categoryDoc) {
  if (!isGoogleDriveConfigured() || !categoryDoc?.name) return null;
  const categoryFolder = googleDriveService.resolveFolderPath({
    mediaType: 'category',
    category: categoryDoc.name,
  });
  const productCategoryFolder = googleDriveService.resolveFolderPath({
    mediaType: 'product',
    category: categoryDoc.name,
  });

  await Promise.all([
    googleDriveService.ensureFolderPath(categoryFolder),
    googleDriveService.ensureFolderPath(productCategoryFolder),
  ]);

  const detailsFile = await googleDriveService.upsertJsonFile({
    fileName: 'category-details.json',
    folderPath: categoryFolder,
    data: {
      id: String(categoryDoc._id || ''),
      name: categoryDoc.name,
      image: categoryDoc.image || '',
      mediaId: categoryDoc.mediaId ? String(categoryDoc.mediaId) : null,
      productsFolder: `ECOMMERCE_STORAGE/${productCategoryFolder}`,
      updatedAt: new Date().toISOString(),
    },
  });

  return {
    categoryFolder,
    productCategoryFolder,
    detailsFile,
  };
}

async function syncSingleProductFolderToDrive(productDoc) {
  if (!isGoogleDriveConfigured() || !productDoc?.name) return null;
  const folderPath = googleDriveService.resolveFolderPath({
    mediaType: 'product',
    category: productDoc.category || '',
    productName: productDoc.name,
  });

  return googleDriveService.upsertJsonFile({
    fileName: 'product-details.json',
    folderPath,
    data: {
      id: String(productDoc._id || ''),
      name: productDoc.name,
      description: productDoc.description || '',
      price: productDoc.price,
      originalPrice: productDoc.originalPrice || null,
      category: productDoc.category || '',
      sizes: productDoc.sizes || [],
      combo_group: productDoc.combo_group || null,
      trending: Boolean(productDoc.trending),
      image: productDoc.image || '',
      images: productDoc.images || [],
      thumbnailUrl: productDoc.thumbnailUrl || productDoc.image || '',
      video: productDoc.video || null,
      mediaIds: (productDoc.mediaIds || []).map(String),
      videoMediaId: productDoc.videoMediaId ? String(productDoc.videoMediaId) : null,
      updatedAt: new Date().toISOString(),
    },
  });
}

async function syncAllDataToDrive() {
  if (!isGoogleDriveConfigured()) {
    return { synced: false, reason: 'Google Drive is not configured.' };
  }
  const [products, banners, categories, siteAssets, feedback, orders] = await Promise.all([
    syncProductsToDrive(),
    syncBannersToDrive(),
    syncCategoriesToDrive(),
    syncSiteAssetsToDrive(),
    syncFeedbackListToDrive(),
    syncOrdersListToDrive(),
  ]);
  return {
    synced: true,
    folders: ['ECOMMERCE_STORAGE/DATA', 'ECOMMERCE_STORAGE/CUSTOMER_FEEDBACK', 'ECOMMERCE_STORAGE/CUSTOMER_ORDERS'],
    files: { products, banners, categories, siteAssets, feedback, orders },
  };
}

function triggerDriveSync(scope = 'all') {
  if (!isGoogleDriveConfigured() || process.env.NODE_ENV === 'test') {
    return;
  }
  const task =
    scope === 'products'
      ? syncProductsToDrive
      : scope === 'banners'
        ? syncBannersToDrive
        : scope === 'categories'
          ? syncCategoriesToDrive
          : scope === 'site-assets'
            ? syncSiteAssetsToDrive
            : scope === 'feedback'
              ? syncFeedbackListToDrive
              : scope === 'orders'
                ? syncOrdersListToDrive
                : syncAllDataToDrive;

  Promise.resolve()
    .then(() => task())
    .catch((err) => {
      console.warn(`[DRIVE DATA SYNC] Warning (${scope}):`, err.message);
    });
}

function triggerProductDriveSync(productDoc) {
  if (!isGoogleDriveConfigured() || process.env.NODE_ENV === 'test') return;
  Promise.resolve()
    .then(() => Promise.all([syncSingleProductFolderToDrive(productDoc), syncProductsToDrive()]))
    .catch((err) => {
      console.warn('[DRIVE PRODUCT SYNC] Warning:', err.message);
    });
}

function triggerCategoryDriveSync(categoryDoc) {
  if (!isGoogleDriveConfigured() || process.env.NODE_ENV === 'test') return;
  Promise.resolve()
    .then(() => Promise.all([ensureCategoryFoldersInDrive(categoryDoc), syncCategoriesToDrive()]))
    .catch((err) => {
      console.warn('[DRIVE CATEGORY SYNC] Warning:', err.message);
    });
}

function triggerFeedbackDriveSync(feedbackDoc) {
  if (!isGoogleDriveConfigured() || process.env.NODE_ENV === 'test') return;
  Promise.resolve()
    .then(() => Promise.all([syncSingleFeedbackToDrive(feedbackDoc), syncFeedbackListToDrive()]))
    .catch((err) => {
      console.warn('[DRIVE FEEDBACK SYNC] Warning:', err.message);
    });
}

function triggerOrderDriveSync(orderDoc) {
  if (!isGoogleDriveConfigured() || process.env.NODE_ENV === 'test') return;
  Promise.resolve()
    .then(() => Promise.all([syncSingleOrderToDrive(orderDoc), syncOrdersListToDrive()]))
    .catch((err) => {
      console.warn('[DRIVE ORDER SYNC] Warning:', err.message);
    });
}

module.exports = {
  extractPlaceAndPincode,
  syncProductsToDrive,
  syncBannersToDrive,
  syncCategoriesToDrive,
  syncSiteAssetsToDrive,
  syncFeedbackListToDrive,
  syncSingleFeedbackToDrive,
  syncOrdersListToDrive,
  syncSingleOrderToDrive,
  syncAllDataToDrive,
  ensureCategoryFoldersInDrive,
  syncSingleProductFolderToDrive,
  triggerDriveSync,
  triggerProductDriveSync,
  triggerCategoryDriveSync,
  triggerFeedbackDriveSync,
  triggerOrderDriveSync,
};

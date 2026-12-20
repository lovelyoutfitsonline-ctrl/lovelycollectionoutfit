const Product = require('../models/Product');
const Banner = require('../models/Banner');
const Category = require('../models/Category');
const Media = require('../models/Media');
const Feedback = require('../models/Feedback');
const Order = require('../models/Order');
const User = require('../models/User');
const { isGoogleDriveConfigured } = require('../config/googleDrive');
const googleDriveService = require('./googleDriveService');

const CUSTOMER_ACCOUNTS_ROOT = 'customer accounts';

function safeUsernameFolder(username) {
  return String(username || 'customer')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'customer';
}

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
          showOnPublicFeed: o.showOnPublicFeed !== false,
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
      showOnPublicFeed: orderDoc.showOnPublicFeed !== false,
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

function buildSafeAccountSnapshot(userDoc) {
  return {
    id: String(userDoc._id || ''),
    username: userDoc.username,
    passwordEncryption: 'AES-256-GCM (SHA-256 key)',
    passwordSha256: userDoc.passwordHash || '',
    passwordEncrypted: userDoc.passwordEncrypted || '',
    name: userDoc.name || userDoc.username,
    phone: userDoc.phone || '',
    address: userDoc.address || '',
    city: userDoc.city || '',
    state: userDoc.state || '',
    pincode: userDoc.pincode || '',
    landmark: userDoc.landmark || '',
    likedItemsCount: Array.isArray(userDoc.likedItems) ? userDoc.likedItems.length : 0,
    bagItemsCount: Array.isArray(userDoc.bagItems) ? userDoc.bagItems.length : 0,
    createdAt: userDoc.createdAt || null,
    updatedAt: userDoc.updatedAt || new Date().toISOString(),
    lastLoginAt: userDoc.lastLoginAt || null,
  };
}

function buildLikedItemPayload(item) {
  return {
    productId: String(item.productId || item._id || item.id || ''),
    name: item.name || '',
    price: Number(item.price) || 0,
    originalPrice: item.originalPrice ? Number(item.originalPrice) : null,
    category: item.category || '',
    image: item.image || '',
    thumbnailUrl: item.thumbnailUrl || item.image || '',
    likedAt: item.likedAt || new Date().toISOString(),
  };
}

function buildBagItemPayload(item) {
  return {
    productId: String(item.productId || item._id || item.id || ''),
    name: item.name || '',
    price: Number(item.price) || 0,
    originalPrice: item.originalPrice ? Number(item.originalPrice) : null,
    category: item.category || '',
    selectedSize: item.selectedSize || 'M',
    quantity: Math.max(1, Number(item.quantity) || 1),
    combo_group: item.combo_group || null,
    image: item.image || '',
    thumbnailUrl: item.thumbnailUrl || item.image || '',
    addedAt: item.addedAt || new Date().toISOString(),
  };
}

function buildOrderItemDetailsPayload(orderDoc) {
  const { place, pincode } = extractPlaceAndPincode(orderDoc);
  return {
    id: String(orderDoc._id || ''),
    orderId: orderDoc.orderId,
    userId: orderDoc.userId ? String(orderDoc.userId) : null,
    customerUsername: orderDoc.customerUsername || '',
    customerName: orderDoc.customerName || '',
    place,
    pincode,
    subtotal: Number(orderDoc.subtotal) || 0,
    savings: Number(orderDoc.savings) || 0,
    shipping: Number(orderDoc.shipping) || 0,
    total: Number(orderDoc.total) || 0,
    orderStatus: orderDoc.orderStatus || orderDoc.status || 'CONFIRMED',
    paymentStatus: orderDoc.paymentStatus || 'PAID',
    orderDate: orderDoc.orderDate || orderDoc.createdAt || new Date().toISOString(),
    items: (orderDoc.items || []).map((i) => ({
      productId: i.productId ? String(i.productId) : null,
      name: i.name || '',
      size: i.size || 'M',
      quantity: Number(i.quantity) || 1,
      price: Number(i.price) || 0,
      image: i.image || '',
    })),
  };
}

function getUserRootFolder(username) {
  return `${CUSTOMER_ACCOUNTS_ROOT}/${safeUsernameFolder(username)}`;
}

async function ensureCustomerAccountsRootFolder() {
  if (!isGoogleDriveConfigured()) return null;
  return googleDriveService.ensureFolderPath(CUSTOMER_ACCOUNTS_ROOT, { preserveName: true });
}

async function syncAllCustomerAccountsToDrive() {
  if (!isGoogleDriveConfigured()) return null;
  await ensureCustomerAccountsRootFolder();
  const users = await User.find()
    .select('+passwordHash +passwordEncrypted')
    .sort({ createdAt: -1 })
    .lean();

  const synced = [];
  for (const u of users) {
    const res = await syncCustomerAccountToDrive(u);
    if (res) synced.push(res);
  }
  return { count: synced.length, folder: `ECOMMERCE_STORAGE/${CUSTOMER_ACCOUNTS_ROOT}` };
}

async function syncUserLikedItemsToDrive(userDoc) {
  if (!isGoogleDriveConfigured() || !userDoc?.username) return null;
  const userLikedFolder = `${getUserRootFolder(userDoc.username)}/liked items`;

  const payload = {
    updatedAt: new Date().toISOString(),
    userId: String(userDoc._id || ''),
    username: userDoc.username,
    name: userDoc.name || userDoc.username,
    count: (userDoc.likedItems || []).length,
    likedItems: (userDoc.likedItems || []).map(buildLikedItemPayload),
  };

  const userFile = await googleDriveService.upsertJsonFile({
    fileName: 'liked-items.json',
    folderPath: userLikedFolder,
    preserveFolderName: true,
    data: payload,
  });

  return { userFile };
}

async function syncUserBagItemsToDrive(userDoc) {
  if (!isGoogleDriveConfigured() || !userDoc?.username) return null;
  const userBagFolder = `${getUserRootFolder(userDoc.username)}/bag`;
  const bagList = (userDoc.bagItems || []).map(buildBagItemPayload);
  const totalQuantity = bagList.reduce((sum, i) => sum + (Number(i.quantity) || 1), 0);
  const estimatedSubtotal = bagList.reduce(
    (sum, i) => sum + (Number(i.price) || 0) * (Number(i.quantity) || 1),
    0
  );

  const payload = {
    updatedAt: new Date().toISOString(),
    userId: String(userDoc._id || ''),
    username: userDoc.username,
    name: userDoc.name || userDoc.username,
    itemsCount: bagList.length,
    totalQuantity,
    estimatedSubtotal,
    bagItems: bagList,
  };

  const userFile = await googleDriveService.upsertJsonFile({
    fileName: 'bag-items.json',
    folderPath: userBagFolder,
    preserveFolderName: true,
    data: payload,
  });

  return { userFile };
}

async function syncUserOrderItemsToDrive(userDoc, latestOrderDoc = null) {
  if (!isGoogleDriveConfigured()) return null;

  let resolvedUser = userDoc;
  if (!resolvedUser && latestOrderDoc) {
    if (latestOrderDoc.userId) {
      resolvedUser = await User.findById(latestOrderDoc.userId).lean();
    } else if (latestOrderDoc.customerUsername) {
      resolvedUser = await User.findOne({
        usernameLower: String(latestOrderDoc.customerUsername).trim().toLowerCase(),
      }).lean();
    } else if (latestOrderDoc.customerPhone) {
      resolvedUser = await User.findOne({ phone: latestOrderDoc.customerPhone }).lean();
    }
  }

  if (!resolvedUser?.username) {
    return { synced: false, username: null };
  }

  const userOrderFolder = `${getUserRootFolder(resolvedUser.username)}/order items`;
  const orClauses = [{ userId: resolvedUser._id }, { customerUsername: resolvedUser.username }];
  if (resolvedUser.phone) {
    orClauses.push({ customerPhone: resolvedUser.phone });
  }
  const userOrders = await Order.find({ $or: orClauses }).sort({ createdAt: -1 }).lean();

  const payload = {
    updatedAt: new Date().toISOString(),
    userId: String(resolvedUser._id),
    username: resolvedUser.username,
    name: resolvedUser.name || resolvedUser.username,
    ordersCount: userOrders.length,
    orders: userOrders.map(buildOrderItemDetailsPayload),
  };

  const tasks = [
    googleDriveService.upsertJsonFile({
      fileName: 'order-items.json',
      folderPath: userOrderFolder,
      preserveFolderName: true,
      data: payload,
    }),
  ];

  if (latestOrderDoc) {
    tasks.push(
      googleDriveService.upsertJsonFile({
        fileName: `order-${safeFilePart(latestOrderDoc.orderId || latestOrderDoc._id)}.json`,
        folderPath: userOrderFolder,
        preserveFolderName: true,
        data: buildOrderItemDetailsPayload(latestOrderDoc),
      })
    );
  }

  await Promise.all(tasks);
  return { synced: true, username: resolvedUser.username };
}

/**
 * Creates/updates a user's single folder under ECOMMERCE_STORAGE/customer accounts/<username>/
 * containing account.json and the 3 subfolders: liked items/, order items/, and bag/.
 */
async function syncCustomerAccountToDrive(userDoc) {
  if (!isGoogleDriveConfigured() || !userDoc?.username) return null;

  let fullUser = userDoc;
  if ((!fullUser.passwordHash || !fullUser.passwordEncrypted) && fullUser._id) {
    const reloaded = await User.findById(fullUser._id)
      .select('+passwordHash +passwordEncrypted')
      .lean();
    if (reloaded) fullUser = reloaded;
  }

  const userFolder = getUserRootFolder(fullUser.username);
  // Ensure parent "customer accounts/<username>" exists first before writing its 3 subfolders
  await googleDriveService.ensureFolderPath(userFolder, { preserveName: true });

  const [accountFile, likedResult, ordersResult, bagResult] = await Promise.all([
    googleDriveService.upsertJsonFile({
      fileName: 'account.json',
      folderPath: userFolder,
      preserveFolderName: true,
      data: buildSafeAccountSnapshot(fullUser),
    }),
    syncUserLikedItemsToDrive(fullUser),
    syncUserOrderItemsToDrive(fullUser),
    syncUserBagItemsToDrive(fullUser),
  ]);

  return {
    folder: `ECOMMERCE_STORAGE/${userFolder}`,
    accountFile,
    likedResult,
    ordersResult,
    bagResult,
  };
}

async function readCustomerAccountFromDrive(username) {
  if (!isGoogleDriveConfigured() || !username) return null;
  const userFolder = getUserRootFolder(username);
  try {
    const account = await googleDriveService.readJsonFile({
      fileName: 'account.json',
      folderPath: userFolder,
      preserveFolderName: true,
    });
    if (!account) return null;

    const [likedData, bagData] = await Promise.all([
      googleDriveService
        .readJsonFile({
          fileName: 'liked-items.json',
          folderPath: `${userFolder}/liked items`,
          preserveFolderName: true,
        })
        .catch(() => null),
      googleDriveService
        .readJsonFile({
          fileName: 'bag-items.json',
          folderPath: `${userFolder}/bag`,
          preserveFolderName: true,
        })
        .catch(() => null),
    ]);

    return {
      ...account,
      likedItems: Array.isArray(likedData?.likedItems) ? likedData.likedItems : [],
      bagItems: Array.isArray(bagData?.bagItems) ? bagData.bagItems : [],
    };
  } catch (err) {
    console.warn('[DRIVE ACCOUNT READ] Warning:', err.message);
    return null;
  }
}

async function syncAllDataToDrive() {
  if (!isGoogleDriveConfigured()) {
    return { synced: false, reason: 'Google Drive is not configured.' };
  }
  const [products, banners, categories, siteAssets, feedback, orders, customerAccounts] =
    await Promise.all([
      syncProductsToDrive(),
      syncBannersToDrive(),
      syncCategoriesToDrive(),
      syncSiteAssetsToDrive(),
      syncFeedbackListToDrive(),
      syncOrdersListToDrive(),
      syncAllCustomerAccountsToDrive(),
    ]);
  return {
    synced: true,
    folders: [
      'ECOMMERCE_STORAGE/DATA',
      'ECOMMERCE_STORAGE/CUSTOMER_FEEDBACK',
      'ECOMMERCE_STORAGE/CUSTOMER_ORDERS',
      'ECOMMERCE_STORAGE/customer accounts',
    ],
    files: {
      products,
      banners,
      categories,
      siteAssets,
      feedback,
      orders,
      customerAccounts,
    },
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
                : scope === 'accounts'
                  ? syncAllCustomerAccountsToDrive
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
    .then(() =>
      Promise.all([
        syncSingleOrderToDrive(orderDoc),
        syncOrdersListToDrive(),
        syncUserOrderItemsToDrive(null, orderDoc),
      ])
    )
    .catch((err) => {
      console.warn('[DRIVE ORDER SYNC] Warning:', err.message);
    });
}

function triggerCustomerAccountDriveSync(userDoc) {
  if (!isGoogleDriveConfigured() || process.env.NODE_ENV === 'test') return;
  Promise.resolve()
    .then(() => syncCustomerAccountToDrive(userDoc))
    .catch((err) => {
      console.warn('[DRIVE ACCOUNT SYNC] Warning:', err.message);
    });
}

function triggerUserLikedItemsDriveSync(userDoc) {
  if (!isGoogleDriveConfigured() || process.env.NODE_ENV === 'test') return;
  Promise.resolve()
    .then(() => syncUserLikedItemsToDrive(userDoc))
    .catch((err) => {
      console.warn('[DRIVE LIKED ITEMS SYNC] Warning:', err.message);
    });
}

function triggerUserBagItemsDriveSync(userDoc) {
  if (!isGoogleDriveConfigured() || process.env.NODE_ENV === 'test') return;
  Promise.resolve()
    .then(() => syncUserBagItemsToDrive(userDoc))
    .catch((err) => {
      console.warn('[DRIVE BAG ITEMS SYNC] Warning:', err.message);
    });
}

function triggerFeedbackDeleteDriveSync(feedbackDoc) {
  if (!isGoogleDriveConfigured() || process.env.NODE_ENV === 'test') return;
  Promise.resolve()
    .then(async () => {
      const tasks = [syncFeedbackListToDrive()];
      if (feedbackDoc) {
        const shortId = String(feedbackDoc._id || '').slice(-6);
        if (shortId) {
          const fileName = `feedback-${safeFilePart(feedbackDoc.customerName)}-${shortId}.json`;
          tasks.push(
            googleDriveService.deleteFileByName({
              fileName,
              folderPath: 'CUSTOMER_FEEDBACK',
            })
          );
        }
      }
      await Promise.all(tasks);
    })
    .catch((err) => {
      console.warn('[DRIVE FEEDBACK DELETE SYNC] Warning:', err.message);
    });
}

function triggerOrderDeleteDriveSync(orderDoc) {
  if (!isGoogleDriveConfigured() || process.env.NODE_ENV === 'test') return;
  Promise.resolve()
    .then(async () => {
      const tasks = [syncOrdersListToDrive()];
      if (orderDoc) {
        const orderFileName = `order-${safeFilePart(orderDoc.orderId || orderDoc._id)}-${safeFilePart(orderDoc.customerName)}.json`;
        tasks.push(
          googleDriveService.deleteFileByName({
            fileName: orderFileName,
            folderPath: 'CUSTOMER_ORDERS',
          })
        );
        if (orderDoc.customerUsername) {
          const userOrderFolder = `${getUserRootFolder(orderDoc.customerUsername)}/order items`;
          tasks.push(
            googleDriveService.deleteFileByName({
              fileName: `order-${safeFilePart(orderDoc.orderId || orderDoc._id)}.json`,
              folderPath: userOrderFolder,
              preserveFolderName: true,
            })
          );
          const owner = await User.findOne({
            usernameLower: String(orderDoc.customerUsername).trim().toLowerCase(),
          }).lean();
          if (owner) {
            tasks.push(syncUserOrderItemsToDrive(owner));
          }
        }
      }
      await Promise.all(tasks);
    })
    .catch((err) => {
      console.warn('[DRIVE ORDER DELETE SYNC] Warning:', err.message);
    });
}

function triggerCustomerAccountDeleteDriveSync(userDoc) {
  if (!isGoogleDriveConfigured() || process.env.NODE_ENV === 'test') return;
  Promise.resolve()
    .then(async () => {
      if (userDoc?.username) {
        await googleDriveService.deleteFolderByPath(getUserRootFolder(userDoc.username), {
          preserveName: true,
        });
      }
    })
    .catch((err) => {
      console.warn('[DRIVE ACCOUNT DELETE SYNC] Warning:', err.message);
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
  ensureCustomerAccountsRootFolder,
  syncAllCustomerAccountsToDrive,
  syncCustomerAccountToDrive,
  readCustomerAccountFromDrive,
  syncUserLikedItemsToDrive,
  syncUserBagItemsToDrive,
  syncUserOrderItemsToDrive,
  syncAllDataToDrive,
  ensureCategoryFoldersInDrive,
  syncSingleProductFolderToDrive,
  triggerDriveSync,
  triggerProductDriveSync,
  triggerCategoryDriveSync,
  triggerFeedbackDriveSync,
  triggerFeedbackDeleteDriveSync,
  triggerOrderDriveSync,
  triggerOrderDeleteDriveSync,
  triggerCustomerAccountDriveSync,
  triggerCustomerAccountDeleteDriveSync,
  triggerUserLikedItemsDriveSync,
  triggerUserBagItemsDriveSync,
};

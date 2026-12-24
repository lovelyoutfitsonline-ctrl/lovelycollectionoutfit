const express = require('express');
const mongoose = require('mongoose');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();

const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const { signCustomerToken, requireCustomerAuth } = require('../middleware/customerAuth');
const { isGoogleDriveConfigured } = require('../config/googleDrive');
const {
  hashPasswordSha256,
  encryptPassword,
  verifyStoredPassword,
  SHA256_PREFIX,
  ENC_PREFIX,
} = require('../utils/passwordCrypto');
const {
  syncCustomerAccountToDrive,
  readCustomerAccountFromDrive,
  syncUserLikedItemsToDrive,
  syncUserBagItemsToDrive,
  triggerCustomerAccountDriveSync,
  triggerCustomerAccountDeleteDriveSync,
} = require('../services/driveDataSyncService');

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,32}$/;

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { message: 'Too many attempts. Please try again in a few minutes.' },
});

function normalizeLikedItemInput(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const productId = String(raw.productId || raw._id || raw.id || '').trim();
  if (!productId) return null;
  return {
    productId,
    name: String(raw.name || '').trim(),
    price: Number(raw.price) || 0,
    originalPrice: raw.originalPrice ? Number(raw.originalPrice) : null,
    category: String(raw.category || '').trim(),
    image: String(raw.image || raw.thumbnailUrl || '').trim(),
    thumbnailUrl: String(raw.thumbnailUrl || raw.image || '').trim(),
    mediaIds: Array.isArray(raw.mediaIds) ? raw.mediaIds.map(String) : [],
    likedAt: raw.likedAt ? new Date(raw.likedAt) : new Date(),
  };
}

function mergeGuestLikedItems(existingItems, guestItems) {
  if (!Array.isArray(guestItems) || guestItems.length === 0) {
    return { items: existingItems || [], changed: false };
  }
  const map = new Map();
  for (const item of existingItems || []) {
    const id = String(item.productId || '');
    if (id) map.set(id, item);
  }
  let changed = false;
  for (const raw of guestItems) {
    const normalized = normalizeLikedItemInput(raw);
    if (normalized && !map.has(normalized.productId)) {
      map.set(normalized.productId, normalized);
      changed = true;
    }
  }
  return { items: Array.from(map.values()), changed };
}

function normalizeBagItemInput(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const productId = String(raw.productId || raw._id || raw.id || '').trim();
  if (!productId) return null;
  return {
    productId,
    name: String(raw.name || '').trim(),
    price: Number(raw.price) || 0,
    originalPrice: raw.originalPrice ? Number(raw.originalPrice) : null,
    category: String(raw.category || '').trim(),
    selectedSize: String(raw.selectedSize || raw.size || 'M').trim() || 'M',
    quantity: Math.max(1, Number(raw.quantity) || 1),
    combo_group: raw.combo_group || null,
    image: String(raw.image || raw.thumbnailUrl || '').trim(),
    thumbnailUrl: String(raw.thumbnailUrl || raw.image || '').trim(),
    mediaIds: Array.isArray(raw.mediaIds) ? raw.mediaIds.map(String) : [],
    addedAt: raw.addedAt ? new Date(raw.addedAt) : new Date(),
  };
}

function mergeGuestBagItems(existingItems, guestItems) {
  if (!Array.isArray(guestItems) || guestItems.length === 0) {
    return { items: existingItems || [], changed: false };
  }
  const map = new Map();
  for (const item of existingItems || []) {
    const key = `${item.productId}::${item.selectedSize || 'M'}`;
    if (item.productId) map.set(key, item);
  }
  let changed = false;
  for (const raw of guestItems) {
    const normalized = normalizeBagItemInput(raw);
    if (!normalized) continue;
    const key = `${normalized.productId}::${normalized.selectedSize}`;
    if (map.has(key)) {
      const existing = map.get(key);
      existing.quantity = Math.max(1, (Number(existing.quantity) || 1) + normalized.quantity);
      changed = true;
    } else {
      map.set(key, normalized);
      changed = true;
    }
  }
  return { items: Array.from(map.values()), changed };
}

// POST /api/auth/register — Create new customer account
router.post('/register', authLimiter, async (req, res) => {
  try {
    const rawUsername = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    const name = String(req.body.name || '').trim();
    const phone = String(req.body.phone || '').trim();
    const guestLikedItems = Array.isArray(req.body.guestLikedItems) ? req.body.guestLikedItems : [];
    const guestBagItems = Array.isArray(req.body.guestBagItems) ? req.body.guestBagItems : [];

    if (!USERNAME_REGEX.test(rawUsername)) {
      return res.status(400).json({
        message: 'Username must be 3–32 characters (letters, numbers, dots, underscores, or hyphens).',
      });
    }
    if (password.length < 6) {
      return res.status(400).json({
        message: 'Password must be at least 6 characters long.',
      });
    }

    const usernameLower = rawUsername.toLowerCase();
    const existing = await User.findOne({ usernameLower });
    if (existing) {
      return res.status(409).json({
        message: 'This username is already taken. Please pick another username or sign in.',
      });
    }

    const passwordHash = hashPasswordSha256(password);
    const passwordEncrypted = encryptPassword(password);
    const { items: initialLiked } = mergeGuestLikedItems([], guestLikedItems);
    const { items: initialBag } = mergeGuestBagItems([], guestBagItems);

    const user = new User({
      username: rawUsername,
      usernameLower,
      passwordHash,
      passwordEncrypted,
      name: name || rawUsername,
      phone,
      address: String(req.body.address || '').trim(),
      city: String(req.body.city || '').trim(),
      state: String(req.body.state || '').trim(),
      pincode: String(req.body.pincode || '').trim(),
      landmark: String(req.body.landmark || '').trim(),
      likedItems: initialLiked,
      bagItems: initialBag,
      lastLoginAt: new Date(),
    });

    await user.save();

    // Sync new customer account folder + liked items + order item folders to Google Drive immediately
    let driveSynced = false;
    if (isGoogleDriveConfigured() && process.env.NODE_ENV !== 'test') {
      try {
        await syncCustomerAccountToDrive(user);
        driveSynced = true;
      } catch (driveErr) {
        console.warn('[AUTH REGISTER] Google Drive sync warning:', driveErr.message);
      }
    }

    const token = signCustomerToken(user);
    return res.status(201).json({
      token,
      user: user.toSafeJSON(),
      driveSynced,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ message: 'This username is already taken.' });
    }
    console.error('[AUTH REGISTER ERROR]', err);
    return res.status(500).json({ message: 'Unable to create account right now.' });
  }
});

// POST /api/auth/login — Sign in with username & password
router.post('/login', authLimiter, async (req, res) => {
  try {
    const rawUsername = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    const guestLikedItems = Array.isArray(req.body.guestLikedItems) ? req.body.guestLikedItems : [];
    const guestBagItems = Array.isArray(req.body.guestBagItems) ? req.body.guestBagItems : [];

    if (!rawUsername || !password) {
      return res.status(400).json({ message: 'Username and password are required.' });
    }

    let user = await User.findOne({ usernameLower: rawUsername.toLowerCase() }).select(
      '+passwordHash +passwordEncrypted'
    );

    // Fallback: if user exists in Google Drive customer accounts backup, verify & restore
    if (!user && isGoogleDriveConfigured()) {
      const driveAccount = await readCustomerAccountFromDrive(rawUsername);
      if (driveAccount) {
        const driveMatch = await verifyStoredPassword(password, {
          passwordHash: driveAccount.passwordSha256 || '',
          passwordEncrypted: driveAccount.passwordEncrypted || '',
        });
        if (driveMatch) {
          user = new User({
            username: driveAccount.username || rawUsername,
            usernameLower: String(driveAccount.username || rawUsername).trim().toLowerCase(),
            passwordHash: driveAccount.passwordSha256 || hashPasswordSha256(password),
            passwordEncrypted: driveAccount.passwordEncrypted || encryptPassword(password),
            name: driveAccount.name || rawUsername,
            phone: driveAccount.phone || '',
            address: driveAccount.address || '',
            city: driveAccount.city || '',
            state: driveAccount.state || '',
            pincode: driveAccount.pincode || '',
            landmark: driveAccount.landmark || '',
            likedItems: mergeGuestLikedItems([], driveAccount.likedItems || []).items,
            bagItems: mergeGuestBagItems([], driveAccount.bagItems || []).items,
            lastLoginAt: new Date(),
          });
          await user.save();
        }
      }
    }

    if (!user) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    const isMatch = await verifyStoredPassword(password, {
      passwordHash: user.passwordHash,
      passwordEncrypted: user.passwordEncrypted,
    });
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    // Upgrade legacy accounts automatically to SHA-256 + AES-256-GCM encrypted credentials
    let credentialsUpgraded = false;
    if (!String(user.passwordHash || '').startsWith(SHA256_PREFIX)) {
      user.passwordHash = hashPasswordSha256(password);
      credentialsUpgraded = true;
    }
    if (!String(user.passwordEncrypted || '').startsWith(ENC_PREFIX)) {
      user.passwordEncrypted = encryptPassword(password);
      credentialsUpgraded = true;
    }

    const { items: mergedLikes, changed: likesChanged } = mergeGuestLikedItems(
      user.likedItems,
      guestLikedItems
    );
    const { items: mergedBag, changed: bagChanged } = mergeGuestBagItems(
      user.bagItems,
      guestBagItems
    );
    if (likesChanged) user.likedItems = mergedLikes;
    if (bagChanged) user.bagItems = mergedBag;

    user.lastLoginAt = new Date();
    await user.save();

    if (
      (likesChanged || bagChanged || credentialsUpgraded) &&
      isGoogleDriveConfigured() &&
      process.env.NODE_ENV !== 'test'
    ) {
      try {
        await syncCustomerAccountToDrive(user);
      } catch (driveErr) {
        console.warn('[AUTH LOGIN] Account Drive sync warning:', driveErr.message);
      }
    } else {
      triggerCustomerAccountDriveSync(user);
    }

    const token = signCustomerToken(user);
    return res.status(200).json({
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    console.error('[AUTH LOGIN ERROR]', err);
    return res.status(500).json({ message: 'Unable to sign in right now.' });
  }
});

// GET /api/auth/me — Return current authenticated user
router.get('/me', requireCustomerAuth, async (req, res) => {
  return res.status(200).json({ user: req.customer.toSafeJSON() });
});

// PUT /api/auth/profile — Update delivery/profile details on user account
router.put('/profile', requireCustomerAuth, async (req, res) => {
  try {
    const allowedFields = ['name', 'phone', 'address', 'city', 'state', 'pincode', 'landmark'];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        req.customer[field] = String(req.body[field] || '').trim();
      }
    }
    await req.customer.save();
    triggerCustomerAccountDriveSync(req.customer);
    return res.status(200).json({ user: req.customer.toSafeJSON() });
  } catch (err) {
    console.error('[AUTH PROFILE ERROR]', err);
    return res.status(500).json({ message: 'Unable to update profile.' });
  }
});

// GET /api/auth/liked-items — Return user's saved liked items
router.get('/liked-items', requireCustomerAuth, async (req, res) => {
  return res.status(200).json({
    likedItems: req.customer.toSafeJSON().likedItems,
  });
});

// POST /api/auth/liked-items/toggle — Like/unlike an item & update Google Drive instantly
router.post('/liked-items/toggle', requireCustomerAuth, async (req, res) => {
  try {
    const rawProduct = req.body.product || req.body;
    let itemData = normalizeLikedItemInput(rawProduct);
    if (!itemData) {
      return res.status(400).json({ message: 'Valid productId is required.' });
    }

    const existingIdx = (req.customer.likedItems || []).findIndex(
      (entry) => String(entry.productId) === itemData.productId
    );

    let liked = false;
    if (existingIdx >= 0) {
      req.customer.likedItems.splice(existingIdx, 1);
      liked = false;
    } else {
      // Enrich from MongoDB Product if minimal payload was provided
      if ((!itemData.name || !itemData.price) && mongoose.Types.ObjectId.isValid(itemData.productId)) {
        const prod = await Product.findById(itemData.productId).lean();
        if (prod) {
          itemData = {
            productId: String(prod._id),
            name: prod.name || itemData.name,
            price: Number(prod.price) || itemData.price,
            originalPrice: prod.originalPrice || itemData.originalPrice,
            category: prod.category || itemData.category,
            image: prod.image || itemData.image,
            thumbnailUrl: prod.thumbnailUrl || prod.image || itemData.thumbnailUrl,
            mediaIds: Array.isArray(prod.mediaIds) ? prod.mediaIds.map(String) : itemData.mediaIds,
            likedAt: new Date(),
          };
        }
      }
      req.customer.likedItems.unshift(itemData);
      liked = true;
    }

    await req.customer.save();

    // Sync immediately to Google Drive (customer accounts/liked items & customer accounts/<username>/liked items)
    let driveSynced = false;
    if (isGoogleDriveConfigured() && process.env.NODE_ENV !== 'test') {
      try {
        await syncUserLikedItemsToDrive(req.customer);
        driveSynced = true;
      } catch (driveErr) {
        console.warn('[LIKED ITEMS DRIVE SYNC] Warning:', driveErr.message);
      }
    }

    const safeUser = req.customer.toSafeJSON();
    const io = req.app.get('io');
    if (io) {
      io.to(String(req.customer._id)).emit('liked-items-updated', {
        userId: String(req.customer._id),
        likedItems: safeUser.likedItems,
      });
    }

    return res.status(200).json({
      liked,
      likedItems: safeUser.likedItems,
      driveSynced,
    });
  } catch (err) {
    console.error('[LIKED ITEMS TOGGLE ERROR]', err);
    return res.status(500).json({ message: 'Unable to update liked items.' });
  }
});

// DELETE /api/auth/liked-items/:productId — Remove one liked item & sync instantly
router.delete('/liked-items/:productId', requireCustomerAuth, async (req, res) => {
  try {
    const targetId = String(req.params.productId || '').trim();
    req.customer.likedItems = (req.customer.likedItems || []).filter(
      (entry) => String(entry.productId) !== targetId
    );
    await req.customer.save();

    let driveSynced = false;
    if (isGoogleDriveConfigured() && process.env.NODE_ENV !== 'test') {
      try {
        await syncUserLikedItemsToDrive(req.customer);
        driveSynced = true;
      } catch (driveErr) {
        console.warn('[LIKED ITEMS DELETE SYNC] Warning:', driveErr.message);
      }
    }

    const safeUser = req.customer.toSafeJSON();
    const io = req.app.get('io');
    if (io) {
      io.to(String(req.customer._id)).emit('liked-items-updated', {
        userId: String(req.customer._id),
        likedItems: safeUser.likedItems,
      });
    }

    return res.status(200).json({
      likedItems: safeUser.likedItems,
      driveSynced,
    });
  } catch (err) {
    console.error('[LIKED ITEMS DELETE ERROR]', err);
    return res.status(500).json({ message: 'Unable to remove liked item.' });
  }
});

// GET /api/auth/bag — Return user's saved shopping bag items
router.get('/bag', requireCustomerAuth, async (req, res) => {
  return res.status(200).json({
    bagItems: req.customer.toSafeJSON().bagItems,
  });
});

const { findMatchingSizeEntry } = require('../services/inventoryService');

// PUT /api/auth/bag — Replace/update user's shopping bag & sync instantly to Google Drive (<username>/bag/bag-items.json)
router.put('/bag', requireCustomerAuth, async (req, res) => {
  try {
    const incoming = Array.isArray(req.body.bagItems)
      ? req.body.bagItems
      : Array.isArray(req.body.items)
        ? req.body.items
        : [];

    const normalizedRaw = incoming.map(normalizeBagItemInput).filter(Boolean);

    // Clamp bag quantities to live MongoDB size stock (prevents adding 2+ when seller only listed 1)
    const validProdIds = [
      ...new Set(
        normalizedRaw
          .map((item) => item.productId)
          .filter((id) => mongoose.Types.ObjectId.isValid(id))
      ),
    ];
    const dbProducts =
      validProdIds.length > 0 ? await Product.find({ _id: { $in: validProdIds } }).lean() : [];
    const prodMap = new Map(dbProducts.map((p) => [String(p._id), p]));

    const normalized = normalizedRaw.map((entry) => {
      const dbProd = prodMap.get(String(entry.productId));
      if (!dbProd || !Array.isArray(dbProd.sizes) || dbProd.sizes.length === 0) {
        return entry;
      }
      const sizeEntry = findMatchingSizeEntry(dbProd, entry.selectedSize);
      const avail = sizeEntry ? Math.max(0, Number(sizeEntry.stock) || 0) : 0;
      const canonicalSize = sizeEntry ? sizeEntry.size : entry.selectedSize;
      return {
        ...entry,
        selectedSize: canonicalSize,
        quantity: avail > 0 ? Math.min(entry.quantity, avail) : 1,
      };
    });

    req.customer.bagItems = normalized;
    await req.customer.save();

    let driveSynced = false;
    if (isGoogleDriveConfigured() && process.env.NODE_ENV !== 'test') {
      try {
        await syncUserBagItemsToDrive(req.customer);
        driveSynced = true;
      } catch (driveErr) {
        console.warn('[BAG ITEMS DRIVE SYNC] Warning:', driveErr.message);
      }
    }

    const safeUser = req.customer.toSafeJSON();
    const io = req.app.get('io');
    if (io) {
      io.to(String(req.customer._id)).emit('bag-updated', {
        userId: String(req.customer._id),
        bagItems: safeUser.bagItems,
      });
    }

    return res.status(200).json({
      bagItems: safeUser.bagItems,
      driveSynced,
    });
  } catch (err) {
    console.error('[BAG UPDATE ERROR]', err);
    return res.status(500).json({ message: 'Unable to update bag.' });
  }
});

// GET /api/auth/my-orders — Fetch all orders belonging to the authenticated customer
router.get('/my-orders', requireCustomerAuth, async (req, res) => {
  try {
    const user = req.customer;
    const allOrders = await Order.find().sort({ createdAt: -1 }).lean();
    const userDigits = String(user.phone || '').replace(/\D/g, '');
    const usernameLower = String(user.username || '').trim().toLowerCase();

    const matched = allOrders.filter((order) => {
      if (order.userId && String(order.userId) === String(user._id)) return true;
      if (order.customerUsername && String(order.customerUsername).trim().toLowerCase() === usernameLower) {
        return true;
      }
      if (user.phone) {
        const phoneDigits = String(order.customerPhone || '').replace(/\D/g, '');
        const customerDigits = String(order.customerId || '').replace(/\D/g, '');
        if (order.customerPhone === user.phone || order.customerId === user.phone) return true;
        if (
          userDigits.length >= 7 &&
          ((phoneDigits.length >= 7 &&
            (userDigits.endsWith(phoneDigits) || phoneDigits.endsWith(userDigits))) ||
            (customerDigits.length >= 7 &&
              (userDigits.endsWith(customerDigits) || customerDigits.endsWith(userDigits))))
        ) {
          return true;
        }
      }
      return false;
    });

    return res.status(200).json(matched);
  } catch (err) {
    console.error('[MY ORDERS ERROR]', err);
    return res.status(500).json({ message: 'Unable to load your orders.' });
  }
});

// GET /api/auth/accounts — Seller view of all registered customer accounts (never returns passwords)
router.get('/accounts', async (req, res) => {
  try {
    const [users, orders] = await Promise.all([
      User.find().sort({ createdAt: -1 }).lean(),
      Order.find().select('userId customerUsername customerPhone total').lean(),
    ]);

    const accounts = users.map((u) => {
      const uid = String(u._id);
      const uLower = String(u.username || '').trim().toLowerCase();
      const uPhone = String(u.phone || '').replace(/\D/g, '');

      const matchedOrders = orders.filter((o) => {
        if (o.userId && String(o.userId) === uid) return true;
        if (o.customerUsername && String(o.customerUsername).trim().toLowerCase() === uLower) return true;
        if (uPhone.length >= 7) {
          const oPhone = String(o.customerPhone || '').replace(/\D/g, '');
          if (oPhone.length >= 7 && (uPhone.endsWith(oPhone) || oPhone.endsWith(uPhone))) {
            return true;
          }
        }
        return false;
      });

      const totalSpent = matchedOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
      const place = [u.city, u.state].filter(Boolean).join(', ');

      return {
        _id: uid,
        username: u.username,
        name: u.name || u.username,
        phone: u.phone || '',
        address: u.address || '',
        city: u.city || '',
        state: u.state || '',
        pincode: u.pincode || '',
        place,
        likedItemsCount: Array.isArray(u.likedItems) ? u.likedItems.length : 0,
        ordersCount: matchedOrders.length,
        totalSpent,
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt || u.updatedAt,
      };
    });

    return res.status(200).json(accounts);
  } catch (err) {
    console.error('[GET ACCOUNTS ERROR]', err);
    return res.status(500).json({ message: 'Unable to load customer accounts.' });
  }
});

// DELETE /api/auth/accounts/:id — Seller deletes a customer account (MongoDB + Google Drive)
router.delete('/accounts/:id', async (req, res) => {
  try {
    const deleted = await User.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Customer account not found.' });
    }

    triggerCustomerAccountDeleteDriveSync(deleted);
    const io = req.app.get('io');
    if (io) {
      io.to(String(deleted._id)).emit('account-deleted', {
        userId: String(deleted._id),
      });
    }

    return res.status(200).json({
      deleted: true,
      id: String(deleted._id),
      username: deleted.username,
    });
  } catch (err) {
    console.error('[DELETE ACCOUNT ERROR]', err);
    return res.status(500).json({ message: 'Unable to delete customer account.' });
  }
});

module.exports = router;

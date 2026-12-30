const Product = require('../models/Product');
const Category = require('../models/Category');
const Banner = require('../models/Banner');

const DEFAULT_TTL_MS = 60 * 1000; // 60s safety TTL; mutations invalidate immediately

const state = {
  products: { data: null, expiresAt: 0, inFlight: null },
  categories: { data: null, expiresAt: 0, inFlight: null },
  banners: { data: null, expiresAt: 0, inFlight: null },
  updatedAt: 0,
};

function isCacheEnabled() {
  return process.env.NODE_ENV !== 'test';
}

async function getCachedEntry(key, loader) {
  if (!isCacheEnabled()) {
    return loader();
  }

  const slot = state[key];
  const now = Date.now();
  if (slot.data !== null && now < slot.expiresAt) {
    return slot.data;
  }

  if (slot.inFlight) {
    return slot.inFlight;
  }

  slot.inFlight = (async () => {
    try {
      const fresh = await loader();
      slot.data = fresh;
      slot.expiresAt = Date.now() + DEFAULT_TTL_MS;
      state.updatedAt = Date.now();
      return fresh;
    } finally {
      slot.inFlight = null;
    }
  })();

  return slot.inFlight;
}

async function getCachedProducts() {
  return getCachedEntry('products', () => Product.find().sort({ createdAt: -1 }).lean());
}

async function getCachedCategories() {
  return getCachedEntry('categories', () => Category.find().lean());
}

async function getCachedBanners(includeAll = false) {
  if (includeAll) {
    return Banner.find().sort({ createdAt: -1 }).lean();
  }
  return getCachedEntry('banners', () =>
    Banner.find({ active: true }).sort({ createdAt: -1 }).lean()
  );
}

async function getStorefrontBundle() {
  const [products, categories, banners] = await Promise.all([
    getCachedProducts(),
    getCachedCategories(),
    getCachedBanners(false),
  ]);

  return {
    products,
    categories,
    banners,
    updatedAt: state.updatedAt || Date.now(),
  };
}

function invalidateProductsCache() {
  state.products.data = null;
  state.products.expiresAt = 0;
  state.updatedAt = Date.now();
}

function invalidateCategoriesCache() {
  state.categories.data = null;
  state.categories.expiresAt = 0;
  state.updatedAt = Date.now();
}

function invalidateBannersCache() {
  state.banners.data = null;
  state.banners.expiresAt = 0;
  state.updatedAt = Date.now();
}

function invalidateAllCatalogCache() {
  invalidateProductsCache();
  invalidateCategoriesCache();
  invalidateBannersCache();
}

async function warmCatalogCache() {
  if (!isCacheEnabled()) return;
  try {
    const start = Date.now();
    const bundle = await getStorefrontBundle();
    console.log(
      `[CATALOG CACHE] Warmed in ${Date.now() - start}ms (${bundle.products.length} products, ${bundle.categories.length} categories, ${bundle.banners.length} banners)`
    );
  } catch (err) {
    console.warn('[CATALOG CACHE] Warm-up skipped:', err.message);
  }
}

module.exports = {
  getCachedProducts,
  getCachedCategories,
  getCachedBanners,
  getStorefrontBundle,
  invalidateProductsCache,
  invalidateCategoriesCache,
  invalidateBannersCache,
  invalidateAllCatalogCache,
  warmCatalogCache,
};

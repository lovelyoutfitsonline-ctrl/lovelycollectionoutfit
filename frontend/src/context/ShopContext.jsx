import React, { createContext, useState, useEffect, useContext, useCallback, useRef } from 'react';
import { calculateCartTotals } from '../utils/cartUtils';
import {
  findSizeEntry,
  getFirstAvailableSize,
  getAvailableStockForSize,
} from '../utils/stockUtils';
import axios from 'axios';
import { io } from 'socket.io-client';
import { BACKEND_URL, API_BASE_URL } from '../config';
import { AuthContext } from './AuthContext';

export const ShopContext = createContext();

const API_URL = `${API_BASE_URL}/products`;
const GUEST_WISHLIST_KEY = 'lovely_guest_wishlist';
const GUEST_BAG_KEY = 'lovely_guest_bag';
const STOREFRONT_CACHE_KEY = 'lovely_storefront_cache_v1';

function normalizeUrlStatic(url) {
  if (!url || typeof url !== 'string') return url;
  if (url.startsWith('data:')) return url;
  return url.replace(/http:\/\/localhost:5000|http:\/\/127\.0\.0\.1:5000/g, BACKEND_URL);
}

function normalizeProductsList(list) {
  if (!Array.isArray(list)) return [];
  return list.map((prod) => ({
    ...prod,
    image: normalizeUrlStatic(prod.image),
    thumbnailUrl: normalizeUrlStatic(prod.thumbnailUrl || prod.image),
  }));
}

function normalizeCategoriesList(list) {
  if (!Array.isArray(list)) return [];
  return list.map((cat) => ({
    ...cat,
    image: normalizeUrlStatic(cat.image),
  }));
}

function normalizeBannersList(list) {
  if (!Array.isArray(list)) return [];
  return list.map((banner) => ({
    ...banner,
    image: normalizeUrlStatic(banner.image),
  }));
}

function readStorefrontCache() {
  try {
    const raw = localStorage.getItem(STOREFRONT_CACHE_KEY);
    if (!raw) return { products: [], categories: [], banners: [], hasCache: false };
    const parsed = JSON.parse(raw);
    const products = normalizeProductsList(parsed?.products);
    const categories = normalizeCategoriesList(parsed?.categories);
    const banners = normalizeBannersList(parsed?.banners);
    return {
      products,
      categories,
      banners,
      hasCache: products.length > 0 || banners.length > 0 || categories.length > 0,
    };
  } catch {
    return { products: [], categories: [], banners: [], hasCache: false };
  }
}

function writeStorefrontCache(payload) {
  try {
    localStorage.setItem(
      STOREFRONT_CACHE_KEY,
      JSON.stringify({
        products: payload.products || [],
        categories: payload.categories || [],
        banners: payload.banners || [],
        savedAt: Date.now(),
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

function preloadTopImages(banners, products) {
  if (typeof window === 'undefined') return;
  const urls = [];
  if (Array.isArray(banners) && banners[0]?.image) {
    urls.push(banners[0].image);
  }
  if (Array.isArray(products)) {
    for (const p of products.slice(0, 4)) {
      const img = p?.thumbnailUrl || p?.image;
      if (img && !img.startsWith('data:')) urls.push(img);
    }
  }
  for (const url of urls) {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.src = url;
  }
}

async function fetchStorefrontBundleFromServer() {
  try {
    const res = await axios.get(`${API_BASE_URL}/storefront`);
    if (res.data && Array.isArray(res.data.products)) {
      return {
        products: normalizeProductsList(res.data.products),
        categories: normalizeCategoriesList(res.data.categories),
        banners: normalizeBannersList(res.data.banners),
      };
    }
  } catch {
    // Fallback to legacy individual endpoints if remote backend has not been updated yet
  }

  const [prodRes, catRes, banRes] = await Promise.allSettled([
    axios.get(API_URL),
    axios.get(`${API_BASE_URL}/categories`),
    axios.get(`${API_BASE_URL}/banners`),
  ]);

  return {
    products:
      prodRes.status === 'fulfilled' && Array.isArray(prodRes.value.data)
        ? normalizeProductsList(prodRes.value.data)
        : null,
    categories:
      catRes.status === 'fulfilled' && Array.isArray(catRes.value.data)
        ? normalizeCategoriesList(catRes.value.data)
        : null,
    banners:
      banRes.status === 'fulfilled' && Array.isArray(banRes.value.data)
        ? normalizeBannersList(banRes.value.data)
        : null,
  };
}

// Kick off storefront fetch immediately at module import time (t = 0ms)
let initialStorefrontPromise =
  typeof window !== 'undefined' ? fetchStorefrontBundleFromServer().catch(() => null) : null;

const INITIAL_CACHE = typeof window !== 'undefined' ? readStorefrontCache() : { products: [], categories: [], banners: [], hasCache: false };

function readGuestWishlist() {
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readGuestBag() {
  try {
    const raw = localStorage.getItem(GUEST_BAG_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const ShopProvider = ({ children }) => {
  const { user, token, isAuthenticated, updateUserLikedItems, updateUserBagItems } =
    useContext(AuthContext);
  const [products, setProducts] = useState(() => INITIAL_CACHE.products);
  const [banners, setBanners] = useState(() => INITIAL_CACHE.banners);
  const [cart, setCart] = useState(() => readGuestBag());
  const [wishlist, setWishlist] = useState(() => readGuestWishlist());
  const [orders, setOrders] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categories, setCategories] = useState(() => INITIAL_CACHE.categories);
  const [loading, setLoading] = useState(() => !INITIAL_CACHE.hasCache);
  const [bannersLoading, setBannersLoading] = useState(() => INITIAL_CACHE.banners.length === 0 && !INITIAL_CACHE.hasCache);

  const productsRef = useRef(products);
  const categoriesRef = useRef(categories);
  const bannersRef = useRef(banners);
  const cartRef = useRef(cart);

  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  useEffect(() => {
    categoriesRef.current = categories;
  }, [categories]);

  useEffect(() => {
    bannersRef.current = banners;
  }, [banners]);

  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  const fixLocalhostUrl = useCallback((url) => {
    if (!url) return url;
    return url.replace(/http:\/\/localhost:5000|http:\/\/127\.0\.0\.1:5000/g, BACKEND_URL);
  }, []);

  const normalizeWishlistArray = useCallback(
    (items) => {
      if (!Array.isArray(items)) return [];
      return items.map((item) => ({
        ...item,
        _id: item._id || item.productId || item.id,
        id: item.id || item._id || item.productId,
        productId: item.productId || item._id || item.id,
        image: fixLocalhostUrl(item.image || item.thumbnailUrl),
        thumbnailUrl: fixLocalhostUrl(item.thumbnailUrl || item.image),
      }));
    },
    [fixLocalhostUrl]
  );

  const normalizeBagArray = useCallback(
    (items) => {
      if (!Array.isArray(items)) return [];
      return items.map((item) => ({
        ...item,
        _id: item._id || item.productId || item.id,
        id: item.id || item._id || item.productId,
        productId: item.productId || item._id || item.id,
        selectedSize: item.selectedSize || 'M',
        quantity: Math.max(1, Number(item.quantity) || 1),
        image: fixLocalhostUrl(item.image || item.thumbnailUrl),
        thumbnailUrl: fixLocalhostUrl(item.thumbnailUrl || item.image),
      }));
    },
    [fixLocalhostUrl]
  );

  // Sync wishlist & bag with authenticated user account & listen for instant Socket.IO updates
  useEffect(() => {
    if (!isAuthenticated || !token || !user?._id) {
      setWishlist(normalizeWishlistArray(readGuestWishlist()));
      setCart(normalizeBagArray(readGuestBag()));
      return undefined;
    }

    if (Array.isArray(user.likedItems)) {
      setWishlist(normalizeWishlistArray(user.likedItems));
    }
    if (Array.isArray(user.bagItems)) {
      setCart(normalizeBagArray(user.bagItems));
    }

    let active = true;
    const headers = { Authorization: `Bearer ${token}` };

    axios
      .get(`${API_BASE_URL}/auth/liked-items`, { headers })
      .then((res) => {
        if (!active) return;
        if (Array.isArray(res.data?.likedItems)) {
          setWishlist(normalizeWishlistArray(res.data.likedItems));
        }
      })
      .catch((err) => {
        console.error('Error loading account liked items:', err);
      });

    axios
      .get(`${API_BASE_URL}/auth/bag`, { headers })
      .then((res) => {
        if (!active) return;
        if (Array.isArray(res.data?.bagItems)) {
          setCart(normalizeBagArray(res.data.bagItems));
        }
      })
      .catch((err) => {
        console.error('Error loading account bag items:', err);
      });

    const socket = io(BACKEND_URL, { auth: { token } });
    socket.emit('join-room', String(user._id));
    socket.on('liked-items-updated', (payload) => {
      if (Array.isArray(payload?.likedItems)) {
        const normalized = normalizeWishlistArray(payload.likedItems);
        setWishlist(normalized);
        updateUserLikedItems(normalized);
      }
    });
    socket.on('bag-updated', (payload) => {
      if (Array.isArray(payload?.bagItems)) {
        const normalized = normalizeBagArray(payload.bagItems);
        setCart(normalized);
        updateUserBagItems(normalized);
      }
    });

    return () => {
      active = false;
      socket.disconnect();
    };
  }, [
    isAuthenticated,
    token,
    user?._id,
    normalizeWishlistArray,
    normalizeBagArray,
    updateUserLikedItems,
    updateUserBagItems,
  ]);

  const applyStorefrontBundle = useCallback((bundle) => {
    if (!bundle) return;
    const nextProducts = Array.isArray(bundle.products) ? bundle.products : productsRef.current;
    const nextCategories = Array.isArray(bundle.categories) ? bundle.categories : categoriesRef.current;
    const nextBanners = Array.isArray(bundle.banners) ? bundle.banners : bannersRef.current;

    if (Array.isArray(bundle.products)) setProducts(bundle.products);
    if (Array.isArray(bundle.categories)) setCategories(bundle.categories);
    if (Array.isArray(bundle.banners)) setBanners(bundle.banners);

    writeStorefrontCache({
      products: nextProducts,
      categories: nextCategories,
      banners: nextBanners,
    });
    preloadTopImages(nextBanners, nextProducts);
  }, []);

  const fetchStorefront = useCallback(async () => {
    try {
      const bundle = await fetchStorefrontBundleFromServer();
      applyStorefrontBundle(bundle);
    } catch (error) {
      console.error("Error fetching storefront:", error);
    } finally {
      setLoading(false);
      setBannersLoading(false);
    }
  }, [applyStorefrontBundle]);

  const fetchProducts = useCallback(async () => {
    try {
      const response = await axios.get(API_URL);
      const fixedProducts = Array.isArray(response.data)
        ? normalizeProductsList(response.data)
        : [];
      setProducts(fixedProducts);
      writeStorefrontCache({
        products: fixedProducts,
        categories: categoriesRef.current,
        banners: bannersRef.current,
      });
    } catch (error) {
      console.error("Error fetching products:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchBanners = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/banners`);
      const fixedBanners = Array.isArray(response.data)
        ? normalizeBannersList(response.data)
        : [];
      setBanners(fixedBanners);
      writeStorefrontCache({
        products: productsRef.current,
        categories: categoriesRef.current,
        banners: fixedBanners,
      });
    } catch (error) {
      console.error("Error fetching banners:", error);
    } finally {
      setBannersLoading(false);
    }
  }, []);

  // Hydrate instantly from prefetched single-call storefront bundle + 1 shared live Socket.IO connection
  useEffect(() => {
    let active = true;

    const bootstrap = async () => {
      const pending = initialStorefrontPromise;
      initialStorefrontPromise = null;
      try {
        const bundle = pending ? await pending : await fetchStorefrontBundleFromServer();
        if (!active) return;
        applyStorefrontBundle(bundle);
      } catch (error) {
        console.error("Error bootstrapping storefront:", error);
      } finally {
        if (active) {
          setLoading(false);
          setBannersLoading(false);
        }
      }
    };

    bootstrap();

    const fetchNotifications = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/notifications`);
        if (active && Array.isArray(response.data)) {
          setNotifications(response.data);
        }
      } catch (error) {
        console.error("Error fetching notifications:", error);
      }
    };
    fetchNotifications();
    const notifInterval = setInterval(fetchNotifications, 30000);

    const handleFocus = () => {
      fetchStorefront();
      fetchNotifications();
    };
    window.addEventListener('focus', handleFocus);

    const socket = io(BACKEND_URL);
    socket.on('products-updated', (payload) => {
      if (Array.isArray(payload?.products) && payload.products.length > 0) {
        const updatedMap = new Map(
          normalizeProductsList(payload.products).map((p) => [String(p._id), p])
        );
        setProducts((prev) => {
          if (prev.length === 0) return prev;
          return prev.map((existing) => updatedMap.get(String(existing._id)) || existing);
        });
      }
      fetchProducts();
    });
    socket.on('banners-updated', fetchBanners);
    socket.on('notification', (notif) => {
      if (notif && notif._id) {
        setNotifications((prev) => {
          if (prev.some((n) => n._id === notif._id)) return prev;
          return [notif, ...prev];
        });
      } else {
        fetchNotifications();
      }
    });

    return () => {
      active = false;
      clearInterval(notifInterval);
      window.removeEventListener('focus', handleFocus);
      socket.disconnect();
    };
  }, [applyStorefrontBundle, fetchStorefront, fetchProducts, fetchBanners]);

  const fetchOrders = useCallback(async () => {
    if (!isAuthenticated || !token) {
      setOrders([]);
      return;
    }
    try {
      const response = await axios.get(`${API_BASE_URL}/auth/my-orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setOrders(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error("Error fetching orders:", error);
    }
  }, [isAuthenticated, token]);

  // Fetch authenticated customer's own orders from MongoDB
  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const markNotificationsAsRead = async () => {
    try {
      await axios.put(`${API_BASE_URL}/notifications/read-all`);
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch (error) {
      console.error("Error marking notifications as read:", error);
    }
  };

  const addProduct = async (newProduct) => {
    try {
      const response = await axios.post(API_URL, newProduct);
      const fixedProduct = { ...response.data, image: fixLocalhostUrl(response.data.image) };
      setProducts((prev) => [...prev, fixedProduct]);
    } catch (error) {
      console.error("Error adding product:", error);
    }
  };

  const persistBagChanges = useCallback(
    (nextCart) => {
      if (!isAuthenticated || !token) {
        localStorage.setItem(GUEST_BAG_KEY, JSON.stringify(nextCart));
        return;
      }
      updateUserBagItems(nextCart);
      axios
        .put(
          `${API_BASE_URL}/auth/bag`,
          { bagItems: nextCart },
          { headers: { Authorization: `Bearer ${token}` } }
        )
        .catch((err) => {
          console.error('Error syncing bag to account:', err);
        });
    },
    [isAuthenticated, token, updateUserBagItems]
  );

  const findLiveProduct = useCallback((productOrId) => {
    const targetId =
      typeof productOrId === 'string'
        ? productOrId
        : String(productOrId?._id || productOrId?.id || productOrId?.productId || '');
    if (!targetId) return typeof productOrId === 'object' ? productOrId : null;
    const match = productsRef.current.find(
      (p) => String(p._id || p.id || '') === targetId
    );
    return match || (typeof productOrId === 'object' ? productOrId : null);
  }, []);

  const getItemStockInfo = useCallback(
    (item) => {
      const targetId = String(item?._id || item?.id || item?.productId || '');
      const liveProduct =
        products.find((p) => String(p._id || p.id || '') === targetId) || item;
      const requestedSize = item?.selectedSize || item?.size || '';
      const matchedSize = findSizeEntry(liveProduct, requestedSize);
      const resolvedSize = matchedSize ? matchedSize.size : requestedSize;
      const availableStock = getAvailableStockForSize(liveProduct, resolvedSize);
      const qty = Math.max(1, Number(item?.quantity) || 1);
      const isOutOfStock = availableStock !== null && availableStock <= 0;
      const exceedsStock =
        availableStock !== null && availableStock > 0 && qty > availableStock;
      const maxReached =
        availableStock !== null && Number.isFinite(availableStock) && qty >= availableStock;

      return {
        liveProduct,
        selectedSize: resolvedSize,
        availableStock,
        isOutOfStock,
        exceedsStock,
        maxReached,
      };
    },
    [products]
  );

  const getCartStockIssues = useCallback(() => {
    const issues = [];
    for (const item of cart) {
      const info = getItemStockInfo(item);
      if (info.isOutOfStock) {
        issues.push({
          item,
          ...info,
          reason: 'out_of_stock',
          message: `"${item.name}" (${info.selectedSize || item.selectedSize}) is out of stock.`,
        });
      } else if (info.exceedsStock) {
        issues.push({
          item,
          ...info,
          reason: 'exceeds_stock',
          message: `Only ${info.availableStock} left for "${item.name}" (${info.selectedSize || item.selectedSize}).`,
        });
      }
    }
    return issues;
  }, [cart, getItemStockInfo]);

  const addToCart = (product) => {
    const targetId = String(product?._id || product?.id || product?.productId || '');
    const liveProduct = findLiveProduct(product) || product;

    // Resolve exact size: use caller's size if valid on the product, otherwise first available size
    let sizeToMatch = String(product?.selectedSize || '').trim();
    if (sizeToMatch) {
      const matched = findSizeEntry(liveProduct, sizeToMatch);
      if (matched) {
        sizeToMatch = matched.size;
      } else if (Array.isArray(liveProduct?.sizes) && liveProduct.sizes.length > 0) {
        sizeToMatch = getFirstAvailableSize(liveProduct);
      }
    } else {
      sizeToMatch = getFirstAvailableSize(liveProduct);
    }

    const availableStock = getAvailableStockForSize(liveProduct, sizeToMatch);
    if (availableStock !== null && availableStock <= 0) {
      return {
        ok: false,
        reason: 'out_of_stock',
        availableStock: 0,
        selectedSize: sizeToMatch,
        message: 'This item is out of stock.',
      };
    }

    const prevCart = cartRef.current;
    const matchItem = (item) =>
      String(item._id || item.id || item.productId || '') === targetId &&
      String(item.selectedSize || '').trim().toLowerCase() === sizeToMatch.toLowerCase();

    const existingItem = prevCart.find(matchItem);
    const currentQty = existingItem ? Number(existingItem.quantity) || 1 : 0;

    if (availableStock !== null && Number.isFinite(availableStock) && currentQty >= availableStock) {
      return {
        ok: false,
        reason: 'max_stock',
        availableStock,
        quantity: currentQty,
        selectedSize: sizeToMatch,
        message:
          availableStock === 1
            ? 'Only 1 available in stock (already in your bag).'
            : `Only ${availableStock} available in stock.`,
      };
    }

    const nextQty = currentQty + 1;
    const nextCart = existingItem
      ? prevCart.map((item) =>
          matchItem(item) ? { ...item, selectedSize: sizeToMatch, quantity: nextQty } : item
        )
      : [
          ...prevCart,
          {
            ...liveProduct,
            ...product,
            _id: targetId,
            id: targetId,
            productId: targetId,
            selectedSize: sizeToMatch,
            quantity: 1,
          },
        ];

    cartRef.current = nextCart;
    setCart(nextCart);
    persistBagChanges(nextCart);

    return {
      ok: true,
      availableStock,
      quantity: nextQty,
      selectedSize: sizeToMatch,
      message: 'Added to bag',
    };
  };

  const removeFromCart = (productId, selectedSize) => {
    const targetId = String(productId || '');
    const sizeToMatch = String(selectedSize || 'M').trim().toLowerCase();
    setCart((prevCart) => {
      const nextCart = prevCart.filter(
        (item) =>
          !(
            String(item._id || item.id || item.productId || '') === targetId &&
            String(item.selectedSize || 'M').trim().toLowerCase() === sizeToMatch
          )
      );
      cartRef.current = nextCart;
      persistBagChanges(nextCart);
      return nextCart;
    });
  };

  const updateQuantity = (productId, selectedSize, quantity) => {
    if (quantity < 1) return { ok: false, reason: 'min_qty', message: 'Minimum quantity is 1.' };

    const targetId = String(productId || '');
    const sizeToMatch = String(selectedSize || 'M').trim();
    const liveProduct = findLiveProduct(targetId);

    if (liveProduct) {
      const availableStock = getAvailableStockForSize(liveProduct, sizeToMatch);
      if (availableStock !== null && availableStock <= 0) {
        return {
          ok: false,
          reason: 'out_of_stock',
          availableStock: 0,
          message: 'This item is out of stock.',
        };
      }
      if (availableStock !== null && Number.isFinite(availableStock) && quantity > availableStock) {
        return {
          ok: false,
          reason: 'max_stock',
          availableStock,
          message:
            availableStock === 1
              ? 'Only 1 available in stock.'
              : `Only ${availableStock} available in stock.`,
        };
      }
    }

    const prevCart = cartRef.current;
    const nextCart = prevCart.map((item) =>
      String(item._id || item.id || item.productId || '') === targetId &&
      String(item.selectedSize || 'M').trim().toLowerCase() === sizeToMatch.toLowerCase()
        ? { ...item, quantity }
        : item
    );
    cartRef.current = nextCart;
    setCart(nextCart);
    persistBagChanges(nextCart);
    return { ok: true, quantity };
  };

  const clearCart = useCallback(() => {
    cartRef.current = [];
    setCart([]);
    persistBagChanges([]);
  }, [persistBagChanges]);

  const toggleWishlist = async (product) => {
    const targetId = String(product?._id || product?.id || product?.productId || '');
    if (!targetId) return;

    const matchItem = (item) =>
      String(item?._id || item?.id || item?.productId || '') === targetId;

    const normalizedProduct = {
      ...product,
      _id: targetId,
      id: targetId,
      productId: targetId,
      image: fixLocalhostUrl(product.image || product.thumbnailUrl),
      thumbnailUrl: fixLocalhostUrl(product.thumbnailUrl || product.image),
    };

    // Optimistic UI update (0ms latency)
    let optimisticNext = [];
    setWishlist((prevWishlist) => {
      const isLiked = prevWishlist.some(matchItem);
      optimisticNext = isLiked
        ? prevWishlist.filter((item) => !matchItem(item))
        : [normalizedProduct, ...prevWishlist];
      if (!isAuthenticated || !token) {
        localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(optimisticNext));
      }
      return optimisticNext;
    });

    // If signed in, persist to MongoDB + update Google Drive (customer accounts/liked items) instantly
    if (isAuthenticated && token) {
      try {
        const res = await axios.post(
          `${API_BASE_URL}/auth/liked-items/toggle`,
          { product: normalizedProduct },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (Array.isArray(res.data?.likedItems)) {
          const syncedList = normalizeWishlistArray(res.data.likedItems);
          setWishlist(syncedList);
          updateUserLikedItems(syncedList);
        }
      } catch (err) {
        console.error('Error syncing liked item to account:', err);
      }
    }
  };

  const placeOrder = async (customerDetails) => {
    if (cart.length === 0) return;
    const { total: itemTotal, savings, shipping } = calculateCartTotals(cart);
    const subtotal = itemTotal + savings;
    const grandTotal = itemTotal + shipping;

    const items = cart.map(item => ({
      productId: item._id || item.id,
      name: item.name,
      quantity: item.quantity,
      price: item.price,
      size: item.selectedSize || 'M',
      image: item.image
    }));

    const orderData = {
      orderId: `ORD-${Date.now()}`,
      userId: user?._id || undefined,
      customerUsername: user?.username || '',
      customerId: customerDetails?.phone || user?.phone || user?._id || 'guest',
      customerName: customerDetails?.name || user?.name || 'Guest Customer',
      customerPhone: customerDetails?.phone || user?.phone || '0000000000',
      customerAddress: [
        customerDetails?.address,
        customerDetails?.city,
        customerDetails?.state,
        customerDetails?.landmark ? `Landmark: ${customerDetails.landmark}` : '',
        customerDetails?.pincode ? `Pincode: ${customerDetails.pincode}` : ''
      ].filter(Boolean).join(', '),
      customerCity: customerDetails?.city || '',
      customerState: customerDetails?.state || '',
      customerPincode: customerDetails?.pincode || '',
      items,
      subtotal,
      savings,
      shipping,
      total: grandTotal,
      status: 'Processing',
      deliveryEstimate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    };

    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.post(`${API_BASE_URL}/orders`, orderData, { headers });
      const fixedOrder = {
        ...response.data,
        items: response.data.items.map(item => ({ ...item, image: fixLocalhostUrl(item.image) }))
      };
      setOrders((prevOrders) => [fixedOrder, ...prevOrders]);
      clearCart();
      fetchProducts();
    } catch (error) {
      console.error("Error placing order:", error);
      fetchProducts();
      throw error;
    }
  };

  const confirmDelivery = async (orderId) => {
    if (!token) return;
    try {
      const response = await axios.put(
        `${API_BASE_URL}/orders/${orderId}/status`,
        { status: 'Delivered' },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setOrders((prev) => prev.map(o => o._id === orderId || o.id === orderId ? response.data : o));
      return response.data;
    } catch (error) {
      console.error("Error confirming delivery:", error);
    }
  };

  const submitFeedback = async (feedbackData) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/feedback`, feedbackData);
      return response.data;
    } catch (error) {
      console.error("Error submitting feedback:", error);
    }
  };

  return (
    <ShopContext.Provider
      value={{
        products,
        categories,
        banners,
        bannersLoading,
        cart,
        wishlist,
        orders,
        searchQuery,
        setSearchQuery,
        addToCart,
        removeFromCart,
        updateQuantity,
        getItemStockInfo,
        getCartStockIssues,
        toggleWishlist,
        placeOrder,
        addProduct,
        confirmDelivery,
        submitFeedback,
        notifications,
        unreadCount,
        markNotificationsAsRead,
        loading,
        calculateCartTotals,
        refetchProducts: fetchProducts,
        refetchBanners: fetchBanners,
        refetchOrders: fetchOrders,
        clearCart
      }}
    >
      {children}
    </ShopContext.Provider>
  );
};

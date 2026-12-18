import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  FiUploadCloud,
  FiTrash2,
  FiRefreshCw,
  FiImage,
  FiVideo,
  FiCheckCircle,
  FiAlertCircle,
  FiLock,
  FiLogOut,
  FiChevronLeft,
  FiPlus,
  FiEdit2,
  FiHardDrive,
  FiCopy,
  FiX
} from 'react-icons/fi';
import { API_BASE_URL } from '../config';
import MediaImage, { normalizeMediaUrl } from '../components/MediaImage';

const TOKEN_STORAGE_KEY = 'lovely_admin_jwt';

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const MEDIA_TYPE_OPTIONS = [
  { value: 'product', label: 'Product Image' },
  { value: 'video', label: 'Product Video' },
  { value: 'banner', label: 'Website Banner' },
  { value: 'category', label: 'Category Image' },
  { value: 'logo', label: 'Logo / Branding' },
  { value: 'about', label: 'About Us Media' },
  { value: 'website', label: 'Other Website Media' },
];

const AdminMediaPage = () => {
  const navigate = useNavigate();
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_STORAGE_KEY) || '');
  const [adminKeyInput, setAdminKeyInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState('products'); // 'products' | 'media'
  const [storageStatus, setStorageStatus] = useState(null);
  const [mediaList, setMediaList] = useState([]);
  const [mediaFilter, setMediaFilter] = useState('all');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);

  // Global upload feedback
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Standalone Media Upload form state
  const [selectedMediaType, setSelectedMediaType] = useState('product');
  const [selectedMediaCategory, setSelectedMediaCategory] = useState('Men');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [autoCreateBanner, setAutoCreateBanner] = useState(true);
  const [bannerTitle, setBannerTitle] = useState('');

  // Product Form state (Create / Edit with Drive Media)
  const [editingProductId, setEditingProductId] = useState(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    price: '',
    originalPrice: '',
    category: 'Men',
    description: '',
    sizesText: 'S:10, M:15, L:15, XL:10',
  });
  const [prodUploadedImages, setProdUploadedImages] = useState([]); // [{ _id, mediaUrl, fileName, fileSize, mimeType }]
  const [prodUploadedVideo, setProdUploadedVideo] = useState(null); // { _id, mediaUrl, fileName, fileSize, mimeType }

  const authConfig = useCallback(
    (extra = {}) => ({
      ...extra,
      headers: {
        ...(extra.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    }),
    [token]
  );

  const flashSuccess = (msg) => {
    setErrorMessage('');
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 4500);
  };

  const flashError = (msg) => {
    setStatusMessage('');
    setErrorMessage(msg);
  };

  const loadDashboardData = useCallback(async () => {
    try {
      const [statusRes, mediaRes, prodRes, catRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/media/status`),
        axios.get(`${API_BASE_URL}/media?limit=100`),
        axios.get(`${API_BASE_URL}/products`),
        axios.get(`${API_BASE_URL}/categories`),
      ]);
      setStorageStatus(statusRes.data);
      setMediaList(mediaRes.data.media || []);
      setProducts(prodRes.data || []);
      setCategories(catRes.data || []);
    } catch (err) {
      flashError(err.response?.data?.message || 'Failed to load dashboard data.');
    }
  }, []);

  useEffect(() => {
    if (token) {
      loadDashboardData();
    }
  }, [token, loadDashboardData]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/media/admin/login`, {
        adminKey: adminKeyInput.trim(),
      });
      if (res.data?.token) {
        sessionStorage.setItem(TOKEN_STORAGE_KEY, res.data.token);
        setToken(res.data.token);
        setAdminKeyInput('');
      }
    } catch (err) {
      setAuthError(err.response?.data?.message || 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken('');
  };

  // Upload multiple product images immediately to Google Drive & attach previews
  const handleProductImagesSelect = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setIsUploading(true);
    setUploadProgress(0);
    setErrorMessage('');

    try {
      const formData = new FormData();
      files.forEach((f) => formData.append('files', f));
      formData.append('mediaType', 'product');
      formData.append('category', prodForm.category || 'Men');
      if (editingProductId) {
        formData.append('productId', editingProductId);
      }

      const res = await axios.post(
        `${API_BASE_URL}/media/upload-multiple`,
        formData,
        authConfig({
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (evt) => {
            if (evt.total) {
              setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
            }
          },
        })
      );

      const newItems = res.data?.media || [];
      setProdUploadedImages((prev) => [...prev, ...newItems]);
      flashSuccess(`Uploaded ${newItems.length} product image(s) to Google Drive.`);
      loadDashboardData();
    } catch (err) {
      flashError(err.response?.data?.message || 'Image upload failed.');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  // Upload product video to Google Drive PRODUCT_VIDEOS folder
  const handleProductVideoSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsUploading(true);
    setUploadProgress(0);
    setErrorMessage('');

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('mediaType', 'video');
      if (editingProductId) {
        formData.append('productId', editingProductId);
      }

      const res = await axios.post(
        `${API_BASE_URL}/media/upload`,
        formData,
        authConfig({
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (evt) => {
            if (evt.total) {
              setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
            }
          },
        })
      );

      if (res.data?.media) {
        setProdUploadedVideo(res.data.media);
        flashSuccess('Product video uploaded to Google Drive (PRODUCT_VIDEOS).');
        loadDashboardData();
      }
    } catch (err) {
      flashError(err.response?.data?.message || 'Video upload failed.');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  // Replace an existing media file on Google Drive in-place
  const handleReplaceMedia = async (mediaId, file) => {
    if (!file || !mediaId) return;
    setIsUploading(true);
    setUploadProgress(0);
    setErrorMessage('');

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await axios.put(
        `${API_BASE_URL}/media/${mediaId}`,
        formData,
        authConfig({
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (evt) => {
            if (evt.total) {
              setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
            }
          },
        })
      );
      const updated = res.data?.media;
      if (updated) {
        setProdUploadedImages((prev) =>
          prev.map((m) => (m._id === mediaId ? updated : m))
        );
        if (prodUploadedVideo?._id === mediaId) {
          setProdUploadedVideo(updated);
        }
        flashSuccess('Media file replaced on Google Drive.');
        loadDashboardData();
      }
    } catch (err) {
      flashError(err.response?.data?.message || 'Failed to replace media.');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  // Delete media from Google Drive & MongoDB
  const handleDeleteMedia = async (mediaId) => {
    if (!window.confirm('Delete this media file from Google Drive and MongoDB?')) return;
    try {
      await axios.delete(`${API_BASE_URL}/media/${mediaId}`, authConfig());
      setProdUploadedImages((prev) => prev.filter((m) => m._id !== mediaId));
      if (prodUploadedVideo?._id === mediaId) {
        setProdUploadedVideo(null);
      }
      flashSuccess('Media deleted from Google Drive and MongoDB.');
      loadDashboardData();
    } catch (err) {
      flashError(err.response?.data?.message || 'Failed to delete media.');
    }
  };

  // Save (Create / Update) product using only Google Drive media URLs & MongoDB Media IDs
  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (prodUploadedImages.length === 0) {
      flashError('Please upload at least one product image to Google Drive first.');
      return;
    }

    const parsedSizes = prodForm.sizesText
      .split(',')
      .map((chunk) => chunk.trim())
      .filter(Boolean)
      .map((pair) => {
        const [sz, st] = pair.split(':');
        return { size: (sz || '').trim(), stock: Number(st) || 5 };
      })
      .filter((s) => s.size);

    const payload = {
      name: prodForm.name.trim(),
      price: Number(prodForm.price),
      originalPrice: prodForm.originalPrice ? Number(prodForm.originalPrice) : undefined,
      category: prodForm.category.trim() || 'Men',
      description: prodForm.description.trim(),
      sizes: parsedSizes,
      image: prodUploadedImages[0].mediaUrl,
      images: prodUploadedImages.map((m) => m.mediaUrl),
      thumbnailUrl: prodUploadedImages[0].thumbnailUrl || prodUploadedImages[0].mediaUrl,
      mediaIds: prodUploadedImages.map((m) => m._id).filter(Boolean),
      video: prodUploadedVideo ? prodUploadedVideo.mediaUrl : '',
      videoMediaId: prodUploadedVideo ? prodUploadedVideo._id : null,
    };

    try {
      if (editingProductId) {
        await axios.put(`${API_BASE_URL}/products/${editingProductId}`, payload);
        flashSuccess('Product updated with Google Drive media references!');
      } else {
        await axios.post(`${API_BASE_URL}/products`, payload);
        flashSuccess('Product created with Google Drive media references!');
      }
      resetProductForm();
      loadDashboardData();
    } catch (err) {
      flashError(err.response?.data?.message || 'Failed to save product.');
    }
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setProdForm({
      name: '',
      price: '',
      originalPrice: '',
      category: categories[0]?.name || 'Men',
      description: '',
      sizesText: 'S:10, M:15, L:15, XL:10',
    });
    setProdUploadedImages([]);
    setProdUploadedVideo(null);
  };

  const handleEditProduct = async (prod) => {
    setEditingProductId(prod._id);
    setProdForm({
      name: prod.name || '',
      price: String(prod.price || ''),
      originalPrice: prod.originalPrice ? String(prod.originalPrice) : '',
      category: prod.category || 'Men',
      description: prod.description || '',
      sizesText: (prod.sizes || [])
        .map((s) => (typeof s === 'string' ? `${s}:5` : `${s.size}:${s.stock}`))
        .join(', '),
    });

    try {
      const detailRes = await axios.get(`${API_BASE_URL}/products/${prod._id}`);
      const fullProd = detailRes.data;
      if (Array.isArray(fullProd.mediaIds) && fullProd.mediaIds.length > 0 && typeof fullProd.mediaIds[0] === 'object') {
        setProdUploadedImages(fullProd.mediaIds);
      } else {
        setProdUploadedImages(
          (fullProd.images || (fullProd.image ? [fullProd.image] : [])).map((url, idx) => ({
            _id: null,
            mediaUrl: url,
            fileName: `image-${idx + 1}`,
            mimeType: 'image/*',
            fileSize: 0,
          }))
        );
      }
      if (fullProd.videoMediaId && typeof fullProd.videoMediaId === 'object') {
        setProdUploadedVideo(fullProd.videoMediaId);
      } else if (fullProd.video) {
        setProdUploadedVideo({
          _id: null,
          mediaUrl: fullProd.video,
          fileName: 'product-video',
          mimeType: 'video/mp4',
          fileSize: 0,
        });
      } else {
        setProdUploadedVideo(null);
      }
    } catch (_) {
      setProdUploadedImages([]);
      setProdUploadedVideo(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteProduct = async (prodId) => {
    if (!window.confirm('Delete this product? Shared or unrelated media will NOT be deleted.')) return;
    try {
      await axios.delete(`${API_BASE_URL}/products/${prodId}?deleteMedia=true`);
      flashSuccess('Product deleted safely.');
      loadDashboardData();
    } catch (err) {
      flashError(err.response?.data?.message || 'Failed to delete product.');
    }
  };

  // Standalone Media Library upload (supports single & multi-file + auto banner creation)
  const handleLibraryUpload = async (e) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      flashError('Select one or more files first.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setErrorMessage('');

    try {
      const isMultiple = selectedFiles.length > 1;
      const formData = new FormData();
      if (isMultiple) {
        selectedFiles.forEach((f) => formData.append('files', f));
      } else {
        formData.append('file', selectedFiles[0]);
      }
      formData.append('mediaType', selectedMediaType);
      if (selectedMediaType === 'product') {
        formData.append('category', selectedMediaCategory);
      }

      const endpoint = isMultiple ? '/media/upload-multiple' : '/media/upload';
      const res = await axios.post(
        `${API_BASE_URL}${endpoint}`,
        formData,
        authConfig({
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (evt) => {
            if (evt.total) {
              setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
            }
          },
        })
      );

      const uploadedItems = isMultiple ? res.data.media || [] : [res.data.media].filter(Boolean);

      if (selectedMediaType === 'banner' && autoCreateBanner) {
        for (const item of uploadedItems) {
          await axios.post(`${API_BASE_URL}/banners`, {
            title: bannerTitle.trim() || item.originalName || 'Store Banner',
            image: item.mediaUrl,
            mediaId: item._id,
            active: true,
          });
        }
      }

      setSelectedFiles([]);
      setBannerTitle('');
      flashSuccess(`Uploaded ${uploadedItems.length} file(s) to Google Drive!`);
      loadDashboardData();
    } catch (err) {
      flashError(err.response?.data?.message || 'Upload failed.');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const filteredMedia =
    mediaFilter === 'all'
      ? mediaList
      : mediaList.filter((m) => m.mediaType === mediaFilter);

  // Admin Login Gate
  if (!token) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-sky-100 flex items-center justify-center p-6 font-sans">
        <div className="w-full max-w-md bg-white/75 backdrop-blur-2xl border border-white/80 rounded-3xl shadow-2xl shadow-blue-500/10 p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/30">
              <FiLock className="text-2xl" />
            </div>
            <div>
              <h1 className="text-xl font-black text-gray-900">Admin Cloud Studio</h1>
              <p className="text-xs text-gray-500 font-medium">Google Drive Media & Product Dashboard</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Admin API Key
              </label>
              <input
                type="password"
                value={adminKeyInput}
                onChange={(e) => setAdminKeyInput(e.target.value)}
                placeholder="Enter ADMIN_API_KEY from backend .env"
                required
                className="w-full px-4 py-3.5 rounded-2xl border border-blue-100 bg-white/80 focus:border-blue-500 outline-none text-sm font-medium"
              />
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                <FiAlertCircle className="shrink-0 text-base" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-lg shadow-blue-500/25 active:scale-[0.99] transition-all disabled:opacity-60"
            >
              {authLoading ? 'Signing In...' : 'Sign In to Admin Dashboard'}
            </button>
          </form>

          <button
            onClick={() => navigate('/products')}
            className="mt-5 w-full text-xs font-bold text-gray-500 hover:text-blue-600 transition-colors"
          >
            ← Back to Storefront
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50/70 via-white to-sky-50/70 pb-16 font-sans">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-white/75 backdrop-blur-2xl border-b border-blue-100/80 px-6 py-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/products')}
              className="w-10 h-10 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-600 flex items-center justify-center transition-colors"
              title="Back to Store"
            >
              <FiChevronLeft className="text-xl" />
            </button>
            <div>
              <h1 className="text-lg font-black text-gray-900">Admin Media & Product Dashboard</h1>
              <p className="text-[11px] font-semibold text-gray-500">
                Primary Cloud Storage: Google Drive API v3 • MongoDB Metadata Only
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {storageStatus && (
              <div
                className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border ${
                  storageStatus.configured
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                <FiHardDrive />
                <span>
                  {storageStatus.configured ? 'Google Drive Connected' : 'Configure Drive .env'}
                </span>
                <span className="ml-1 opacity-75">({storageStatus.totalMediaCount || 0} files)</span>
              </div>
            )}

            <button
              onClick={handleLogout}
              className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <FiLogOut />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 pt-6 space-y-6">
        {/* Progress & Alerts */}
        {isUploading && (
          <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 space-y-2">
            <div className="flex justify-between text-xs font-bold text-blue-900">
              <span>Uploading to Google Drive...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="w-full h-2.5 bg-blue-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {statusMessage && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
            <FiCheckCircle className="text-lg shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FiAlertCircle className="text-lg shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button onClick={() => setErrorMessage('')} className="text-red-500 hover:text-red-700">
              <FiX />
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 bg-white/70 backdrop-blur-xl p-1.5 rounded-2xl border border-blue-100 w-fit">
          <button
            onClick={() => setActiveTab('products')}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'products'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                : 'text-gray-600 hover:bg-blue-50'
            }`}
          >
            Product Management ({products.length})
          </button>
          <button
            onClick={() => setActiveTab('media')}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'media'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                : 'text-gray-600 hover:bg-blue-50'
            }`}
          >
            Google Drive Media Library ({mediaList.length})
          </button>
        </div>

        {/* TAB 1: PRODUCT MANAGEMENT */}
        {activeTab === 'products' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Create / Edit Product Card */}
            <form
              onSubmit={handleSaveProduct}
              className="lg:col-span-5 bg-white/80 backdrop-blur-xl border border-blue-100 rounded-3xl p-6 shadow-lg shadow-blue-500/5 space-y-4 h-fit"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-black text-gray-900">
                  {editingProductId ? 'Edit Product' : 'Create New Product'}
                </h2>
                {editingProductId && (
                  <button
                    type="button"
                    onClick={resetProductForm}
                    className="text-xs font-bold text-gray-500 hover:text-red-600"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="text-[11px] font-bold text-gray-600 uppercase">Product Name</label>
                  <input
                    required
                    value={prodForm.name}
                    onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                    placeholder="e.g. Premium Linen Shirt"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-600 uppercase">Price (₹)</label>
                  <input
                    required
                    type="number"
                    value={prodForm.price}
                    onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                    placeholder="999"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-600 uppercase">Original MRP (₹)</label>
                  <input
                    type="number"
                    value={prodForm.originalPrice}
                    onChange={(e) => setProdForm({ ...prodForm, originalPrice: e.target.value })}
                    placeholder="1499"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-600 uppercase">Category (Drive Folder)</label>
                  <select
                    value={prodForm.category}
                    onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-blue-500 bg-white"
                  >
                    <option value="Men">Men (PRODUCTS/MEN)</option>
                    <option value="Women">Women (PRODUCTS/WOMEN)</option>
                    <option value="Kids">Kids (PRODUCTS/KIDS)</option>
                    {categories
                      .filter((c) => !['Men', 'Women', 'Kids'].includes(c.name))
                      .map((c) => (
                        <option key={c._id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-600 uppercase">Sizes (Size:Stock)</label>
                  <input
                    value={prodForm.sizesText}
                    onChange={(e) => setProdForm({ ...prodForm, sizesText: e.target.value })}
                    placeholder="S:10, M:15, L:10"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-blue-500"
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-[11px] font-bold text-gray-600 uppercase">Description</label>
                  <textarea
                    required
                    rows={3}
                    value={prodForm.description}
                    onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                    placeholder="Fabric, fit, and styling details..."
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Multi-Image Upload & Previews */}
              <div className="pt-2 border-t border-gray-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-gray-800 flex items-center gap-1.5">
                    <FiImage className="text-blue-600" />
                    Product Images ({prodUploadedImages.length})
                  </span>
                  <label className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold cursor-pointer flex items-center gap-1">
                    <FiPlus />
                    <span>Upload Images</span>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      onChange={handleProductImagesSelect}
                      className="hidden"
                      disabled={isUploading}
                    />
                  </label>
                </div>

                {prodUploadedImages.length > 0 && (
                  <div className="grid grid-cols-3 gap-2.5">
                    {prodUploadedImages.map((img, idx) => (
                      <div key={img._id || idx} className="relative rounded-xl border border-blue-100 bg-gray-50 overflow-hidden group">
                        <MediaImage
                          src={img.thumbnailUrl || img.mediaUrl}
                          mediaId={img._id}
                          alt={img.fileName}
                          className="w-full h-24 object-cover"
                        />
                        <div className="p-1.5 bg-white text-[9px] text-gray-500 truncate">
                          {img.mimeType || 'image'} • {formatBytes(img.fileSize)}
                        </div>
                        <div className="absolute top-1 right-1 flex gap-1">
                          {img._id && (
                            <label
                              title="Replace Image"
                              className="w-6 h-6 rounded-full bg-white/90 text-blue-600 flex items-center justify-center cursor-pointer shadow"
                            >
                              <FiRefreshCw className="text-[11px]" />
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                                className="hidden"
                                onChange={(ev) => handleReplaceMedia(img._id, ev.target.files?.[0])}
                              />
                            </label>
                          )}
                          <button
                            type="button"
                            title="Remove Image"
                            onClick={() =>
                              img._id
                                ? handleDeleteMedia(img._id)
                                : setProdUploadedImages((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="w-6 h-6 rounded-full bg-white/90 text-red-600 flex items-center justify-center shadow"
                          >
                            <FiTrash2 className="text-[11px]" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Product Video Upload & Preview */}
              <div className="pt-2 border-t border-gray-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-gray-800 flex items-center gap-1.5">
                    <FiVideo className="text-indigo-600" />
                    Product Video (Optional)
                  </span>
                  <label className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold cursor-pointer flex items-center gap-1">
                    <FiUploadCloud />
                    <span>{prodUploadedVideo ? 'Replace Video' : 'Upload Video'}</span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      onChange={handleProductVideoSelect}
                      className="hidden"
                      disabled={isUploading}
                    />
                  </label>
                </div>

                {prodUploadedVideo && (
                  <div className="rounded-xl border border-indigo-100 bg-black/90 overflow-hidden">
                    <video
                      src={normalizeMediaUrl(prodUploadedVideo.mediaUrl)}
                      controls
                      className="w-full max-h-40"
                    />
                    <div className="px-3 py-2 bg-white flex items-center justify-between text-[11px] text-gray-600">
                      <span className="truncate">
                        {prodUploadedVideo.fileName} • {formatBytes(prodUploadedVideo.fileSize)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          prodUploadedVideo._id
                            ? handleDeleteMedia(prodUploadedVideo._id)
                            : setProdUploadedVideo(null)
                        }
                        className="text-red-600 font-bold hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isUploading}
                className="w-full py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-lg shadow-blue-500/25 active:scale-[0.99] transition-all disabled:opacity-60"
              >
                {editingProductId ? 'Save Product Updates' : 'Publish Product'}
              </button>
            </form>

            {/* Existing Products Table/Grid */}
            <div className="lg:col-span-7 space-y-4">
              <h2 className="text-base font-black text-gray-900">Store Products</h2>
              {products.length === 0 ? (
                <div className="p-10 text-center bg-white/70 rounded-3xl border border-blue-100 text-gray-500 text-sm">
                  No products yet. Upload product images & create your first product on the left.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {products.map((p) => (
                    <div
                      key={p._id}
                      className="bg-white/80 backdrop-blur-xl border border-blue-100 rounded-2xl p-3.5 flex gap-3.5 shadow-sm"
                    >
                      <MediaImage
                        src={p.thumbnailUrl || p.image}
                        mediaId={Array.isArray(p.mediaIds) ? p.mediaIds[0] : null}
                        alt={p.name}
                        className="w-20 h-24 rounded-xl object-cover shrink-0 bg-blue-50"
                      />
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <span className="text-[10px] font-extrabold uppercase text-blue-600">
                            {p.category}
                          </span>
                          <h3 className="text-sm font-bold text-gray-900 truncate">{p.name}</h3>
                          <p className="text-xs font-black text-gray-800 mt-0.5">
                            ₹{p.price}{' '}
                            {p.video && (
                              <span className="ml-1 text-[10px] font-bold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                                + Video
                              </span>
                            )}
                          </p>
                          <p className="text-[10px] text-gray-400 mt-1">
                            {(p.images || []).length} image(s) linked
                          </p>
                        </div>
                        <div className="flex gap-2 mt-2">
                          <button
                            onClick={() => handleEditProduct(p)}
                            className="px-3 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold flex items-center gap-1"
                          >
                            <FiEdit2 className="text-[11px]" /> Edit
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p._id)}
                            className="px-3 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold flex items-center gap-1"
                          >
                            <FiTrash2 className="text-[11px]" /> Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: GOOGLE DRIVE MEDIA LIBRARY */}
        {activeTab === 'media' && (
          <div className="space-y-6">
            {/* Direct Media Uploader */}
            <form
              onSubmit={handleLibraryUpload}
              className="bg-white/80 backdrop-blur-xl border border-blue-100 rounded-3xl p-6 shadow-lg shadow-blue-500/5 space-y-4"
            >
              <h2 className="text-base font-black text-gray-900">Upload Media to Google Drive</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-gray-600 uppercase">Media Type / Folder</label>
                  <select
                    value={selectedMediaType}
                    onChange={(e) => setSelectedMediaType(e.target.value)}
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white outline-none focus:border-blue-500"
                  >
                    {MEDIA_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedMediaType === 'product' && (
                  <div>
                    <label className="text-[11px] font-bold text-gray-600 uppercase">Product Subfolder</label>
                    <select
                      value={selectedMediaCategory}
                      onChange={(e) => setSelectedMediaCategory(e.target.value)}
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white outline-none focus:border-blue-500"
                    >
                      <option value="Men">PRODUCTS/MEN</option>
                      <option value="Women">PRODUCTS/WOMEN</option>
                      <option value="Kids">PRODUCTS/KIDS</option>
                    </select>
                  </div>
                )}

                {selectedMediaType === 'banner' && (
                  <div>
                    <label className="text-[11px] font-bold text-gray-600 uppercase">Banner Label</label>
                    <input
                      value={bannerTitle}
                      onChange={(e) => setBannerTitle(e.target.value)}
                      placeholder="e.g. Festive Combo Deal"
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-blue-500"
                    />
                    <label className="mt-2 flex items-center gap-2 text-xs text-gray-600 font-medium">
                      <input
                        type="checkbox"
                        checked={autoCreateBanner}
                        onChange={(e) => setAutoCreateBanner(e.target.checked)}
                      />
                      Publish immediately to customer homepage banner slider
                    </label>
                  </div>
                )}

                <div>
                  <label className="text-[11px] font-bold text-gray-600 uppercase">Select Files (Single or Multiple)</label>
                  <input
                    type="file"
                    multiple
                    accept={
                      selectedMediaType === 'video'
                        ? 'video/mp4,video/webm,video/quicktime'
                        : 'image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm'
                    }
                    onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
                    className="mt-1 w-full text-xs text-gray-600 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-blue-50 file:text-blue-700 file:font-bold"
                  />
                </div>
              </div>

              {selectedFiles.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedFiles.map((f, i) => (
                    <span
                      key={i}
                      className="text-[11px] font-semibold bg-blue-50 text-blue-800 px-3 py-1 rounded-full border border-blue-100"
                    >
                      {f.name} ({f.type || 'file'} • {formatBytes(f.size)})
                    </span>
                  ))}
                </div>
              )}

              <button
                type="submit"
                disabled={isUploading || selectedFiles.length === 0}
                className="px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-lg shadow-blue-500/25 disabled:opacity-50 flex items-center gap-2"
              >
                <FiUploadCloud className="text-base" />
                <span>Upload to Google Drive</span>
              </button>
            </form>

            {/* Filter Pills */}
            <div className="flex flex-wrap gap-2">
              {['all', 'product', 'video', 'banner', 'category', 'logo', 'about', 'website'].map((t) => (
                <button
                  key={t}
                  onClick={() => setMediaFilter(t)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold capitalize border transition-all ${
                    mediaFilter === t
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-blue-300'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Media Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredMedia.map((item) => {
                const isVideo = item.mimeType?.startsWith('video/');
                return (
                  <div
                    key={item._id}
                    className="bg-white/80 backdrop-blur-xl border border-blue-100 rounded-2xl overflow-hidden shadow-sm flex flex-col"
                  >
                    <div className="h-44 bg-gray-100 relative overflow-hidden">
                      {isVideo ? (
                        <video
                          src={normalizeMediaUrl(item.mediaUrl)}
                          controls
                          preload="metadata"
                          className="w-full h-full object-cover bg-black"
                        />
                      ) : (
                        <MediaImage
                          src={item.thumbnailUrl || item.mediaUrl}
                          mediaId={item._id}
                          alt={item.fileName}
                          className="w-full h-full object-cover"
                        />
                      )}
                      <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-bold">
                        {item.folder}
                      </span>
                    </div>

                    <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-xs font-bold text-gray-900 truncate" title={item.fileName}>
                          {item.fileName}
                        </p>
                        <p className="text-[10px] text-gray-500 font-medium mt-0.5">
                          {item.mimeType} • {formatBytes(item.fileSize)}
                        </p>
                        <p className="text-[10px] text-gray-400 font-mono truncate mt-0.5">
                          Drive ID: {item.driveFileId}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
                        <button
                          onClick={() => {
                            navigator.clipboard?.writeText(item.mediaUrl);
                            flashSuccess('Media URL copied!');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-[11px] font-bold flex items-center gap-1"
                        >
                          <FiCopy /> URL
                        </button>
                        <label className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer">
                          <FiRefreshCw /> Replace
                          <input
                            type="file"
                            className="hidden"
                            onChange={(ev) => handleReplaceMedia(item._id, ev.target.files?.[0])}
                          />
                        </label>
                        <button
                          onClick={() => handleDeleteMedia(item._id)}
                          className="ml-auto px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-[11px] font-bold flex items-center gap-1"
                        >
                          <FiTrash2 /> Delete
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminMediaPage;

import React, { useContext, useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  FiChevronLeft,
  FiChevronRight,
  FiHeart,
  FiShoppingBag,
  FiShare2,
  FiCheck,
  FiPlay
} from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import { ShopContext } from '../context/ShopContext';
import { AuthContext } from '../context/AuthContext';
import MediaImage, { normalizeMediaUrl } from '../components/MediaImage';

const formatSizeLabel = (rawSize) => {
  if (!rawSize) return '';
  const trimmed = rawSize.trim();
  if (
    trimmed.toLowerCase().includes('shirt') ||
    trimmed.toLowerCase().includes('pant') ||
    trimmed.toLowerCase().includes('hip')
  ) {
    return trimmed;
  }

  const s = trimmed.toUpperCase();
  if (s === 'S' || s === 'S-36' || s === '36') {
    return 'Shirts S 36 , pant 28 Hip size';
  }
  if (s === 'M' || s === 'M-38' || s === '38') {
    return 'Shirts M 38 , pant 30 Hip size';
  }
  if (s === 'L' || s === 'L-40' || s === '40') {
    return 'Shirts L 40 , pant 32 Hip size';
  }
  if (s === 'XL' || s === 'XL-42' || s === '42') {
    return 'Shirts XL 42 , pant 34 Hip size';
  }
  if (s === '2XL' || s === 'XXL' || s === 'XXL-44' || s === '2XL-44' || s === '44') {
    return 'Shirts 2Xl 44 , pant 36 Hip size';
  }
  if (s === '3XL' || s === 'XXXL' || s === 'XXXL-46' || s === '3XL-46' || s === '46') {
    return 'Shirts 3Xl 46 , pant 38 Hip size';
  }

  return rawSize;
};

const ProductDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useContext(AuthContext);
  const { products, addToCart, toggleWishlist, wishlist } = useContext(ShopContext);
  const [toastMessage, setToastMessage] = useState('');
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  const product = products.find((p) => p._id === id || p.id === parseInt(id));

  useEffect(() => {
    setActiveImageIndex(0);
    window.scrollTo(0, 0);
  }, [id]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 2500);
  };

  const handleShare = async () => {
    if (!product) return;
    const shareUrl = `${window.location.origin}/product/${product._id || product.id}`;
    const shareText = `Check out ${product.name} on 𝐋𝐨𝐯𝐞𝐥𝐲𝐨𝐮𝐭𝐟𝐢𝐭 — ₹${product.price}${product.originalPrice ? ` (MRP ₹${product.originalPrice})` : ''}\n${shareUrl}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: product.name,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }

    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
    window.open(whatsappUrl, '_blank');
  };

  const handleWhatsAppShare = () => {
    if (!product) return;
    const shareUrl = `${window.location.origin}/product/${product._id || product.id}`;
    const shareText = `Check out ${product.name} on 𝐋𝐨𝐯𝐞𝐥𝐲𝐨𝐮𝐭𝐟𝐢𝐭 — ₹${product.price}${product.originalPrice ? ` (MRP ₹${product.originalPrice})` : ''}\n${shareUrl}`;
    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
    window.open(whatsappUrl, '_blank');
  };

  const sizesInfo = React.useMemo(() => {
    if (!product || !product.sizes) return [];
    return product.sizes.map((s) => {
      if (typeof s === 'string') {
        return { size: s, stock: 5 };
      }
      return { size: s.size, stock: s.stock ?? 0 };
    });
  }, [product]);

  const mediaSlides = React.useMemo(() => {
    if (!product) return [];
    const slides = [];
    const rawImages =
      Array.isArray(product.images) && product.images.length > 0
        ? product.images.filter((img) => Boolean(img))
        : product.image
          ? [product.image]
          : [];

    const mediaIds = Array.isArray(product.mediaIds) ? product.mediaIds : [];
    rawImages.forEach((url, idx) => {
      const mId = mediaIds[idx];
      slides.push({
        type: 'image',
        url,
        mediaId: typeof mId === 'object' ? mId?._id : mId || null,
      });
    });

    if (product.video) {
      slides.push({
        type: 'video',
        url: normalizeMediaUrl(product.video),
        mediaId:
          typeof product.videoMediaId === 'object'
            ? product.videoMediaId?._id
            : product.videoMediaId || null,
      });
    }

    if (slides.length === 0) {
      slides.push({ type: 'image', url: '', mediaId: null });
    }
    return slides;
  }, [product]);

  const [selectedSize, setSelectedSize] = useState('');

  useEffect(() => {
    if (sizesInfo.length > 0) {
      const available = sizesInfo.find((s) => s.stock > 0);
      if (available) {
        setSelectedSize(available.size);
      } else {
        setSelectedSize(sizesInfo[0].size);
      }
    }
  }, [sizesInfo]);

  const handleBuyNow = () => {
    if (product) {
      addToCart({ ...product, selectedSize });
      if (!isAuthenticated) {
        navigate('/login?redirect=/checkout');
      } else {
        navigate('/checkout');
      }
    }
  };

  if (!product) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center px-6 text-center">
        <p className="text-sm text-neutral-500 mb-4">Product not found.</p>
        <button
          onClick={() => navigate('/products')}
          className="px-5 py-2.5 rounded-lg bg-neutral-900 text-white text-xs font-medium"
        >
          Back to Shop
        </button>
      </div>
    );
  }

  const isLiked = wishlist.some(
    (item) =>
      (product._id && item._id && item._id === product._id) ||
      (product.id && item.id && item.id === product.id)
  );

  const selectedSizeObj = sizesInfo.find((s) => s.size === selectedSize);
  const isActionDisabled = !selectedSize || (selectedSizeObj && selectedSizeObj.stock <= 0);
  const discountPct =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0;

  const relatedItems = products.filter(
    (p) =>
      p.category === product.category &&
      ((product._id && p._id && p._id !== product._id) ||
        (product.id && p.id && p.id !== product.id))
  );

  return (
    <div className="w-full min-h-screen bg-white pb-24">
      {/* Subtle Toast */}
      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-neutral-900 text-white px-4 py-2.5 rounded-lg text-xs font-medium shadow-lg flex items-center gap-2">
          <FiCheck className="text-emerald-400 text-sm" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Clean Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-100">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-neutral-800 hover:bg-neutral-100 transition-colors"
            aria-label="Go Back"
          >
            <FiChevronLeft className="text-xl" />
          </button>

          <span className="text-sm font-medium text-neutral-500 truncate max-w-[55%]">
            {product.category || 'Details'}
          </span>

          <div className="flex items-center gap-1">
            <button
              onClick={handleShare}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-neutral-800 hover:bg-neutral-100 transition-colors"
              title="Share"
              aria-label="Share product"
            >
              <FiShare2 className="text-[18px]" />
            </button>
            <button
              onClick={() => toggleWishlist(product)}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-neutral-800 hover:bg-neutral-100 transition-colors"
              title={isLiked ? 'Remove from Wishlist' : 'Add to Wishlist'}
              aria-label={isLiked ? 'Remove from Wishlist' : 'Add to Wishlist'}
            >
              <FiHeart className={`text-[19px] ${isLiked ? 'fill-red-500 text-red-500' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-5xl mx-auto md:px-4 md:pt-6">
        <div className="grid grid-cols-1 md:grid-cols-12 md:gap-10">
          {/* Left: Media Gallery */}
          <div className="md:col-span-6">
            <div className="w-full aspect-[3/4] max-h-[540px] bg-neutral-100 relative overflow-hidden md:rounded-xl flex items-center justify-center">
              {mediaSlides[activeImageIndex]?.type === 'video' ? (
                <video
                  key={mediaSlides[activeImageIndex].url}
                  src={mediaSlides[activeImageIndex].url}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <MediaImage
                  src={mediaSlides[activeImageIndex]?.url || product.image}
                  mediaId={mediaSlides[activeImageIndex]?.mediaId || null}
                  alt={`${product.name} - View ${activeImageIndex + 1}`}
                  eager={activeImageIndex === 0}
                  className="w-full h-full object-cover select-none"
                />
              )}

              {mediaSlides.length > 1 && (
                <>
                  <button
                    onClick={() =>
                      setActiveImageIndex((prev) =>
                        prev > 0 ? prev - 1 : mediaSlides.length - 1
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-neutral-900 flex items-center justify-center border border-neutral-200/80 hover:bg-white transition-colors z-10"
                    aria-label="Previous media"
                  >
                    <FiChevronLeft className="text-lg" />
                  </button>

                  <button
                    onClick={() =>
                      setActiveImageIndex((prev) =>
                        prev < mediaSlides.length - 1 ? prev + 1 : 0
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-neutral-900 flex items-center justify-center border border-neutral-200/80 hover:bg-white transition-colors z-10"
                    aria-label="Next media"
                  >
                    <FiChevronRight className="text-lg" />
                  </button>

                  <span className="absolute bottom-3 right-3 bg-black/65 text-white text-[11px] font-medium px-2.5 py-1 rounded-md">
                    {activeImageIndex + 1} / {mediaSlides.length}
                  </span>
                </>
              )}
            </div>

            {mediaSlides.length > 1 && (
              <div className="flex items-center gap-2.5 px-4 md:px-0 mt-3 overflow-x-auto scrollbar-hide pb-1">
                {mediaSlides.map((slide, idx) => {
                  const isActive = idx === activeImageIndex;
                  return (
                    <button
                      key={idx}
                      onClick={() => setActiveImageIndex(idx)}
                      className={`w-14 h-16 rounded-md overflow-hidden border transition-all flex-shrink-0 ${
                        isActive
                          ? 'border-neutral-900 ring-1 ring-neutral-900'
                          : 'border-neutral-200 opacity-70 hover:opacity-100'
                      }`}
                    >
                      {slide.type === 'video' ? (
                        <div className="w-full h-full bg-neutral-900 flex flex-col items-center justify-center text-white gap-0.5">
                          <FiPlay className="text-sm" />
                          <span className="text-[9px] font-medium">Video</span>
                        </div>
                      ) : (
                        <MediaImage
                          src={slide.url}
                          mediaId={slide.mediaId}
                          alt={`Thumbnail ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Details & Actions */}
          <div className="md:col-span-6 px-4 md:px-0 pt-5 md:pt-1">
            <p className="text-xs text-neutral-400 font-medium">{product.category}</p>
            <h1 className="text-xl sm:text-2xl font-semibold text-neutral-950 tracking-tight mt-1">
              {product.name}
            </h1>

            <div className="flex items-baseline gap-2.5 mt-3">
              <span className="text-2xl font-semibold text-neutral-950">₹{product.price}</span>
              {product.originalPrice > product.price && (
                <>
                  <span className="text-sm text-neutral-400 line-through">
                    ₹{product.originalPrice}
                  </span>
                  <span className="text-xs font-medium text-emerald-700">{discountPct}% off</span>
                </>
              )}
            </div>
            <p className="text-[11px] text-neutral-400 mt-1">Inclusive of all taxes</p>

            {/* Size Selector */}
            <div className="mt-6 pt-6 border-t border-neutral-100">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-neutral-900">Select Size</h2>
                <span className="text-xs text-neutral-400">Measurements shown per size</span>
              </div>

              <div className="flex flex-col gap-2">
                {sizesInfo.map(({ size, stock }) => {
                  const isSelected = selectedSize === size;
                  const isOutOfStock = stock <= 0;
                  const label = formatSizeLabel(size);
                  return (
                    <button
                      key={size}
                      disabled={isOutOfStock}
                      onClick={() => setSelectedSize(size)}
                      className={`w-full px-4 py-3 rounded-lg flex items-center justify-between text-sm transition-colors border text-left ${
                        isSelected
                          ? 'bg-neutral-900 text-white border-neutral-900'
                          : isOutOfStock
                            ? 'bg-neutral-50 text-neutral-400 border-neutral-200 cursor-not-allowed'
                            : 'bg-white text-neutral-900 border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      <span className={`font-medium ${isOutOfStock ? 'line-through' : ''}`}>
                        {label}
                      </span>
                      <span
                        className={`text-xs shrink-0 ml-3 ${
                          isSelected
                            ? 'text-neutral-300'
                            : isOutOfStock
                              ? 'text-neutral-400'
                              : 'text-neutral-500'
                        }`}
                      >
                        {stock > 0 ? `${stock} left` : 'Out of stock'}
                      </span>
                    </button>
                  );
                })}
                {sizesInfo.length === 0 && (
                  <p className="text-sm text-neutral-400">No sizes available for this item.</p>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-6 space-y-2.5">
              <div className="grid grid-cols-2 gap-3">
                <button
                  disabled={isActionDisabled}
                  onClick={() => {
                    addToCart({ ...product, selectedSize });
                    showToast('Added to bag');
                  }}
                  className={`py-3.5 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors border ${
                    isActionDisabled
                      ? 'bg-neutral-100 border-neutral-200 text-neutral-400 cursor-not-allowed'
                      : 'bg-white border-neutral-900 text-neutral-900 hover:bg-neutral-50'
                  }`}
                >
                  <FiShoppingBag className="text-base" />
                  <span>{isActionDisabled ? 'Out of Stock' : 'Add to Bag'}</span>
                </button>

                <button
                  disabled={isActionDisabled}
                  onClick={handleBuyNow}
                  className={`py-3.5 rounded-lg text-sm font-medium flex items-center justify-center transition-colors ${
                    isActionDisabled
                      ? 'bg-neutral-200 text-neutral-400 cursor-not-allowed'
                      : 'bg-neutral-900 text-white hover:bg-neutral-800'
                  }`}
                >
                  Buy Now
                </button>
              </div>

              <button
                onClick={handleWhatsAppShare}
                className="w-full py-3 rounded-lg border border-neutral-200 hover:border-neutral-400 text-neutral-700 text-xs font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <FaWhatsapp className="text-base text-emerald-600" />
                <span>Share on WhatsApp</span>
              </button>
            </div>

            {/* Description */}
            {product.description && (
              <div className="mt-6 pt-6 border-t border-neutral-100">
                <h2 className="text-sm font-semibold text-neutral-900 mb-2">Product Details</h2>
                <p className="text-sm text-neutral-600 leading-relaxed whitespace-pre-line">
                  {product.description}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Related Items */}
        {relatedItems.length > 0 && (
          <section className="mt-12 px-4 md:px-0 pt-8 border-t border-neutral-100">
            <h2 className="text-base font-semibold text-neutral-900 mb-4">You may also like</h2>
            <div className="flex gap-3.5 overflow-x-auto pb-2 scrollbar-hide">
              {relatedItems.map((item) => (
                <div
                  key={item._id || item.id}
                  onClick={() => navigate(`/product/${item._id || item.id}`)}
                  className="w-36 sm:w-44 shrink-0 cursor-pointer group"
                >
                  <div className="w-full aspect-[3/4] rounded-lg bg-neutral-100 overflow-hidden">
                    <MediaImage
                      src={item.thumbnailUrl || item.image}
                      mediaId={Array.isArray(item.mediaIds) ? item.mediaIds[0] : null}
                      alt={item.name}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                  </div>
                  <h3 className="text-xs font-medium text-neutral-900 truncate mt-2">
                    {item.name}
                  </h3>
                  <span className="text-xs font-semibold text-neutral-950">₹{item.price}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

export default ProductDetailPage;

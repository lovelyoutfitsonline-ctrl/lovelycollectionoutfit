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
  const { products, cart, addToCart, toggleWishlist, wishlist } = useContext(ShopContext);
  const [toast, setToast] = useState({ message: '', isWarning: false });
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  const product = products.find((p) => p._id === id || p.id === parseInt(id));

  useEffect(() => {
    setActiveImageIndex(0);
    window.scrollTo(0, 0);
  }, [id]);

  const showToast = (msg, isWarning = false) => {
    setToast({ message: msg, isWarning });
    setTimeout(() => setToast({ message: '', isWarning: false }), 2600);
  };

  const handleShare = async () => {
    if (!product) return;
    const shareUrl = `${window.location.origin}/product/${product._id || product.id}`;
    const shareText = `Check out ${product.name} on 𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒 — ₹${product.price}${product.originalPrice ? ` (MRP ₹${product.originalPrice})` : ''}\n${shareUrl}`;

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
    const shareText = `Check out ${product.name} on 𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒 — ₹${product.price}${product.originalPrice ? ` (MRP ₹${product.originalPrice})` : ''}\n${shareUrl}`;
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
      setSelectedSize((prev) => {
        const prevEntry = prev ? sizesInfo.find((s) => s.size === prev) : null;
        if (prevEntry && prevEntry.stock > 0) return prev;
        const available = sizesInfo.find((s) => s.stock > 0);
        if (available) return available.size;
        return prevEntry ? prev : sizesInfo[0].size;
      });
    }
  }, [sizesInfo]);

  const selectedSizeObj = sizesInfo.find((s) => s.size === selectedSize);
  const availableStock = selectedSizeObj ? selectedSizeObj.stock : 0;
  const inCartQty = React.useMemo(() => {
    if (!product || !selectedSize) return 0;
    const targetId = String(product._id || product.id || '');
    const found = (cart || []).find(
      (c) =>
        String(c._id || c.id || c.productId || '') === targetId &&
        String(c.selectedSize || '').trim().toLowerCase() === selectedSize.trim().toLowerCase()
    );
    return found ? Number(found.quantity) || 1 : 0;
  }, [cart, product, selectedSize]);

  const isActionDisabled = !selectedSize || (selectedSizeObj && selectedSizeObj.stock <= 0);
  const atMaxStockInBag = !isActionDisabled && availableStock > 0 && inCartQty >= availableStock;

  const handleAddToBag = () => {
    if (!product || isActionDisabled) {
      showToast('This item is out of stock.', true);
      return;
    }
    const res = addToCart({ ...product, selectedSize });
    showToast(res?.message || 'Added to bag', !res?.ok);
  };

  const handleBuyNow = () => {
    if (!product || isActionDisabled) {
      showToast('This item is out of stock.', true);
      return;
    }
    // If customer already has this item in bag (e.g. 1 of 1 stock), go directly to checkout without exceeding stock
    if (inCartQty <= 0) {
      const res = addToCart({ ...product, selectedSize });
      if (!res?.ok) {
        showToast(res?.message || 'Unable to add item.', true);
        return;
      }
    }
    if (!isAuthenticated) {
      navigate('/login?redirect=/checkout');
    } else {
      navigate('/checkout');
    }
  };

  if (!product) {
    return (
      <div className="min-h-screen bg-[#0A1326] flex flex-col items-center justify-center px-6 text-center">
        <p className="text-sm text-[#D9CFAF] mb-4">Product not found.</p>
        <button
          onClick={() => navigate('/products')}
          className="px-5 py-2.5 rounded-lg gold-btn text-xs font-bold"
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
    <div className="w-full min-h-screen bg-transparent pb-36 md:pb-24">
      {/* Subtle Toast */}
      {toast.message && (
        <div
          className={`fixed top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg text-xs font-semibold shadow-lg flex items-center gap-2 border ${
            toast.isWarning
              ? 'bg-rose-950/95 border-rose-400/70 text-rose-100'
              : 'bg-[#111E38] border-[#E3C070]/70 text-[#F6F2E9]'
          }`}
        >
          {!toast.isWarning && <FiCheck className="text-[#E3C070] text-sm shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Clean Sticky Header */}
      <header className="sticky top-0 z-40 bg-[#0B152B]/95 backdrop-blur-md border-b border-[#D4AF63]/45">
        <div className="max-w-5xl mx-auto px-4 h-[52px] flex items-center justify-between">
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-[#E3C070] hover:bg-[#162647] transition-colors"
            aria-label="Go Back"
          >
            <FiChevronLeft className="text-xl" />
          </button>

          <span className="text-[15.5px] font-bold tracking-wide gold-text truncate max-w-[55%]">
            Product Detail
          </span>

          <div className="flex items-center gap-0.5">
            <button
              onClick={handleShare}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#E3C070] hover:bg-[#162647] transition-colors"
              title="Share"
              aria-label="Share product"
            >
              <FiShare2 className="text-[17px]" />
            </button>
            <button
              onClick={() => toggleWishlist(product)}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#E3C070] hover:bg-[#162647] transition-colors"
              title={isLiked ? 'Remove from Wishlist' : 'Add to Wishlist'}
              aria-label={isLiked ? 'Remove from Wishlist' : 'Add to Wishlist'}
            >
              <FiHeart className={`text-[18px] ${isLiked ? 'fill-[#E3C070] text-[#E3C070]' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-5xl mx-auto md:px-4 md:pt-6">
        <div className="grid grid-cols-1 md:grid-cols-12 md:gap-10">
          {/* Left: Compact Media Frame with Overlaid Bottom Thumbnails */}
          <div className="md:col-span-6">
            <div className="w-full h-[250px] sm:h-[320px] md:h-[460px] bg-[#111E38] border-b md:border border-[#D4AF63]/45 relative overflow-hidden md:rounded-xl flex items-center justify-center">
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
                  className="w-full h-full object-contain md:object-cover select-none"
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
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#0A1326]/85 backdrop-blur-sm text-[#E3C070] flex items-center justify-center border border-[#D4AF63]/70 hover:bg-[#0A1326] transition-colors z-10"
                    aria-label="Previous media"
                  >
                    <FiChevronLeft className="text-base" />
                  </button>

                  <button
                    onClick={() =>
                      setActiveImageIndex((prev) =>
                        prev < mediaSlides.length - 1 ? prev + 1 : 0
                      )
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#0A1326]/85 backdrop-blur-sm text-[#E3C070] flex items-center justify-center border border-[#D4AF63]/70 hover:bg-[#0A1326] transition-colors z-10"
                    aria-label="Next media"
                  >
                    <FiChevronRight className="text-base" />
                  </button>

                  {/* Floating Thumbnail Strip Overlaid Near Bottom of Photo */}
                  <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-center gap-2 z-10 overflow-x-auto scrollbar-hide">
                    {mediaSlides.map((slide, idx) => {
                      const isActive = idx === activeImageIndex;
                      return (
                        <button
                          key={idx}
                          onClick={() => setActiveImageIndex(idx)}
                          className={`w-11 h-11 rounded-md overflow-hidden border-2 bg-[#0D1830] shadow-sm transition-all flex-shrink-0 ${isActive
                            ? 'border-[#E3C070] scale-105 shadow-[0_0_10px_rgba(227,192,112,0.7)]'
                            : 'border-[#D4AF63]/45 opacity-80 hover:opacity-100'
                            }`}
                          aria-label={`View media ${idx + 1}`}
                        >
                          {slide.type === 'video' ? (
                            <div className="w-full h-full bg-[#0A1326] flex items-center justify-center text-[#E3C070]">
                              <FiPlay className="text-xs" />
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
                </>
              )}
            </div>
          </div>

          {/* Right: Immediately Visible Compact Product Details */}
          <div className="md:col-span-6 px-4 md:px-0 pt-3.5 md:pt-1">
            {product.category && (
              <p className="text-[11.5px] text-[#C8AD72] font-semibold uppercase tracking-wider">
                {product.category}
              </p>
            )}
            <h1 className="text-[18px] sm:text-xl font-bold text-[#F6F2E9] tracking-[-0.01em] leading-snug mt-0.5">
              {product.name}
            </h1>

            {/* Price & Stock Summary Row */}
            <div className="flex items-center justify-between gap-3 mt-2">
              <div className="flex items-baseline gap-2">
                <span className="text-[20px] font-bold text-[#E3C070] tabular-nums">
                  ₹{product.price}
                </span>
                {product.originalPrice > product.price && (
                  <>
                    <span className="text-xs text-[#8E9BB5] line-through tabular-nums">
                      ₹{product.originalPrice}
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-400">
                      {discountPct}% off
                    </span>
                  </>
                )}
              </div>

              {selectedSizeObj && (
                <span
                  className={`text-[11.5px] font-medium ${selectedSizeObj.stock > 0 ? 'text-[#C8AD72]' : 'text-red-400'
                    }`}
                >
                  {selectedSizeObj.stock > 0
                    ? `${selectedSizeObj.stock} in stock`
                    : 'Out of stock'}
                </span>
              )}
            </div>

            {/* Inline Compact Size Selector */}
            <div className="mt-3.5 pt-3.5 border-t border-[#D4AF63]/25">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[12.5px] font-semibold text-[#E3C070] shrink-0">
                  Size:
                </span>
                {sizesInfo.map(({ size, stock }) => {
                  const isSelected = selectedSize === size;
                  const isOutOfStock = stock <= 0;
                  return (
                    <button
                      key={size}
                      disabled={isOutOfStock}
                      onClick={() => setSelectedSize(size)}
                      className={`min-w-[38px] h-9 px-2.5 rounded-md text-[12.5px] font-semibold transition-colors border tabular-nums ${isSelected
                        ? 'bg-[#E3C070] text-[#0A1326] border-[#E3C070] shadow-[0_0_10px_rgba(227,192,112,0.4)]'
                        : isOutOfStock
                          ? 'bg-[#111E38]/50 text-[#5C6A85] border-[#D4AF63]/20 line-through cursor-not-allowed'
                          : 'bg-[#111E38] text-[#F6F2E9] border-[#D4AF63]/45 hover:border-[#E3C070]'
                        }`}
                    >
                      {size}
                    </button>
                  );
                })}
                {sizesInfo.length === 0 && (
                  <span className="text-xs text-[#8E9BB5]">No sizes available</span>
                )}
              </div>

              {selectedSize && (
                <p className="text-[11.5px] text-[#C8AD72] mt-2">
                  Fit guide: {formatSizeLabel(selectedSize)}
                </p>
              )}
            </div>

            {/* Description */}
            <div className="mt-3.5 pt-3.5 border-t border-[#D4AF63]/25">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-[13.5px] font-bold text-[#E3C070]">Description</h2>
                <button
                  onClick={handleWhatsAppShare}
                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#D9CFAF] hover:text-[#F3D998] transition-colors"
                >
                  <FaWhatsapp className="text-sm text-emerald-400" />
                  <span>Share</span>
                </button>
              </div>
              <p className="text-[13px] text-[#C8D0E0] leading-relaxed whitespace-pre-line">
                {product.description || 'Quality apparel curated by 𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒.'}
              </p>
            </div>

            {/* Desktop Inline Actions */}
            <div className="hidden md:grid grid-cols-2 gap-3 mt-6">
              <button
                disabled={isActionDisabled}
                onClick={handleAddToBag}
                className={`py-3 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors border ${
                  isActionDisabled
                    ? 'bg-rose-950/40 border-rose-500/35 text-rose-300/80 cursor-not-allowed'
                    : atMaxStockInBag
                      ? 'bg-[#162647] border-[#D4AF63]/60 text-[#F3D998]'
                      : 'bg-[#111E38] border-[#E3C070] text-[#E3C070] hover:bg-[#192B4D]'
                }`}
              >
                <FiShoppingBag className="text-base" />
                <span>
                  {isActionDisabled
                    ? 'Out of Stock'
                    : atMaxStockInBag
                      ? `In Bag (${inCartQty}/${availableStock})`
                      : 'Add to Bag'}
                </span>
              </button>

              <button
                disabled={isActionDisabled}
                onClick={handleBuyNow}
                className={`py-3 rounded-lg text-sm font-bold flex items-center justify-center transition-all ${isActionDisabled
                  ? 'bg-[#1B2A47] text-[#5C6A85] cursor-not-allowed'
                  : 'gold-btn'
                  }`}
              >
                {isActionDisabled ? 'Out of Stock' : 'Buy Now'}
              </button>
            </div>
          </div>
        </div>

        {/* Related Items */}
        {relatedItems.length > 0 && (
          <section className="mt-8 px-4 md:px-0 pt-6 border-t border-[#D4AF63]/25">
            <h2 className="text-sm font-bold text-[#E3C070] mb-3">You may also like</h2>
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
              {relatedItems.map((item) => (
                <div
                  key={item._id || item.id}
                  onClick={() => navigate(`/product/${item._id || item.id}`)}
                  className="w-32 sm:w-40 shrink-0 cursor-pointer group gold-card rounded-xl p-1.5"
                >
                  <div className="w-full aspect-[3/4] rounded-lg bg-[#0D1830] overflow-hidden">
                    <MediaImage
                      src={item.thumbnailUrl || item.image}
                      mediaId={Array.isArray(item.mediaIds) ? item.mediaIds[0] : null}
                      alt={item.name}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                  </div>
                  <h3 className="text-xs font-semibold text-[#F6F2E9] truncate mt-1.5 px-1">
                    {item.name}
                  </h3>
                  <span className="text-xs font-bold text-[#E3C070] tabular-nums px-1">
                    ₹{item.price}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky Bottom Purchase Bar (Price + Add to Bag + Buy Now) */}
      <div className="md:hidden fixed bottom-16 inset-x-0 z-40 bg-[#0B152B]/95 backdrop-blur-md border-t border-[#D4AF63]/45">
        <div className="max-w-lg mx-auto px-4 h-[60px] flex items-center justify-between gap-3">
          <div className="shrink-0">
            <p className="text-[10.5px] text-[#C8AD72] leading-none">Price</p>
            <p className="text-[17px] font-bold text-[#E3C070] tabular-nums leading-tight mt-0.5">
              ₹{product.price}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-1 max-w-[240px]">
            <button
              disabled={isActionDisabled}
              onClick={handleAddToBag}
              className={`flex-1 h-10 rounded-lg text-[12.5px] font-semibold flex items-center justify-center gap-1.5 border transition-colors ${
                isActionDisabled
                  ? 'bg-rose-950/40 border-rose-500/35 text-rose-300/80 cursor-not-allowed'
                  : atMaxStockInBag
                    ? 'bg-[#162647] border-[#D4AF63]/60 text-[#F3D998]'
                    : 'bg-[#111E38] border-[#E3C070] text-[#E3C070] active:bg-[#192B4D]'
              }`}
            >
              <FiShoppingBag className="text-xs" />
              <span>
                {isActionDisabled
                  ? 'Sold Out'
                  : atMaxStockInBag
                    ? `In Bag (${inCartQty})`
                    : 'Add Bag'}
              </span>
            </button>

            <button
              disabled={isActionDisabled}
              onClick={handleBuyNow}
              className={`flex-1 h-10 rounded-lg text-[12.5px] font-bold flex items-center justify-center transition-all ${isActionDisabled
                ? 'bg-[#1B2A47] text-[#5C6A85] cursor-not-allowed'
                : 'gold-btn'
                }`}
            >
              {isActionDisabled ? 'Out of Stock' : 'Buy Now'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetailPage;

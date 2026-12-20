import React, { useContext, useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  FiSearch,
  FiBell,
  FiHeart,
  FiShoppingBag,
  FiShare2,
  FiCheck,
  FiMenu,
  FiX,
  FiInfo,
  FiMessageSquare,
  FiPackage,
  FiUser
} from 'react-icons/fi';
import { FaWhatsapp, FaInstagram } from 'react-icons/fa';
import { ShopContext } from '../context/ShopContext';
import { AuthContext } from '../context/AuthContext';
import BannerSlider from '../components/BannerSlider';
import MediaImage from '../components/MediaImage';

const logo = '/image_imgupscaler.ai_V1_Fast__2K-removebg-preview-Photoroom.png';

const ProductsPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const offerFilter = searchParams.get('offer');
  const { user, isAuthenticated } = useContext(AuthContext);
  const {
    products,
    categories,
    addToCart,
    wishlist,
    toggleWishlist,
    searchQuery,
    setSearchQuery,
    unreadCount,
    refetchProducts
  } = useContext(ShopContext);
  const [activeCategory, setActiveCategory] = useState('All');
  const [toastMessage, setToastMessage] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 2500);
  };

  const handleShareItem = async (e, item) => {
    if (e) e.stopPropagation();
    const shareUrl = `${window.location.origin}/product/${item._id || item.id}`;
    const shareText = `Check out ${item.name} on 𝐋𝐨𝐯𝐞𝐥𝐲𝐨𝐮𝐭𝐟𝐢𝐭 — ₹${item.price}${item.originalPrice ? ` (MRP ₹${item.originalPrice})` : ''}\n${shareUrl}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: item.name, text: shareText, url: shareUrl });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }

    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`, '_blank');
  };

  useEffect(() => {
    if (refetchProducts) refetchProducts();
  }, []);

  useEffect(() => {
    if (offerFilter) setActiveCategory('All');
  }, [offerFilter]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    if (menuOpen) window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  const filteredProducts = products.filter((product) => {
    const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === 'All' || product.category === activeCategory;
    const matchesOffer = !offerFilter || product.combo_group === offerFilter;
    return matchesSearch && matchesCategory && matchesOffer;
  });

  return (
    <div className="w-full min-h-screen bg-white pb-24">
      {/* Subtle Toast */}
      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-neutral-900 text-white px-4 py-2.5 rounded-lg text-xs font-medium shadow-lg flex items-center gap-2">
          <FiCheck className="text-emerald-400 text-sm" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Glassmorphism Three-Line Menu (Logo & Name Only) */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-[60] flex justify-end bg-black/15"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="w-64 max-w-[75vw] h-full bg-white/50 backdrop-blur-2xl border-l border-white/70 shadow-[-8px_0_32px_rgba(0,0,0,0.08)] flex flex-col p-6"
            style={{ WebkitBackdropFilter: 'blur(24px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end mb-8">
              <button
                onClick={() => setMenuOpen(false)}
                className="w-9 h-9 rounded-full bg-white/60 hover:bg-white/90 border border-white/70 flex items-center justify-center text-neutral-800 transition-colors"
                aria-label="Close Menu"
              >
                <FiX className="text-lg" />
              </button>
            </div>

            <nav className="flex flex-col gap-1.5">
              <button
                onClick={() => {
                  setMenuOpen(false);
                  navigate(isAuthenticated ? '/profile' : '/login');
                }}
                className="w-full flex items-center gap-4 px-3.5 py-3 rounded-xl hover:bg-white/55 transition-colors text-left"
              >
                <FiUser className="text-[21px] text-neutral-900 shrink-0" />
                <span className="text-[15px] font-medium text-neutral-900 truncate">
                  {isAuthenticated && user?.username ? `@${user.username}` : 'Sign In'}
                </span>
              </button>

              <button
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/notifications');
                }}
                className="w-full flex items-center gap-4 px-3.5 py-3 rounded-xl hover:bg-white/55 transition-colors text-left"
              >
                <span className="relative flex items-center justify-center">
                  <FiBell className="text-[22px] text-neutral-900" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-red-500 rounded-full ring-2 ring-white" />
                  )}
                </span>
                <span className="text-[15px] font-medium text-neutral-900">Notifications</span>
              </button>

              <button
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/feedback');
                }}
                className="w-full flex items-center gap-4 px-3.5 py-3 rounded-xl hover:bg-white/55 transition-colors text-left"
              >
                <FiMessageSquare className="text-[21px] text-neutral-900" />
                <span className="text-[15px] font-medium text-neutral-900">Customer Feedback</span>
              </button>

              <button
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/customer-orders');
                }}
                className="w-full flex items-center gap-4 px-3.5 py-3 rounded-xl hover:bg-white/55 transition-colors text-left"
              >
                <FiPackage className="text-[21px] text-neutral-900" />
                <span className="text-[15px] font-medium text-neutral-900">Customer Orders</span>
              </button>

              <a
                href="https://chat.whatsapp.com/CwdrdHZ5XYsK8DMOikyws0"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="w-full flex items-center gap-4 px-3.5 py-3 rounded-xl hover:bg-white/55 transition-colors"
              >
                <FaWhatsapp className="text-[22px] text-emerald-600" />
                <span className="text-[15px] font-medium text-neutral-900">WhatsApp</span>
              </a>

              <a
                href="https://www.instagram.com/lovely_mens_collection?igsh=MWpoMnVlczRyOHE2Nw=="
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="w-full flex items-center gap-4 px-3.5 py-3 rounded-xl hover:bg-white/55 transition-colors"
              >
                <FaInstagram className="text-[22px] text-pink-600" />
                <span className="text-[15px] font-medium text-neutral-900">Instagram</span>
              </a>

              <button
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/about');
                }}
                className="w-full flex items-center gap-4 px-3.5 py-3 rounded-xl hover:bg-white/55 transition-colors text-left"
              >
                <FiInfo className="text-[22px] text-neutral-800" />
                <span className="text-[15px] font-medium text-neutral-900">About</span>
              </button>
            </nav>
          </div>
        </div>
      )}

      {/* Clean Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-100">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div
            className="flex items-center gap-2.5 cursor-pointer"
            onClick={() => {
              setActiveCategory('All');
              navigate('/products');
            }}
          >
            <div className="w-10 h-10 flex items-center justify-center overflow-hidden shrink-0">
              <img src={logo} alt="Lovely Outfits" className="w-full h-full object-contain scale-[1.8]" />
            </div>
            <span className="text-[19px] tracking-wide text-neutral-900">
              𝐋𝐨𝐯𝐞𝐥𝐲𝐨𝐮𝐭𝐟𝐢𝐭
            </span>
          </div>

          <button
            onClick={() => setMenuOpen(true)}
            className="relative p-2 text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors"
            title="Menu"
            aria-label="Open Menu"
          >
            <FiMenu className="text-[22px]" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full ring-2 ring-white" />
            )}
          </button>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 pt-4 space-y-6">
        {/* Minimal Search Input */}
        <div className="relative">
          <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 text-base pointer-events-none" />
          <input
            type="text"
            placeholder="Search shirts, trousers, combos..."
            className="w-full h-11 pl-10 pr-4 bg-neutral-100/80 border border-transparent focus:bg-white focus:border-neutral-300 rounded-lg text-sm text-neutral-900 placeholder-neutral-400 outline-none transition-colors"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
            >
              <FiX className="text-base" />
            </button>
          )}
        </div>

        {/* Hero Banner */}
        <BannerSlider />

        {/* Categories */}
        {categories.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-neutral-900">Categories</h2>
              {activeCategory !== 'All' && (
                <button
                  onClick={() => setActiveCategory('All')}
                  className="text-xs font-medium text-neutral-500 hover:text-neutral-900 underline underline-offset-2"
                >
                  View all
                </button>
              )}
            </div>
            <div className="flex gap-3.5 overflow-x-auto pb-1 scrollbar-hide">
              <button
                onClick={() => setActiveCategory('All')}
                className="flex flex-col items-center gap-1.5 min-w-[64px]"
              >
                <div
                  className={`w-14 h-14 rounded-full flex items-center justify-center text-xs font-semibold border transition-colors ${
                    activeCategory === 'All'
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                  }`}
                >
                  All
                </div>
                <span
                  className={`text-[11px] ${
                    activeCategory === 'All' ? 'font-semibold text-neutral-900' : 'text-neutral-500'
                  }`}
                >
                  All
                </span>
              </button>

              {categories.map((cat, idx) => {
                const isSelected = activeCategory === cat.name;
                return (
                  <button
                    key={cat._id || idx}
                    onClick={() => setActiveCategory(cat.name)}
                    className="flex flex-col items-center gap-1.5 min-w-[64px]"
                  >
                    <div
                      className={`w-14 h-14 rounded-full p-[2px] border transition-colors ${
                        isSelected ? 'border-neutral-900' : 'border-neutral-200'
                      }`}
                    >
                      <MediaImage
                        src={cat.image}
                        mediaId={cat.mediaId || null}
                        alt={cat.name}
                        className="w-full h-full rounded-full object-cover"
                      />
                    </div>
                    <span
                      className={`text-[11px] truncate max-w-[68px] ${
                        isSelected ? 'font-semibold text-neutral-900' : 'text-neutral-500'
                      }`}
                    >
                      {cat.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Active Offer Filter Strip */}
        {offerFilter && (
          <div className="flex items-center justify-between bg-neutral-900 text-white px-4 py-3 rounded-lg">
            <span className="text-xs font-medium">
              Offer: {offerFilter === 'COMBO300' ? 'Any 4 Shirts for ₹999' : 'Any 3 Items for ₹500'}
            </span>
            <button
              onClick={() => navigate('/products')}
              className="text-xs font-semibold text-neutral-300 hover:text-white underline underline-offset-2"
            >
              Clear
            </button>
          </div>
        )}

        {/* Products Grid */}
        <section>
          <div className="flex items-baseline justify-between mb-3.5">
            <h2 className="text-base font-semibold text-neutral-900">
              {searchQuery
                ? 'Search Results'
                : offerFilter
                  ? offerFilter === 'COMBO300'
                    ? '4 for ₹999 Collection'
                    : '3 for ₹500 Collection'
                  : activeCategory === 'All'
                    ? 'New Arrivals'
                    : activeCategory}
            </h2>
            <span className="text-xs text-neutral-400">{filteredProducts.length} items</span>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="py-16 text-center border border-dashed border-neutral-200 rounded-xl">
              <p className="text-sm text-neutral-500">
                {products.length === 0
                  ? 'No products available yet.'
                  : 'No products matched your filter.'}
              </p>
              {(searchQuery || activeCategory !== 'All' || offerFilter) && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setActiveCategory('All');
                    navigate('/products');
                  }}
                  className="mt-3 text-xs font-semibold text-neutral-900 underline underline-offset-4"
                >
                  Reset filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-3.5 gap-y-6">
              {filteredProducts.map((item) => {
                const isLiked = wishlist.some(
                  (p) =>
                    (item._id && p._id && p._id === item._id) ||
                    (item.id && p.id && p.id === item.id)
                );
                const discountPct =
                  item.originalPrice && item.originalPrice > item.price
                    ? Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)
                    : 0;

                const availSizes = (item.sizes || [])
                  .map((s) => (typeof s === 'string' ? { size: s, stock: 5 } : s))
                  .filter((s) => s && s.size && s.stock > 0)
                  .map((s) => s.size);

                return (
                  <article key={item._id || item.id} className="group flex flex-col">
                    {/* Portrait 3:4 Fashion Photo */}
                    <div className="w-full aspect-[3/4] rounded-lg bg-neutral-100 relative overflow-hidden">
                      <MediaImage
                        src={item.thumbnailUrl || item.image}
                        mediaId={Array.isArray(item.mediaIds) ? item.mediaIds[0] : null}
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 cursor-pointer"
                        onClick={() => navigate(`/product/${item._id || item.id}`)}
                      />

                      {/* Minimal Top-Right Controls */}
                      <div className="absolute top-2 right-2 flex flex-col gap-1.5 z-10">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleWishlist(item);
                          }}
                          className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center text-neutral-800 hover:bg-white transition-colors"
                          aria-label={isLiked ? 'Remove from Wishlist' : 'Add to Wishlist'}
                        >
                          <FiHeart className={`text-sm ${isLiked ? 'fill-red-500 text-red-500' : ''}`} />
                        </button>
                        <button
                          onClick={(e) => handleShareItem(e, item)}
                          className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center text-neutral-800 hover:bg-white transition-colors"
                          aria-label="Share product"
                        >
                          <FiShare2 className="text-xs" />
                        </button>
                      </div>

                      {item.video && (
                        <span className="absolute bottom-2 left-2 bg-black/70 text-white text-[10px] font-medium px-2 py-0.5 rounded">
                          Video
                        </span>
                      )}
                    </div>

                    {/* Editorial Product Metadata */}
                    <div className="pt-2.5 flex flex-col flex-grow justify-between">
                      <div
                        className="cursor-pointer"
                        onClick={() => navigate(`/product/${item._id || item.id}`)}
                      >
                        <p className="text-[11px] text-neutral-400 font-medium">{item.category}</p>
                        <h3 className="text-[13px] font-medium text-neutral-900 truncate mt-0.5">
                          {item.name}
                        </h3>

                        <div className="flex items-baseline gap-1.5 mt-1">
                          <span className="text-[14px] font-semibold text-neutral-950">₹{item.price}</span>
                          {item.originalPrice > item.price && (
                            <span className="text-[11px] text-neutral-400 line-through">
                              ₹{item.originalPrice}
                            </span>
                          )}
                          {discountPct > 0 && (
                            <span className="text-[11px] text-emerald-700 font-medium">
                              {discountPct}% off
                            </span>
                          )}
                        </div>

                        {availSizes.length > 0 && (
                          <p className="text-[11px] text-neutral-400 mt-1 truncate">
                            {availSizes.slice(0, 4).join(' · ')}
                            {availSizes.length > 4 ? ` +${availSizes.length - 4}` : ''}
                          </p>
                        )}
                      </div>

                      <button
                        onClick={() => {
                          addToCart(item);
                          showToast('Added to bag');
                        }}
                        className="mt-2.5 w-full py-2 rounded-lg border border-neutral-200 hover:border-neutral-900 hover:bg-neutral-900 hover:text-white text-neutral-900 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <FiShoppingBag className="text-xs" />
                        <span>Add to Bag</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default ProductsPage;

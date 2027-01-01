import React, { useContext, useState, useEffect, useRef } from 'react';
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
  FiUser,
  FiHeadphones
} from 'react-icons/fi';
import { FaWhatsapp, FaInstagram } from 'react-icons/fa';
import { ShopContext } from '../context/ShopContext';
import { AuthContext } from '../context/AuthContext';
import BannerSlider from '../components/BannerSlider';
import MediaImage from '../components/MediaImage';
import {
  getFirstAvailableSize,
  getTotalProductStock,
  isProductOutOfStock,
} from '../utils/stockUtils';

const logo = '/lovely-eagle.png';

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
    loading
  } = useContext(ShopContext);
  const [activeCategory, setActiveCategory] = useState('All');
  const [toast, setToast] = useState({ message: '', isWarning: false });
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef(null);

  const showToast = (msg, isWarning = false) => {
    setToast({ message: msg, isWarning });
    setTimeout(() => setToast({ message: '', isWarning: false }), 2600);
  };

  const handleShareItem = async (e, item) => {
    if (e) e.stopPropagation();
    const shareUrl = `${window.location.origin}/product/${item._id || item.id}`;
    const shareText = `Check out ${item.name} on 𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒 — ₹${item.price}${item.originalPrice ? ` (MRP ₹${item.originalPrice})` : ''}\n${shareUrl}`;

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
    if (offerFilter) setActiveCategory('All');
  }, [offerFilter]);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 60);
    }
  }, [searchOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setSearchOpen(false);
      }
    };
    if (menuOpen || searchOpen) window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen, searchOpen]);

  const filteredProducts = products.filter((product) => {
    const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === 'All' || product.category === activeCategory;
    const matchesOffer = !offerFilter || product.combo_group === offerFilter;
    return matchesSearch && matchesCategory && matchesOffer;
  });

  return (
    <div className="w-full min-h-screen bg-transparent pb-24">
      {/* Subtle Luxury Toast */}
      {toast.message && (
        <div
          className={`fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg text-xs font-semibold shadow-[0_8px_28px_rgba(0,0,0,0.5)] flex items-center gap-2 border ${toast.isWarning
            ? 'bg-rose-950/95 border-rose-400/70 text-rose-100'
            : 'bg-[#111E38] border-[#E3C070]/70 text-[#F6F2E9]'
            }`}
        >
          {!toast.isWarning && <FiCheck className="text-[#E3C070] text-sm shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Frosted Midnight Navy Glassmorphism Menu (Logo & Name Only) */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-[60] flex justify-end bg-black/45"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="w-64 max-w-[75vw] h-full overflow-y-auto bg-[#0B152B]/80 backdrop-blur-2xl border-l border-[#D4AF63]/45 shadow-[-10px_0_36px_rgba(0,0,0,0.45)] flex flex-col p-6"
            style={{ WebkitBackdropFilter: 'blur(24px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end mb-8">
              <button
                onClick={() => setMenuOpen(false)}
                className="w-9 h-9 rounded-full bg-[#132240]/80 hover:bg-[#1B2F57] border border-[#D4AF63]/50 flex items-center justify-center text-[#E3C070] transition-colors"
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
                className="w-full flex items-center gap-4 px-3.5 py-3 rounded-xl hover:bg-[#D4AF63]/12 transition-colors text-left"
              >
                <FiUser className="text-[21px] text-[#E3C070] stroke-[2.2] shrink-0" />
                <span className="text-[15px] font-semibold text-[#F6F2E9] truncate">
                  {isAuthenticated && user?.username ? `@${user.username}` : 'Sign In'}
                </span>
              </button>

              <button
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/notifications');
                }}
                className="w-full flex items-center gap-4 px-3.5 py-3 rounded-xl hover:bg-[#D4AF63]/12 transition-colors text-left"
              >
                <span className="relative flex items-center justify-center">
                  <FiBell className="text-[22px] text-[#E3C070] stroke-[2.2]" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-red-500 rounded-full ring-2 ring-[#0B152B]" />
                  )}
                </span>
                <span className="text-[15px] font-semibold text-[#F6F2E9]">Notifications</span>
              </button>

              <button
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/feedback');
                }}
                className="w-full flex items-center gap-4 px-3.5 py-3 rounded-xl hover:bg-[#D4AF63]/12 transition-colors text-left"
              >
                <FiMessageSquare className="text-[21px] text-[#E3C070] stroke-[2.2]" />
                <span className="text-[15px] font-semibold text-[#F6F2E9]">Customer Feedback</span>
              </button>

              <button
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/customer-orders');
                }}
                className="w-full flex items-center gap-4 px-3.5 py-3 rounded-xl hover:bg-[#D4AF63]/12 transition-colors text-left"
              >
                <FiPackage className="text-[21px] text-[#E3C070] stroke-[2.2]" />
                <span className="text-[15px] font-semibold text-[#F6F2E9]">Customer Orders</span>
              </button>

              <a
                href="https://chat.whatsapp.com/CwdrdHZ5XYsK8DMOikyws0"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="w-full flex items-center gap-4 px-3.5 py-3 rounded-xl hover:bg-[#D4AF63]/12 transition-colors"
              >
                <FaWhatsapp className="text-[22px] text-emerald-400" />
                <span className="text-[15px] font-semibold text-[#F6F2E9]">WhatsApp</span>
              </a>

              <a
                href="https://www.instagram.com/lovelyonline.in?utm_source=qr&evlk=dWxrenNldWIyYXI1"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="w-full flex items-center gap-4 px-3.5 py-3 rounded-xl hover:bg-[#D4AF63]/12 transition-colors"
              >
                <FaInstagram className="text-[22px] text-pink-400" />
                <span className="text-[15px] font-semibold text-[#F6F2E9]">Instagram</span>
              </a>

              <button
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/support');
                }}
                className="w-full flex items-center gap-4 px-3.5 py-3 rounded-xl hover:bg-[#D4AF63]/12 transition-colors text-left"
              >
                <FiHeadphones className="text-[21px] text-[#E3C070] stroke-[2.2] shrink-0" />
                <span className="text-[15px] font-semibold text-[#F6F2E9]">Customer Support</span>
              </button>

              <button
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/about');
                }}
                className="w-full flex items-center gap-4 px-3.5 py-3 rounded-xl hover:bg-[#D4AF63]/12 transition-colors text-left"
              >
                <FiInfo className="text-[22px] text-[#E3C070] stroke-[2.2]" />
                <span className="text-[15px] font-semibold text-[#F6F2E9]">About</span>
              </button>
            </nav>
          </div>
        </div>
      )}

      {/* Midnight Navy & Gold Sticky Header */}
      <header className="sticky top-0 z-40 bg-[#0B152B]/95 backdrop-blur-md border-b border-[#D4AF63]/50 shadow-[0_4px_20px_rgba(0,0,0,0.35)]">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <div
            className="flex items-center gap-2.5 cursor-pointer min-w-0"
            onClick={() => {
              setActiveCategory('All');
              navigate('/products');
            }}
          >
            <div className="w-12 h-10 flex items-center justify-center overflow-hidden shrink-0">
              <img
                src={logo}
                alt="Lovely Outfits"
                className="w-full h-full object-contain scale-[1.45] drop-shadow-[0_0_8px_rgba(227,192,112,0.4)]"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[8.5px] font-semibold tracking-[0.2em] uppercase text-[#C8AD72] leading-none">
                EST. 2026
              </p>
              <span className="block text-[16px] sm:text-[18px] font-bold tracking-wide gold-text leading-tight truncate mt-0.5">
                𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒
              </span>
              <p className="text-[7.5px] sm:text-[8px] font-medium tracking-[0.14em] uppercase text-[#C8AD72]/90 leading-none mt-0.5 truncate">
                STYLE · COMFORT · CONFIDENCE
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setSearchOpen((prev) => !prev)}
              className={`p-2 rounded-lg transition-colors ${searchOpen || searchQuery
                ? 'bg-[#D4AF63]/20 text-[#F3D998]'
                : 'text-[#E3C070] hover:bg-[#162647]'
                }`}
              title="Search"
              aria-label="Toggle Search"
            >
              <FiSearch className="text-[20px] stroke-[2.2]" />
            </button>

            <button
              onClick={() => setMenuOpen(true)}
              className="relative p-2 text-[#E3C070] hover:bg-[#162647] rounded-lg transition-colors"
              title="Menu"
              aria-label="Open Menu"
            >
              <FiMenu className="text-[22px] stroke-[2.2]" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full ring-2 ring-[#0B152B]" />
              )}
            </button>
          </div>
        </div>

        {/* Expandable Luxury Search Bar */}
        {(searchOpen || searchQuery) && (
          <div className="max-w-5xl mx-auto px-4 pb-3 pt-1">
            <div className="relative">
              <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#D4AF63] text-sm pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search shirts, trousers, combos..."
                className="w-full h-10 pl-10 pr-9 bg-[#111E38] border border-[#D4AF63]/50 focus:border-[#E3C070] rounded-lg text-sm font-medium text-[#F6F2E9] placeholder-[#9FAAC0] outline-none transition-colors"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {(searchQuery || searchOpen) && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSearchOpen(false);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#C8AD72] hover:text-[#F3D998]"
                  aria-label="Close search"
                >
                  <FiX className="text-base" />
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <div className="max-w-5xl mx-auto px-4 pt-5 space-y-6">
        {/* Hero Banner with Gold Glow */}
        <BannerSlider />

        {/* Categories */}
        {categories.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-3.5">
              <h2 className="text-[17px] font-bold tracking-wide gold-text">
                𝑪𝑨𝑻𝑬𝑮𝑶𝑹𝑰𝑬𝑺
              </h2>
              {activeCategory !== 'All' && (
                <button
                  onClick={() => setActiveCategory('All')}
                  className="text-xs font-semibold text-[#E3C070] hover:text-[#F3D998] underline underline-offset-2"
                >
                  View all
                </button>
              )}
            </div>
            <div className="flex gap-3.5 overflow-x-auto pb-1.5 scrollbar-hide">
              <button
                onClick={() => setActiveCategory('All')}
                className="flex flex-col items-center gap-2 min-w-[66px]"
              >
                <div
                  className={`w-15 h-15 w-[60px] h-[60px] rounded-full flex items-center justify-center text-sm font-bold transition-all ${activeCategory === 'All'
                    ? 'bg-[#0E1B34] text-[#F3D998] gold-ring-glow'
                    : 'bg-[#111E38] text-[#D4AF63] border-[1.5px] border-[#D4AF63]/65'
                    }`}
                >
                  All
                </div>
                <span
                  className={`text-[11.5px] ${activeCategory === 'All'
                    ? 'font-bold text-[#F3D998]'
                    : 'font-medium text-[#D9CFAF]'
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
                    className="flex flex-col items-center gap-2 min-w-[66px]"
                  >
                    <div
                      className={`w-[60px] h-[60px] rounded-full p-[2.5px] transition-all ${isSelected
                        ? 'gold-ring-glow bg-[#0E1B34]'
                        : 'border-[1.5px] border-[#D4AF63]/75 bg-[#111E38]'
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
                      className={`text-[11.5px] truncate max-w-[70px] ${isSelected
                        ? 'font-bold text-[#F3D998]'
                        : 'font-medium text-[#D9CFAF]'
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
          <div className="flex items-center justify-between bg-[#111E38] border border-[#E3C070]/70 text-[#F6F2E9] px-4 py-3 rounded-xl shadow-[0_0_16px_rgba(227,192,112,0.2)]">
            <span className="text-xs font-semibold text-[#F3D998]">
              Offer: {offerFilter === 'COMBO300' ? 'Any 4 Shirts for ₹999' : 'Any 3 Items for ₹500'}
            </span>
            <button
              onClick={() => navigate('/products')}
              className="text-xs font-bold text-[#E3C070] hover:text-white underline underline-offset-2"
            >
              Clear
            </button>
          </div>
        )}

        {/* Products Grid */}
        <section>
          <div className="flex items-baseline justify-between mb-3.5">
            <h2 className="text-[17px] font-bold tracking-wide gold-text">
              {searchQuery
                ? '𝐒𝐄𝐀𝐑𝐂𝐇 𝐑𝐄𝐒𝐔𝐋𝐓𝐒'
                : offerFilter
                  ? offerFilter === 'COMBO300'
                    ? '4 for ₹999 Collection'
                    : '3 for ₹500 Collection'
                  : activeCategory === 'All'
                    ? '𝐍𝐄𝐖 𝐀𝐑𝐑𝐈𝐕𝐀𝐋𝐒'
                    : activeCategory}
            </h2>
            <span className="text-xs font-medium text-[#D9CFAF] tabular-nums">
              {loading && products.length === 0
                ? 'Loading...'
                : `${filteredProducts.length} ${filteredProducts.length === 1 ? 'item' : 'items'}`}
            </span>
          </div>

          {loading && products.length === 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="flex flex-col gold-card rounded-xl p-2 animate-pulse"
                >
                  <div className="w-full aspect-[3/4] rounded-lg bg-[#162647]" />
                  <div className="pt-2.5 px-1 pb-0.5 space-y-2">
                    <div className="h-2.5 w-12 bg-[#162647] rounded" />
                    <div className="h-3.5 w-3/4 bg-[#1C2E52] rounded" />
                    <div className="h-4 w-16 bg-[#D4AF63]/30 rounded" />
                    <div className="h-8 w-full bg-[#162647] rounded-lg mt-2" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm text-[#9FAAC0]">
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
                  className="mt-3 text-xs font-bold text-[#E3C070] underline underline-offset-4"
                >
                  Reset filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {filteredProducts.map((item, idx) => {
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

                const outOfStock = isProductOutOfStock(item);
                const totalStock = getTotalProductStock(item);
                const firstSize = getFirstAvailableSize(item);

                return (
                  <article
                    key={item._id || item.id}
                    className="group flex flex-col gold-card rounded-xl p-2 hover:border-[#E3C070] transition-all"
                  >
                    {/* Portrait 3:4 Fashion Photo */}
                    <div className="w-full aspect-[3/4] rounded-lg bg-[#0D1830] relative overflow-hidden">
                      <MediaImage
                        src={item.thumbnailUrl || item.image}
                        mediaId={Array.isArray(item.mediaIds) ? item.mediaIds[0] : null}
                        alt={item.name}
                        eager={idx < 4}
                        className={`w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 cursor-pointer ${outOfStock ? 'opacity-55 grayscale-[30%]' : ''
                          }`}
                        onClick={() => navigate(`/product/${item._id || item.id}`)}
                      />

                      {outOfStock && (
                        <div
                          onClick={() => navigate(`/product/${item._id || item.id}`)}
                          className="absolute inset-0 bg-[#0A1326]/45 flex items-center justify-center cursor-pointer z-[5]"
                        >
                          <span className="px-2.5 py-1 rounded-md bg-rose-950/90 border border-rose-400/70 text-rose-200 text-[10.5px] font-bold uppercase tracking-wider">
                            Out of Stock
                          </span>
                        </div>
                      )}

                      {/* Dark Navy + Gold Bordered Floating Controls (Reference Match) */}
                      <div className="absolute top-2 right-2 flex flex-col gap-1.5 z-10">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleWishlist(item);
                          }}
                          className="w-8 h-8 rounded-full bg-[#0A1326]/85 backdrop-blur-sm border border-[#D4AF63]/80 flex items-center justify-center text-[#E3C070] hover:bg-[#0A1326] transition-colors"
                          aria-label={isLiked ? 'Remove from Wishlist' : 'Add to Wishlist'}
                        >
                          <FiHeart
                            className={`text-sm ${isLiked ? 'fill-[#E3C070] text-[#E3C070]' : 'text-[#E3C070]'
                              }`}
                          />
                        </button>
                        <button
                          onClick={(e) => handleShareItem(e, item)}
                          className="w-8 h-8 rounded-full bg-[#0A1326]/85 backdrop-blur-sm border border-[#D4AF63]/80 flex items-center justify-center text-[#E3C070] hover:bg-[#0A1326] transition-colors"
                          aria-label="Share product"
                        >
                          <FiShare2 className="text-xs" />
                        </button>
                      </div>

                      {!outOfStock && totalStock !== null && totalStock <= 3 && (
                        <span className="absolute top-2 left-2 bg-[#0A1326]/88 border border-[#E3C070]/70 text-[#F3D998] text-[9.5px] font-bold px-2 py-0.5 rounded z-10">
                          Only {totalStock} left
                        </span>
                      )}

                      {item.video && (
                        <span className="absolute bottom-2 left-2 bg-[#0A1326]/85 border border-[#D4AF63]/60 text-[#E3C070] text-[10px] font-semibold px-2 py-0.5 rounded">
                          Video
                        </span>
                      )}
                    </div>

                    {/* Luxury Product Metadata */}
                    <div className="pt-2.5 px-1 pb-0.5 flex flex-col flex-grow justify-between">
                      <div
                        className="cursor-pointer"
                        onClick={() => navigate(`/product/${item._id || item.id}`)}
                      >
                        <p className="text-[11px] text-[#9FAAC0] font-medium">{item.category}</p>
                        <h3 className="text-[13.5px] font-semibold text-[#F6F2E9] truncate mt-0.5">
                          {item.name}
                        </h3>

                        <div className="flex items-baseline gap-1.5 mt-1">
                          <span className="text-[15px] font-bold text-[#E3C070] tabular-nums">
                            ₹{item.price}
                          </span>
                          {item.originalPrice > item.price && (
                            <span className="text-[11px] text-[#7E8AA4] line-through tabular-nums">
                              ₹{item.originalPrice}
                            </span>
                          )}
                          {discountPct > 0 && (
                            <span className="text-[10.5px] text-emerald-400 font-semibold">
                              {discountPct}% off
                            </span>
                          )}
                        </div>

                        {availSizes.length > 0 ? (
                          <p className="text-[10.5px] text-[#8E9BB5] mt-1 truncate">
                            {availSizes.slice(0, 4).join(' · ')}
                            {availSizes.length > 4 ? ` +${availSizes.length - 4}` : ''}
                          </p>
                        ) : outOfStock ? (
                          <p className="text-[10.5px] text-rose-400 font-semibold mt-1">
                            Currently unavailable
                          </p>
                        ) : null}
                      </div>

                      <button
                        disabled={outOfStock}
                        onClick={() => {
                          const res = addToCart({ ...item, selectedSize: firstSize });
                          showToast(res?.message || 'Added to bag', !res?.ok);
                        }}
                        className={`mt-2.5 w-full py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${outOfStock
                          ? 'border-rose-500/35 bg-rose-950/40 text-rose-300/80 cursor-not-allowed'
                          : 'border-[#D4AF63]/70 hover:bg-[#E3C070] hover:text-[#0A1326] text-[#E3C070]'
                          }`}
                      >
                        <FiShoppingBag className="text-xs stroke-[2.2]" />
                        <span>{outOfStock ? 'Out of Stock' : 'Add to Bag'}</span>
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

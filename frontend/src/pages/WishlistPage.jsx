import React, { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShopContext } from '../context/ShopContext';
import { AuthContext } from '../context/AuthContext';
import { FiChevronLeft, FiHeart, FiShoppingBag, FiCheck } from 'react-icons/fi';
import MediaImage from '../components/MediaImage';
import { getFirstAvailableSize, isProductOutOfStock } from '../utils/stockUtils';

const WishlistPage = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useContext(AuthContext);
  const { products, wishlist, toggleWishlist, addToCart } = useContext(ShopContext);
  const [toast, setToast] = useState({ message: '', isWarning: false });

  const showToast = (msg, isWarning = false) => {
    setToast({ message: msg, isWarning });
    setTimeout(() => setToast({ message: '', isWarning: false }), 2400);
  };

  return (
    <div className="w-full min-h-screen bg-transparent pb-24 text-[#F6F2E9]">
      {toast.message && (
        <div
          className={`fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg text-xs font-semibold shadow-[0_8px_28px_rgba(0,0,0,0.5)] flex items-center gap-2 border ${
            toast.isWarning
              ? 'bg-rose-950/95 border-rose-400/70 text-rose-100'
              : 'bg-[#111E38] border-[#E3C070]/70 text-[#F6F2E9]'
          }`}
        >
          {!toast.isWarning && <FiCheck className="text-[#E3C070] text-sm shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#0B152B]/95 backdrop-blur-md border-b border-[#D4AF63]/45">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(-1)}
              className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-[#E3C070] hover:bg-[#142342] transition-colors"
              aria-label="Go Back"
            >
              <FiChevronLeft className="text-xl" />
            </button>
            <h1 className="text-[16px] font-bold gold-text tracking-wide">Wishlist</h1>
          </div>
          <div className="flex items-center gap-2.5">
            {isAuthenticated && user?.username && (
              <span className="text-[11px] font-mono font-semibold text-[#C8AD72]">@{user.username}</span>
            )}
            {wishlist.length > 0 && (
              <span className="text-xs font-semibold text-[#E3C070] tabular-nums">{wishlist.length} saved</span>
            )}
          </div>
        </div>
      </header>

      {!isAuthenticated && (
        <div className="border-b border-[#D4AF63]/25 bg-[#0D1A33]/80">
          <div className="max-w-5xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
            <p className="text-[12px] text-[#C8D0E0]">
              Sign in to keep your liked items saved to your account.
            </p>
            <button
              onClick={() => navigate('/login?redirect=/wishlist')}
              className="text-[12px] font-bold text-[#E3C070] underline underline-offset-2 shrink-0"
            >
              Sign in
            </button>
          </div>
        </div>
      )}

      <div className="max-w-5xl mx-auto px-4 pt-5">
        {wishlist.length === 0 ? (
          <div className="flex flex-col items-center justify-center pt-20 text-center">
            <div className="w-14 h-14 rounded-full bg-[#111E38] border border-[#D4AF63]/40 flex items-center justify-center mb-4">
              <FiHeart className="text-2xl text-[#E3C070]" />
            </div>
            <h2 className="text-base font-bold text-[#F6F2E9] mb-1">Nothing saved yet</h2>
            <p className="text-sm text-[#9FAAC0] max-w-xs mb-6">
              Tap the heart icon on styles you like to find them easily later.
            </p>
            <button
              onClick={() => navigate('/products')}
              className="gold-btn px-6 py-3 rounded-lg text-sm font-bold transition-all"
            >
              Explore Collection
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 sm:gap-4">
            {wishlist.map((item) => {
              const targetId = String(item._id || item.id || item.productId || '');
              const liveProduct =
                products.find((p) => String(p._id || p.id || '') === targetId) || item;
              const outOfStock = isProductOutOfStock(liveProduct);
              const firstSize = getFirstAvailableSize(liveProduct);

              return (
                <article key={targetId} className="group gold-card rounded-2xl p-2 flex flex-col">
                  <div className="w-full aspect-[3/4] rounded-xl bg-[#0D1830] relative overflow-hidden">
                    <MediaImage
                      src={item.thumbnailUrl || item.image}
                      mediaId={Array.isArray(item.mediaIds) ? item.mediaIds[0] : null}
                      alt={item.name}
                      className={`w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 cursor-pointer ${
                        outOfStock ? 'opacity-55 grayscale-[30%]' : ''
                      }`}
                      onClick={() => navigate(`/product/${targetId}`)}
                    />
                    {outOfStock && (
                      <div
                        onClick={() => navigate(`/product/${targetId}`)}
                        className="absolute inset-0 bg-[#0A1326]/45 flex items-center justify-center cursor-pointer z-[5]"
                      >
                        <span className="px-2.5 py-1 rounded-md bg-rose-950/90 border border-rose-400/70 text-rose-200 text-[10px] font-bold uppercase tracking-wider">
                          Out of Stock
                        </span>
                      </div>
                    )}
                    <button
                      onClick={() => toggleWishlist(item)}
                      className="absolute top-2 right-2 w-8 h-8 rounded-full bg-[#0A1326]/85 border border-[#D4AF63]/75 backdrop-blur-sm flex items-center justify-center hover:bg-[#111E38] transition-colors z-10"
                      aria-label="Remove from wishlist"
                    >
                      <FiHeart className="text-rose-400 fill-rose-400 text-sm" />
                    </button>
                  </div>

                  <div className="pt-2.5 px-1 pb-1 flex flex-col flex-grow justify-between">
                    <div
                      className="cursor-pointer"
                      onClick={() => navigate(`/product/${targetId}`)}
                    >
                      {item.category && (
                        <p className="text-[11px] text-[#9FAAC0] font-medium">{item.category}</p>
                      )}
                      <h3 className="text-[13px] font-semibold text-[#F6F2E9] truncate mt-0.5">
                        {item.name}
                      </h3>
                      <span className="text-[15px] font-bold text-[#E3C070] mt-1 block">
                        ₹{item.price}
                      </span>
                    </div>

                    <button
                      disabled={outOfStock}
                      onClick={() => {
                        const res = addToCart({ ...liveProduct, selectedSize: firstSize });
                        showToast(res?.message || 'Added to bag', !res?.ok);
                      }}
                      className={`mt-2.5 w-full py-2 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                        outOfStock
                          ? 'border-rose-500/35 bg-rose-950/40 text-rose-300/80 cursor-not-allowed'
                          : 'border-[#D4AF63]/60 bg-[#0D1A33] hover:bg-[#E3C070] hover:text-[#0A1326] text-[#F3D998]'
                      }`}
                    >
                      <FiShoppingBag className="text-xs" />
                      <span>{outOfStock ? 'Out of Stock' : 'Move to Bag'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default WishlistPage;

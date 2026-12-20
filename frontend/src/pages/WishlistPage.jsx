import React, { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShopContext } from '../context/ShopContext';
import { AuthContext } from '../context/AuthContext';
import { FiChevronLeft, FiHeart, FiShoppingBag, FiCheck } from 'react-icons/fi';
import MediaImage from '../components/MediaImage';

const WishlistPage = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useContext(AuthContext);
  const { wishlist, toggleWishlist, addToCart } = useContext(ShopContext);
  const [toastMessage, setToastMessage] = useState('');

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 2200);
  };

  return (
    <div className="w-full min-h-screen bg-white pb-24">
      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-neutral-900 text-white px-4 py-2.5 rounded-lg text-xs font-medium shadow-lg flex items-center gap-2">
          <FiCheck className="text-emerald-400 text-sm" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-100">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(-1)}
              className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-neutral-800 hover:bg-neutral-100 transition-colors"
              aria-label="Go Back"
            >
              <FiChevronLeft className="text-xl" />
            </button>
            <h1 className="text-[16px] font-semibold text-neutral-950">Wishlist</h1>
          </div>
          <div className="flex items-center gap-2.5">
            {isAuthenticated && user?.username && (
              <span className="text-[11px] font-mono text-neutral-400">@{user.username}</span>
            )}
            {wishlist.length > 0 && (
              <span className="text-xs text-neutral-400 tabular-nums">{wishlist.length} saved</span>
            )}
          </div>
        </div>
      </header>

      {!isAuthenticated && (
        <div className="border-b border-neutral-100 bg-neutral-50/70">
          <div className="max-w-5xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
            <p className="text-[12px] text-neutral-600">
              Sign in to keep your liked items saved to your account.
            </p>
            <button
              onClick={() => navigate('/login?redirect=/wishlist')}
              className="text-[12px] font-semibold text-neutral-950 underline underline-offset-2 shrink-0"
            >
              Sign in
            </button>
          </div>
        </div>
      )}

      <div className="max-w-5xl mx-auto px-4 pt-5">
        {wishlist.length === 0 ? (
          <div className="flex flex-col items-center justify-center pt-20 text-center">
            <div className="w-14 h-14 rounded-full bg-neutral-100 flex items-center justify-center mb-4">
              <FiHeart className="text-2xl text-neutral-400" />
            </div>
            <h2 className="text-base font-semibold text-neutral-900 mb-1">Nothing saved yet</h2>
            <p className="text-sm text-neutral-500 max-w-xs mb-6">
              Tap the heart icon on styles you like to find them easily later.
            </p>
            <button
              onClick={() => navigate('/products')}
              className="bg-neutral-900 hover:bg-neutral-800 text-white px-6 py-3 rounded-lg text-sm font-medium transition-colors"
            >
              Explore Collection
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-3.5 gap-y-6">
            {wishlist.map((item) => (
              <article key={item._id || item.id} className="group flex flex-col">
                <div className="w-full aspect-[3/4] rounded-lg bg-neutral-100 relative overflow-hidden">
                  <MediaImage
                    src={item.thumbnailUrl || item.image}
                    mediaId={Array.isArray(item.mediaIds) ? item.mediaIds[0] : null}
                    alt={item.name}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 cursor-pointer"
                    onClick={() => navigate(`/product/${item._id || item.id}`)}
                  />
                  <button
                    onClick={() => toggleWishlist(item)}
                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center hover:bg-white transition-colors z-10"
                    aria-label="Remove from wishlist"
                  >
                    <FiHeart className="text-red-500 fill-red-500 text-sm" />
                  </button>
                </div>

                <div className="pt-2.5 flex flex-col flex-grow justify-between">
                  <div
                    className="cursor-pointer"
                    onClick={() => navigate(`/product/${item._id || item.id}`)}
                  >
                    {item.category && (
                      <p className="text-[11px] text-neutral-400 font-medium">{item.category}</p>
                    )}
                    <h3 className="text-[13px] font-medium text-neutral-900 truncate mt-0.5">
                      {item.name}
                    </h3>
                    <span className="text-[14px] font-semibold text-neutral-950 mt-1 block">
                      ₹{item.price}
                    </span>
                  </div>

                  <button
                    onClick={() => {
                      addToCart(item);
                      showToast('Added to bag');
                    }}
                    className="mt-2.5 w-full py-2 rounded-lg border border-neutral-200 hover:border-neutral-900 hover:bg-neutral-900 hover:text-white text-neutral-900 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <FiShoppingBag className="text-xs" />
                    <span>Move to Bag</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default WishlistPage;

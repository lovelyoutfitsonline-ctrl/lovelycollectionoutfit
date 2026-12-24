import React, { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShopContext } from '../context/ShopContext';
import { AuthContext } from '../context/AuthContext';
import {
  FiChevronLeft,
  FiTrash2,
  FiMinus,
  FiPlus,
  FiShoppingBag,
  FiAlertCircle
} from 'react-icons/fi';
import MediaImage from '../components/MediaImage';

const CartPage = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useContext(AuthContext);
  const {
    cart,
    updateQuantity,
    removeFromCart,
    calculateCartTotals,
    getItemStockInfo,
    getCartStockIssues,
  } = useContext(ShopContext);
  const { total, savings, comboDetails, shipping } = calculateCartTotals(cart);
  const [notice, setNotice] = useState('');

  const stockIssues = getCartStockIssues();
  const hasStockIssues = stockIssues.length > 0;

  const flashNotice = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 2600);
  };

  return (
    <div className="w-full min-h-screen bg-transparent pb-80 text-[#F6F2E9]">
      {notice && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-rose-950/95 border border-rose-400/70 text-rose-100 px-4 py-2.5 rounded-lg text-xs font-semibold shadow-lg flex items-center gap-2">
          <FiAlertCircle className="text-sm shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#0B152B]/95 backdrop-blur-md border-b border-[#D4AF63]/45">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(-1)}
              className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-[#E3C070] hover:bg-[#142342] transition-colors"
              aria-label="Go Back"
            >
              <FiChevronLeft className="text-xl" />
            </button>
            <h1 className="text-[16px] font-bold gold-text tracking-wide">Shopping Bag</h1>
          </div>
          {cart.length > 0 && (
            <span className="text-xs font-semibold text-[#E3C070]">
              {cart.reduce((acc, item) => acc + (item.quantity || 1), 0)} items
            </span>
          )}
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 pt-3">
        {cart.length === 0 ? (
          <div className="flex flex-col items-center justify-center pt-24 text-center">
            <div className="w-14 h-14 rounded-full bg-[#111E38] border border-[#D4AF63]/40 flex items-center justify-center mb-4">
              <FiShoppingBag className="text-2xl text-[#E3C070]" />
            </div>
            <h2 className="text-base font-bold text-[#F6F2E9] mb-1">Your bag is empty</h2>
            <p className="text-sm text-[#9FAAC0] max-w-xs mb-6">
              Add items you like to your bag and check out whenever you’re ready.
            </p>
            <button
              onClick={() => navigate('/products')}
              className="gold-btn px-6 py-3 rounded-lg text-sm font-bold transition-all"
            >
              Browse Collection
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {cart.map((item) => {
              const stockInfo = getItemStockInfo(item);
              const { availableStock, isOutOfStock, exceedsStock, maxReached } = stockInfo;
              const isFiniteStock = availableStock !== null && Number.isFinite(availableStock);

              return (
                <div
                  key={`${item._id || item.id}-${item.selectedSize || 'M'}`}
                  className={`rounded-2xl p-3.5 flex gap-3.5 ${
                    isOutOfStock
                      ? 'bg-rose-950/35 border border-rose-500/55'
                      : exceedsStock
                        ? 'bg-amber-950/30 border border-amber-400/55'
                        : 'gold-card'
                  }`}
                >
                  <div
                    onClick={() => navigate(`/product/${item._id || item.id}`)}
                    className="w-20 h-24 rounded-xl bg-[#0D1830] border border-[#D4AF63]/30 overflow-hidden shrink-0 cursor-pointer relative"
                  >
                    <MediaImage
                      src={item.thumbnailUrl || item.image}
                      mediaId={Array.isArray(item.mediaIds) ? item.mediaIds[0] : null}
                      alt={item.name}
                      className={`w-full h-full object-cover ${isOutOfStock ? 'opacity-50' : ''}`}
                    />
                    {isOutOfStock && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                        <span className="text-[9px] font-bold uppercase text-rose-200 bg-rose-950/90 px-1.5 py-0.5 rounded">
                          Sold Out
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex-grow min-w-0 flex flex-col justify-between">
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <h3
                          onClick={() => navigate(`/product/${item._id || item.id}`)}
                          className="text-sm font-semibold text-[#F6F2E9] truncate cursor-pointer"
                        >
                          {item.name}
                        </h3>
                        {item.selectedSize && (
                          <p className="text-xs text-[#9FAAC0] mt-0.5">
                            Size:{' '}
                            <span className="text-[#F3D998] font-semibold">
                              {item.selectedSize}
                            </span>
                          </p>
                        )}

                        {isOutOfStock ? (
                          <p className="text-[11px] text-rose-300 font-semibold mt-1">
                            Out of stock — purchased by another customer
                          </p>
                        ) : exceedsStock ? (
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className="text-[11px] text-amber-300 font-semibold">
                              Only {availableStock} left in stock
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(item.id || item._id, item.selectedSize, availableStock)
                              }
                              className="text-[10.5px] font-bold text-[#0A1326] bg-[#E3C070] px-2 py-0.5 rounded"
                            >
                              Set to {availableStock}
                            </button>
                          </div>
                        ) : isFiniteStock && availableStock <= 3 ? (
                          <span className="text-[11px] text-[#E3C070] font-medium mt-1 inline-block">
                            Only {availableStock} available in stock
                          </span>
                        ) : (item.combo_group === 'COMBO300' ||
                            item.combo_group === 'COMBO200' ||
                            item.price === 300 ||
                            item.price === 200) ? (
                          <span className="text-[11px] text-emerald-400 font-medium mt-1 inline-block">
                            {item.combo_group === 'COMBO200' || item.price === 200
                              ? 'Combo eligible · 3 for ₹500'
                              : 'Combo eligible · 4 for ₹999'}
                          </span>
                        ) : null}
                      </div>
                      <button
                        onClick={() => removeFromCart(item.id || item._id, item.selectedSize)}
                        className="p-1.5 text-[#9FAAC0] hover:text-rose-400 transition-colors"
                        aria-label="Remove item"
                      >
                        <FiTrash2 className="text-base" />
                      </button>
                    </div>

                    <div className="flex justify-between items-center mt-2">
                      <span className="text-sm font-bold text-[#E3C070]">₹{item.price}</span>
                      {!isOutOfStock && (
                        <div className="flex items-center border border-[#D4AF63]/45 bg-[#0B152B] rounded-lg overflow-hidden">
                          <button
                            onClick={() =>
                              updateQuantity(item.id || item._id, item.selectedSize, item.quantity - 1)
                            }
                            className="w-8 h-7 flex items-center justify-center text-[#E3C070] hover:bg-[#162647] transition-colors"
                            aria-label="Decrease quantity"
                          >
                            <FiMinus className="text-xs" />
                          </button>
                          <span className="w-8 text-center text-xs font-bold text-[#F6F2E9]">
                            {item.quantity}
                          </span>
                          <button
                            disabled={maxReached}
                            onClick={() => {
                              const res = updateQuantity(
                                item.id || item._id,
                                item.selectedSize,
                                item.quantity + 1
                              );
                              if (!res?.ok && res?.message) {
                                flashNotice(res.message);
                              }
                            }}
                            className={`w-8 h-7 flex items-center justify-center transition-colors ${
                              maxReached
                                ? 'text-[#5C6A85] cursor-not-allowed'
                                : 'text-[#E3C070] hover:bg-[#162647]'
                            }`}
                            aria-label="Increase quantity"
                          >
                            <FiPlus className="text-xs" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Checkout Summary Sheet */}
      {cart.length > 0 && (
        <div className="fixed bottom-16 left-0 w-full bg-[#0B152B]/95 backdrop-blur-xl border-t border-[#D4AF63]/50 shadow-[0_-8px_28px_rgba(3,8,20,0.65)] z-40">
          <div className="max-w-2xl mx-auto px-4 py-4">
            {hasStockIssues && (
              <div className="mb-3 px-3 py-2 bg-rose-950/75 border border-rose-500/50 rounded-lg flex items-start gap-2 text-xs text-rose-200">
                <FiAlertCircle className="text-sm shrink-0 mt-0.5 text-rose-400" />
                <span>
                  {stockIssues[0].message} Remove or adjust unavailable items to proceed.
                </span>
              </div>
            )}

            {comboDetails && !hasStockIssues && (
              <div className="mb-3 px-3 py-2 bg-emerald-950/60 border border-emerald-500/40 rounded-lg flex items-center justify-between text-xs">
                <span className="text-emerald-300 font-medium">
                  Combo applied ({comboDetails.sets} set · {comboDetails.totalItems} items)
                </span>
                <span className="text-emerald-300 font-bold">₹{comboDetails.appliedPrice}</span>
              </div>
            )}

            <div className="space-y-1.5 text-xs mb-3.5">
              <div className="flex justify-between text-[#9FAAC0]">
                <span>Subtotal</span>
                <span className="text-[#F6F2E9] font-semibold">₹{total + savings}</span>
              </div>
              {savings > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Combo savings</span>
                  <span className="font-semibold">- ₹{savings}</span>
                </div>
              )}
              <div className="flex justify-between text-[#9FAAC0]">
                <span>Shipping</span>
                <span className={shipping === 0 ? 'text-emerald-400 font-semibold' : 'text-[#F6F2E9] font-semibold'}>
                  {shipping === 0 ? 'Free' : `₹${shipping}`}
                </span>
              </div>
              <div className="flex justify-between items-baseline pt-2 border-t border-[#D4AF63]/25 text-sm">
                <span className="font-bold text-[#F6F2E9]">Total</span>
                <span className="text-base font-bold text-[#E3C070]">₹{total + shipping}</span>
              </div>
            </div>

            <button
              disabled={hasStockIssues}
              onClick={() => {
                if (hasStockIssues) {
                  flashNotice(stockIssues[0].message);
                  return;
                }
                if (!isAuthenticated) {
                  navigate('/login?redirect=/checkout');
                } else {
                  navigate('/checkout');
                }
              }}
              className={`w-full py-3.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                hasStockIssues
                  ? 'bg-[#162647] text-[#7B8AA8] border border-rose-500/35 cursor-not-allowed'
                  : 'gold-btn'
              }`}
            >
              {hasStockIssues ? (
                <span>Fix Out-of-Stock Items to Checkout</span>
              ) : (
                <>
                  <span>Proceed to Checkout</span>
                  <span className="opacity-70">·</span>
                  <span>₹{total + shipping}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CartPage;

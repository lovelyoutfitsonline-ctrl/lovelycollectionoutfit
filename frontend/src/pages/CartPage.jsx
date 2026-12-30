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
  FiAlertCircle,
  FiArrowRight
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
  const totalItemCount = cart.reduce((acc, item) => acc + (item.quantity || 1), 0);

  const flashNotice = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 2600);
  };

  return (
    <div className="w-full min-h-screen bg-transparent pb-28 text-[#F6F2E9]">
      {notice && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-rose-950/95 border border-rose-400/70 text-rose-100 px-4 py-2.5 rounded-lg text-xs font-semibold shadow-lg flex items-center gap-2">
          <FiAlertCircle className="text-sm shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Sticky Minimal Top Bar */}
      <header className="sticky top-0 z-40 bg-[#0A1326]/95 backdrop-blur-md border-b border-[#D4AF63]/30">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(-1)}
              className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-[#E3C070] hover:bg-[#142342] transition-colors"
              aria-label="Go Back"
            >
              <FiChevronLeft className="text-xl" />
            </button>
            <h1 className="text-[15px] font-bold gold-text tracking-wide">Shopping Bag</h1>
          </div>
          {cart.length > 0 && (
            <span className="text-xs font-medium text-[#C8AD72] tabular-nums">
              {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'}
            </span>
          )}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-5 sm:px-6 pt-3">
        {cart.length === 0 ? (
          <div className="flex flex-col items-center justify-center pt-24 text-center">
            <FiShoppingBag className="text-3xl text-[#C8AD72] mb-3" />
            <h2 className="text-[16px] font-semibold text-[#F6F2E9] mb-1">Your bag is empty</h2>
            <p className="text-[13px] text-[#9FAAC0] max-w-xs leading-relaxed mb-6">
              Add items you like to your bag and check out whenever you’re ready.
            </p>
            <button
              onClick={() => navigate('/products')}
              className="gold-btn px-6 py-3 rounded-xl text-sm font-bold transition-all"
            >
              Browse Collection
            </button>
          </div>
        ) : (
          <>
            {/* Full-Page Hairline-Divided Bag Items */}
            <ul className="divide-y divide-[#D4AF63]/15">
              {cart.map((item) => {
                const stockInfo = getItemStockInfo(item);
                const { availableStock, isOutOfStock, exceedsStock, maxReached } = stockInfo;
                const isFiniteStock = availableStock !== null && Number.isFinite(availableStock);

                return (
                  <li
                    key={`${item._id || item.id}-${item.selectedSize || 'M'}`}
                    className={`py-5 flex gap-4 ${
                      isOutOfStock
                        ? 'border-l-2 border-rose-400 pl-3.5 -ml-3.5'
                        : exceedsStock
                          ? 'border-l-2 border-amber-400 pl-3.5 -ml-3.5'
                          : ''
                    }`}
                  >
                    <div
                      onClick={() => navigate(`/product/${item._id || item.id}`)}
                      className="w-20 h-24 rounded-lg bg-[#0D1830] overflow-hidden shrink-0 cursor-pointer relative"
                    >
                      <MediaImage
                        src={item.thumbnailUrl || item.image}
                        mediaId={Array.isArray(item.mediaIds) ? item.mediaIds[0] : null}
                        alt={item.name}
                        className={`w-full h-full object-cover ${isOutOfStock ? 'opacity-50' : ''}`}
                      />
                      {isOutOfStock && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/45">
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
                            className="text-[14.5px] font-semibold text-[#F6F2E9] truncate cursor-pointer"
                          >
                            {item.name}
                          </h3>
                          {item.selectedSize && (
                            <p className="text-[12.5px] text-[#9FAAC0] mt-0.5">
                              Size:{' '}
                              <span className="text-[#F3D998] font-medium">
                                {item.selectedSize}
                              </span>
                            </p>
                          )}

                          {isOutOfStock ? (
                            <p className="text-[11.5px] text-rose-300 font-medium mt-1">
                              Out of stock — purchased by another customer
                            </p>
                          ) : exceedsStock ? (
                            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                              <span className="text-[11.5px] text-amber-300 font-medium">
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
                            <span className="text-[11.5px] text-[#E3C070] font-medium mt-1 inline-block">
                              Only {availableStock} available in stock
                            </span>
                          ) : (item.combo_group === 'COMBO300' ||
                              item.combo_group === 'COMBO200' ||
                              item.price === 300 ||
                              item.price === 200) ? (
                            <span className="text-[11.5px] text-emerald-400 font-medium mt-1 inline-block">
                              {item.combo_group === 'COMBO200' || item.price === 200
                                ? 'Combo eligible · 3 for ₹500'
                                : 'Combo eligible · 4 for ₹999'}
                            </span>
                          ) : null}
                        </div>

                        <button
                          onClick={() => removeFromCart(item.id || item._id, item.selectedSize)}
                          className="p-1.5 -mr-1.5 text-[#8E9BB5] hover:text-rose-400 transition-colors"
                          aria-label="Remove item"
                        >
                          <FiTrash2 className="text-[15px]" />
                        </button>
                      </div>

                      <div className="flex justify-between items-center mt-3">
                        <span className="text-[15px] font-bold text-[#E3C070] tabular-nums">
                          ₹{item.price}
                        </span>
                        {!isOutOfStock && (
                          <div className="flex items-center border border-[#D4AF63]/35 rounded-lg overflow-hidden">
                            <button
                              onClick={() =>
                                updateQuantity(item.id || item._id, item.selectedSize, item.quantity - 1)
                              }
                              className="w-8 h-7 flex items-center justify-center text-[#E3C070] hover:bg-[#162647] transition-colors"
                              aria-label="Decrease quantity"
                            >
                              <FiMinus className="text-xs" />
                            </button>
                            <span className="w-8 text-center text-xs font-semibold text-[#F6F2E9] tabular-nums">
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
                  </li>
                );
              })}
            </ul>

            {/* Full-Page Order Summary & Checkout Action (No Giant Floating Sheet) */}
            <section className="mt-2 pt-6 border-t border-[#D4AF63]/25">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C8AD72] mb-4">
                Order Summary
              </h2>

              {hasStockIssues && (
                <div className="mb-4 pl-3 border-l-2 border-rose-400 text-xs text-rose-200 leading-relaxed">
                  {stockIssues[0].message} Remove or adjust unavailable items to proceed.
                </div>
              )}

              {comboDetails && !hasStockIssues && (
                <div className="mb-4 flex items-center justify-between text-xs text-emerald-300 pb-3 border-b border-[#D4AF63]/15">
                  <span>
                    Combo applied ({comboDetails.sets} set · {comboDetails.totalItems} items)
                  </span>
                  <span className="font-bold tabular-nums">₹{comboDetails.appliedPrice}</span>
                </div>
              )}

              <dl className="space-y-2.5 text-[13.5px]">
                <div className="flex justify-between text-[#A8B4CA]">
                  <dt>Subtotal</dt>
                  <dd className="text-[#F6F2E9] font-medium tabular-nums">₹{total + savings}</dd>
                </div>
                {savings > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <dt>Combo savings</dt>
                    <dd className="font-medium tabular-nums">- ₹{savings}</dd>
                  </div>
                )}
                <div className="flex justify-between text-[#A8B4CA]">
                  <dt>Delivery</dt>
                  <dd
                    className={
                      shipping === 0
                        ? 'text-emerald-400 font-semibold'
                        : 'text-[#F6F2E9] font-medium tabular-nums'
                    }
                  >
                    {shipping === 0 ? 'Free' : `₹${shipping}`}
                  </dd>
                </div>
                <div className="flex justify-between items-baseline pt-3.5 mt-3.5 border-t border-[#D4AF63]/20 text-[15px]">
                  <dt className="font-bold text-[#F6F2E9]">Total Payable</dt>
                  <dd className="text-[18px] font-bold text-[#E3C070] tabular-nums">
                    ₹{total + shipping}
                  </dd>
                </div>
              </dl>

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
                className={`mt-6 w-full py-3.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                  hasStockIssues
                    ? 'bg-[#162647] text-[#7B8AA8] border border-rose-500/35 cursor-not-allowed'
                    : 'gold-btn cursor-pointer'
                }`}
              >
                {hasStockIssues ? (
                  <span>Fix Out-of-Stock Items to Checkout</span>
                ) : (
                  <>
                    <span>Proceed to Checkout</span>
                    <span className="opacity-70">·</span>
                    <span className="tabular-nums">₹{total + shipping}</span>
                    <FiArrowRight className="text-base" />
                  </>
                )}
              </button>
            </section>
          </>
        )}
      </main>
    </div>
  );
};

export default CartPage;

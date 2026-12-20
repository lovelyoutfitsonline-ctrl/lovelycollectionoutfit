import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShopContext } from '../context/ShopContext';
import { AuthContext } from '../context/AuthContext';
import { FiChevronLeft, FiTrash2, FiMinus, FiPlus, FiShoppingBag } from 'react-icons/fi';
import MediaImage from '../components/MediaImage';

const CartPage = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useContext(AuthContext);
  const { cart, updateQuantity, removeFromCart, calculateCartTotals } = useContext(ShopContext);
  const { total, savings, comboDetails, shipping } = calculateCartTotals(cart);

  return (
    <div className="w-full min-h-screen bg-white pb-72">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-100">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(-1)}
              className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-neutral-800 hover:bg-neutral-100 transition-colors"
              aria-label="Go Back"
            >
              <FiChevronLeft className="text-xl" />
            </button>
            <h1 className="text-[16px] font-semibold text-neutral-950">Shopping Bag</h1>
          </div>
          {cart.length > 0 && (
            <span className="text-xs text-neutral-400">
              {cart.reduce((acc, item) => acc + (item.quantity || 1), 0)} items
            </span>
          )}
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4">
        {cart.length === 0 ? (
          <div className="flex flex-col items-center justify-center pt-24 text-center">
            <div className="w-14 h-14 rounded-full bg-neutral-100 flex items-center justify-center mb-4">
              <FiShoppingBag className="text-2xl text-neutral-400" />
            </div>
            <h2 className="text-base font-semibold text-neutral-900 mb-1">Your bag is empty</h2>
            <p className="text-sm text-neutral-500 max-w-xs mb-6">
              Add items you like to your bag and check out whenever you’re ready.
            </p>
            <button
              onClick={() => navigate('/products')}
              className="bg-neutral-900 hover:bg-neutral-800 text-white px-6 py-3 rounded-lg text-sm font-medium transition-colors"
            >
              Browse Collection
            </button>
          </div>
        ) : (
          <div className="divide-y divide-neutral-100">
            {cart.map((item) => (
              <div
                key={`${item._id || item.id}-${item.selectedSize || 'M'}`}
                className="flex gap-4 py-4"
              >
                <div
                  onClick={() => navigate(`/product/${item._id || item.id}`)}
                  className="w-20 h-24 rounded-lg bg-neutral-100 overflow-hidden shrink-0 cursor-pointer"
                >
                  <MediaImage
                    src={item.thumbnailUrl || item.image}
                    mediaId={Array.isArray(item.mediaIds) ? item.mediaIds[0] : null}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-grow min-w-0 flex flex-col justify-between">
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <h3
                        onClick={() => navigate(`/product/${item._id || item.id}`)}
                        className="text-sm font-medium text-neutral-900 truncate cursor-pointer"
                      >
                        {item.name}
                      </h3>
                      {item.selectedSize && (
                        <p className="text-xs text-neutral-500 mt-0.5">
                          Size: <span className="text-neutral-800 font-medium">{item.selectedSize}</span>
                        </p>
                      )}
                      {(item.combo_group === 'COMBO300' ||
                        item.combo_group === 'COMBO200' ||
                        item.price === 300 ||
                        item.price === 200) && (
                        <span className="text-[11px] text-emerald-700 font-medium mt-1 inline-block">
                          {item.combo_group === 'COMBO200' || item.price === 200
                            ? 'Combo eligible · 3 for ₹500'
                            : 'Combo eligible · 4 for ₹999'}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => removeFromCart(item.id || item._id, item.selectedSize)}
                      className="p-1.5 text-neutral-400 hover:text-red-600 transition-colors"
                      aria-label="Remove item"
                    >
                      <FiTrash2 className="text-base" />
                    </button>
                  </div>

                  <div className="flex justify-between items-center mt-2">
                    <span className="text-sm font-semibold text-neutral-950">₹{item.price}</span>
                    <div className="flex items-center border border-neutral-200 rounded-lg overflow-hidden">
                      <button
                        onClick={() =>
                          updateQuantity(item.id || item._id, item.selectedSize, item.quantity - 1)
                        }
                        className="w-8 h-7 flex items-center justify-center text-neutral-700 hover:bg-neutral-100 transition-colors"
                        aria-label="Decrease quantity"
                      >
                        <FiMinus className="text-xs" />
                      </button>
                      <span className="w-8 text-center text-xs font-semibold text-neutral-900">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() =>
                          updateQuantity(item.id || item._id, item.selectedSize, item.quantity + 1)
                        }
                        className="w-8 h-7 flex items-center justify-center text-neutral-700 hover:bg-neutral-100 transition-colors"
                        aria-label="Increase quantity"
                      >
                        <FiPlus className="text-xs" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Checkout Summary Sheet */}
      {cart.length > 0 && (
        <div className="fixed bottom-16 left-0 w-full bg-white border-t border-neutral-200 z-40">
          <div className="max-w-2xl mx-auto px-4 py-4">
            {comboDetails && (
              <div className="mb-3 px-3 py-2 bg-emerald-50 border border-emerald-200/80 rounded-lg flex items-center justify-between text-xs">
                <span className="text-emerald-800 font-medium">
                  Combo applied ({comboDetails.sets} set · {comboDetails.totalItems} items)
                </span>
                <span className="text-emerald-800 font-semibold">₹{comboDetails.appliedPrice}</span>
              </div>
            )}

            <div className="space-y-1.5 text-xs mb-3.5">
              <div className="flex justify-between text-neutral-500">
                <span>Subtotal</span>
                <span className="text-neutral-900 font-medium">₹{total + savings}</span>
              </div>
              {savings > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Combo savings</span>
                  <span className="font-medium">- ₹{savings}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-500">
                <span>Shipping</span>
                <span className={shipping === 0 ? 'text-emerald-700 font-medium' : 'text-neutral-900 font-medium'}>
                  {shipping === 0 ? 'Free' : `₹${shipping}`}
                </span>
              </div>
              <div className="flex justify-between items-baseline pt-2 border-t border-neutral-100 text-sm">
                <span className="font-semibold text-neutral-900">Total</span>
                <span className="text-base font-semibold text-neutral-950">₹{total + shipping}</span>
              </div>
            </div>

            <button
              onClick={() => {
                if (!isAuthenticated) {
                  navigate('/login?redirect=/checkout');
                } else {
                  navigate('/checkout');
                }
              }}
              className="w-full bg-neutral-900 hover:bg-neutral-800 text-white py-3.5 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
            >
              <span>Proceed to Checkout</span>
              <span className="text-neutral-300">·</span>
              <span>₹{total + shipping}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CartPage;

import React, { useState, useContext, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { ShopContext } from '../context/ShopContext';
import { FiChevronLeft, FiCheck, FiShield, FiLoader, FiX, FiFileText } from 'react-icons/fi';
import { io } from 'socket.io-client';
import axios from 'axios';
import { BACKEND_URL, API_BASE_URL } from '../config';
import MediaImage from '../components/MediaImage';

const CheckoutPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, token, isAuthenticated, loading: authLoading, updateProfile } = useContext(AuthContext);
  const {
    cart,
    calculateCartTotals,
    clearCart,
    refetchOrders,
    refetchProducts,
    getCartStockIssues,
  } = useContext(ShopContext);
  const { total: itemTotal, savings, comboDetails, shipping } = calculateCartTotals(cart);
  const totalAmount = itemTotal + shipping;
  const stockIssues = getCartStockIssues();
  const hasStockIssues = stockIssues.length > 0;
  const [isProcessing, setIsProcessing] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Load Razorpay checkout script on mount
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);
    return () => {
      document.body.removeChild(script);
    };
  }, []);

  const [acceptedTerms, setAcceptedTerms] = useState(() => {
    return sessionStorage.getItem('lovely_terms_accepted') === 'true';
  });

  // Listen for real-time order confirmation from authenticated Socket.IO user room
  useEffect(() => {
    if (user?._id && token) {
      const socket = io(BACKEND_URL, { auth: { token } });

      socket.emit('join-room', String(user._id));

      socket.on('order-confirmed', () => {
        setIsVerifying(false);
        if (clearCart) clearCart();
        if (refetchOrders) refetchOrders();
        navigate('/orders');
      });

      return () => {
        socket.disconnect();
      };
    }
    return undefined;
  }, [user?._id, token, navigate, clearCart, refetchOrders]);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      navigate('/login?redirect=/checkout', { replace: true });
    } else if (cart.length === 0 && !isVerifying) {
      navigate('/cart', { replace: true });
    }
  }, [authLoading, isAuthenticated, cart.length, isVerifying, navigate]);

  const [step, setStep] = useState(1); // 1: Address, 2: Order Summary, 3: Payment
  const [formData, setFormData] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    address: user?.address || '',
    city: user?.city || '',
    state: user?.state || '',
    pincode: user?.pincode || '',
    landmark: user?.landmark || '',
  });

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        name: prev.name || user.name || '',
        phone: prev.phone || user.phone || '',
        address: prev.address || user.address || '',
        city: prev.city || user.city || '',
        state: prev.state || user.state || '',
        pincode: prev.pincode || user.pincode || '',
        landmark: prev.landmark || user.landmark || '',
      }));
    }
  }, [user]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const triggerPaymentFlow = async () => {
    if (hasStockIssues) {
      setErrorMessage(stockIssues[0].message);
      return;
    }

    updateProfile(formData);
    setIsProcessing(true);
    setErrorMessage('');

    try {
      const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.post(
        `${API_BASE_URL}/create-order`,
        {
          cart,
          customerDetails: {
            ...formData,
            userId: user?._id || '',
            username: user?.username || '',
          },
        },
        { headers: authHeaders }
      );

      const orderData = response.data;
      setIsProcessing(false);

      const razorpayKey =
        import.meta.env.VITE_RAZORPAY_KEY_ID || orderData.key_id || orderData.keyId;
      const orderId = orderData.order_id || orderData.paymentId;

      const options = {
        key: razorpayKey,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: '𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒',
        description: 'Order Checkout Payment',
        order_id: orderId,
        handler: async function (payResponse) {
          setIsVerifying(true);

          try {
            const verifyRes = await axios.post(
              `${API_BASE_URL}/verify-payment`,
              {
                razorpay_order_id: payResponse.razorpay_order_id,
                razorpay_payment_id: payResponse.razorpay_payment_id,
                razorpay_signature: payResponse.razorpay_signature,
              },
              { headers: authHeaders }
            );

            if (verifyRes.data && verifyRes.data.success) {
              setIsVerifying(false);
              if (clearCart) clearCart();
              if (refetchOrders) refetchOrders();
              if (refetchProducts) refetchProducts();
              navigate('/orders');
            } else {
              setIsVerifying(false);
              if (refetchProducts) refetchProducts();
              setErrorMessage(verifyRes.data?.error || 'Payment signature verification failed.');
            }
          } catch (verifyErr) {
            console.error('[VERIFICATION ERROR]', verifyErr);
            setIsVerifying(false);
            if (refetchProducts) refetchProducts();
            setErrorMessage(
              verifyErr.response?.data?.error || 'Payment signature verification failed.'
            );
          }
        },
        prefill: {
          name: formData.name,
          contact: formData.phone,
        },
        theme: {
          color: '#0A1326',
        },
        modal: {
          ondismiss: function () {
            setIsProcessing(false);
            setErrorMessage('Payment was cancelled.');
          },
        },
      };

      if (!window.Razorpay) {
        setErrorMessage(
          'Razorpay checkout script failed to load. Please check your internet connection or disable ad blockers and try again.'
        );
        return;
      }

      const rzp = new window.Razorpay(options);

      rzp.on('payment.failed', function (failedRes) {
        console.error('[RAZORPAY PAYMENT FAILED]', failedRes.error);
        setIsProcessing(false);
        setErrorMessage(
          `Payment failed: ${failedRes.error.description || 'Transaction declined'}`
        );
      });

      rzp.open();
    } catch (error) {
      console.error('[PAYMENT ERROR] Secure checkout initialization failed:', error);
      setIsProcessing(false);
      if (error.response?.status === 409 && refetchProducts) {
        refetchProducts();
      }
      setErrorMessage(
        error.response?.data?.error ||
        'Checkout failed to initialize. Please check your connection and try again.'
      );
    }
  };

  // Handle returning from Terms Page with auto-payment trigger
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('startPayment') === 'true') {
      sessionStorage.setItem('lovely_terms_accepted', 'true');
      setAcceptedTerms(true);
      setStep(3);

      navigate('/checkout', { replace: true });

      setTimeout(() => {
        triggerPaymentFlow();
      }, 400);
    }
  }, [location.search, navigate]);

  const handlePayment = () => {
    const isTermsAccepted =
      sessionStorage.getItem('lovely_terms_accepted') === 'true' || acceptedTerms;

    if (!isTermsAccepted) {
      navigate('/terms?from=checkout&autoPay=true');
      return;
    }

    triggerPaymentFlow();
  };

  if (authLoading || !isAuthenticated || (cart.length === 0 && !isVerifying)) {
    return null;
  }

  const inputClass =
    'w-full px-3.5 py-2.5 bg-[#0D1830]/75 border border-[#D4AF63]/30 focus:border-[#E3C070] rounded-lg outline-none text-sm text-[#F6F2E9] placeholder-[#7B8AA8] transition-colors';

  return (
    <div className="w-full min-h-screen bg-transparent pb-28 text-[#F6F2E9]">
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
            <h1 className="text-[15px] font-bold gold-text tracking-wide">Checkout</h1>
          </div>
          <span className="text-xs font-medium text-[#C8AD72] tabular-nums">Step {step} of 3</span>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-5 sm:px-6 pt-3">
        {hasStockIssues && (
          <div className="mb-4 py-3 pl-3.5 border-l-2 border-rose-400 flex items-center justify-between gap-3 text-rose-200 text-xs font-medium">
            <span>{stockIssues[0].message}</span>
            <button
              onClick={() => navigate('/cart')}
              className="px-3 py-1.5 rounded-lg bg-[#E3C070] text-[#0A1326] font-bold shrink-0"
            >
              Update Bag
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="mb-4 py-3 pl-3.5 border-l-2 border-rose-400 flex items-center justify-between gap-3 text-rose-200 text-xs font-medium">
            <span>{errorMessage}</span>
            <button
              onClick={() => setErrorMessage('')}
              className="text-rose-300 hover:text-white shrink-0"
              aria-label="Dismiss error"
            >
              <FiX className="text-base" />
            </button>
          </div>
        )}

        {/* Full-Page Hairline-Divided Checkout Steps */}
        <div className="divide-y divide-[#D4AF63]/15">
          {/* Step 1: Delivery Address */}
          <section className="py-6">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    step > 1
                      ? 'bg-emerald-500 text-[#0A1326]'
                      : 'bg-[#E3C070] text-[#0A1326]'
                  }`}
                >
                  {step > 1 ? <FiCheck className="text-xs" /> : '1'}
                </span>
                <h2 className="text-[15px] font-semibold text-[#F3D998]">Delivery Address</h2>
              </div>
              {step > 1 && (
                <button
                  onClick={() => setStep(1)}
                  className="text-xs font-semibold text-[#E3C070] hover:text-[#F3D998] underline underline-offset-2"
                >
                  Change
                </button>
              )}
            </div>

            {step === 1 ? (
              <div className="space-y-3.5 mt-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#C8AD72] mb-1">
                      Full Name
                    </label>
                    <input
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="Full Name"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#C8AD72] mb-1">
                      Phone Number
                    </label>
                    <input
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="Phone Number"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#C8AD72] mb-1">
                    Street Address
                  </label>
                  <textarea
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    placeholder="House No, Building, Street, Area"
                    rows="2"
                    className={`${inputClass} resize-none`}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#C8AD72] mb-1">
                      City / Town
                    </label>
                    <input
                      name="city"
                      value={formData.city}
                      onChange={handleChange}
                      placeholder="City & Town"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#C8AD72] mb-1">State</label>
                    <input
                      name="state"
                      value={formData.state}
                      onChange={handleChange}
                      placeholder="State"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#C8AD72] mb-1">Pincode</label>
                    <input
                      name="pincode"
                      value={formData.pincode}
                      onChange={handleChange}
                      placeholder="Pincode"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#C8AD72] mb-1">
                      Landmark
                    </label>
                    <input
                      name="landmark"
                      value={formData.landmark}
                      onChange={handleChange}
                      placeholder="Optional"
                      className={inputClass}
                    />
                  </div>
                </div>

                <button
                  onClick={() => {
                    if (
                      !formData.name.trim() ||
                      !formData.phone.trim() ||
                      !formData.address.trim() ||
                      !formData.pincode.trim()
                    ) {
                      setErrorMessage(
                        'Please enter your name, phone number, street address, and pincode.'
                      );
                      return;
                    }
                    setErrorMessage('');
                    updateProfile(formData);
                    setStep(2);
                  }}
                  className="w-full gold-btn font-bold py-3.5 rounded-xl text-sm transition-all mt-1"
                >
                  Deliver to This Address
                </button>
              </div>
            ) : (
              <div className="mt-3 pl-8 text-[13px] text-[#C8D0E0] space-y-0.5 leading-relaxed">
                <p className="text-[14px] font-semibold text-[#F6F2E9]">{formData.name}</p>
                <p>
                  {formData.address}
                  {formData.city ? `, ${formData.city}` : ''}
                  {formData.state ? `, ${formData.state}` : ''}
                  {formData.landmark ? `, ${formData.landmark}` : ''}
                  {formData.pincode ? ` - ${formData.pincode}` : ''}
                </p>
                <p className="text-[#E3C070] font-medium pt-0.5 tabular-nums">{formData.phone}</p>
              </div>
            )}
          </section>

          {/* Step 2: Order Summary */}
          <section className="py-6">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    step > 2
                      ? 'bg-emerald-500 text-[#0A1326]'
                      : step === 2
                        ? 'bg-[#E3C070] text-[#0A1326]'
                        : 'bg-[#1A2B4C] text-[#7B8AA8]'
                  }`}
                >
                  {step > 2 ? <FiCheck className="text-xs" /> : '2'}
                </span>
                <h2
                  className={`text-[15px] font-semibold ${
                    step >= 2 ? 'text-[#F3D998]' : 'text-[#7B8AA8]'
                  }`}
                >
                  Order Summary ({cart.length})
                </h2>
              </div>
              {step > 2 && (
                <button
                  onClick={() => setStep(2)}
                  className="text-xs font-semibold text-[#E3C070] hover:text-[#F3D998] underline underline-offset-2"
                >
                  View
                </button>
              )}
            </div>

            {step === 2 && (
              <div className="mt-4 space-y-4">
                <div className="divide-y divide-[#D4AF63]/15">
                  {cart.map((item, idx) => (
                    <div key={idx} className="flex gap-3.5 py-3.5 first:pt-0">
                      <div className="w-16 h-20 rounded-lg bg-[#0D1830] overflow-hidden shrink-0">
                        <MediaImage
                          src={item.thumbnailUrl || item.image}
                          mediaId={Array.isArray(item.mediaIds) ? item.mediaIds[0] : null}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-grow min-w-0">
                        <h3 className="text-sm font-semibold text-[#F6F2E9] line-clamp-2">
                          {item.name}
                        </h3>
                        <p className="text-xs text-[#9FAAC0] mt-0.5">
                          Size: {item.selectedSize || 'M'} · Qty: {item.quantity || 1}
                        </p>
                        <p className="text-sm font-bold text-[#E3C070] mt-1.5 tabular-nums">
                          ₹{item.price}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  onClick={() => setStep(3)}
                  className="w-full gold-btn font-bold py-3.5 rounded-xl text-sm transition-all"
                >
                  Continue to Payment
                </button>
              </div>
            )}
          </section>

          {/* Step 3: Payment */}
          <section className="py-6">
            <div className="flex items-center gap-2.5">
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  step === 3 ? 'bg-[#E3C070] text-[#0A1326]' : 'bg-[#1A2B4C] text-[#7B8AA8]'
                }`}
              >
                3
              </span>
              <h2
                className={`text-[15px] font-semibold ${
                  step === 3 ? 'text-[#F3D998]' : 'text-[#7B8AA8]'
                }`}
              >
                Payment
              </h2>
            </div>

            {step === 3 && (
              <div className="mt-4 space-y-4">
                <div className="flex items-center gap-3.5 py-3 pl-3.5 border-l-2 border-[#E3C070]">
                  <div className="w-4 h-4 rounded-full border-[5px] border-[#E3C070] shrink-0" />
                  <div className="flex-grow min-w-0">
                    <p className="text-sm font-semibold text-[#F6F2E9]">
                      UPI / Cards / Netbanking
                    </p>
                    <p className="text-xs text-[#9FAAC0] mt-0.5">
                      PhonePe, Google Pay, BHIM UPI (mrdharun200@okaxis)
                    </p>
                  </div>
                </div>

                {/* Mandatory Terms & Conditions Status */}
                {acceptedTerms ? (
                  <div className="py-2.5 pl-3.5 border-l-2 border-emerald-400 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <FiCheck className="text-emerald-400 text-base shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-emerald-300">
                          Terms & Conditions Accepted
                        </p>
                        <p className="text-[11px] text-emerald-400/80">
                          Ready to complete payment.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/terms?from=checkout')}
                      className="text-xs font-semibold text-emerald-300 underline underline-offset-2 shrink-0"
                    >
                      Review
                    </button>
                  </div>
                ) : (
                  <div className="py-2.5 pl-3.5 border-l-2 border-[#D4AF63]/60 space-y-1">
                    <div className="flex items-center gap-2 text-[#F3D998]">
                      <FiFileText className="text-sm shrink-0" />
                      <p className="text-xs font-semibold">Review Store Policy Before Paying</p>
                    </div>
                    <p className="text-xs text-[#9FAAC0] leading-relaxed">
                      Please review and accept our store terms & exchange policy before placing your
                      order.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('/terms?from=checkout&autoPay=true')}
                      className="text-xs font-bold text-[#E3C070] underline underline-offset-2 pt-0.5 inline-block"
                    >
                      Read Terms & Conditions →
                    </button>
                  </div>
                )}

                <button
                  disabled={isProcessing || hasStockIssues}
                  onClick={handlePayment}
                  className={`w-full font-bold py-3.5 rounded-xl text-sm flex items-center justify-center gap-2 transition-all ${
                    isProcessing || hasStockIssues
                      ? 'bg-[#1C2E52] text-[#9FAAC0] cursor-not-allowed'
                      : 'gold-btn'
                  }`}
                >
                  {hasStockIssues ? (
                    'Item Out of Stock — Update Bag'
                  ) : isProcessing ? (
                    <>
                      <FiLoader className="animate-spin text-base" />
                      <span>Initializing Payment...</span>
                    </>
                  ) : acceptedTerms ? (
                    `Pay ₹${totalAmount}`
                  ) : (
                    `Review Terms & Pay ₹${totalAmount}`
                  )}
                </button>
              </div>
            )}
          </section>

          {/* Price Details */}
          <section className="py-6">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C8AD72] mb-3.5">
              Price Details
            </h2>
            <dl className="space-y-2.5 text-[13.5px]">
              <div className="flex justify-between text-[#A8B4CA]">
                <dt>Price ({cart.length} items)</dt>
                <dd className="text-[#F6F2E9] font-medium tabular-nums">₹{itemTotal + savings}</dd>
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
              <div className="flex justify-between border-t border-[#D4AF63]/20 pt-3 mt-3 text-[15px]">
                <dt className="font-bold text-[#F6F2E9]">Total Payable</dt>
                <dd className="font-bold text-[#E3C070] tabular-nums">₹{totalAmount}</dd>
              </div>
            </dl>
            {comboDetails && (
              <p className="text-xs text-emerald-400 pt-2">
                Combo offer applied ({comboDetails.sets} bundle · {comboDetails.totalItems} items)
              </p>
            )}
          </section>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[#8E9BB5] text-xs pt-3 pb-4">
          <FiShield className="text-sm text-[#E3C070]" />
          <span>Encrypted payments · 100% authentic products</span>
        </div>
      </main>

      {/* Payment Verification Overlay */}
      {isVerifying && (
        <div className="fixed inset-0 bg-[#070E1D]/85 backdrop-blur-sm flex items-center justify-center z-50 p-6">
          <div className="max-w-xs w-full text-center">
            <div className="w-10 h-10 border-2 border-[#E3C070] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <h2 className="text-base font-bold text-[#F3D998] mb-1.5">
              Verifying Your Payment
            </h2>
            <p className="text-xs text-[#9FAAC0] leading-relaxed">
              Confirming payment with the gateway. Please do not close or refresh this page.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default CheckoutPage;

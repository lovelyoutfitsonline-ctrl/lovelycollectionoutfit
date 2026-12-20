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
  const { cart, calculateCartTotals, clearCart, refetchOrders } = useContext(ShopContext);
  const { total: itemTotal, savings, comboDetails, shipping } = calculateCartTotals(cart);
  const totalAmount = itemTotal + shipping;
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

  // Listen for real-time order confirmation from Socket.IO room
  useEffect(() => {
    if (user?._id || user?.phone) {
      const socket = io(BACKEND_URL);

      if (user?._id) {
        socket.emit('join-room', String(user._id));
      }
      if (user?.phone) {
        socket.emit('join-room', user.phone);
      }

      socket.on('order-confirmed', (data) => {
        console.log('[SOCKET] Received order confirmation:', data);
        setIsVerifying(false);
        if (clearCart) clearCart();
        if (refetchOrders) refetchOrders();
        navigate('/orders');
      });

      return () => {
        socket.disconnect();
      };
    }
  }, [user?._id, user?.phone, navigate, clearCart, refetchOrders]);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      navigate('/login?redirect=/checkout');
    } else if (cart.length === 0 && !isVerifying) {
      navigate('/cart');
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
        name: '𝐋𝐨𝐯𝐞𝐥𝐲𝐨𝐮𝐭𝐟𝐢𝐭',
        description: 'Order Checkout Payment',
        order_id: orderId,
        handler: async function (payResponse) {
          console.log('[RAZORPAY SUCCESS] Payment completed:', payResponse);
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
              console.log('[VERIFICATION SUCCESS]', verifyRes.data);
              setIsVerifying(false);
              if (clearCart) clearCart();
              if (refetchOrders) refetchOrders();
              navigate('/orders');
            } else {
              setIsVerifying(false);
              setErrorMessage(verifyRes.data?.error || 'Payment signature verification failed.');
            }
          } catch (verifyErr) {
            console.error('[VERIFICATION ERROR]', verifyErr);
            setIsVerifying(false);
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
          color: '#111111',
        },
        modal: {
          ondismiss: function () {
            console.log('[RAZORPAY MODAL] Checkout closed by customer (cancelled)');
            setIsProcessing(false);
            setErrorMessage('Payment was cancelled.');
          },
        },
      };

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
    'w-full px-3.5 py-2.5 bg-white border border-neutral-200 focus:border-neutral-900 rounded-lg outline-none text-sm text-neutral-900 placeholder-neutral-400 transition-colors';

  return (
    <div className="w-full min-h-screen bg-neutral-50 pb-28">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-200/80">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(-1)}
              className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-neutral-800 hover:bg-neutral-100 transition-colors"
              aria-label="Go Back"
            >
              <FiChevronLeft className="text-xl" />
            </button>
            <h1 className="text-[16px] font-semibold text-neutral-950">Checkout</h1>
          </div>
          <span className="text-xs text-neutral-500">Step {step} of 3</span>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 pt-4 space-y-3.5">
        {errorMessage && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-3 text-red-700 text-xs font-medium">
            <span>{errorMessage}</span>
            <button
              onClick={() => setErrorMessage('')}
              className="text-red-500 hover:text-red-800 shrink-0"
              aria-label="Dismiss error"
            >
              <FiX className="text-base" />
            </button>
          </div>
        )}

        {/* Step 1: Delivery Address */}
        <section className="bg-white border border-neutral-200/80 rounded-xl p-5">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2.5">
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                  step > 1
                    ? 'bg-emerald-600 text-white'
                    : 'bg-neutral-900 text-white'
                }`}
              >
                {step > 1 ? <FiCheck className="text-xs" /> : '1'}
              </span>
              <h2 className="text-sm font-semibold text-neutral-900">Delivery Address</h2>
            </div>
            {step > 1 && (
              <button
                onClick={() => setStep(1)}
                className="text-xs font-medium text-neutral-600 hover:text-neutral-950 underline underline-offset-2"
              >
                Change
              </button>
            )}
          </div>

          {step === 1 ? (
            <div className="space-y-3 mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">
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
                  <label className="block text-xs font-medium text-neutral-600 mb-1">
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
                <label className="block text-xs font-medium text-neutral-600 mb-1">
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
                  <label className="block text-xs font-medium text-neutral-600 mb-1">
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
                  <label className="block text-xs font-medium text-neutral-600 mb-1">State</label>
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
                  <label className="block text-xs font-medium text-neutral-600 mb-1">Pincode</label>
                  <input
                    name="pincode"
                    value={formData.pincode}
                    onChange={handleChange}
                    placeholder="Pincode"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">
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
                  if (!formData.name.trim() || !formData.phone.trim() || !formData.address.trim() || !formData.pincode.trim()) {
                    setErrorMessage('Please enter your name, phone number, street address, and pincode.');
                    return;
                  }
                  setErrorMessage('');
                  updateProfile(formData);
                  setStep(2);
                }}
                className="w-full bg-neutral-900 hover:bg-neutral-800 text-white font-medium py-3 rounded-lg text-sm transition-colors mt-1"
              >
                Deliver to This Address
              </button>
            </div>
          ) : (
            <div className="mt-3 pl-8 text-xs text-neutral-600 space-y-0.5">
              <p className="text-sm font-semibold text-neutral-900">{formData.name}</p>
              <p>
                {formData.address}
                {formData.city ? `, ${formData.city}` : ''}
                {formData.state ? `, ${formData.state}` : ''}
                {formData.landmark ? `, ${formData.landmark}` : ''}
                {formData.pincode ? ` - ${formData.pincode}` : ''}
              </p>
              <p className="text-neutral-800 font-medium pt-0.5">{formData.phone}</p>
            </div>
          )}
        </section>

        {/* Step 2: Order Summary */}
        <section className="bg-white border border-neutral-200/80 rounded-xl p-5">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2.5">
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                  step > 2
                    ? 'bg-emerald-600 text-white'
                    : step === 2
                      ? 'bg-neutral-900 text-white'
                      : 'bg-neutral-100 text-neutral-400'
                }`}
              >
                {step > 2 ? <FiCheck className="text-xs" /> : '2'}
              </span>
              <h2
                className={`text-sm font-semibold ${
                  step >= 2 ? 'text-neutral-900' : 'text-neutral-400'
                }`}
              >
                Order Summary ({cart.length})
              </h2>
            </div>
            {step > 2 && (
              <button
                onClick={() => setStep(2)}
                className="text-xs font-medium text-neutral-600 hover:text-neutral-950 underline underline-offset-2"
              >
                View
              </button>
            )}
          </div>

          {step === 2 && (
            <div className="mt-4 space-y-4">
              <div className="divide-y divide-neutral-100">
                {cart.map((item, idx) => (
                  <div key={idx} className="flex gap-3.5 py-3 first:pt-0">
                    <div className="w-16 h-20 rounded-md bg-neutral-100 overflow-hidden shrink-0">
                      <MediaImage
                        src={item.thumbnailUrl || item.image}
                        mediaId={Array.isArray(item.mediaIds) ? item.mediaIds[0] : null}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-grow min-w-0">
                      <h3 className="text-sm font-medium text-neutral-900 line-clamp-2">
                        {item.name}
                      </h3>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        Size: {item.selectedSize || 'M'} · Qty: {item.quantity || 1}
                      </p>
                      <p className="text-sm font-semibold text-neutral-950 mt-1.5">₹{item.price}</p>
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={() => setStep(3)}
                className="w-full bg-neutral-900 hover:bg-neutral-800 text-white font-medium py-3 rounded-lg text-sm transition-colors"
              >
                Continue to Payment
              </button>
            </div>
          )}
        </section>

        {/* Step 3: Payment */}
        <section className="bg-white border border-neutral-200/80 rounded-xl p-5">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                step === 3 ? 'bg-neutral-900 text-white' : 'bg-neutral-100 text-neutral-400'
              }`}
            >
              3
            </span>
            <h2
              className={`text-sm font-semibold ${
                step === 3 ? 'text-neutral-900' : 'text-neutral-400'
              }`}
            >
              Payment
            </h2>
          </div>

          {step === 3 && (
            <div className="mt-4 space-y-3.5">
              <div className="flex items-center gap-3.5 p-3.5 border border-neutral-900 bg-neutral-50/70 rounded-lg">
                <div className="w-4 h-4 rounded-full border-[5px] border-neutral-900 shrink-0" />
                <div className="flex-grow min-w-0">
                  <p className="text-sm font-medium text-neutral-900">
                    UPI / Cards / Netbanking
                  </p>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    PhonePe, Google Pay, BHIM UPI (mrdharun200@okaxis)
                  </p>
                </div>
              </div>

              {/* Mandatory Terms & Conditions Banner */}
              {acceptedTerms ? (
                <div className="p-3.5 rounded-lg border border-emerald-200 bg-emerald-50/60 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <FiCheck className="text-emerald-700 text-base shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-emerald-900">
                        Terms & Conditions Accepted
                      </p>
                      <p className="text-[11px] text-emerald-700">Ready to complete payment.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/terms?from=checkout')}
                    className="text-xs font-medium text-emerald-800 underline underline-offset-2 shrink-0"
                  >
                    Review
                  </button>
                </div>
              ) : (
                <div className="p-3.5 rounded-lg border border-neutral-200 bg-neutral-50 space-y-1.5">
                  <div className="flex items-center gap-2 text-neutral-900">
                    <FiFileText className="text-sm shrink-0" />
                    <p className="text-xs font-semibold">Review Store Policy Before Paying</p>
                  </div>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    Please review and accept our store terms & exchange policy before placing your
                    order.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('/terms?from=checkout&autoPay=true')}
                    className="text-xs font-semibold text-neutral-900 underline underline-offset-2 pt-0.5 inline-block"
                  >
                    Read Terms & Conditions →
                  </button>
                </div>
              )}

              <button
                disabled={isProcessing}
                onClick={handlePayment}
                className={`w-full text-white font-medium py-3.5 rounded-lg text-sm flex items-center justify-center gap-2 transition-colors ${
                  isProcessing
                    ? 'bg-neutral-500 cursor-not-allowed'
                    : 'bg-neutral-900 hover:bg-neutral-800'
                }`}
              >
                {isProcessing ? (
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
        <section className="bg-white border border-neutral-200/80 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-neutral-900 mb-3">Price Details</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-neutral-600">
              <span>Price ({cart.length} items)</span>
              <span className="text-neutral-900 font-medium">₹{itemTotal + savings}</span>
            </div>
            {savings > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Combo savings</span>
                <span className="font-medium">- ₹{savings}</span>
              </div>
            )}
            <div className="flex justify-between text-neutral-600">
              <span>Delivery</span>
              <span
                className={
                  shipping === 0 ? 'text-emerald-700 font-medium' : 'text-neutral-900 font-medium'
                }
              >
                {shipping === 0 ? 'Free' : `₹${shipping}`}
              </span>
            </div>
            <div className="flex justify-between border-t border-neutral-100 pt-2.5 mt-2.5">
              <span className="font-semibold text-neutral-950">Total Payable</span>
              <span className="font-semibold text-neutral-950">₹{totalAmount}</span>
            </div>
            {comboDetails && (
              <p className="text-xs text-emerald-700 pt-1">
                Combo offer applied ({comboDetails.sets} bundle · {comboDetails.totalItems} items)
              </p>
            )}
          </div>
        </section>

        <div className="flex items-center justify-center gap-1.5 text-neutral-400 text-xs py-2">
          <FiShield className="text-sm" />
          <span>Encrypted payments · 100% authentic products</span>
        </div>
      </div>

      {/* Payment Verification Overlay */}
      {isVerifying && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-6">
          <div className="bg-white p-7 rounded-xl max-w-sm w-full text-center border border-neutral-200">
            <div className="w-10 h-10 border-2 border-neutral-900 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <h2 className="text-base font-semibold text-neutral-950 mb-1.5">
              Verifying Your Payment
            </h2>
            <p className="text-xs text-neutral-500 leading-relaxed">
              Confirming payment with the gateway. Please do not close or refresh this page.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default CheckoutPage;

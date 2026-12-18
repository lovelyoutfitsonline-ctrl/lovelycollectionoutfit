import React, { useState, useRef, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiX, FiCheck } from 'react-icons/fi';
import { AuthContext } from '../context/AuthContext';
import { ShopContext } from '../context/ShopContext';

const PolicyPage = () => {
  const navigate = useNavigate();
  const { acceptPolicies } = useContext(AuthContext);
  const { cart } = useContext(ShopContext);
  const [canProceed, setCanProceed] = useState(false);
  const scrollRef = useRef(null);

  const handleScroll = () => {
    if (scrollRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
      if (scrollTop + clientHeight >= scrollHeight - 30) {
        setCanProceed(true);
      }
    }
  };

  useEffect(() => {
    const checkScrollable = () => {
      if (scrollRef.current) {
        const { scrollHeight, clientHeight } = scrollRef.current;
        if (scrollHeight <= clientHeight + 20) {
          setCanProceed(true);
        }
      }
    };
    checkScrollable();
    window.addEventListener('resize', checkScrollable);
    return () => window.removeEventListener('resize', checkScrollable);
  }, []);

  const handleAccept = () => {
    acceptPolicies();
    if (cart && cart.length > 0) {
      navigate('/checkout');
    } else {
      navigate('/products');
    }
  };

  return (
    <div className="w-full min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="border-b border-neutral-100 bg-white">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <h1 className="text-[16px] font-semibold text-neutral-950">Return & Exchange Policy</h1>
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 -mr-1.5 rounded-lg flex items-center justify-center text-neutral-600 hover:bg-neutral-100 transition-colors"
            title="Close"
            aria-label="Close"
          >
            <FiX className="text-xl" />
          </button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto w-full px-4 pt-5 pb-32 flex-grow flex flex-col">
        <p className="text-xs text-neutral-500 mb-4">
          To be eligible for a return or exchange, please review the mandatory conditions below.
        </p>

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="overflow-y-auto max-h-[64vh] border border-neutral-200/80 rounded-xl divide-y divide-neutral-100 bg-white flex-grow"
        >
          <section className="p-4 sm:p-5 bg-neutral-50/70">
            <h2 className="text-sm font-semibold text-neutral-950 mb-1.5">
              1. Mandatory Unboxing Video
            </h2>
            <p className="text-xs text-neutral-700 leading-relaxed">
              Customers must record a clear, continuous unboxing video from start to finish in one
              single shot. The video must be unedited and without any cuts. Returns or exchanges
              will not be accepted without this video proof.
            </p>
          </section>

          <section className="p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-neutral-950 mb-1.5">2. Eligibility</h2>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Returns are strictly accepted only for products that are defective, damaged, or
              clearly used upon arrival.
            </p>
          </section>

          <section className="p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-neutral-950 mb-1.5">
              3. Size Exchange Restrictions
            </h2>
            <ul className="list-disc pl-5 space-y-1 text-xs text-neutral-600 leading-relaxed">
              <li>Size exchanges are not available for items priced below ₹300.</li>
              <li>
                Size exchanges are not available for combo sets (e.g., 3 T-shirts for ₹500, 4
                Shirts for ₹1000, or any Shirt & Pant / T-shirt & Tracksuit combos).
              </li>
            </ul>
          </section>

          <section className="p-4 sm:p-5 space-y-3">
            <h2 className="text-sm font-semibold text-neutral-950">Exchange Instructions</h2>

            <div className="space-y-3 text-xs text-neutral-600">
              <div>
                <p className="font-semibold text-neutral-900">1. Contact Us</p>
                <p className="mt-0.5 leading-relaxed">
                  Give us a call or message us to get in touch with our team and start your
                  exchange process.
                </p>
              </div>
              <div>
                <p className="font-semibold text-neutral-900">2. Return Address</p>
                <p className="mt-0.5 leading-relaxed">
                  We will provide our return address once you have contacted us.
                </p>
              </div>
              <div>
                <p className="font-semibold text-neutral-900">3. Return Shipping</p>
                <p className="mt-0.5 leading-relaxed">
                  The customer is responsible for paying the shipping charges to send the item back
                  to us.
                </p>
              </div>
              <div>
                <p className="font-semibold text-neutral-900">4. Replacement Shipping</p>
                <p className="mt-0.5 leading-relaxed">
                  We will pay the courier fees to ship the replacement product back to you.
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Sticky Bottom Action */}
      <div className="fixed bottom-0 left-0 w-full p-4 bg-white border-t border-neutral-200 z-50">
        <div className="max-w-2xl mx-auto flex flex-col items-center">
          {!canProceed && (
            <p className="text-xs text-neutral-500 mb-2">
              Scroll to the bottom to continue
            </p>
          )}
          <button
            disabled={!canProceed}
            onClick={handleAccept}
            className={`w-full py-3.5 rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2 ${
              canProceed
                ? 'bg-neutral-900 hover:bg-neutral-800 text-white cursor-pointer'
                : 'bg-neutral-200 text-neutral-400 cursor-not-allowed'
            }`}
          >
            <span>I Agree</span>
            {canProceed && <FiCheck className="text-base" />}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PolicyPage;

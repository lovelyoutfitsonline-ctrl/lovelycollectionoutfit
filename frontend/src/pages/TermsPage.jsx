import React, { useState, useRef, useEffect, useContext } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FiX, FiArrowRight, FiCheck } from 'react-icons/fi';
import { ShopContext } from '../context/ShopContext';
import { AuthContext } from '../context/AuthContext';

const TermsPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { cart, calculateCartTotals } = useContext(ShopContext);
  const { acceptPolicies } = useContext(AuthContext);

  const searchParams = new URLSearchParams(location.search);
  const fromCheckout = searchParams.get('from') === 'checkout' || location.state?.fromCheckout;
  const autoPay = searchParams.get('autoPay') === 'true';

  const { total: itemTotal, shipping } = calculateCartTotals(cart || []);
  const totalAmount = itemTotal + shipping;

  const [canProceed, setCanProceed] = useState(false);
  const scrollRef = useRef(null);

  const handleScroll = () => {
    if (scrollRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
      if (scrollTop + clientHeight >= scrollHeight - 40) {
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

  const handleAgree = () => {
    sessionStorage.setItem('lovely_terms_accepted', 'true');
    if (acceptPolicies) acceptPolicies();

    if (fromCheckout || autoPay || (cart && cart.length > 0)) {
      navigate('/checkout?startPayment=true', { replace: true });
    } else {
      navigate('/products');
    }
  };

  const handleClose = () => {
    if (fromCheckout) {
      navigate('/checkout');
    } else {
      navigate(-1);
    }
  };

  return (
    <div className="w-full min-h-screen bg-transparent flex flex-col text-[#F6F2E9]">
      {fromCheckout && (
        <div className="bg-[#162647] border-b border-[#D4AF63]/40 text-[#F3D998] px-4 py-2.5 text-xs font-semibold text-center sticky top-0 z-50">
          Please read our store terms below before proceeding to payment.
        </div>
      )}

      {/* Header */}
      <header className="border-b border-[#D4AF63]/45 bg-[#0B152B]/95 backdrop-blur-md">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <h1 className="text-[16px] font-bold gold-text tracking-wide">Terms & Conditions</h1>
          <button
            onClick={handleClose}
            className="w-9 h-9 -mr-1.5 rounded-lg flex items-center justify-center text-[#E3C070] hover:bg-[#142342] transition-colors"
            title="Close"
            aria-label="Close"
          >
            <FiX className="text-xl" />
          </button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto w-full px-4 pt-5 pb-32 flex-grow flex flex-col">
        <p className="text-xs text-[#C8AD72] mb-4">
          By placing an order on 𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒, you agree to the following store terms and
          conditions.
        </p>

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="overflow-y-auto max-h-[64vh] gold-card rounded-2xl divide-y divide-[#D4AF63]/20 flex-grow"
        >
          {/* Section 1 */}
          <section className="p-4 sm:p-5">
            <h2 className="text-sm font-bold text-[#F3D998] mb-1.5">
              1. Special Policy for Products at or below ₹300
            </h2>
            <p className="text-xs text-[#C8D0E0] leading-relaxed mb-2">
              For all products priced at ₹300 or less, the following rules apply because these
              items are provided at below-wholesale rates for customer satisfaction:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-xs text-[#D8DFEC]">
              <li>
                <strong className="text-[#F6F2E9]">No Size Exchanges:</strong> Please select your
                size carefully before placing an order.
              </li>
              <li>
                <strong className="text-[#F6F2E9]">No Refunds:</strong> We do not offer refunds
                on these specific budget items.
              </li>
            </ul>
          </section>

          {/* Section 2 */}
          <section className="p-4 sm:p-5">
            <h2 className="text-sm font-bold text-[#F3D998] mb-1.5">
              2. Order Cancellation & Changes
            </h2>
            <p className="text-xs text-[#C8D0E0] leading-relaxed mb-2">
              Once an order has been placed and payment initialized, it cannot be canceled or
              modified:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-xs text-[#D8DFEC]">
              <li>No color or size changes after order placement.</li>
              <li>No item replacement requests after checkout.</li>
            </ul>
          </section>

          {/* Section 3 */}
          <section className="p-4 sm:p-5">
            <h2 className="text-sm font-bold text-[#F3D998] mb-1.5">
              3. Online Operations & Support
            </h2>
            <p className="text-xs text-[#C8D0E0] leading-relaxed">
              We operate exclusively online. For customer assistance, order inquiries, or exchange
              support, please contact us directly via WhatsApp or our in-app chat support.
            </p>
          </section>

          {/* Section 4 */}
          <section className="p-4 sm:p-5">
            <h2 className="text-sm font-bold text-[#F3D998] mb-1.5">
              4. Product Quality Guarantee
            </h2>
            <p className="text-xs text-[#C8D0E0] leading-relaxed">
              All products sold on 𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒 are guaranteed to be 100% brand new, authentic,
              and inspected for quality before dispatch.
            </p>
          </section>

          {/* Section 5 */}
          <section className="p-4 sm:p-5">
            <h2 className="text-sm font-bold text-[#F3D998] mb-1.5">5. Address Accuracy</h2>
            <p className="text-xs text-[#C8D0E0] leading-relaxed">
              Please ensure your full delivery address, pincode, landmark, and phone number are
              100% accurate. 𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒 is not responsible for shipment delays caused by
              incorrect address details.
            </p>
          </section>

          {/* Section 6 */}
          <section className="p-4 sm:p-5">
            <h2 className="text-sm font-bold text-[#F3D998] mb-1.5">
              6. Damaged Product Policy
            </h2>
            <p className="text-xs text-[#C8D0E0] leading-relaxed mb-2">
              If you receive a damaged, defective, or incorrect-size product, please record a
              complete parcel-opening video from start to finish without any cuts or edits.
            </p>
            <ul className="list-disc pl-5 space-y-1 text-xs text-[#D8DFEC]">
              <li>A parcel-opening video or clear photos are mandatory as proof.</li>
              <li>
                If the product is damaged or the wrong size is delivered due to our mistake, we
                will arrange a replacement at no additional cost.
              </li>
              <li>Claims without proper photo or video evidence may not be accepted.</li>
            </ul>
          </section>

          {/* Section 7 */}
          <section className="p-4 sm:p-5">
            <h2 className="text-sm font-bold text-[#F3D998] mb-1.5">
              7. Exchange & Return Policy
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-[#D8DFEC]">
              <li>
                <strong className="text-[#F6F2E9]">Size Exchange:</strong> If you want to
                exchange a product for a different size, please contact the 𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒 team.
              </li>
              <li>
                <strong className="text-[#F6F2E9]">Exchange Shipping Charges:</strong> If the
                exchange is requested for personal reasons, the customer must pay the applicable
                delivery charges.
              </li>
              <li>
                <strong className="text-[#F6F2E9]">Return:</strong> If you request a return, the
                return shipping charges will be covered by 𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒, subject to our return
                policy.
              </li>
              <li>
                Please contact our customer support team before initiating any return or exchange.
              </li>
            </ul>
          </section>
        </div>
      </div>

      {/* Sticky Bottom Action */}
      <div className="fixed bottom-0 left-0 w-full p-4 bg-[#0B152B]/95 backdrop-blur-xl border-t border-[#D4AF63]/45 z-50">
        <div className="max-w-2xl mx-auto flex flex-col items-center">
          {!canProceed && (
            <p className="text-xs text-[#C8AD72] mb-2">
              Scroll to the bottom of the terms to continue
            </p>
          )}
          <button
            disabled={!canProceed}
            onClick={handleAgree}
            className={`w-full py-3.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
              canProceed
                ? 'gold-btn cursor-pointer'
                : 'bg-[#162647] text-[#7B8AA8] border border-[#D4AF63]/20 cursor-not-allowed'
            }`}
          >
            {canProceed ? (
              <>
                <FiCheck className="text-base" />
                <span>
                  {fromCheckout && totalAmount > 0
                    ? `I Agree — Pay ₹${totalAmount}`
                    : 'I Have Read & Agree'}
                </span>
                <FiArrowRight className="text-base" />
              </>
            ) : (
              'Scroll to Read Terms'
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default TermsPage;

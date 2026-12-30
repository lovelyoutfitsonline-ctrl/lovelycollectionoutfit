import React, { useContext } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FiChevronLeft, FiArrowRight, FiCheck } from 'react-icons/fi';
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
    <div className="w-full min-h-screen bg-transparent text-[#F6F2E9]">
      {/* Sticky Minimal Top Bar */}
      <header className="sticky top-0 z-40 bg-[#0A1326]/95 backdrop-blur-md border-b border-[#D4AF63]/30">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={handleClose}
              className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-[#E3C070] hover:bg-[#142342] transition-colors"
              aria-label="Go Back"
            >
              <FiChevronLeft className="text-xl" />
            </button>
            <h1 className="text-[15px] font-bold gold-text tracking-wide">
              Terms & Conditions
            </h1>
          </div>
          <span className="text-[11px] font-medium text-[#8E9BB5] tracking-wide">
            𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒
          </span>
        </div>
      </header>

      {/* Full-Page Editorial Document */}
      <main className="max-w-2xl mx-auto px-5 sm:px-6 pt-7 pb-14">
        {/* Document Intro */}
        <div className="pb-6 border-b border-[#D4AF63]/20">
          {fromCheckout && (
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E3C070] mb-2">
              Required Before Payment
            </p>
          )}
          <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-[#F6F2E9] leading-snug">
            Store Terms & Conditions
          </h2>
          <p className="text-[13.5px] text-[#A8B4CA] leading-relaxed mt-2">
            By placing an order on 𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒, you agree to the following store terms and
            conditions. Please scroll down and read every section carefully before continuing.
          </p>
        </div>

        {/* Full-Page Terms List (No Inner Box) */}
        <article className="divide-y divide-[#D4AF63]/15">
          {/* 1 */}
          <section className="py-6">
            <h3 className="text-[15px] font-semibold text-[#F3D998] tracking-[-0.01em] mb-2.5">
              1. Special Policy for Products at or below ₹300
            </h3>
            <p className="text-[13.5px] text-[#C8D0E0] leading-relaxed mb-3">
              For all products priced at ₹300 or less, the following rules apply because these
              items are provided at below-wholesale rates for customer satisfaction:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-[13.5px] text-[#D8DFEC] leading-relaxed marker:text-[#C8AD72]">
              <li>
                <strong className="text-[#F6F2E9] font-semibold">No Size Exchanges:</strong>{' '}
                Please select your size carefully before placing an order.
              </li>
              <li>
                <strong className="text-[#F6F2E9] font-semibold">No Refunds:</strong> We do not
                offer refunds on these specific budget items.
              </li>
            </ul>
          </section>

          {/* 2 */}
          <section className="py-6">
            <h3 className="text-[15px] font-semibold text-[#F3D998] tracking-[-0.01em] mb-2.5">
              2. Order Cancellation & Changes
            </h3>
            <p className="text-[13.5px] text-[#C8D0E0] leading-relaxed mb-3">
              Once an order has been placed and payment initialized, it cannot be canceled or
              modified:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-[13.5px] text-[#D8DFEC] leading-relaxed marker:text-[#C8AD72]">
              <li>No color or size changes after order placement.</li>
              <li>No item replacement requests after checkout.</li>
            </ul>
          </section>

          {/* 3 */}
          <section className="py-6">
            <h3 className="text-[15px] font-semibold text-[#F3D998] tracking-[-0.01em] mb-2.5">
              3. Online Operations & Support
            </h3>
            <p className="text-[13.5px] text-[#C8D0E0] leading-relaxed">
              We operate exclusively online. For customer assistance, order inquiries, or exchange
              support, please contact us directly via WhatsApp or our in-app chat support.
            </p>
          </section>

          {/* 4 */}
          <section className="py-6">
            <h3 className="text-[15px] font-semibold text-[#F3D998] tracking-[-0.01em] mb-2.5">
              4. Product Quality Guarantee
            </h3>
            <p className="text-[13.5px] text-[#C8D0E0] leading-relaxed">
              All products sold on 𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒 are guaranteed to be 100% brand new, authentic,
              and inspected for quality before dispatch.
            </p>
          </section>

          {/* 5 */}
          <section className="py-6">
            <h3 className="text-[15px] font-semibold text-[#F3D998] tracking-[-0.01em] mb-2.5">
              5. Address Accuracy
            </h3>
            <p className="text-[13.5px] text-[#C8D0E0] leading-relaxed">
              Please ensure your full delivery address, pincode, landmark, and phone number are
              100% accurate. 𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒 is not responsible for shipment delays caused by
              incorrect address details.
            </p>
          </section>

          {/* 6 */}
          <section className="py-6">
            <h3 className="text-[15px] font-semibold text-[#F3D998] tracking-[-0.01em] mb-2.5">
              6. Damaged Product Policy
            </h3>
            <p className="text-[13.5px] text-[#C8D0E0] leading-relaxed mb-3">
              If you receive a damaged, defective, or incorrect-size product, please record a
              complete parcel-opening video from start to finish without any cuts or edits.
            </p>
            <ul className="list-disc pl-5 space-y-2 text-[13.5px] text-[#D8DFEC] leading-relaxed marker:text-[#C8AD72]">
              <li>A parcel-opening video or clear photos are mandatory as proof.</li>
              <li>
                If the product is damaged or the wrong size is delivered due to our mistake, we
                will arrange a replacement at no additional cost.
              </li>
              <li>Claims without proper photo or video evidence may not be accepted.</li>
            </ul>
          </section>

          {/* 7 */}
          <section className="py-6">
            <h3 className="text-[15px] font-semibold text-[#F3D998] tracking-[-0.01em] mb-2.5">
              7. Exchange & Return Policy
            </h3>
            <ul className="list-disc pl-5 space-y-2 text-[13.5px] text-[#D8DFEC] leading-relaxed marker:text-[#C8AD72]">
              <li>
                <strong className="text-[#F6F2E9] font-semibold">Size Exchange:</strong> If you
                want to exchange a product for a different size, please contact the 𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒
                team.
              </li>
              <li>
                <strong className="text-[#F6F2E9] font-semibold">
                  Exchange Shipping Charges:
                </strong>{' '}
                If the exchange is requested for personal reasons, the customer must pay the
                applicable delivery charges.
              </li>
              <li>
                <strong className="text-[#F6F2E9] font-semibold">Return:</strong> If you request a
                return, the return shipping charges will be covered by 𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒, subject to
                our return policy.
              </li>
              <li>
                Please contact our customer support team before initiating any return or exchange.
              </li>
            </ul>
          </section>

          {/* 8 */}
          <section className="py-6">
            <h3 className="text-[15px] font-semibold text-[#F3D998] tracking-[-0.01em] mb-2.5">
              8. Size Exchange Policy
            </h3>
            <ul className="list-disc pl-5 space-y-2 text-[13.5px] text-[#D8DFEC] leading-relaxed marker:text-[#C8AD72]">
              <li>
                Size exchange requests are applicable only for products priced above ₹300.
              </li>
              <li>
                Customers must inform us about the size exchange within 2 days of receiving the
                product.
              </li>
              <li>
                Requests made after 3 days of delivery will not be accepted under any
                circumstances.
              </li>
              <li>
                Please contact our Lovely Outfits WhatsApp support team to initiate a size
                exchange.
              </li>
              <li>Exchange is subject to product availability.</li>
            </ul>
          </section>
        </article>

        {/* Bottom Confirmation — Reached Naturally After Scrolling Through All Terms */}
        <div className="mt-4 pt-6 border-t border-[#D4AF63]/25">
          <p className="text-[12.5px] text-[#9FAAC0] leading-relaxed mb-4">
            By continuing, you confirm that you have read and agreed to all store terms &
            conditions above.
          </p>
          <button
            type="button"
            onClick={handleAgree}
            className="w-full py-3.5 rounded-xl font-bold text-sm gold-btn transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <FiCheck className="text-base" />
            <span>
              {fromCheckout && totalAmount > 0
                ? `I Have Read & Agree — Pay ₹${totalAmount}`
                : 'I Have Read & Agree'}
            </span>
            <FiArrowRight className="text-base" />
          </button>
        </div>
      </main>
    </div>
  );
};

export default TermsPage;

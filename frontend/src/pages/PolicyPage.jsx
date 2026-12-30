import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiChevronLeft, FiCheck, FiArrowRight } from 'react-icons/fi';
import { AuthContext } from '../context/AuthContext';
import { ShopContext } from '../context/ShopContext';

const PolicyPage = () => {
  const navigate = useNavigate();
  const { acceptPolicies } = useContext(AuthContext);
  const { cart } = useContext(ShopContext);

  const handleAccept = () => {
    acceptPolicies();
    if (cart && cart.length > 0) {
      navigate('/checkout');
    } else {
      navigate('/products');
    }
  };

  return (
    <div className="w-full min-h-screen bg-transparent text-[#F6F2E9]">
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
            <h1 className="text-[15px] font-bold gold-text tracking-wide">
              Return & Exchange Policy
            </h1>
          </div>
          <span className="text-[11px] font-medium text-[#8E9BB5] tracking-wide">
            𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒
          </span>
        </div>
      </header>

      {/* Full-Page Editorial Document */}
      <main className="max-w-2xl mx-auto px-5 sm:px-6 pt-7 pb-14">
        <div className="pb-6 border-b border-[#D4AF63]/20">
          <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-[#F6F2E9] leading-snug">
            Return & Exchange Policy
          </h2>
          <p className="text-[13.5px] text-[#A8B4CA] leading-relaxed mt-2">
            To be eligible for a return or exchange on 𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒, please read all mandatory
            conditions below.
          </p>
        </div>

        <article className="divide-y divide-[#D4AF63]/15">
          <section className="py-6">
            <h3 className="text-[15px] font-semibold text-[#F3D998] tracking-[-0.01em] mb-2.5">
              1. Mandatory Unboxing Video
            </h3>
            <p className="text-[13.5px] text-[#D8DFEC] leading-relaxed">
              Customers must record a clear, continuous unboxing video from start to finish in one
              single shot. The video must be unedited and without any cuts. Returns or exchanges
              will not be accepted without this video proof.
            </p>
          </section>

          <section className="py-6">
            <h3 className="text-[15px] font-semibold text-[#F3D998] tracking-[-0.01em] mb-2.5">
              2. Eligibility
            </h3>
            <p className="text-[13.5px] text-[#C8D0E0] leading-relaxed">
              Returns are strictly accepted only for products that are defective, damaged, or
              clearly used upon arrival.
            </p>
          </section>

          <section className="py-6">
            <h3 className="text-[15px] font-semibold text-[#F3D998] tracking-[-0.01em] mb-2.5">
              3. Size Exchange Policy
            </h3>
            <ul className="list-disc pl-5 space-y-2 text-[13.5px] text-[#D8DFEC] leading-relaxed marker:text-[#C8AD72]">
              <li>
                Size exchange requests are applicable only for products priced above ₹300.
              </li>
              <li>
                Size exchanges are not available for combo sets (e.g., 3 T-shirts for ₹500, 4
                Shirts for ₹999, or combo packs).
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

          <section className="py-6">
            <h3 className="text-[15px] font-semibold text-[#F3D998] tracking-[-0.01em] mb-3.5">
              4. Exchange Instructions
            </h3>
            <dl className="space-y-4 text-[13.5px] text-[#C8D0E0]">
              <div>
                <dt className="font-semibold text-[#F6F2E9]">Contact Us</dt>
                <dd className="mt-1 leading-relaxed">
                  Give us a call or message us on WhatsApp to start your exchange process.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#F6F2E9]">Return Address</dt>
                <dd className="mt-1 leading-relaxed">
                  We will provide our return address once you have contacted our team.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#F6F2E9]">Return Shipping</dt>
                <dd className="mt-1 leading-relaxed">
                  For personal size exchanges, the customer is responsible for shipping charges to
                  send the item back.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#F6F2E9]">Replacement Shipping</dt>
                <dd className="mt-1 leading-relaxed">
                  For damaged or wrong-size deliveries due to our mistake, we cover the replacement
                  shipping at no additional cost.
                </dd>
              </div>
            </dl>
          </section>
        </article>

        {/* Natural Bottom Action */}
        <div className="mt-4 pt-6 border-t border-[#D4AF63]/25">
          <p className="text-[12.5px] text-[#9FAAC0] leading-relaxed mb-4">
            By continuing, you acknowledge and agree to our return and exchange conditions.
          </p>
          <button
            type="button"
            onClick={handleAccept}
            className="w-full py-3.5 rounded-xl font-bold text-sm gold-btn transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <FiCheck className="text-base" />
            <span>I Have Read & Agree</span>
            <FiArrowRight className="text-base" />
          </button>
        </div>
      </main>
    </div>
  );
};

export default PolicyPage;

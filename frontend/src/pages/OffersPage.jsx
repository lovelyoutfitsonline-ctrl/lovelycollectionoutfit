import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiChevronLeft, FiArrowRight } from 'react-icons/fi';
import axios from 'axios';
import { API_BASE_URL } from '../config';
import MediaImage from '../components/MediaImage';

const OffersPage = () => {
  const navigate = useNavigate();
  const [siteAssets, setSiteAssets] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadOfferPosters = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/media/site-assets`);
        if (active && res.data?.assets) {
          setSiteAssets(res.data.assets);
        }
      } catch (err) {
        console.error('Error loading offer posters from cloud storage:', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadOfferPosters();
    return () => {
      active = false;
    };
  }, []);

  const handleBannerClick = (offerType) => {
    navigate(`/products?offer=${offerType}`);
  };

  const offers = [
    {
      code: 'COMBO300',
      title: 'Any 4 Shirts for ₹999',
      subtitle: 'Mix and match from our ₹300 combo collection.',
      asset: siteAssets.offer_combo300 || null,
      alt: '4 Shirts for 999',
    },
    {
      code: 'COMBO200',
      title: 'Any 3 Items for ₹500',
      subtitle: 'Value pack picks from our ₹200 everyday collection.',
      asset: siteAssets.offer_combo200 || null,
      alt: '3 Shirts for 500',
    },
  ];

  return (
    <div className="w-full min-h-screen bg-transparent pb-24 text-[#F6F2E9]">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#0B152B]/95 backdrop-blur-md border-b border-[#D4AF63]/45">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center gap-2">
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-[#E3C070] hover:bg-[#142342] transition-colors"
            aria-label="Go Back"
          >
            <FiChevronLeft className="text-xl" />
          </button>
          <h1 className="text-[16px] font-bold gold-text tracking-wide">Offers</h1>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 pt-5 space-y-6">
        {offers.map((offer) => (
          <article
            key={offer.code}
            onClick={() => handleBannerClick(offer.code)}
            className="group gold-banner-glow rounded-2xl overflow-hidden bg-[#111E38] cursor-pointer transition-transform duration-300 hover:scale-[1.005]"
          >
            <div className="w-full aspect-[16/10] bg-[#0F1B33] overflow-hidden">
              {loading && !offer.asset ? (
                <div className="w-full h-full bg-[#13213D] animate-pulse" />
              ) : (
                <MediaImage
                  src={offer.asset?.mediaUrl || ''}
                  mediaId={offer.asset?.mediaId || null}
                  alt={offer.alt}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                />
              )}
            </div>
            <div className="p-4 flex items-center justify-between gap-4 border-t border-[#D4AF63]/30">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#F3D998]">
                  {offer.title}
                </h2>
                <p className="text-xs text-[#9FAAC0] mt-0.5">{offer.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleBannerClick(offer.code);
                }}
                className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg gold-btn text-xs font-bold transition-all"
              >
                <span>Shop</span>
                <FiArrowRight className="text-xs" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export default OffersPage;

import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import { BACKEND_URL, API_BASE_URL } from '../config';
import MediaImage from './MediaImage';

const BannerSlider = () => {
  const [banners, setBanners] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  const fixBannerUrl = (url) => {
    if (!url) return url;
    if (url.startsWith('data:')) return url;
    return url.replace(/http:\/\/localhost:5000|http:\/\/127\.0\.0\.1:5000/g, BACKEND_URL);
  };

  const fetchBanners = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/banners`);
      const fixedBanners = response.data.map(banner => ({
        ...banner,
        image: fixBannerUrl(banner.image)
      }));
      setBanners(fixedBanners);
      setCurrentIndex((prev) => (fixedBanners.length > 0 && prev >= fixedBanners.length ? 0 : prev));
    } catch (error) {
      console.error("Error fetching banners:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBanners();

    const socket = io(BACKEND_URL);
    socket.on('banners-updated', fetchBanners);
    window.addEventListener('focus', fetchBanners);

    return () => {
      socket.off('banners-updated', fetchBanners);
      socket.disconnect();
      window.removeEventListener('focus', fetchBanners);
    };
  }, [fetchBanners]);

  useEffect(() => {
    if (banners.length > 1) {
      const timer = setInterval(() => {
        setCurrentIndex((prevIndex) => (prevIndex + 1) % banners.length);
      }, 5000);
      return () => clearInterval(timer);
    }
  }, [banners.length]);

  if (loading) {
    return (
      <div className="w-full h-[300px] rounded-[35px] bg-blue-50 animate-pulse flex items-center justify-center">
        <span className="text-blue-200 font-black italic">LOVELY OFFERS</span>
      </div>
    );
  }

  if (banners.length === 0) {
    return null;
  }

  return (
    <div className="w-full h-[300px] rounded-[35px] overflow-hidden shadow-2xl shadow-blue-500/20 relative group">
      {banners.map((banner, index) => (
        <div
          key={banner._id || banner.id || index}
          className={`absolute inset-0 w-full h-full transition-all duration-1000 ease-in-out transform ${index === currentIndex ? 'opacity-100 scale-100 translate-x-0' : 'opacity-0 scale-105 translate-x-full'
            } ${banner.bgColor || 'bg-gradient-to-r from-blue-600 to-sky-400'} flex items-center justify-center text-center`}
        >
          {banner.image && (
            <MediaImage
              src={banner.image}
              mediaId={banner.mediaId || null}
              alt={banner.title || 'Offer Banner'}
              eager={index === 0}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
        </div>
      ))}

      {/* Indicators */}
      {banners.length > 1 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-20">
          {banners.map((_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => setCurrentIndex(index)}
              aria-label={`Banner ${index + 1}`}
              className={`h-1.5 rounded-full transition-all duration-500 ${index === currentIndex ? 'w-8 bg-white' : 'w-2 bg-white/40'
                }`}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default BannerSlider;

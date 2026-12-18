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
      const fixedBanners = response.data.map((banner) => ({
        ...banner,
        image: fixBannerUrl(banner.image),
      }));
      setBanners(fixedBanners);
      setCurrentIndex((prev) => (fixedBanners.length > 0 && prev >= fixedBanners.length ? 0 : prev));
    } catch (error) {
      console.error('Error fetching banners:', error);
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
    return <div className="w-full aspect-[16/10] max-h-[300px] rounded-xl bg-neutral-100 animate-pulse" />;
  }

  if (banners.length === 0) {
    return null;
  }

  return (
    <div className="w-full aspect-[16/10] max-h-[320px] rounded-xl overflow-hidden bg-neutral-100 relative">
      {banners.map((banner, index) => (
        <div
          key={banner._id || banner.id || index}
          className={`absolute inset-0 w-full h-full transition-opacity duration-700 ease-out ${
            index === currentIndex ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
          }`}
        >
          {banner.image && (
            <MediaImage
              src={banner.image}
              mediaId={banner.mediaId || null}
              alt={banner.title || 'Offer Banner'}
              eager={index === 0}
              className="w-full h-full object-cover"
            />
          )}
        </div>
      ))}

      {banners.length > 1 && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-20">
          {banners.map((_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => setCurrentIndex(index)}
              aria-label={`Slide ${index + 1}`}
              className={`h-1 rounded-full transition-all duration-300 ${
                index === currentIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/50'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default BannerSlider;

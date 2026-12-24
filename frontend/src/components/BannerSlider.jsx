import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import { BACKEND_URL, API_BASE_URL } from '../config';
import MediaImage from './MediaImage';

const SWIPE_THRESHOLD = 40;
const AUTO_SLIDE_MS = 1000;

const BannerSlider = () => {
  const [banners, setBanners] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const isHorizontalSwipeRef = useRef(null);
  const pointerActiveRef = useRef(false);
  const containerRef = useRef(null);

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
      setCurrentIndex((prev) =>
        fixedBanners.length > 0 && prev >= fixedBanners.length ? 0 : prev
      );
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

  const goToPrev = useCallback(() => {
    setCurrentIndex((prev) => (banners.length > 1 ? (prev - 1 + banners.length) % banners.length : 0));
  }, [banners.length]);

  const goToNext = useCallback(() => {
    setCurrentIndex((prev) => (banners.length > 1 ? (prev + 1) % banners.length : 0));
  }, [banners.length]);

  // Auto-advance (pauses while dragging, resets timer whenever currentIndex changes)
  useEffect(() => {
    if (banners.length <= 1 || isDragging) return undefined;
    const timer = setTimeout(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % banners.length);
    }, AUTO_SLIDE_MS);
    return () => clearTimeout(timer);
  }, [banners.length, currentIndex, isDragging]);

  // Unified pointer/touch drag handling (works on mobile touch, desktop mouse, and DevTools device mode)
  const handleStart = (clientX, clientY) => {
    if (banners.length <= 1) return;
    pointerActiveRef.current = true;
    startXRef.current = clientX;
    startYRef.current = clientY;
    isHorizontalSwipeRef.current = null;
    setIsDragging(true);
    setDragOffset(0);
  };

  const handleMove = (clientX, clientY) => {
    if (!pointerActiveRef.current || banners.length <= 1) return;
    const dx = clientX - startXRef.current;
    const dy = clientY - startYRef.current;

    if (isHorizontalSwipeRef.current === null && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      isHorizontalSwipeRef.current = Math.abs(dx) >= Math.abs(dy);
    }

    if (isHorizontalSwipeRef.current) {
      const width = containerRef.current?.offsetWidth || 360;
      const clamped = Math.max(-width * 0.45, Math.min(width * 0.45, dx));
      setDragOffset(clamped);
    }
  };

  const handleEnd = () => {
    if (!pointerActiveRef.current) return;
    pointerActiveRef.current = false;

    if (isHorizontalSwipeRef.current && Math.abs(dragOffset) >= SWIPE_THRESHOLD) {
      if (dragOffset < 0) {
        goToNext();
      } else {
        goToPrev();
      }
    }

    isHorizontalSwipeRef.current = null;
    setIsDragging(false);
    setDragOffset(0);
  };

  if (loading) {
    return (
      <div className="w-full aspect-[16/10] max-h-[300px] rounded-2xl bg-[#111E38] border border-[#D4AF63]/40 animate-pulse" />
    );
  }

  if (banners.length === 0) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className="w-full aspect-[16/10] max-h-[320px] rounded-2xl overflow-hidden bg-[#0D1830] gold-banner-glow relative select-none touch-pan-y cursor-grab active:cursor-grabbing"
      onTouchStart={(e) => {
        if (e.touches[0]) handleStart(e.touches[0].clientX, e.touches[0].clientY);
      }}
      onTouchMove={(e) => {
        if (e.touches[0]) handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }}
      onTouchEnd={handleEnd}
      onTouchCancel={handleEnd}
      onMouseDown={(e) => {
        e.preventDefault();
        handleStart(e.clientX, e.clientY);
      }}
      onMouseMove={(e) => {
        if (pointerActiveRef.current) handleMove(e.clientX, e.clientY);
      }}
      onMouseUp={handleEnd}
      onMouseLeave={handleEnd}
    >
      {/* Horizontal Sliding Track */}
      <div
        className={`flex w-full h-full ${
          isDragging ? 'transition-none' : 'transition-transform duration-300 ease-out'
        }`}
        style={{
          transform: `translate3d(calc(-${currentIndex * 100}% + ${dragOffset}px), 0, 0)`,
        }}
      >
        {banners.map((banner, index) => (
          <div
            key={banner._id || banner.id || index}
            className="w-full h-full flex-shrink-0"
            onDragStart={(e) => e.preventDefault()}
          >
            {banner.image && (
              <MediaImage
                src={banner.image}
                mediaId={banner.mediaId || null}
                alt={banner.title || 'Offer Banner'}
                eager={index === 0}
                className="w-full h-full object-cover pointer-events-none select-none"
              />
            )}
          </div>
        ))}
      </div>

      {/* Tappable Dot Indicators */}
      {banners.length > 1 && (
        <div
          className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1 z-20"
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          {banners.map((_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => setCurrentIndex(index)}
              aria-label={`Slide ${index + 1}`}
              className="p-1.5 flex items-center justify-center"
            >
              <span
                className={`block h-1.5 rounded-full transition-all duration-300 ${
                  index === currentIndex
                    ? 'w-6 bg-[#E3C070] shadow-[0_0_10px_rgba(227,192,112,0.9)]'
                    : 'w-1.5 bg-[#F6F2E9]/45'
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default BannerSlider;

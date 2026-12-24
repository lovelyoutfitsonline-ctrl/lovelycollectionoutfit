import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiArrowRight } from 'react-icons/fi';
import axios from 'axios';
import { API_BASE_URL } from '../config';
import { normalizeMediaUrl } from '../components/MediaImage';

const HomePage = () => {
  const navigate = useNavigate();
  const [heroVideoUrl, setHeroVideoUrl] = useState('');

  useEffect(() => {
    let active = true;
    const loadHeroAsset = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/media/site-assets`);
        const videoAsset = res.data?.assets?.hero_video;
        if (active && videoAsset?.mediaUrl) {
          setHeroVideoUrl(normalizeMediaUrl(videoAsset.mediaUrl));
        }
      } catch (err) {
        console.error('Error loading hero video from cloud storage:', err);
      }
    };
    loadHeroAsset();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-neutral-950 flex flex-col justify-end">
      {/* Background Editorial Video streamed from Google Drive */}
      {heroVideoUrl && (
        <video
          key={heroVideoUrl}
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          className="absolute inset-0 w-full h-full object-cover scale-[1.15] opacity-85"
        >
          <source src={heroVideoUrl} type="video/mp4" />
        </video>
      )}

      {/* Clean Dark Editorial Gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/20 pointer-events-none" />

      {/* Content */}
      <div className="relative z-10 max-w-md mx-auto w-full px-6 pb-16 text-center">
        <p className="text-[11px] uppercase tracking-[0.28em] text-white/75 font-medium mb-3">
          Est Sign  2026 · Online Store
        </p>
        <h1 className="text-4xl sm:text-5xl tracking-wide text-white leading-tight mb-8">
          𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒
        </h1>

        <button
          onClick={() => navigate('/products')}
          className="w-full py-4 px-6 bg-white text-neutral-950 hover:bg-neutral-100 active:scale-[0.99] transition-all rounded-lg text-sm font-semibold tracking-wider uppercase flex items-center justify-center gap-2"
        >
          <span>Shop Collection</span>
          <FiArrowRight className="text-base" />
        </button>
      </div>
    </div>
  );
};

export default HomePage;

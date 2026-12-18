import React from 'react';
import { useNavigate } from 'react-router-dom';
import { FiArrowRight } from 'react-icons/fi';
import bgVideo from "../../data's/videos/lovely collection video.mp4";

const HomePage = () => {
  const navigate = useNavigate();

  return (
    <div className="relative w-full h-screen overflow-hidden bg-neutral-950 flex flex-col justify-end">
      {/* Background Editorial Video */}
      <video
        autoPlay
        loop
        muted
        playsInline
        className="absolute inset-0 w-full h-full object-cover scale-[1.15] opacity-85"
      >
        <source src={bgVideo} type="video/mp4" />
      </video>

      {/* Clean Dark Editorial Gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/20 pointer-events-none" />

      {/* Content */}
      <div className="relative z-10 max-w-md mx-auto w-full px-6 pb-16 text-center">
        <p className="text-[11px] uppercase tracking-[0.28em] text-white/75 font-medium mb-3">
          Est. 2024 · Online Store
        </p>
        <h1 className="text-4xl sm:text-5xl tracking-wide text-white leading-tight mb-8">
          𝐋𝐨𝐯𝐞𝐥𝐲𝐨𝐮𝐭𝐟𝐢𝐭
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

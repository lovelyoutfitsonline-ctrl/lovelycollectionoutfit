import React from 'react';

const SplashEffect = ({ fadingOut = false }) => {
  const logo = '/lovely-eagle.png';

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center select-none px-6 transition-opacity duration-300 ease-out ${fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      style={{
        background:
          'radial-gradient(circle at 50% 46%, #11264E 0%, #0A1732 48%, #050C1C 100%)',
      }}
    >
      <div className="flex flex-col items-center text-center animate-splash-crest max-w-md w-full">
        {/* EST. 2026 Above Eagle Crest */}
        <p
          className="text-[12px] sm:text-[13px] tracking-[0.24em] uppercase text-[#E4C780] font-semibold mb-3"
          style={{
            fontFamily: "'Cinzel', Georgia, serif",
            textShadow: '0 1px 6px rgba(0, 0, 0, 0.55)',
          }}
        >
          EST. 2026
        </p>

        {/* Gold & Silver Winged Eagle Crest */}
        <div className="relative flex items-center justify-center w-64 sm:w-72 h-32 sm:h-36 mb-4">
          <div
            className="absolute inset-x-8 inset-y-4 rounded-full blur-2xl opacity-30 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(236,200,114,0.75) 0%, rgba(16,38,78,0) 75%)',
            }}
          />
          <img
            src={logo}
            alt="LOVELY OUTFITS Crest"
            fetchPriority="high"
            className="relative w-full h-full object-contain scale-[1.18] drop-shadow-[0_8px_18px_rgba(0,0,0,0.68)]"
            onError={(e) => {
              e.target.style.display = 'none';
            }}
          />
        </div>

        {/* Metallic Brushed Gold Serif Brand Wordmark */}
        <h1 className="crest-serif-gold text-[28px] sm:text-[36px] font-bold tracking-[0.07em] leading-none whitespace-nowrap">
          LOVELY OUTFITS
        </h1>

        {/* Tagline */}
        <p
          className="text-[11px] sm:text-[12.5px] tracking-[0.21em] uppercase text-[#E2C682] font-medium mt-2.5"
          style={{ textShadow: '0 1px 6px rgba(0, 0, 0, 0.5)' }}
        >
          STYLE &bull; COMFORT &bull; CONFIDENCE
        </p>

        {/* Ornate Metallic Gold Filigree Scroll Flourish */}
        <div className="mt-3.5 w-48 sm:w-56 flex items-center justify-center">
          <svg
            viewBox="0 0 260 38"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-auto drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="crestGold" x1="0" y1="0" x2="260" y2="38" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#B88D3D" />
                <stop offset="28%" stopColor="#F4DA92" />
                <stop offset="50%" stopColor="#FFF2C4" />
                <stop offset="72%" stopColor="#E4BE6A" />
                <stop offset="100%" stopColor="#B08434" />
              </linearGradient>
            </defs>
            {/* Outer horizontal taper lines */}
            <path d="M12 10H98" stroke="url(#crestGold)" strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
            <path d="M162 10H248" stroke="url(#crestGold)" strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
            {/* Left baroque scroll curls */}
            <path
              d="M126 11C118 4 102 5 96 12C92 17 95 23 101 23C106 23 109 19 107 15C105 12 100 13 100 16"
              stroke="url(#crestGold)"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M94 11C84 11 76 17 64 17C58 17 55 13 58 10"
              stroke="url(#crestGold)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M124 14C116 20 112 29 103 28C99 27 98 24 100 22"
              stroke="url(#crestGold)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            {/* Right baroque scroll curls (mirror) */}
            <path
              d="M134 11C142 4 158 5 164 12C168 17 165 23 159 23C154 23 151 19 153 15C155 12 160 13 160 16"
              stroke="url(#crestGold)"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M166 11C176 11 184 17 196 17C202 17 205 13 202 10"
              stroke="url(#crestGold)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M136 14C144 20 148 29 157 28C161 27 162 24 160 22"
              stroke="url(#crestGold)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            {/* Central fleur-de-lis crest finial */}
            <path
              d="M130 4C133 9 135 13 130 19C125 13 127 9 130 4Z"
              fill="url(#crestGold)"
            />
            <path
              d="M130 18C135 23 135 28 130 35C125 28 125 23 130 18Z"
              fill="url(#crestGold)"
            />
            <circle cx="130" cy="18" r="2.6" fill="#0B1936" stroke="url(#crestGold)" strokeWidth="1.5" />
          </svg>
        </div>
      </div>
    </div>
  );
};

export default SplashEffect;

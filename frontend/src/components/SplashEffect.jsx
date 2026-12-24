import React from 'react';

const SplashEffect = () => {
  const logo = '/lovely-eagle.png';

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0A1326] select-none px-6">
      <div className="flex flex-col items-center text-center">
        <div className="w-28 h-24 mb-5 flex items-center justify-center animate-splash-logo">
          <img
            src={logo}
            alt="Lovely Outfits"
            className="w-full h-full object-contain scale-[1.55] drop-shadow-[0_0_12px_rgba(227,192,112,0.45)]"
            onError={(e) => {
              e.target.style.display = 'none';
            }}
          />
        </div>

        <div className="animate-splash-text">
          <p className="text-[10px] tracking-[0.26em] uppercase text-[#C8AD72] font-semibold mb-1.5">
            EST. 2026
          </p>
          <h1 className="text-2xl sm:text-3xl tracking-wide gold-text font-bold">
            𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒
          </h1>
          <p className="text-[10.5px] text-[#C8AD72] tracking-[0.22em] uppercase mt-2">
            STYLE · COMFORT · CONFIDENCE
          </p>
        </div>

        <div className="w-36 h-[2px] bg-[#1D2D4E] rounded-full overflow-hidden mt-8">
          <div className="h-full bg-gradient-to-r from-[#B98F3E] via-[#F0D48C] to-[#D4AF63] rounded-full animate-splash-line" />
        </div>
      </div>
    </div>
  );
};

export default SplashEffect;

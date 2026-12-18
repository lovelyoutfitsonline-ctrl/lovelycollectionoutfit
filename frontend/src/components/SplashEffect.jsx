import React from 'react';

const SplashEffect = () => {
  const logo = '/image_imgupscaler.ai_V1_Fast__2K-removebg-preview-Photoroom.png';

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white select-none px-6">
      <div className="flex flex-col items-center text-center">
        <div className="w-24 h-24 mb-5 flex items-center justify-center animate-splash-logo">
          <img
            src={logo}
            alt="Lovely Outfits"
            className="w-full h-full object-contain scale-[1.8]"
            onError={(e) => {
              e.target.style.display = 'none';
            }}
          />
        </div>

        <div className="animate-splash-text">
          <h1 className="text-2xl tracking-wide text-neutral-950">
            𝐋𝐨𝐯𝐞𝐥𝐲𝐨𝐮𝐭𝐟𝐢𝐭
          </h1>
          <p className="text-[11px] text-neutral-400 tracking-[0.18em] uppercase mt-1.5">
            Est. 2024
          </p>
        </div>

        <div className="w-32 h-[2px] bg-neutral-100 rounded-full overflow-hidden mt-8">
          <div className="h-full bg-neutral-900 rounded-full animate-splash-line" />
        </div>
      </div>
    </div>
  );
};

export default SplashEffect;

import React, { useEffect, useState } from 'react';
import { audio } from '../game/audio';

interface DeathScreenProps {
  onRetry: () => void;
  onMainMenu: () => void;
}

export const DeathScreen: React.FC<DeathScreenProps> = ({ onRetry, onMainMenu }) => {
  const [showButtons, setShowButtons] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setShowButtons(true), 1150);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#040407]/82 backdrop-blur-[2px]">
      {/* Classic Souls-like feathered dark horizontal band */}
      <div
        className="w-full py-12 sm:py-16 flex flex-col items-center justify-center animate-souls-band"
        style={{
          background:
            'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.88) 26%, rgba(0,0,0,0.92) 74%, rgba(0,0,0,0) 100%)',
        }}
      >
        <h1
          className="font-medieval font-normal text-5xl sm:text-7xl md:text-8xl uppercase text-[#8f1d22] animate-souls-text text-center pl-[0.28em]"
          style={{
            textShadow:
              '0 0 28px rgba(145, 22, 28, 0.72), 0 0 6px rgba(190, 42, 48, 0.45), 0 4px 18px rgba(0, 0, 0, 0.98)',
          }}
        >
          YOU DIED
        </h1>
        <p className="font-story italic text-sm sm:text-base text-[#b8a99e]/75 mt-3 tracking-wide animate-fade-slow">
          Lady Bertilak has caught you within the halls of Hautdesert.
        </p>
      </div>

      {/* Delayed Retry / Main Menu actions */}
      <div
        className={`mt-10 flex flex-col sm:flex-row items-center gap-3.5 transition-all duration-700 ${
          showButtons ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 pointer-events-none'
        }`}
      >
        <button
          type="button"
          onMouseEnter={() => audio.playUiHover()}
          onClick={onRetry}
          className="haut-btn min-w-[180px] py-3 px-8 font-medieval text-sm sm:text-base tracking-[0.22em] uppercase border-[#9e3c3c] text-[#f7e7e4] cursor-pointer"
        >
          Retry
        </button>
        <button
          type="button"
          onMouseEnter={() => audio.playUiHover()}
          onClick={onMainMenu}
          className="haut-btn min-w-[180px] py-3 px-8 font-medieval text-sm sm:text-base tracking-[0.2em] uppercase text-[#d8cfc0] cursor-pointer"
        >
          Main Menu
        </button>
      </div>
    </div>
  );
};

import React from 'react';
import { audio } from '../game/audio';
import { PentangleDivider } from './PentangleDivider';

interface MainMenuProps {
  shieldIcon: string;
  onStart: () => void;
  onSettings: () => void;
  onExit: () => void;
  onUnlockAudio: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  shieldIcon,
  onStart,
  onSettings,
  onExit,
  onUnlockAudio,
}) => {
  return (
    <div
      className="fixed inset-0 z-20 flex min-h-full flex-col items-center justify-between gap-8 overflow-y-auto overscroll-y-contain py-5 sm:py-10 px-5 sm:px-6 pointer-events-auto"
      onMouseDown={onUnlockAudio}
    >
      {/* Soft top & bottom gradient scrims so the animated Hautdesert Castle shines cleanly in the middle */}
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#07090f]/80 via-transparent to-[#07090f]/88" />

      {/* Title Lockup */}
      <div className="relative z-10 flex shrink-0 flex-col items-center text-center mt-1 sm:mt-4 animate-fade-slow">
        <div className="flex items-center gap-2.5 mb-3">
          <img
            src={shieldIcon}
            alt="Sir Gawain's Red Pentangle Shield"
            className="w-7 h-7 pixel-canvas drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]"
          />
          <span className="font-medieval text-[11px] sm:text-xs tracking-[0.34em] uppercase text-[#c8ba9b]/90">
            Sir Gawain at Castle Hautdesert
          </span>
          <img
            src={shieldIcon}
            alt=""
            className="w-7 h-7 pixel-canvas drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]"
          />
        </div>

        <h1
          className="font-medieval font-bold text-4xl sm:text-6xl md:text-7xl tracking-[0.14em] text-transparent bg-clip-text bg-gradient-to-b from-[#fff3cf] via-[#e2c26d] to-[#997831] drop-shadow-[0_6px_24px_rgba(0,0,0,0.95)]"
          style={{ WebkitTextStroke: '0.5px rgba(32, 22, 10, 0.55)' }}
        >
          THE GREEN SASH
        </h1>

        <p className="font-story italic text-lg sm:text-2xl tracking-[0.12em] text-[#7ae0a5] mt-1.5 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
          A Tale of Hautdesert
        </p>

        <PentangleDivider size={24} className="mt-4" />
      </div>

      {/* Menu Actions */}
      <div className="relative z-10 flex shrink-0 flex-col items-center w-full max-w-xs gap-3 mb-2">
        <button
          type="button"
          onMouseEnter={() => {
            audio.playUiHover();
          }}
          onClick={onStart}
          className="haut-btn w-full py-3.5 px-8 font-medieval text-base sm:text-lg font-semibold tracking-[0.22em] uppercase border-[#c79a3b] text-[#fff4d6] cursor-pointer"
        >
          Start Game
        </button>

        <button
          type="button"
          onMouseEnter={() => {
            audio.playUiHover();
          }}
          onClick={() => {
            onUnlockAudio();
            audio.playUiClick();
            onSettings();
          }}
          className="haut-btn w-full py-3 px-8 font-medieval text-sm sm:text-base tracking-[0.2em] uppercase cursor-pointer"
        >
          Settings
        </button>

        <button
          type="button"
          onMouseEnter={() => {
            audio.playUiHover();
          }}
          onClick={onExit}
          className="haut-btn haut-btn-danger w-full py-2.5 px-8 font-medieval text-sm tracking-[0.2em] uppercase text-[#d8cfc0] cursor-pointer"
        >
          Exit
        </button>

        <p className="mt-3 text-center font-story italic text-xs sm:text-sm text-[#bfb6a2]/75 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
          Lord Bertilak rides to the hunt. Uncover the sash before the Lady finds you.
        </p>
      </div>
    </div>
  );
};

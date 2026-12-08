import React, { useEffect, useRef } from 'react';
import { audio } from '../game/audio';
import { PentangleDivider, PentangleEmblem } from './PentangleDivider';

interface VictoryProps {
  elapsedSeconds: number;
  sashIcon: string;
  shieldIcon: string;
  onViewCredits: () => void;
}

function formatDuration(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const VictoryScreen: React.FC<VictoryProps> = ({
  elapsedSeconds,
  sashIcon,
  shieldIcon,
  onViewCredits,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  useTouchScrollFallback(scrollRef);
  return (
    <div ref={scrollRef} className="victory-scroll fixed inset-0 z-30 overflow-y-auto p-3 sm:p-4 bg-[#07090f]/85">
      <div className="haut-panel mx-auto my-2 w-full max-w-lg p-5 sm:p-10 text-center flex flex-col items-center gap-4 animate-fade-slow">
        <div className="flex items-center gap-4">
          <img src={shieldIcon} alt="Pentangle Shield" className="w-8 h-8 pixel-canvas" />
          <img
            src={sashIcon}
            alt="The Green Sash"
            className="w-10 h-9 pixel-canvas drop-shadow-[0_0_12px_rgba(62,232,134,0.65)]"
          />
          <img src={shieldIcon} alt="Pentangle Shield" className="w-8 h-8 pixel-canvas" />
        </div>

        <span className="font-medieval text-[11px] tracking-[0.34em] uppercase text-[#7fe6ab]">
          Quest Completed
        </span>

        <h1 className="font-medieval font-bold text-3xl sm:text-5xl tracking-[0.16em] uppercase text-transparent bg-clip-text bg-gradient-to-b from-[#fff5d4] via-[#e5c268] to-[#9c7930]">
          The Sash Delivered
        </h1>

        <PentangleDivider size={22} />

        <p className="font-story italic text-base sm:text-lg text-[#e8dfcb] leading-relaxed max-w-md">
          Through quiet corridors and torchlit stone, Sir Gawain kept his word. The Green Sash now
          rests in Lord Bertilak&apos;s hands beneath the winter dawn.
        </p>

        <div className="mt-1 px-5 py-2 bg-[#12161f]/90 border border-[#5e5036] flex items-center gap-4 text-xs">
          <span className="font-medieval tracking-[0.18em] uppercase text-[#bfb297]">
            Time Inside Hautdesert
          </span>
          <span className="font-pixel text-sm text-[#f2d685]">
            {formatDuration(elapsedSeconds)}
          </span>
        </div>

        <button
          type="button"
          onMouseEnter={() => audio.playUiHover()}
          onClick={onViewCredits}
          className="haut-btn mt-4 py-3 px-10 font-medieval text-sm sm:text-base tracking-[0.22em] uppercase border-[#c79a3b] text-[#fff4d6] cursor-pointer"
        >
          View Credits
        </button>
      </div>
    </div>
  );
};

interface CreditsProps {
  onMainMenu: () => void;
  onPlayAgain: () => void;
}

/**
 * Drag-to-scroll safety net for touch. Native panning (touch-action: pan-y) is the normal
 * path: the browser then fires `pointercancel` and this handler stands down. If something
 * stops native panning (pointermoves keep arriving, scrollTop does not change), we scroll
 * the container ourselves so Credits can never get stuck on a phone.
 */
function useTouchScrollFallback(ref: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let id: number | null = null;
    let startY = 0;
    let startTop = 0;
    let active = false;
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      id = e.pointerId;
      startY = e.clientY;
      startTop = el.scrollTop;
      active = false;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const dy = startY - e.clientY;
      if (!active && Math.abs(dy) > 12) active = true;
      if (active) el.scrollTop = startTop + dy;
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId === id) id = null;
    };
    el.addEventListener('pointerdown', down, { passive: true });
    el.addEventListener('pointermove', move, { passive: true });
    el.addEventListener('pointerup', end, { passive: true });
    el.addEventListener('pointercancel', end, { passive: true });
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', end);
      el.removeEventListener('pointercancel', end);
    };
  }, [ref]);
}

export const CreditsScreen: React.FC<CreditsProps> = ({ onMainMenu, onPlayAgain }) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  useTouchScrollFallback(scrollRef);
  return (
    <div
      ref={scrollRef}
      className="credits-scroll fixed inset-0 z-30 overflow-y-auto overscroll-y-contain p-3 sm:p-4 bg-[#07090f]/85"
    >
      <div className="haut-panel mx-auto my-2 w-full max-w-lg p-5 sm:p-11 text-center flex flex-col items-center gap-4 sm:gap-6 animate-fade-slow">
        <div className="flex flex-col items-center">
          <PentangleEmblem size={30} className="mb-3 opacity-90" />
          <h2 className="font-medieval font-bold text-2xl sm:text-3xl tracking-[0.22em] uppercase text-[#f5dc93]">
            The Green Sash
          </h2>
          <p className="font-story italic text-base text-[#7ae0a5] tracking-[0.1em] mt-0.5">
            A Tale of Hautdesert
          </p>
          <PentangleDivider size={18} className="mt-4" />
        </div>

        <span className="font-medieval text-[11px] tracking-[0.36em] uppercase text-[#b8ab92]">
          Credits
        </span>

        {/* Exact required credits — unchanged names and roles */}
        <div className="w-full max-w-sm flex flex-col gap-5 py-1">
          <div className="flex flex-col items-center gap-1">
            <span className="font-medieval text-xs tracking-[0.28em] uppercase text-[#c79f4a]">
              Director
            </span>
            <span className="font-story text-2xl sm:text-[26px] text-[#f7efdc] tracking-wide">
              Sajjad Khorram
            </span>
          </div>

          <div className="h-[1px] w-24 mx-auto bg-gradient-to-r from-transparent via-[#7d6741]/70 to-transparent" />

          <div className="flex flex-col items-center gap-1">
            <span className="font-medieval text-xs tracking-[0.28em] uppercase text-[#c79f4a]">
              Design
            </span>
            <span className="font-story text-2xl sm:text-[26px] text-[#f7efdc] tracking-wide">
              SleepySaye &amp; Sed MMD
            </span>
          </div>

          <div className="h-[1px] w-24 mx-auto bg-gradient-to-r from-transparent via-[#7d6741]/70 to-transparent" />

          <div className="flex flex-col items-center gap-1">
            <span className="font-medieval text-xs tracking-[0.28em] uppercase text-[#c79f4a]">
              Developer
            </span>
            <span className="font-story text-2xl sm:text-[26px] text-[#f7efdc] tracking-wide">
              Andrew
            </span>
          </div>
        </div>

        <p className="font-story italic text-xs sm:text-sm text-[#ada38e] mt-1">
          Inspired by the medieval Arthurian poem <em>Sir Gawain and the Green Knight</em>.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-xs sm:max-w-sm pt-2">
          <button
            type="button"
            onMouseEnter={() => audio.playUiHover()}
            onClick={onPlayAgain}
            className="haut-btn w-full py-2.5 px-6 font-medieval text-xs sm:text-sm tracking-[0.18em] uppercase border-[#c79a3b] text-[#fff4d6] cursor-pointer"
          >
            Play Again
          </button>
          <button
            type="button"
            onMouseEnter={() => audio.playUiHover()}
            onClick={onMainMenu}
            className="haut-btn w-full py-2.5 px-6 font-medieval text-xs sm:text-sm tracking-[0.18em] uppercase cursor-pointer"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};

export const ExitedScreen: React.FC<{ onReturn: () => void }> = ({ onReturn }) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#06070c]/78 backdrop-blur-[2px]">
    <div className="haut-panel w-full max-w-sm p-8 text-center flex flex-col items-center gap-4 animate-fade-slow">
      <PentangleEmblem size={28} />
      <h2 className="font-medieval text-2xl tracking-[0.22em] uppercase text-[#f2d685]">
        Farewell, Knight
      </h2>
      <p className="font-story italic text-base text-[#cfc6b4]">
        Thank you for playing <em>The Green Sash: A Tale of Hautdesert</em>. You may now safely
        close this window, or return to the castle gates.
      </p>
      <button
        type="button"
        onMouseEnter={() => audio.playUiHover()}
        onClick={onReturn}
        className="haut-btn mt-2 py-2.5 px-8 font-medieval text-xs sm:text-sm tracking-[0.2em] uppercase border-[#c79a3b] text-[#fff4d6] cursor-pointer"
      >
        Return to Title
      </button>
    </div>
  </div>
);

import React, { useEffect, useState } from 'react';
import { audio } from '../game/audio';
import { codeMatchesAction } from '../game/settings';
import { KeyBindings } from '../game/types';
import { PentangleDivider } from './PentangleDivider';

interface PauseMenuProps {
  hasProgress: boolean;
  settingsOpen: boolean;
  keyBindings: KeyBindings;
  onResume: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
  onExit: () => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  hasProgress,
  settingsOpen,
  keyBindings,
  onResume,
  onOpenSettings,
  onMainMenu,
  onExit,
}) => {
  const [confirmAction, setConfirmAction] = useState<'menu' | 'exit' | null>(null);

  useEffect(() => {
    if (settingsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (codeMatchesAction(e.code, 'pause', keyBindings) || e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (confirmAction) {
          audio.playUiHover();
          setConfirmAction(null);
        } else {
          onResume();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [settingsOpen, confirmAction, keyBindings, onResume]);

  const requestLeave = (target: 'menu' | 'exit') => {
    audio.playUiClick();
    if (hasProgress) {
      setConfirmAction(target);
    } else if (target === 'menu') {
      onMainMenu();
    } else {
      onExit();
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#06080f]/72 backdrop-blur-[2px] p-4">
      {confirmAction ? (
        <div className="haut-panel w-full max-w-sm p-6 text-center flex flex-col gap-4">
          <h3 className="font-medieval text-xl tracking-[0.18em] text-[#f2d685] uppercase">
            {confirmAction === 'menu' ? 'Return to Main Menu?' : 'Exit Game?'}
          </h3>
          <PentangleDivider size={16} />
          <p className="font-story text-base text-[#d8cfc0] leading-relaxed">
            Your current quest progress inside Hautdesert is unsaved and will be lost.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onMouseEnter={() => audio.playUiHover()}
              onClick={() => {
                audio.playUiClick();
                setConfirmAction(null);
              }}
              className="haut-btn py-2.5 px-4 font-medieval text-xs tracking-[0.18em] uppercase cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onMouseEnter={() => audio.playUiHover()}
              onClick={() => {
                const act = confirmAction;
                setConfirmAction(null);
                if (act === 'menu') onMainMenu();
                else onExit();
              }}
              className="haut-btn haut-btn-danger py-2.5 px-4 font-medieval text-xs tracking-[0.18em] uppercase border-[#b55555] text-[#ffdcdc] cursor-pointer"
            >
              Confirm
            </button>
          </div>
        </div>
      ) : (
        <div className="haut-panel w-full max-w-xs p-7 text-center flex flex-col gap-3.5">
          <div>
            <h2 className="font-medieval text-2xl sm:text-3xl tracking-[0.24em] text-[#f2d98d] uppercase">
              Paused
            </h2>
            <p className="font-story italic text-xs text-[#aba28f] mt-1">
              All movement within Hautdesert is halted.
            </p>
            <PentangleDivider size={18} className="mt-3" />
          </div>

          <button
            type="button"
            onMouseEnter={() => audio.playUiHover()}
            onClick={onResume}
            className="haut-btn w-full py-3 font-medieval text-sm tracking-[0.2em] uppercase border-[#c79a3b] text-[#fff4d6] cursor-pointer mt-1"
          >
            Resume
          </button>

          <button
            type="button"
            onMouseEnter={() => audio.playUiHover()}
            onClick={() => {
              audio.playUiClick();
              onOpenSettings();
            }}
            className="haut-btn w-full py-2.5 font-medieval text-sm tracking-[0.18em] uppercase cursor-pointer"
          >
            Settings
          </button>

          <button
            type="button"
            onMouseEnter={() => audio.playUiHover()}
            onClick={() => requestLeave('menu')}
            className="haut-btn w-full py-2.5 font-medieval text-sm tracking-[0.18em] uppercase cursor-pointer"
          >
            Main Menu
          </button>

          <button
            type="button"
            onMouseEnter={() => audio.playUiHover()}
            onClick={() => requestLeave('exit')}
            className="haut-btn haut-btn-danger w-full py-2.5 font-medieval text-sm tracking-[0.18em] uppercase text-[#d8cfc0] cursor-pointer"
          >
            Exit
          </button>
        </div>
      )}
    </div>
  );
};

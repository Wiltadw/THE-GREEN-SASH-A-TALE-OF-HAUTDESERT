import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { audio } from '../game/audio';
import {
  ACTION_LABELS,
  DEFAULT_SETTINGS,
  cloneSettings,
  formatKeyCode,
} from '../game/settings';
import { ActionKey, GameSettings } from '../game/types';
import { PentangleDivider } from './PentangleDivider';
import { SoundControl } from './SoundControl';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
  onListeningChange: (listening: boolean) => void;
}

const ACTION_ORDER: ActionKey[] = [
  'up',
  'down',
  'left',
  'right',
  'interact',
  'sprint',
  'pause',
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onClose,
  onListeningChange,
}) => {
  const [remapping, setRemapping] = useState<ActionKey | null>(null);
  const [tab, setTab] = useState<'audio' | 'controls'>('audio');
  const audioStatus = useSyncExternalStore(audio.subscribe, audio.getStatus);
  const soundMessage = settings.muted
    ? 'Game audio is muted. Click Sound Off to enable it.'
    : settings.masterVolume === 0
      ? 'Master volume is at zero. Raise it or choose Restore Audio.'
      : settings.musicVolume === 0 && settings.sfxVolume === 0
        ? 'Music and sound effects are both at zero. Raise them or choose Restore Audio.'
        : audioStatus === 'unavailable'
          ? 'This browser does not support game audio. Try an up-to-date Chrome, Edge, Firefox, or Safari.'
          : audioStatus === 'running'
            ? 'Audio is active. Still silent? Unmute this browser tab and check your system output.'
            : 'Your browser has paused audio. Click Enable Sound, then Test Sound. If blocked, allow sound in the site settings.';

  useEffect(() => {
    onListeningChange(remapping !== null);
    return () => onListeningChange(false);
  }, [remapping, onListeningChange]);

  useEffect(() => {
    if (!remapping) return;
    const handleKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      // Cancel remap with Escape unless explicitly remapping Pause? Allow Right-Click / click away; if Escape pressed for non-pause cancel cleanly
      if (e.code === 'Escape' && remapping !== 'pause') {
        setRemapping(null);
        audio.playUiHover();
        return;
      }

      const next = cloneSettings(settings);
      // Swap if another action already uses this key so there are never conflicting dead bindings
      const existing = ACTION_ORDER.find(
        (k) => k !== remapping && next.keyBindings[k] === e.code
      );
      if (existing) {
        next.keyBindings[existing] = next.keyBindings[remapping];
      }
      next.keyBindings[remapping] = e.code;
      onChange(next);
      setRemapping(null);
      audio.playUiClick();
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [remapping, settings, onChange]);

  // Close settings modal on ESC when not actively remapping
  useEffect(() => {
    if (remapping) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        audio.playUiClick();
        onClose();
      }
    };
    window.addEventListener('keydown', onEsc, true);
    return () => window.removeEventListener('keydown', onEsc, true);
  }, [remapping, onClose]);

  const setVol = (field: 'masterVolume' | 'musicVolume' | 'sfxVolume', val: number) => {
    audio.unlock();
    const next = cloneSettings(settings);
    next[field] = val;
    onChange(next);
  };

  const resetDefaults = () => {
    audio.unlock();
    audio.playUiClick();
    setRemapping(null);
    onChange(cloneSettings(DEFAULT_SETTINGS));
  };

  const restoreAudio = () => {
    const next = {
      ...settings,
      muted: false,
      masterVolume: DEFAULT_SETTINGS.masterVolume,
      musicVolume: DEFAULT_SETTINGS.musicVolume,
      sfxVolume: DEFAULT_SETTINGS.sfxVolume,
    };
    audio.applySettings(next);
    onChange(next);
    void audio.testSound();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06070c]/80 backdrop-blur-[3px] p-4"
      onMouseDown={() => {
        if (remapping) setRemapping(null);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="haut-panel w-full max-w-lg p-6 sm:p-7 flex flex-col gap-5 max-h-[90vh] overflow-y-auto"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="text-center">
          <h2 id="settings-title" className="font-medieval text-2xl sm:text-3xl tracking-[0.22em] text-[#f2d98d] uppercase">
            Settings
          </h2>
          <PentangleDivider size={18} className="mt-2" />
        </div>

        {/* Clean tabs for Audio & Controls */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              audio.unlock();
              audio.playUiClick();
              setRemapping(null);
              setTab('audio');
            }}
            className={`py-2 font-medieval text-xs sm:text-sm tracking-[0.18em] uppercase border transition cursor-pointer ${
              tab === 'audio'
                ? 'border-[#e2be6b] bg-[#1e382b] text-[#fff4d6]'
                : 'border-[#5a4c34] bg-[#151822] text-[#b4ab98] hover:text-[#eee4cf]'
            }`}
          >
            Audio & Display
          </button>
          <button
            type="button"
            onClick={() => {
              audio.unlock();
              audio.playUiClick();
              setTab('controls');
            }}
            className={`py-2 font-medieval text-xs sm:text-sm tracking-[0.18em] uppercase border transition cursor-pointer ${
              tab === 'controls'
                ? 'border-[#e2be6b] bg-[#1e382b] text-[#fff4d6]'
                : 'border-[#5a4c34] bg-[#151822] text-[#b4ab98] hover:text-[#eee4cf]'
            }`}
          >
            Controls
          </button>
        </div>

        {tab === 'audio' ? (
          <div className="flex flex-col gap-5 py-1">
            <div>
              <div className="flex items-center justify-between gap-3">
                <SoundControl settings={settings} onChange={onChange} />
                <button
                  type="button"
                  onClick={restoreAudio}
                  className="cursor-pointer font-medieval text-[10px] tracking-wider uppercase text-[#d9c79b] underline underline-offset-4 hover:text-white"
                >
                  Restore Audio
                </button>
              </div>
              <p role="status" className="mt-2 font-story text-xs leading-relaxed text-[#b9b09c]">
                {soundMessage}
              </p>
            </div>

            {/* Master Volume */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medieval tracking-[0.12em] uppercase text-[#e6dcc6]">
                  Master Volume
                </span>
                <span className="font-pixel text-xs text-[#f0cf7b]">
                  {Math.round(settings.masterVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                aria-label="Master volume"
                min={0}
                max={100}
                value={Math.round(settings.masterVolume * 100)}
                onChange={(e) => setVol('masterVolume', Number(e.target.value) / 100)}
                className="haut-slider"
              />
            </div>

            {/* Music Volume */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medieval tracking-[0.12em] uppercase text-[#e6dcc6]">
                  Music Volume
                </span>
                <span className="font-pixel text-xs text-[#f0cf7b]">
                  {Math.round(settings.musicVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                aria-label="Music volume"
                min={0}
                max={100}
                value={Math.round(settings.musicVolume * 100)}
                onChange={(e) => setVol('musicVolume', Number(e.target.value) / 100)}
                className="haut-slider"
              />
            </div>

            {/* SFX Volume */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medieval tracking-[0.12em] uppercase text-[#e6dcc6]">
                  Sound Effects Volume
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => { void audio.testSound(); }}
                    className="px-2 py-0.5 text-[10px] font-medieval tracking-wider uppercase border border-[#7d6741] text-[#d9c79b] hover:border-[#e2be6b] hover:text-white cursor-pointer"
                  >
                    Test Sound
                  </button>
                  <span className="font-pixel text-xs text-[#f0cf7b] w-9 text-right">
                    {Math.round(settings.sfxVolume * 100)}%
                  </span>
                </div>
              </div>
              <input
                type="range"
                aria-label="Sound effects volume"
                min={0}
                max={100}
                value={Math.round(settings.sfxVolume * 100)}
                onChange={(e) => setVol('sfxVolume', Number(e.target.value) / 100)}
                onMouseUp={() => audio.playInteract()}
                className="haut-slider"
              />
            </div>

            <div className="h-[1px] bg-[#5a4c34]/45 my-0.5" />

            {/* Subtle stealth readability toggle */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="font-medieval text-sm tracking-[0.1em] uppercase text-[#e6dcc6]">
                  Show Gaze Cone
                </div>
                <div className="font-story italic text-xs text-[#a9a08d]">
                  Display a subtle floor glow indicating Lady Bertilak&apos;s line of sight.
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  audio.unlock();
                  audio.playUiClick();
                  const next = cloneSettings(settings);
                  next.showVisionCone = !next.showVisionCone;
                  onChange(next);
                }}
                className={`px-3.5 py-1.5 font-pixel text-[11px] uppercase border transition cursor-pointer shrink-0 ${
                  settings.showVisionCone
                    ? 'border-[#3ce886] bg-[#174a2e] text-[#9affc5]'
                    : 'border-[#5f5a52] bg-[#1a1d26] text-[#9e988c]'
                }`}
              >
                {settings.showVisionCone ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 py-1">
            <p className="font-story italic text-xs sm:text-sm text-[#b9b09c] text-center mb-1">
              Click any binding below and press a new key to remap. Arrow keys also work for movement.
            </p>
            {ACTION_ORDER.map((act) => {
              const active = remapping === act;
              return (
                <div
                  key={act}
                  className="flex items-center justify-between px-3.5 py-2 bg-[#141720]/90 border border-[#4a4030]/70"
                >
                  <span className="font-medieval text-xs sm:text-sm tracking-[0.1em] text-[#e7dec9]">
                    {ACTION_LABELS[act]}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      audio.unlock();
                      audio.playUiHover();
                      setRemapping(active ? null : act);
                    }}
                    className={`min-w-[104px] px-3 py-1 font-pixel text-[11px] uppercase border transition cursor-pointer ${
                      active
                        ? 'border-[#4ee38d] bg-[#164a2d] text-[#a6ffd0] animate-pulse'
                        : 'border-[#8a7247] bg-[#202431] text-[#f2d685] hover:border-[#f0cf7b]'
                    }`}
                  >
                    {active ? 'Press Key...' : formatKeyCode(settings.keyBindings[act])}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Footer buttons */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#5a4c34]/45">
          <button
            type="button"
            onClick={resetDefaults}
            className="px-4 py-2 font-medieval text-xs tracking-[0.16em] uppercase text-[#c4b89f] border border-[#5f5139] hover:border-[#d4b05c] hover:text-[#fff2d2] transition cursor-pointer"
          >
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={() => {
              audio.unlock();
              audio.playUiClick();
              setRemapping(null);
              onClose();
            }}
            className="haut-btn px-7 py-2 font-medieval text-xs sm:text-sm tracking-[0.2em] uppercase border-[#c79a3b] text-[#fff4d6] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

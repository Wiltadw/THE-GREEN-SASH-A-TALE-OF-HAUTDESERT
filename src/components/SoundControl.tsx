import { useSyncExternalStore } from 'react';
import { audio } from '../game/audio';
import { DEFAULT_SETTINGS } from '../game/settings';
import { GameSettings } from '../game/types';

interface SoundControlProps {
  settings: GameSettings;
  onChange: (settings: GameSettings) => void;
  compact?: boolean;
}

export function SoundControl({ settings, onChange, compact = false }: SoundControlProps) {
  const status = useSyncExternalStore(audio.subscribe, audio.getStatus);
  const volumeIsZero =
    settings.masterVolume === 0 || (settings.musicVolume === 0 && settings.sfxVolume === 0);
  const soundIsOn = status === 'running' && !settings.muted && !volumeIsZero;
  const unavailable = status === 'unavailable';
  const label = unavailable
    ? 'Sound Unavailable'
    : settings.muted
      ? 'Sound Off'
      : volumeIsZero
        ? 'Volume Off'
        : soundIsOn
          ? 'Sound On'
          : status === 'error'
            ? 'Retry Sound'
            : 'Enable Sound';

  const toggleSound = () => {
    if (soundIsOn) {
      onChange({ ...settings, muted: true });
      return;
    }

    // Restore only silent levels when the player explicitly asks to enable sound.
    const next = {
      ...settings,
      muted: false,
      masterVolume: settings.masterVolume || DEFAULT_SETTINGS.masterVolume,
      ...(settings.musicVolume === 0 && settings.sfxVolume === 0
        ? { musicVolume: DEFAULT_SETTINGS.musicVolume, sfxVolume: DEFAULT_SETTINGS.sfxVolume }
        : {}),
    };
    audio.applySettings(next);
    onChange(next);
    void audio.testSound();
  };

  return (
    <button
      type="button"
      aria-label={unavailable ? 'Sound unavailable in this browser' : soundIsOn ? 'Mute sound' : 'Enable sound'}
      aria-pressed={soundIsOn}
      disabled={unavailable}
      title={
        unavailable
          ? 'Use a recent version of Chrome, Edge, Firefox, or Safari.'
          : soundIsOn
            ? 'Mute all game audio'
            : 'Click to enable audio and play a test chime. Also check your browser tab is not muted.'
      }
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        if (event.detail > 0) event.currentTarget.blur();
        toggleSound();
      }}
      onKeyDown={(event) => {
        if (event.code === 'Space' || event.code === 'Enter') event.stopPropagation();
      }}
      className={`pointer-events-auto haut-btn flex shrink-0 items-center justify-center gap-2 px-2.5 py-2 font-pixel text-[10px] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
        soundIsOn ? 'text-[#9ce4b7]' : 'border-[#c79a3b] text-[#f2d685]'
      }`}
    >
      <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M3 7h3l4-4v14l-4-4H3z" strokeLinejoin="round" />
        {soundIsOn ? (
          <>
            <path d="M13 7a4 4 0 0 1 0 6" />
            <path d="M15 4a8 8 0 0 1 0 12" />
          </>
        ) : (
          <path d="m13 7 5 6m0-6-5 6" />
        )}
      </svg>
      <span className={compact && soundIsOn ? 'hidden lg:inline' : ''}>{label}</span>
    </button>
  );
}
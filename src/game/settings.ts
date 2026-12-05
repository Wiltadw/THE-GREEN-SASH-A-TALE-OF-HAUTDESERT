import { ActionKey, GameSettings, KeyBindings } from './types';

const STORAGE_KEY = 'green_sash_hautdesert_settings_v1';

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  up: 'KeyW',
  down: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  interact: 'KeyE',
  sprint: 'ShiftLeft',
  pause: 'Escape',
};

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.78,
  musicVolume: 0.62,
  sfxVolume: 0.85,
  muted: false,
  objectivesCollapsed: true,
  showVisionCone: true,
  keyBindings: { ...DEFAULT_KEY_BINDINGS },
};

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneSettings(DEFAULT_SETTINGS);
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      masterVolume: clamp01(parsed.masterVolume ?? DEFAULT_SETTINGS.masterVolume),
      musicVolume: clamp01(parsed.musicVolume ?? DEFAULT_SETTINGS.musicVolume),
      sfxVolume: clamp01(parsed.sfxVolume ?? DEFAULT_SETTINGS.sfxVolume),
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_SETTINGS.muted,
      objectivesCollapsed:
        typeof parsed.objectivesCollapsed === 'boolean'
          ? parsed.objectivesCollapsed
          : DEFAULT_SETTINGS.objectivesCollapsed,
      showVisionCone:
        typeof parsed.showVisionCone === 'boolean'
          ? parsed.showVisionCone
          : DEFAULT_SETTINGS.showVisionCone,
      keyBindings: {
        ...DEFAULT_KEY_BINDINGS,
        ...(parsed.keyBindings ?? {}),
      },
    };
  } catch {
    return cloneSettings(DEFAULT_SETTINGS);
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function cloneSettings(s: GameSettings): GameSettings {
  return {
    ...s,
    keyBindings: { ...s.keyBindings },
  };
}

function clamp01(v: number): number {
  if (Number.isNaN(v)) return 0.7;
  return Math.max(0, Math.min(1, v));
}

export function formatKeyCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  switch (code) {
    case 'ShiftLeft':
    case 'ShiftRight':
      return 'SHIFT';
    case 'ControlLeft':
    case 'ControlRight':
      return 'CTRL';
    case 'AltLeft':
    case 'AltRight':
      return 'ALT';
    case 'Space':
      return 'SPACE';
    case 'Escape':
      return 'ESC';
    case 'Enter':
      return 'ENTER';
    case 'ArrowUp':
      return 'UP';
    case 'ArrowDown':
      return 'DOWN';
    case 'ArrowLeft':
      return 'LEFT';
    case 'ArrowRight':
      return 'RIGHT';
    case 'Tab':
      return 'TAB';
    case 'Backspace':
      return 'BKSP';
    default:
      return code.toUpperCase();
  }
}

export function matchesAction(
  pressed: Set<string>,
  action: ActionKey,
  bindings: KeyBindings
): boolean {
  const primary = bindings[action];
  if (pressed.has(primary)) return true;

  // Support alternate shift key when mapped to Shift
  if (
    (primary === 'ShiftLeft' && pressed.has('ShiftRight')) ||
    (primary === 'ShiftRight' && pressed.has('ShiftLeft'))
  ) {
    return true;
  }

  // Always support Arrow keys alongside default WASD movement unless remapped to another action
  const boundValues = new Set(Object.values(bindings));
  if (action === 'up' && !boundValues.has('ArrowUp') && pressed.has('ArrowUp')) return true;
  if (action === 'down' && !boundValues.has('ArrowDown') && pressed.has('ArrowDown')) return true;
  if (action === 'left' && !boundValues.has('ArrowLeft') && pressed.has('ArrowLeft')) return true;
  if (action === 'right' && !boundValues.has('ArrowRight') && pressed.has('ArrowRight')) return true;

  return false;
}

export function codeMatchesAction(
  code: string,
  action: ActionKey,
  bindings: KeyBindings
): boolean {
  const primary = bindings[action];
  if (code === primary) return true;
  if (
    (primary === 'ShiftLeft' && code === 'ShiftRight') ||
    (primary === 'ShiftRight' && code === 'ShiftLeft')
  ) {
    return true;
  }
  // Always allow Escape to pause unless Escape is explicitly bound to something else
  if (action === 'pause' && code === 'Escape') {
    const otherHasEsc = (Object.keys(bindings) as ActionKey[]).some(
      (k) => k !== 'pause' && bindings[k] === 'Escape'
    );
    if (!otherHasEsc) return true;
  }
  return false;
}

export const ACTION_LABELS: Record<ActionKey, string> = {
  up: 'Move Up',
  down: 'Move Down',
  left: 'Move Left',
  right: 'Move Right',
  interact: 'Interact',
  sprint: 'Sprint (Optional)',
  pause: 'Pause Menu',
};

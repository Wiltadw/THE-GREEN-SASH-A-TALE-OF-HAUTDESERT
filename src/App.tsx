import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { StatusBar } from '@capacitor/status-bar';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { DeathScreen } from './components/DeathScreen';
import { HudOverlay } from './components/HudOverlay';
import { MobileControls } from './components/MobileControls';
import { MainMenu } from './components/MainMenu';
import { PauseMenu } from './components/PauseMenu';
import { SettingsModal } from './components/SettingsModal';
import { SoundControl } from './components/SoundControl';
import { CreditsScreen, ExitedScreen, VictoryScreen } from './components/VictoryCredits';
import { GameEngine } from './game/engine';
import { loadSettings, saveSettings } from './game/settings';
import { buildUiIcons } from './game/sprites';
import { GameSettings, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  screen: 'menu',
  scene: 'castle',
  roomName: 'Entrance Hall',
  quest: {
    keyBook: false,
    keyCarpet: false,
    keyPortrait: false,
    chestUnlocked: false,
    hasSash: false,
    sashDelivered: false,
  },
  objectiveText: 'Find the three keys (0/3)',
  objectiveSubtext: 'Inspect the green book, green carpet, and portrait of the Green Sash.',
  stamina: 100,
  isSprinting: false,
  ladyState: 'PATROL',
  ladySuspicion: 0,
  ladyProximity: 0,
  prompt: null,
  bubbles: [],
  toast: null,
  showTutorialHint: true,
  inCutscene: false,
  fadeAlpha: 0,
  hasProgress: false,
  elapsedSeconds: 0,
  caughtCount: 0,
  playerTileX: 25,
  playerTileY: 32,
};

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [isRemapping, setIsRemapping] = useState(false);

  const icons = useMemo(() => buildUiIcons(), []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    void ScreenOrientation.lock({ orientation: 'landscape' }).catch(() => {
      // AndroidManifest also declares landscape as the native default.
    });
    void StatusBar.hide().catch(() => {
      // Some Android versions/device policies may not allow this request.
    });

    return () => {
      void StatusBar.show().catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let listener: { remove: () => Promise<void> } | undefined;
    void CapacitorApp.addListener('backButton', () => {
      // Android back should navigate through the game's UI, not immediately close it.
      if (settingsOpen) {
        setSettingsOpen(false);
        return;
      }

      if (hud.screen === 'playing') {
        engineRef.current?.pauseGame();
        return;
      }

      if (hud.screen === 'paused') {
        engineRef.current?.resumeGame();
        return;
      }

      if (hud.screen === 'dead' || hud.screen === 'victory' || hud.screen === 'credits' || hud.screen === 'exited') {
        engineRef.current?.returnToMainMenu();
      }
      // On the main menu, leave the app open rather than unexpectedly exiting.
    }).then((handle) => {
      listener = handle;
    });

    return () => {
      void listener?.remove();
    };
  }, [settingsOpen, hud.screen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || isRemapping || settingsOpen) return;
      if (hud.screen !== 'playing' || hud.scene !== 'castle' || hud.inCutscene) return;
      const bound = new Set(Object.values(settings.keyBindings));
      if (e.code === 'KeyM' && !bound.has('KeyM')) {
        setShowMap((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.screen, hud.scene, hud.inCutscene, isRemapping, settingsOpen, settings.keyBindings]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const initial = loadSettings();
    const engine = new GameEngine(canvas, initial, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleListeningChange = useCallback((listening: boolean) => {
    setIsRemapping(listening);
    engineRef.current?.setListeningForKey(listening);
  }, []);

  const handleUnlockAudio = useCallback(() => {
    engineRef.current?.unlockAudio();
  }, []);

  return (
    <div
      className="relative w-screen h-[100dvh] overflow-hidden bg-[#0b0c11]"
      onPointerDown={handleUnlockAudio}
    >
      {/* Full-viewport crisp integer-scaled pixel-art canvas */}
      <canvas
        ref={canvasRef}
        className="block w-full h-full pixel-canvas"
      />

      {['menu', 'dead', 'victory', 'credits'].includes(hud.screen) && !settingsOpen && (
        <div className="fixed top-3.5 right-3.5 z-40">
          <SoundControl settings={settings} onChange={handleSettingsChange} />
        </div>
      )}

      {/* Main Menu over animated Hautdesert exterior */}
      {hud.screen === 'menu' && (
        <MainMenu
          shieldIcon={icons.shield}
          onStart={() => {
            setSettingsOpen(false);
            setShowMap(false);
            engineRef.current?.startNewGame();
          }}
          onSettings={() => setSettingsOpen(true)}
          onExit={() => {
            setSettingsOpen(false);
            engineRef.current?.exitGame();
          }}
          onUnlockAudio={handleUnlockAudio}
        />
      )}

      {/* Active Gameplay & Paused HUD */}
      {(hud.screen === 'playing' || hud.screen === 'paused') && (
        <HudOverlay
          hud={hud}
          settings={settings}
          icons={icons}
          soundControl={<SoundControl settings={settings} onChange={handleSettingsChange} compact />}
          onToggleObjectives={() => handleSettingsChange({
            ...settings,
            objectivesCollapsed: !settings.objectivesCollapsed,
          })}
          showMap={showMap}
          onToggleMap={() => setShowMap((prev) => !prev)}
          onPauseClick={() => engineRef.current?.pauseGame()}
          onDismissTutorial={() => engineRef.current?.dismissTutorial()}
          onAdvanceCutscene={() => engineRef.current?.advanceCutscene()}
        />
      )}

      {hud.screen === 'playing' && !hud.inCutscene && (
        <MobileControls
          onMove={(x, y, sprint) => engineRef.current?.setTouchInput(x, y, sprint)}
          onInteract={() => engineRef.current?.touchInteract()}
          stamina={hud.stamina}
        />
      )}

      {/* Pause Menu (keeps game simulation completely frozen, even while in Settings) */}
      {hud.screen === 'paused' && (
        <PauseMenu
          hasProgress={hud.hasProgress}
          settingsOpen={settingsOpen}
          keyBindings={settings.keyBindings}
          onResume={() => {
            setSettingsOpen(false);
            engineRef.current?.resumeGame();
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onMainMenu={() => {
            setSettingsOpen(false);
            setShowMap(false);
            engineRef.current?.returnToMainMenu();
          }}
          onExit={() => {
            setSettingsOpen(false);
            setShowMap(false);
            engineRef.current?.exitGame();
          }}
        />
      )}

      {/* Settings Modal (accessible from both Main Menu and Pause Menu) */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setSettingsOpen(false)}
          onListeningChange={handleListeningChange}
        />
      )}

      {/* Souls-inspired "YOU DIED" loss screen */}
      {hud.screen === 'dead' && (
        <DeathScreen
          onRetry={() => engineRef.current?.retryAfterDeath()}
          onMainMenu={() => engineRef.current?.returnToMainMenu()}
        />
      )}

      {/* Victory Ending Screen */}
      {hud.screen === 'victory' && (
        <VictoryScreen
          elapsedSeconds={hud.elapsedSeconds}
          sashIcon={icons.sash}
          shieldIcon={icons.shield}
          onViewCredits={() => engineRef.current?.openCredits()}
        />
      )}

      {/* Dedicated Illuminated Credits Screen */}
      {hud.screen === 'credits' && (
        <CreditsScreen
          onPlayAgain={() => engineRef.current?.startNewGame()}
          onMainMenu={() => engineRef.current?.returnToMainMenu()}
        />
      )}

      {/* Graceful Farewell Screen on Exit */}
      {hud.screen === 'exited' && (
        <ExitedScreen onReturn={() => engineRef.current?.returnToMainMenu()} />
      )}
    </div>
  );
}

export default App;

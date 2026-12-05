import React from 'react';
import { formatKeyCode } from '../game/settings';
import { GameSettings, HudSnapshot } from '../game/types';
import { CastleMapSketch } from './CastleMapSketch';

interface HudIcons {
  keyGold: string;
  keyDim: string;
  sash: string;
  sashDim: string;
  shield: string;
}

interface HudOverlayProps {
  hud: HudSnapshot;
  settings: GameSettings;
  icons: HudIcons;
  soundControl: React.ReactNode;
  onToggleObjectives: () => void;
  showMap: boolean;
  onToggleMap: () => void;
  onPauseClick: () => void;
  onDismissTutorial: () => void;
  onAdvanceCutscene: () => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  settings,
  icons,
  soundControl,
  onToggleObjectives,
  showMap,
  onToggleMap,
  onPauseClick,
  onDismissTutorial,
  onAdvanceCutscene,
}) => {
  const { quest } = hud;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;

  const clampX = (x: number, pad: number) => Math.max(pad, Math.min(vw - pad, x));
  const clampY = (y: number, topPad: number, botPad: number) =>
    Math.max(topPad, Math.min(vh - botPad, y));

  const stealthMeta =
    hud.scene === 'hunting'
      ? { label: 'Safe Outside', color: 'text-[#87e6b0]', dot: 'bg-[#3ce886]' }
      : hud.ladyState === 'CHASE'
        ? { label: 'Pursued!', color: 'text-[#ff7882]', dot: 'bg-[#ff4252] animate-ping' }
        : hud.ladyState === 'SUSPICIOUS'
          ? { label: 'Spotted...', color: 'text-[#ffd873]', dot: 'bg-[#f2c14e] animate-pulse' }
          : hud.ladyState === 'SEARCH'
            ? { label: 'Searching', color: 'text-[#f0c078]', dot: 'bg-[#d99e46]' }
            : hud.ladyProximity > 0.42
              ? { label: 'Footsteps Near', color: 'text-[#e8cdb0]', dot: 'bg-[#d9a86c]' }
              : { label: 'Unseen', color: 'text-[#9bb8a8]', dot: 'bg-[#3aa86b]' };

  const keySlots = [
    { done: quest.keyBook, label: 'Book' },
    { done: quest.keyCarpet, label: 'Carpet' },
    { done: quest.keyPortrait, label: 'Portrait' },
  ];

  const showStamina = hud.stamina < 99 || hud.isSprinting;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* World-anchored Speech Bubbles (strictly above character heads!) */}
      {hud.bubbles.map((b) => {
        const bx = clampX(b.screenX, b.isMystery ? 48 : 155);
        const by = clampY(b.screenY - 12, 86, 90);
        return (
          <div
            key={b.id}
            style={{ left: `${bx}px`, top: `${by}px` }}
            className="fixed animate-bubble-pop z-20"
          >
            {b.isMystery ? (
              <div className="relative px-3.5 py-1 bg-[#141720]/94 border border-[#d6dce6]/75 shadow-[0_6px_18px_rgba(0,0,0,0.8)]">
                <span className="font-pixel text-sm tracking-[0.28em] text-[#f2f5fa]">
                  ...
                </span>
                <span className="absolute left-1/2 -bottom-[5px] -translate-x-1/2 w-2 h-2 rotate-45 bg-[#141720] border-r border-b border-[#d6dce6]/75" />
              </div>
            ) : (
              <div
                className={`relative max-w-[300px] sm:max-w-[340px] px-4 py-2.5 bg-[#12151e]/95 border ${
                  b.isCutscene
                    ? 'border-[#e8c460] shadow-[0_10px_28px_rgba(0,0,0,0.88)]'
                    : 'border-[#8f7649] shadow-[0_6px_20px_rgba(0,0,0,0.8)]'
                }`}
              >
                {b.speaker && (
                  <div className="font-medieval text-[10px] tracking-[0.22em] uppercase text-[#e8c460] mb-0.5">
                    {b.speaker}
                  </div>
                )}
                <p className="font-story text-sm sm:text-[15px] leading-snug text-[#f2ead8]">
                  {b.text}
                </p>
                {b.isCutscene && (
                  <div className="mt-1.5 flex items-center justify-between gap-3">
                    <div className="h-[2px] flex-1 bg-[#262b38] overflow-hidden">
                      <div
                        className="h-full bg-[#3ce886] transition-all duration-75"
                        style={{ width: `${Math.round((1 - b.progress) * 100)}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={onAdvanceCutscene}
                      className="pointer-events-auto font-pixel text-[9px] text-[#d6c28c] hover:text-white uppercase cursor-pointer"
                    >
                      [{formatKeyCode(settings.keyBindings.interact)}] Next
                    </button>
                  </div>
                )}
                <span
                  className={`absolute left-1/2 -bottom-[5px] -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#12151e] border-r border-b ${
                    b.isCutscene ? 'border-[#e8c460]' : 'border-[#8f7649]'
                  }`}
                />
              </div>
            )}
          </div>
        );
      })}

      {/* World-anchored [E] Interaction Prompt */}
      {hud.prompt && hud.bubbles.every((b) => Math.hypot(b.screenX - hud.prompt!.screenX, b.screenY - hud.prompt!.screenY) > 36) && (
        <div
          style={{
            left: `${clampX(hud.prompt.screenX, 110)}px`,
            top: `${clampY(hud.prompt.screenY - 6, 70, 72)}px`,
            transform: 'translate(-50%, -100%)',
          }}
          className="fixed z-10 flex items-center gap-2 px-2.5 py-1 bg-[#11141c]/92 border border-[#c79a3b]/80 shadow-[0_4px_14px_rgba(0,0,0,0.75)]"
        >
          <span className="px-1.5 py-0.5 bg-[#203d2d] border border-[#45d985]/80 font-pixel text-[10px] text-[#e6ffef] leading-none">
            {hud.prompt.keyLabel}
          </span>
          <span className="font-medieval text-[11px] tracking-[0.08em] text-[#f2e8d2] whitespace-nowrap">
            {hud.prompt.label}
          </span>
        </div>
      )}

      {/* The quest stays minimized until the player chooses to open it. */}
      <div className={`fixed top-3.5 left-3.5 max-w-[calc(100vw-28px)] bg-[#0f121a]/86 border border-[#7a643d]/80 shadow-[0_6px_22px_rgba(0,0,0,0.65)] backdrop-blur-[1px] ${
        settings.objectivesCollapsed ? '' : 'w-[290px] sm:w-[330px]'
      }`}>
        <button
          type="button"
          aria-label={settings.objectivesCollapsed ? 'Show objective' : 'Minimize objective'}
          aria-expanded={!settings.objectivesCollapsed}
          aria-controls="quest-details"
          title={settings.objectivesCollapsed ? 'Show your objective and collected items' : 'Minimize objective'}
          onClick={(event) => {
            if (event.detail > 0) event.currentTarget.blur();
            onToggleObjectives();
          }}
          onKeyDown={(event) => {
            if (event.code === 'Space' || event.code === 'Enter') event.stopPropagation();
          }}
          className="pointer-events-auto flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-[#d7b86b]/10 focus-visible:outline-2 focus-visible:outline-[#e8c460]"
        >
          <img
            src={icons.shield}
            alt=""
            className="w-5 h-5 pixel-canvas shrink-0"
          />
          <span className="font-medieval text-[10px] tracking-[0.22em] uppercase text-[#c79e4a]">
            {settings.objectivesCollapsed ? 'Quest' : 'Objective'}
          </span>
          {settings.objectivesCollapsed && (
            <span className="font-pixel text-[9px] text-[#9eceaf]">
              {quest.sashDelivered ? 'Done' : quest.hasSash ? 'Sash' : `${keySlots.filter((slot) => slot.done).length}/3`}
            </span>
          )}
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"
            className={`ml-auto text-[#d9c085] transition-transform duration-200 motion-reduce:transition-none ${settings.objectivesCollapsed ? '' : 'rotate-180'}`}>
            <path d="m2 4 4 4 4-4" />
          </svg>
        </button>
        <div id="quest-details" hidden={settings.objectivesCollapsed} className="px-3.5 pb-2.5">
          <div className="font-medieval text-xs sm:text-[13px] font-semibold text-[#f5ecd8] leading-snug mt-1">
            {hud.objectiveText}
          </div>
          <div className="font-story italic text-[11px] sm:text-xs text-[#b5ac99] leading-tight mt-0.5">
            {hud.objectiveSubtext}
          </div>

        {/* 3 Key slots + Green Sash slot */}
        <div className="mt-2 pt-1.5 border-t border-[#4a402e]/60 flex items-center gap-2">
          {keySlots.map((slot) => (
            <div
              key={slot.label}
              title={slot.done ? `${slot.label} Key Collected` : `${slot.label} Key Missing`}
              className={`flex items-center gap-1 px-1.5 py-0.5 border text-[9px] font-pixel ${
                slot.done
                  ? 'border-[#38c976]/80 bg-[#143824]/90 text-[#b2ffd4]'
                  : 'border-[#3a404f] bg-[#161923]/75 text-[#6d7382]'
              }`}
            >
              <img
                src={slot.done ? icons.keyGold : icons.keyDim}
                alt={slot.label}
                className="w-3.5 h-3.5 pixel-canvas"
              />
              <span className="hidden sm:inline">{slot.label}</span>
            </div>
          ))}
          <div className="h-4 w-[1px] bg-[#4a402e]/60 mx-0.5" />
          <div
            title={quest.hasSash ? 'Green Sash Obtained' : 'Green Sash Locked'}
            className={`flex items-center gap-1 px-1.5 py-0.5 border text-[9px] font-pixel ${
              quest.hasSash
                ? 'border-[#4ee38d] bg-[#14472b] text-[#e0ffec] shadow-[0_0_8px_rgba(62,224,132,0.35)]'
                : 'border-[#3a404f] bg-[#161923]/75 text-[#6d7382]'
            }`}
          >
            <img
              src={quest.hasSash ? icons.sash : icons.sashDim}
              alt="Green Sash"
              className="w-4 h-3.5 pixel-canvas"
            />
            <span>Sash</span>
          </div>
        </div>
        </div>
      </div>

      {/* Top-Right Compact Room Banner, Stealth Status & Pause Button */}
      <div className="fixed top-3.5 right-3.5 flex items-start gap-2">
        <div className="bg-[#0f121a]/86 border border-[#7a643d]/80 px-3 py-2 text-right shadow-[0_6px_22px_rgba(0,0,0,0.65)]">
          <div className="font-medieval text-xs sm:text-[13px] tracking-[0.12em] text-[#efe5cf]">
            {hud.roomName}
          </div>
          <div className="flex items-center justify-end gap-1.5 mt-0.5">
            <span className={`font-pixel text-[9px] uppercase ${stealthMeta.color}`}>
              {stealthMeta.label}
            </span>
            <span className="relative flex h-2 w-2">
              <span className={`inline-flex h-2 w-2 rounded-full ${stealthMeta.dot}`} />
            </span>
          </div>
        </div>

        {soundControl}

        {hud.scene === 'castle' && (
          <button
            type="button"
            onClick={onToggleMap}
            title="Toggle Castle Floorplan (M)"
            className={`pointer-events-auto haut-btn px-2.5 py-2 font-pixel text-[10px] tracking-wider cursor-pointer ${
              showMap ? 'border-[#e8c460] text-[#fff4d6]' : 'text-[#d8ccb2]'
            }`}
          >
            MAP
          </button>
        )}

        <button
          type="button"
          onClick={onPauseClick}
          title={`Pause (${formatKeyCode(settings.keyBindings.pause)})`}
          className="pointer-events-auto haut-btn px-2.5 py-2 font-pixel text-[10px] tracking-wider text-[#e8d9b5] cursor-pointer"
        >
          II
        </button>
      </div>

      {/* Optional Medieval Floorplan Map (inside Castle only, never shows Lady Bertilak) */}
      {showMap && hud.scene === 'castle' && hud.screen === 'playing' && (
        <CastleMapSketch
          playerTileX={hud.playerTileX}
          playerTileY={hud.playerTileY}
          quest={hud.quest}
          shieldIcon={icons.shield}
          onClose={onToggleMap}
        />
      )}

      {/* Center-Top Atmospheric Discovery Toast */}
      {hud.toast && (
        <div
          key={hud.toast.id}
          className={`fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-20 px-5 py-2.5 text-center bg-[#0e1119]/94 border shadow-[0_10px_30px_rgba(0,0,0,0.8)] max-w-[90vw] sm:max-w-md ${
            hud.toast.accent === 'emerald'
              ? 'border-[#3ce886]/85'
              : hud.toast.accent === 'gold'
                ? 'border-[#e8c460]/85'
                : 'border-[#7a8499]/80'
          }`}
        >
          <div
            className={`font-medieval text-sm sm:text-base font-semibold tracking-[0.16em] uppercase ${
              hud.toast.accent === 'emerald'
                ? 'text-[#7ff2b0]'
                : hud.toast.accent === 'gold'
                  ? 'text-[#f7dc86]'
                  : 'text-[#e3dac7]'
            }`}
          >
            {hud.toast.title}
          </div>
          {hud.toast.subtitle && (
            <div className="font-story italic text-xs sm:text-sm text-[#d9d0be] mt-0.5">
              {hud.toast.subtitle}
            </div>
          )}
        </div>
      )}

      {/* Optional Sprint Stamina Sliver (fades out cleanly when full!) */}
      <div
        className={`fixed bottom-4 left-4 transition-opacity duration-300 ${
          showStamina ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="bg-[#0e1118]/85 border border-[#6e5a38] px-2.5 py-1.5 w-36">
          <div className="flex justify-between items-center mb-1">
            <span className="font-pixel text-[8px] uppercase text-[#c7b897]">Stamina</span>
            <span className="font-pixel text-[8px] text-[#98cfa9]">
              {Math.round(hud.stamina)}%
            </span>
          </div>
          <div className="h-1.5 w-full bg-[#1f2430] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#239957] to-[#63eb9e] transition-all duration-75"
              style={{ width: `${Math.max(0, Math.min(100, hud.stamina))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Compact First-Time Controls Strip */}
      {hud.showTutorialHint && !hud.inCutscene && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-[#0e1119]/88 border border-[#6e5c3d]/75 px-4 py-1.5 flex items-center gap-3 text-[11px] shadow-lg max-w-[92vw]">
          <div className="font-medieval tracking-[0.06em] text-[#dfd5bf] flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span>
              <strong className="font-pixel text-[10px] text-[#f2d685]">
                {formatKeyCode(settings.keyBindings.up)}
                {formatKeyCode(settings.keyBindings.left)}
                {formatKeyCode(settings.keyBindings.down)}
                {formatKeyCode(settings.keyBindings.right)}
              </strong>{' '}
              / Arrows: Move
            </span>
            <span className="text-[#6c5b3d]">·</span>
            <span>
              <strong className="font-pixel text-[10px] text-[#f2d685]">
                {formatKeyCode(settings.keyBindings.interact)}
              </strong>{' '}
              Interact
            </span>
            <span className="text-[#6c5b3d]">·</span>
            <span>
              <strong className="font-pixel text-[10px] text-[#f2d685]">
                {formatKeyCode(settings.keyBindings.sprint)}
              </strong>{' '}
              Sprint
            </span>
            <span className="text-[#6c5b3d]">·</span>
            <span>
              <strong className="font-pixel text-[10px] text-[#f2d685]">M</strong> Map
            </span>
            <span className="text-[#6c5b3d]">·</span>
            <span>
              <strong className="font-pixel text-[10px] text-[#f2d685]">
                {formatKeyCode(settings.keyBindings.pause)}
              </strong>{' '}
              Pause
            </span>
          </div>
          <button
            type="button"
            onClick={onDismissTutorial}
            className="pointer-events-auto text-[#9e947f] hover:text-white font-pixel text-[10px] cursor-pointer"
            title="Dismiss hint"
          >
            ✕
          </button>
        </div>
      )}

      {/* Scene Crossfade Curtain */}
      {hud.fadeAlpha > 0.01 && (
        <div
          className="fixed inset-0 z-30 bg-[#07080d] pointer-events-none"
          style={{ opacity: hud.fadeAlpha }}
        />
      )}
    </div>
  );
};

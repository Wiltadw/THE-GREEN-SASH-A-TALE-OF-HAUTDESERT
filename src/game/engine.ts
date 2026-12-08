import {
  buildWalkableGrid,
  createLadyBertilak,
  moveWithCollision,
  updateLadyBertilak,
} from './ai';
import { audio } from './audio';
import { buildCastleMap, buildHuntingMap } from './maps';
import { renderCastleExteriorVista } from './menuScene';
import {
  codeMatchesAction,
  formatKeyCode,
  matchesAction,
} from './settings';
import {
  SpriteAtlas,
  drawProp,
  drawWallTorch,
  getSpriteAtlas,
} from './sprites';
import {
  Direction,
  DoorObj,
  GameMap,
  GameSettings,
  HudSnapshot,
  Interactable,
  LadyAIEntity,
  Particle,
  PlayerEntity,
  QuestState,
  Rect,
  SceneId,
  ScreenMode,
  ScreenPrompt,
  ScreenSpeechBubble,
  SpeechBubble,
  TILE_SIZE,
  ToastMessage,
} from './types';

interface CutsceneLine {
  speaker: string;
  target: 'lord' | 'gawain';
  text: string;
  duration: number;
}

const VICTORY_LINES: CutsceneLine[] = [
  {
    speaker: 'Lord Bertilak',
    target: 'lord',
    text: 'Well done, Sir Gawain. You have found it. My thanks to you.',
    duration: 4.0,
  },
  {
    speaker: 'Sir Gawain',
    target: 'gawain',
    text: 'As promised, my lord. The Green Sash is yours.',
    duration: 3.4,
  },
  {
    speaker: 'Lord Bertilak',
    target: 'lord',
    text: 'You have succeeded. Your task is complete.',
    duration: 3.8,
  },
];

const PLAYER_RADIUS = 4.9;
const PLAYER_WALK_SPEED = 68;
const PLAYER_SPRINT_SPEED = 96;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private atlas: SpriteAtlas;

  private rafId: number | null = null;
  private lastTs = 0;
  private hudEmitTimer = 0;
  private onHudUpdate: (snap: HudSnapshot) => void;

  private settings: GameSettings;
  private isListeningForKey = false;
  private pressedKeys = new Set<string>();
  private touchInput = { x: 0, y: 0, sprint: false };

  private screen: ScreenMode = 'menu';
  private scene: SceneId = 'castle';

  private castleMap: GameMap;
  private huntingMap: GameMap;
  private castleNavGrid: boolean[][];

  private player: PlayerEntity;
  private lady: LadyAIEntity;
  private quest: QuestState;

  // Logical viewport scale & camera
  private scale = 3;
  private viewW = 426;
  private viewH = 240;
  private camX = 0;
  private camY = 0;

  // Timers & state
  private menuTime = 0;
  private worldTime = 0;
  private elapsedSeconds = 0;
  private tutorialTimer = 11;
  private caughtCount = 0;
  private deathFreezeTimer = 0;
  private screenShake = 0;

  // Scene fade transition
  private fadeAlpha = 0;
  private fadeDir: 'none' | 'out' | 'in' = 'none';
  private fadeCallback: (() => void) | null = null;

  // Active bubbles, toast, particles
  private bubbles: SpeechBubble[] = [];
  private toast: ToastMessage | null = null;
  private toastTimer = 0;
  private toastSeq = 1;
  private particles: Particle[] = [];

  // Scripted victory cutscene
  private inCutscene = false;
  private cutsceneIndex = 0;
  private cutsceneLineTimer = 0;
  private cutsceneFinishing = false;

  // Fixed NPC anchors
  private readonly oldWomanPos = { x: 4.0 * TILE_SIZE, y: 30.5 * TILE_SIZE };
  private readonly lordPos = { x: 18.0 * TILE_SIZE, y: 11.7 * TILE_SIZE };
  private readonly attendantPos = { x: 23.8 * TILE_SIZE, y: 10.6 * TILE_SIZE };

  constructor(
    canvas: HTMLCanvasElement,
    initialSettings: GameSettings,
    onHudUpdate: (snap: HudSnapshot) => void
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.ctx.imageSmoothingEnabled = false;

    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d')!;

    this.atlas = getSpriteAtlas();
    this.settings = initialSettings;
    this.onHudUpdate = onHudUpdate;

    this.castleMap = buildCastleMap();
    this.huntingMap = buildHuntingMap();
    this.castleNavGrid = buildWalkableGrid(this.castleMap);

    this.quest = this.makeInitialQuest();
    this.player = this.makeInitialPlayer(this.castleMap.playerSpawn);
    this.lady = createLadyBertilak();

    audio.applySettings(this.settings);
    audio.setTrack('menu');
    this.handleResize();
    this.bindEvents();
    this.seedAmbientParticles('castle');
    this.emitHud();
  }

  private makeInitialQuest(): QuestState {
    return {
      keyBook: false,
      keyCarpet: false,
      keyPortrait: false,
      chestUnlocked: false,
      hasSash: false,
      sashDelivered: false,
    };
  }

  private makeInitialPlayer(spawn: { x: number; y: number; dir: Direction }): PlayerEntity {
    return {
      x: spawn.x,
      y: spawn.y,
      vx: 0,
      vy: 0,
      dir: spawn.dir,
      animTime: 0,
      isMoving: false,
      isSprinting: false,
      stamina: 100,
      staminaExhausted: false,
      footstepTimer: 0,
      interactPulse: 0,
    };
  }

  private get activeMap(): GameMap {
    return this.scene === 'castle' ? this.castleMap : this.huntingMap;
  }

  // ==================== PUBLIC CONTROLS FOR REACT UI ====================

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    const tick = (ts: number) => {
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Math.min(0.05, Math.max(0, rawDt));
      this.update(dt);
      this.render();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unbindEvents();
  }

  public updateSettings(settings: GameSettings): void {
    this.settings = settings;
    audio.applySettings(settings);
    this.emitHud();
  }

  public setListeningForKey(listening: boolean): void {
    this.isListeningForKey = listening;
    if (listening) this.pressedKeys.clear();
  }

  public setTouchInput(x: number, y: number, sprint: boolean): void {
    if (this.screen !== 'playing' || this.inCutscene) {
      this.touchInput = { x: 0, y: 0, sprint: false };
      return;
    }
    this.touchInput = { x, y, sprint };
  }

  public touchInteract(): void {
    this.unlockAudio();
    if (this.screen !== 'playing' || this.deathFreezeTimer > 0 || this.fadeDir === 'out') return;
    if (this.inCutscene) {
      this.advanceCutscene();
      return;
    }
    this.tryInteract();
  }

  public unlockAudio(): void {
    audio.unlock();
    if (this.screen === 'menu') {
      audio.setTrack('menu');
    }
  }

  public startNewGame(): void {
    audio.unlock();
    audio.playUiClick();
    audio.setPausedDuck(false);
    audio.setTension(0);

    this.castleMap = buildCastleMap();
    this.huntingMap = buildHuntingMap();
    this.castleNavGrid = buildWalkableGrid(this.castleMap);

    this.quest = this.makeInitialQuest();
    this.scene = 'castle';
    this.player = this.makeInitialPlayer(this.castleMap.playerSpawn);
    this.lady = createLadyBertilak();
    this.bubbles = [];
    this.toast = null;
    this.toastTimer = 0;
    this.inCutscene = false;
    this.cutsceneIndex = 0;
    this.cutsceneFinishing = false;
    this.deathFreezeTimer = 0;
    this.screenShake = 0;
    this.elapsedSeconds = 0;
    this.tutorialTimer = 12;
    this.worldTime = 0;
    this.pressedKeys.clear();
    this.touchInput = { x: 0, y: 0, sprint: false };

    this.snapCameraToPlayer();
    this.seedAmbientParticles('castle');

    this.screen = 'playing';
    this.fadeAlpha = 1;
    this.fadeDir = 'in';
    this.fadeCallback = null;
    audio.setTrack('castle');

    this.showToast(
      'Castle Hautdesert',
      'Find the three keys, unlock the chest, and avoid Lady Bertilak.',
      'gold'
    );
    this.emitHud();
  }

  public retryAfterDeath(): void {
    this.startNewGame();
  }

  public pauseGame(): void {
    if (this.screen !== 'playing' || this.deathFreezeTimer > 0) return;
    this.screen = 'paused';
    this.pressedKeys.clear();
    this.touchInput = { x: 0, y: 0, sprint: false };
    audio.setPausedDuck(true);
    audio.playPause(true);
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.screen !== 'paused') return;
    this.screen = 'playing';
    this.pressedKeys.clear();
    this.touchInput = { x: 0, y: 0, sprint: false };
    audio.setPausedDuck(false);
    audio.playPause(false);
    this.emitHud();
  }

  public returnToMainMenu(): void {
    audio.unlock();
    audio.playUiClick();
    audio.setPausedDuck(false);
    audio.setTension(0);
    this.pressedKeys.clear();
    this.touchInput = { x: 0, y: 0, sprint: false };
    this.inCutscene = false;
    this.deathFreezeTimer = 0;
    this.bubbles = [];
    this.toast = null;
    this.fadeAlpha = 0;
    this.fadeDir = 'none';
    this.screen = 'menu';
    audio.setTrack('menu');
    this.emitHud();
  }

  public openCredits(): void {
    audio.playUiClick();
    this.screen = 'credits';
    this.emitHud();
  }

  public exitGame(): void {
    audio.playUiClick();
    audio.setPausedDuck(false);
    audio.setTension(0);
    audio.setTrack('none');
    this.pressedKeys.clear();
    this.screen = 'exited';
    this.emitHud();
    // Attempt window close if permitted by browser/desktop wrapper; otherwise graceful farewell screen stays shown
    try {
      window.close();
    } catch {
      // Expected in standard browser tabs
    }
  }

  public dismissTutorial(): void {
    this.tutorialTimer = 0;
    this.emitHud();
  }

  public advanceCutscene(): void {
    if (!this.inCutscene || this.cutsceneFinishing) return;
    this.cutsceneLineTimer = 0;
  }

  // ==================== INPUT & WINDOW EVENTS ====================

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.isListeningForKey) return;
    this.unlockAudio();

    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) &&
      (this.screen === 'playing' || this.screen === 'paused')
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    // Pause toggle
    if (codeMatchesAction(e.code, 'pause', this.settings.keyBindings)) {
      if (this.screen === 'playing' && !this.inCutscene && this.deathFreezeTimer <= 0) {
        this.pauseGame();
        return;
      }
      // Note: closing pause / settings handled cleanly by React if Settings modal is open, or engine if plain pause
      return;
    }

    this.pressedKeys.add(e.code);

    if (this.screen === 'playing' && this.deathFreezeTimer <= 0 && this.fadeDir !== 'out') {
      if (this.inCutscene) {
        if (
          codeMatchesAction(e.code, 'interact', this.settings.keyBindings) ||
          e.code === 'Space' ||
          e.code === 'Enter'
        ) {
          this.advanceCutscene();
        }
        return;
      }

      if (codeMatchesAction(e.code, 'interact', this.settings.keyBindings)) {
        this.tryInteract();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.pressedKeys.delete(e.code);
  };

  private onBlur = () => {
    this.pressedKeys.clear();
    this.touchInput = { x: 0, y: 0, sprint: false };
  };

  private onResize = () => {
    this.handleResize();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
  }

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
  }

  private handleResize(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // Choose crisp integer pixel scale so sprites read clearly and ~24-30 tiles fit horizontally
    const scaleX = Math.floor(vw / 380);
    const scaleY = Math.floor(vh / 215);
    this.scale = Math.max(2, Math.min(4, Math.min(scaleX, scaleY) || 2));

    this.viewW = Math.ceil(vw / this.scale);
    this.viewH = Math.ceil(vh / this.scale);

    this.canvas.width = this.viewW;
    this.canvas.height = this.viewH;
    this.ctx.imageSmoothingEnabled = false;

    this.lightCanvas.width = this.viewW;
    this.lightCanvas.height = this.viewH;
    this.lightCtx.imageSmoothingEnabled = false;
  }

  // ==================== UPDATE LOOP ====================

  private update(dt: number): void {
    if (
      this.screen === 'menu' ||
      this.screen === 'victory' ||
      this.screen === 'credits' ||
      this.screen === 'exited'
    ) {
      this.menuTime += dt;
      return;
    }

    // GENUINE PAUSE: freeze every gameplay timer, AI, door, player, bubble, particle!
    if (this.screen === 'paused' || this.screen === 'dead') {
      return;
    }

    // Active fade crossfade
    if (this.fadeDir === 'out') {
      this.fadeAlpha = Math.min(1, this.fadeAlpha + dt * 2.4);
      if (this.fadeAlpha >= 1) {
        const cb = this.fadeCallback;
        this.fadeCallback = null;
        this.fadeDir = 'in';
        if (cb) cb();
      }
      this.emitHud();
      return;
    } else if (this.fadeDir === 'in') {
      this.fadeAlpha = Math.max(0, this.fadeAlpha - dt * 2.0);
      if (this.fadeAlpha <= 0) this.fadeDir = 'none';
    }

    // Dramatic brief capture freeze before "YOU DIED"
    if (this.deathFreezeTimer > 0) {
      this.deathFreezeTimer -= dt;
      this.screenShake = Math.max(0, this.deathFreezeTimer * 9);
      if (this.deathFreezeTimer <= 0) {
        this.screenShake = 0;
        this.screen = 'dead';
        audio.setTension(0);
        audio.setTrack('none');
        this.emitHud();
      }
      return;
    }

    this.worldTime += dt;
    if (!this.inCutscene) {
      this.elapsedSeconds += dt;
    }
    if (this.tutorialTimer > 0) {
      this.tutorialTimer = Math.max(0, this.tutorialTimer - dt);
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast = null;
    }

    // Update active speech bubbles (only non-cutscene auto-expire here)
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (!b.isCutscene) {
        b.timer -= dt;
        if (b.timer <= 0) this.bubbles.splice(i, 1);
      }
    }

    // Victory cutscene sequence
    if (this.inCutscene) {
      this.touchInput = { x: 0, y: 0, sprint: false };
      this.updateCutscene(dt);
      this.updateParticles(dt);
      this.updateCamera(dt);
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.04) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }
      return;
    }

    // Update Sir Gawain
    this.updatePlayer(dt);

    // Update swinging castle doors
    if (this.scene === 'castle') {
      this.updateDoors(dt);

      // Update Lady Bertilak AI
      const npcSolids: Rect[] = [
        { x: this.oldWomanPos.x - 5, y: this.oldWomanPos.y - 4, w: 10, h: 8 },
      ];
      updateLadyBertilak(
        this.lady,
        this.castleMap,
        this.castleNavGrid,
        this.player.x,
        this.player.y,
        this.player.isSprinting && this.player.isMoving,
        npcSolids,
        dt,
        {
          onSuspicious: () => audio.playSuspicionCue(),
          onChaseStart: () => audio.playChaseWarning(),
          onChaseEscape: () => audio.playChaseEscape(),
          onFootstep: (pan, gain, chasing) => audio.playLadyFootstep(pan, gain, chasing),
          onTouchDoor: (door) => this.openDoor(door, this.lady.x, this.lady.y),
          onCatchPlayer: () => this.triggerPlayerCaught(),
        }
      );

      // Smooth audio tension curve driven by Lady Bertilak proximity & alert state
      const dist = Math.hypot(this.lady.x - this.player.x, this.lady.y - this.player.y);
      const prox = Math.max(0, 1 - dist / 185);
      const targetTension =
        this.lady.state === 'CHASE'
          ? 0.92
          : this.lady.state === 'SEARCH'
            ? 0.56
            : this.lady.state === 'SUSPICIOUS'
              ? 0.42 + this.lady.suspicion * 0.3
              : prox * 0.34;
      audio.setTension(targetTension);
    } else {
      audio.setTension(0);
    }

    this.updateParticles(dt);
    this.updateCamera(dt);

    // Emit crisp HUD snapshot at ~25 Hz (and immediately on state events)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.04) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updatePlayer(dt: number): void {
    const b = this.settings.keyBindings;
    let ix = 0;
    let iy = 0;
    if (matchesAction(this.pressedKeys, 'up', b)) iy -= 1;
    if (matchesAction(this.pressedKeys, 'down', b)) iy += 1;
    if (matchesAction(this.pressedKeys, 'left', b)) ix -= 1;
    if (matchesAction(this.pressedKeys, 'right', b)) ix += 1;
    ix += this.touchInput.x;
    iy += this.touchInput.y;

    const moving = ix !== 0 || iy !== 0;
    if (moving) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;

      // Clear directional facing (prefer dominant axis)
      if (Math.abs(ix) > Math.abs(iy)) {
        this.player.dir = ix > 0 ? 'right' : 'left';
      } else {
        this.player.dir = iy > 0 ? 'down' : 'up';
      }
    }

    // Optional balanced sprint with gentle stamina bar
    const wantsSprint = moving && (matchesAction(this.pressedKeys, 'sprint', b) || this.touchInput.sprint);
    if (wantsSprint && !this.player.staminaExhausted && this.player.stamina > 1) {
      this.player.isSprinting = true;
      this.player.stamina = Math.max(0, this.player.stamina - 30 * dt);
      if (this.player.stamina <= 0) {
        this.player.staminaExhausted = true;
        this.player.isSprinting = false;
        // A locked mobile sprint must stay unlocked after exhaustion; the player
        // must explicitly tap Sprint again once stamina has recovered.
        this.touchInput.sprint = false;
      }
    } else {
      this.player.isSprinting = false;
      const regen = moving ? 17 : 26;
      this.player.stamina = Math.min(100, this.player.stamina + regen * dt);
      if (this.player.staminaExhausted && this.player.stamina >= 28) {
        this.player.staminaExhausted = false;
      }
    }

    const speed = this.player.isSprinting ? PLAYER_SPRINT_SPEED : PLAYER_WALK_SPEED;
    const extraSolids: Rect[] =
      this.scene === 'castle'
        ? [{ x: this.oldWomanPos.x - 5, y: this.oldWomanPos.y - 4, w: 10, h: 8 }]
        : [
            { x: this.lordPos.x - 7, y: this.lordPos.y - 5, w: 14, h: 10 },
            { x: this.attendantPos.x - 5, y: this.attendantPos.y - 4, w: 10, h: 8 },
          ];

    const next = moveWithCollision(
      this.activeMap,
      this.player.x,
      this.player.y,
      ix * speed * dt,
      iy * speed * dt,
      PLAYER_RADIUS,
      extraSolids,
      (door) => this.openDoor(door, this.player.x, this.player.y)
    );

    const moved = Math.hypot(next.x - this.player.x, next.y - this.player.y);
    this.player.x = next.x;
    this.player.y = next.y;
    this.player.isMoving = moved > 0.12;

    if (this.player.interactPulse > 0) {
      this.player.interactPulse = Math.max(0, this.player.interactPulse - dt * 4);
    }

    if (this.player.isMoving) {
      this.player.animTime += dt * (this.player.isSprinting ? 10.5 : 7.4);
      this.player.footstepTimer -= dt;
      if (this.player.footstepTimer <= 0) {
        this.player.footstepTimer = this.player.isSprinting ? 0.25 : 0.35;
        const tx = Math.floor(this.player.x / TILE_SIZE);
        const ty = Math.floor(this.player.y / TILE_SIZE);
        const tile = this.activeMap.tiles[ty]?.[tx] ?? 'stone';
        const surface: 'stone' | 'wood' | 'grass' =
          tile === 'wood' || tile === 'wood_alt'
            ? 'wood'
            : tile === 'grass' || tile === 'grass_alt' || tile === 'grass_flower' || tile === 'dirt'
              ? 'grass'
              : 'stone';
        audio.playFootstep(surface, this.player.isSprinting);
      }
    } else {
      this.player.animTime = 0;
      this.player.footstepTimer = 0.08;
    }
  }

  private openDoor(door: DoorObj, actorX: number, actorY: number): void {
    if (door.open) {
      door.autoCloseTimer = 6.2;
      return;
    }
    door.open = true;
    door.autoCloseTimer = 6.2;
    const dist = Math.hypot(actorX - this.player.x, actorY - this.player.y);
    const att = Math.max(0, 1 - dist / 240);
    const pan = Math.max(-0.9, Math.min(0.9, ((door.tx + door.w / 2) * TILE_SIZE - this.player.x) / 145));
    audio.playDoor(true, pan, att);
  }

  private closeDoor(door: DoorObj): void {
    if (!door.open) return;
    door.open = false;
    const dcx = (door.tx + door.w / 2) * TILE_SIZE;
    const dcy = (door.ty + door.h / 2) * TILE_SIZE;
    const dist = Math.hypot(dcx - this.player.x, dcy - this.player.y);
    const att = Math.max(0, 1 - dist / 240);
    const pan = Math.max(-0.9, Math.min(0.9, (dcx - this.player.x) / 145));
    audio.playDoor(false, pan, att);
  }

  private updateDoors(dt: number): void {
    for (const d of this.castleMap.doors) {
      if (d.open) {
        d.openProgress = Math.min(1, d.openProgress + dt * 5.2);
        const cx = (d.tx + d.w / 2) * TILE_SIZE;
        const cy = (d.ty + d.h / 2) * TILE_SIZE;
        const playerNear = Math.hypot(this.player.x - cx, this.player.y - cy) < 22;
        const ladyNear = Math.hypot(this.lady.x - cx, this.lady.y - cy) < 22;
        if (playerNear || ladyNear) {
          d.autoCloseTimer = Math.max(d.autoCloseTimer, 2.2);
        } else {
          d.autoCloseTimer -= dt;
          if (d.autoCloseTimer <= 0) {
            this.closeDoor(d);
          }
        }
      } else {
        d.openProgress = Math.max(0, d.openProgress - dt * 4.2);
      }
    }
  }

  private triggerPlayerCaught(): void {
    if (this.deathFreezeTimer > 0 || this.screen !== 'playing') return;
    this.caughtCount++;
    this.deathFreezeTimer = 0.42;
    this.pressedKeys.clear();
    audio.playYouDied();
    this.emitHud();
  }

  // ==================== INTERACTION & DIALOGUE SYSTEM ====================

  private getNearestInteractable(): Interactable | null {
    const map = this.activeMap;
    let best: Interactable | null = null;
    let bestScore = Infinity;

    for (const item of map.interactables) {
      // Skip doors if already right beside an important quest object
      const dist = Math.hypot(this.player.x - item.x, this.player.y - item.y);
      if (dist > item.radius) continue;
      // Skip already-collected clues? Let player still re-inspect with helpful subtle label, except de-prioritize vs active items
      const priorityPenalty = item.kind === 'door' ? 14 : 0;
      const score = dist + priorityPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = item;
      }
    }
    return best;
  }

  private getInteractLabel(item: Interactable): string {
    switch (item.kind) {
      case 'green_book':
        return this.quest.keyBook ? 'Inspect Empty Tome' : 'Examine Green Book';
      case 'green_carpet':
        return this.quest.keyCarpet ? 'Inspect Loose Flagstone' : 'Lift Green Carpet';
      case 'portrait_sash':
        return this.quest.keyPortrait ? 'View Portrait of the Sash' : 'Examine Portrait of the Sash';
      case 'chest': {
        if (this.quest.hasSash) return 'Inspect Empty Chest';
        if (this.quest.chestUnlocked) return 'Take the Green Sash';
        const k = this.countKeys();
        return k === 3 ? 'Unlock Chest (3/3 Keys)' : `Locked Chest (${k}/3 Keys)`;
      }
      case 'old_woman':
        return 'Speak';
      case 'lord_bertilak':
        return this.quest.hasSash ? 'Deliver the Green Sash' : 'Speak to Lord Bertilak';
      case 'exit_to_hunting':
        return this.quest.hasSash ? 'Leave Hautdesert' : 'Exit to Hunting Grounds';
      case 'green_knight_armor':
        return "Examine Green Knight's Armor";
      case 'door': {
        const d = this.castleMap.doors.find((x) => x.id === item.doorId);
        return d?.open ? 'Close Door' : 'Open Door';
      }
      default:
        return item.label;
    }
  }

  private countKeys(): number {
    return (
      (this.quest.keyBook ? 1 : 0) +
      (this.quest.keyCarpet ? 1 : 0) +
      (this.quest.keyPortrait ? 1 : 0)
    );
  }

  private addSpeechBubble(bubble: Omit<SpeechBubble, 'id' | 'timer'>): void {
    // Replace existing bubble at roughly same spot so bubbles stay clean & non-overlapping
    this.bubbles = this.bubbles.filter(
      (b) => Math.hypot(b.worldX - bubble.worldX, b.worldY - bubble.worldY) > 20
    );
    this.bubbles.push({
      ...bubble,
      id: `bub_${Date.now()}_${Math.random()}`,
      timer: bubble.duration,
    });
    this.emitHud();
  }

  private showToast(
    title: string,
    subtitle?: string,
    accent: ToastMessage['accent'] = 'emerald'
  ): void {
    this.toast = { id: this.toastSeq++, title, subtitle, accent };
    this.toastTimer = 3.8;
    this.emitHud();
  }

  private spawnSparkleBurst(wx: number, wy: number, count: number, colors: string[]): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 16 + Math.random() * 28;
      this.particles.push({
        x: wx,
        y: wy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 10,
        life: 0.6 + Math.random() * 0.5,
        maxLife: 1.1,
        size: Math.random() > 0.45 ? 2 : 1,
        color: colors[i % colors.length],
        alpha: 1,
        kind: 'sparkle',
      });
    }
  }

  private tryInteract(): void {
    const item = this.getNearestInteractable();
    if (!item) return;

    this.player.interactPulse = 1;

    switch (item.kind) {
      case 'green_book': {
        if (!this.quest.keyBook) {
          this.quest.keyBook = true;
          const k = this.countKeys();
          audio.playKeyPickup();
          this.spawnSparkleBurst(item.x, item.y - 6, 18, ['#42ed8e', '#ffe985', '#ffffff']);
          this.showToast(
            'Library Key Collected',
            k === 3
              ? 'All 3 keys found! Unlock the chest in the Vaulted Chamber.'
              : `Key of the Holly tucked inside the green folio. (${k}/3 Keys)`,
            'emerald'
          );
          this.addSpeechBubble({
            speaker: 'Sir Gawain',
            text: k === 3 ? 'A hidden key! That makes all three.' : 'A brass key hidden inside the green book.',
            worldX: this.player.x,
            worldY: this.player.y - 24,
            duration: 2.8,
          });
        } else {
          audio.playInteract();
          this.addSpeechBubble({
            speaker: 'Sir Gawain',
            text: 'The green book lies hollowed and empty.',
            worldX: this.player.x,
            worldY: this.player.y - 24,
            duration: 2.2,
          });
        }
        break;
      }

      case 'green_carpet': {
        if (!this.quest.keyCarpet) {
          this.quest.keyCarpet = true;
          const k = this.countKeys();
          audio.playKeyPickup();
          this.spawnSparkleBurst(43.5 * TILE_SIZE, 31.5 * TILE_SIZE, 18, [
            '#42ed8e',
            '#ffe985',
            '#ffffff',
          ]);
          this.showToast(
            'Carpet Key Collected',
            k === 3
              ? 'All 3 keys found! Unlock the chest in the Vaulted Chamber.'
              : `Key of the Ivy hidden beneath the loose flagstone. (${k}/3 Keys)`,
            'emerald'
          );
          this.addSpeechBubble({
            speaker: 'Sir Gawain',
            text: k === 3 ? 'Another key beneath the weave — all three are mine.' : 'A key concealed beneath the green carpet.',
            worldX: this.player.x,
            worldY: this.player.y - 24,
            duration: 2.8,
          });
        } else {
          audio.playInteract();
          this.addSpeechBubble({
            speaker: 'Sir Gawain',
            text: 'Only an empty recess rests beneath the carpet.',
            worldX: this.player.x,
            worldY: this.player.y - 24,
            duration: 2.2,
          });
        }
        break;
      }

      case 'portrait_sash': {
        if (!this.quest.keyPortrait) {
          this.quest.keyPortrait = true;
          const k = this.countKeys();
          audio.playKeyPickup();
          this.spawnSparkleBurst(item.x, item.y - 10, 18, ['#42ed8e', '#ffe985', '#ffffff']);
          this.showToast(
            'Portrait Key Collected',
            k === 3
              ? 'All 3 keys found! Unlock the chest in the Vaulted Chamber.'
              : `Key of the Sash found behind the gilded frame. (${k}/3 Keys)`,
            'emerald'
          );
          this.addSpeechBubble({
            speaker: 'Sir Gawain',
            text: k === 3 ? 'A key behind the portrait! All three at last.' : 'A key latched behind the portrait of the Green Sash.',
            worldX: this.player.x,
            worldY: this.player.y - 24,
            duration: 2.8,
          });
        } else {
          audio.playInteract();
          this.addSpeechBubble({
            speaker: 'Sir Gawain',
            text: 'A fine portrait of silk embroidered in gold.',
            worldX: this.player.x,
            worldY: this.player.y - 24,
            duration: 2.2,
          });
        }
        break;
      }

      case 'chest': {
        const k = this.countKeys();
        if (!this.quest.chestUnlocked) {
          if (k < 3) {
            audio.playChestLocked();
            this.addSpeechBubble({
              speaker: 'Sir Gawain',
              text: `Sealed fast. It requires all three keys. (${k}/3 found)`,
              worldX: this.player.x,
              worldY: this.player.y - 24,
              duration: 2.8,
            });
          } else {
            this.quest.chestUnlocked = true;
            audio.playChestUnlock();
            this.spawnSparkleBurst(item.x, item.y - 6, 24, ['#f5d97a', '#42ed8e', '#ffffff']);
            this.showToast(
              'Chest Unlocked!',
              'The folded Green Sash glimmers within. Press Interact again to take it.',
              'gold'
            );
            this.addSpeechBubble({
              speaker: 'Sir Gawain',
              text: 'All three locks yield... There lies the Green Sash!',
              worldX: this.player.x,
              worldY: this.player.y - 24,
              duration: 2.8,
            });
          }
        } else if (!this.quest.hasSash) {
          this.quest.hasSash = true;
          audio.playSashCollect();
          this.spawnSparkleBurst(item.x, item.y - 6, 32, ['#3ce886', '#7affb2', '#fff0a6']);
          this.showToast(
            'Obtained the Green Sash',
            'Escape Hautdesert via the southern Entrance Hall gate and deliver it to Lord Bertilak.',
            'emerald'
          );
          this.addSpeechBubble({
            speaker: 'Sir Gawain',
            text: 'I have the Green Sash. Now to leave the castle unseen.',
            worldX: this.player.x,
            worldY: this.player.y - 24,
            duration: 3.1,
          });
        } else {
          audio.playInteract();
          this.addSpeechBubble({
            speaker: 'Sir Gawain',
            text: 'The chest stands open and empty.',
            worldX: this.player.x,
            worldY: this.player.y - 24,
            duration: 2.0,
          });
        }
        break;
      }

      case 'old_woman': {
        // STRICT SPECIFICATION: Only display "..." above her head. Never explain who she is.
        audio.playOldWomanSilence();
        this.addSpeechBubble({
          text: '...',
          worldX: this.oldWomanPos.x,
          worldY: this.oldWomanPos.y - 25,
          duration: 3.0,
          isMystery: true,
        });
        break;
      }

      case 'exit_to_hunting': {
        audio.playHeavyGate();
        this.transitionToScene('hunting', () => {
          this.player.x = 18.0 * TILE_SIZE;
          this.player.y = 5.4 * TILE_SIZE;
          this.player.dir = 'down';
          this.snapCameraToPlayer();
          if (this.quest.hasSash) {
            this.showToast(
              'Hunting Grounds',
              'Approach Lord Bertilak and deliver the Green Sash.',
              'emerald'
            );
          } else {
            this.showToast(
              'Hunting Grounds',
              'You do not have the Green Sash yet. Speak to Lord Bertilak or re-enter the castle.',
              'slate'
            );
          }
        });
        break;
      }

      case 'enter_castle': {
        audio.playHeavyGate();
        this.transitionToScene('castle', () => {
          this.player.x = 25.0 * TILE_SIZE;
          this.player.y = 33.0 * TILE_SIZE;
          this.player.dir = 'up';
          // Ensure fair re-entry: if Lady Bertilak happened to be right by the entrance gate, nudge her back to Great Hall patrol
          if (Math.hypot(this.lady.x - this.player.x, this.lady.y - this.player.y) < 120) {
            this.lady.x = 25.0 * TILE_SIZE;
            this.lady.y = 18.0 * TILE_SIZE;
            this.lady.state = 'PATROL';
            this.lady.suspicion = 0;
            this.lady.path = [];
            this.lady.detectCooldown = 2.0;
          }
          this.snapCameraToPlayer();
        });
        break;
      }

      case 'lord_bertilak': {
        if (!this.quest.hasSash) {
          audio.playInteract();
          this.addSpeechBubble({
            speaker: 'Lord Bertilak',
            text: 'Back already, Sir Gawain? Seek the Green Sash within Hautdesert first.',
            worldX: this.lordPos.x,
            worldY: this.lordPos.y - 27,
            duration: 3.6,
          });
        } else if (!this.quest.sashDelivered) {
          this.startVictoryCutscene();
        }
        break;
      }

      case 'note_poem': {
        audio.playInteract();
        this.addSpeechBubble({
          text: '“Three signs of green guard three brass keys: a folio, a woven floor, and silk in gold.”',
          worldX: item.x,
          worldY: item.y - 16,
          duration: 4.4,
        });
        break;
      }

      case 'green_man': {
        audio.playInteract();
        this.addSpeechBubble({
          speaker: 'Sir Gawain',
          text: 'Stone leaves and holly... a stern reminder of winter’s bargain.',
          worldX: this.player.x,
          worldY: this.player.y - 24,
          duration: 3.2,
        });
        break;
      }

      case 'green_axe_stele': {
        audio.playInteract();
        this.addSpeechBubble({
          speaker: 'Sir Gawain',
          text: 'An ancient stone carved with holly and a great green axe.',
          worldX: this.player.x,
          worldY: this.player.y - 24,
          duration: 3.2,
        });
        break;
      }

      case 'green_knight_armor': {
        audio.playInteract();
        this.addSpeechBubble({
          speaker: 'Sir Gawain',
          text: 'A towering suit of emerald armor, crowned with holly... Lord Bertilak harbors the Green Knight within his own chambers!',
          worldX: this.player.x,
          worldY: this.player.y - 24,
          duration: 3.8,
        });
        break;
      }

      case 'horse_interact': {
        audio.playInteract();
        this.addSpeechBubble({
          speaker: 'Sir Gawain',
          text: 'Steady there, noble steed. The morning hunt awaits.',
          worldX: this.player.x,
          worldY: this.player.y - 24,
          duration: 2.5,
        });
        break;
      }

      case 'door': {
        const d = this.castleMap.doors.find((x) => x.id === item.doorId);
        if (d) {
          if (d.open) this.closeDoor(d);
          else this.openDoor(d, this.player.x, this.player.y);
        }
        break;
      }
    }

    this.emitHud();
  }

  private transitionToScene(target: SceneId, onMidpoint: () => void): void {
    this.fadeDir = 'out';
    this.pressedKeys.clear();
    this.bubbles = [];
    this.fadeCallback = () => {
      this.scene = target;
      this.seedAmbientParticles(target);
      audio.setTrack(target === 'castle' ? 'castle' : 'hunting');
      onMidpoint();
      this.emitHud();
    };
  }

  // ==================== VICTORY DIALOGUE CUTSCENE ====================

  private startVictoryCutscene(): void {
    this.quest.sashDelivered = true;
    this.inCutscene = true;
    this.cutsceneIndex = 0;
    this.cutsceneFinishing = false;
    this.pressedKeys.clear();
    this.bubbles = [];

    // Face Gawain respectfully toward Lord Bertilak
    const dx = this.lordPos.x - this.player.x;
    const dy = this.lordPos.y - this.player.y;
    if (Math.abs(dx) > Math.abs(dy)) {
      this.player.dir = dx > 0 ? 'right' : 'left';
    } else {
      this.player.dir = dy > 0 ? 'down' : 'up';
    }
    this.player.isMoving = false;
    this.player.animTime = 0;

    audio.playSashDeliver();
    this.spawnSparkleBurst(
      (this.player.x + this.lordPos.x) * 0.5,
      (this.player.y + this.lordPos.y) * 0.5 - 10,
      26,
      ['#3ce886', '#f5d97a', '#ffffff']
    );

    this.showCutsceneLine(0);
    this.emitHud();
  }

  private showCutsceneLine(idx: number): void {
    const line = VICTORY_LINES[idx];
    this.cutsceneLineTimer = line.duration;
    const pos = line.target === 'lord' ? this.lordPos : this.player;
    this.bubbles = [
      {
        id: `cut_${idx}`,
        speaker: line.speaker,
        text: line.text,
        worldX: pos.x,
        worldY: pos.y - (line.target === 'lord' ? 28 : 25),
        timer: line.duration,
        duration: line.duration,
        isCutscene: true,
      },
    ];
  }

  private updateCutscene(dt: number): void {
    if (this.cutsceneFinishing) return;
    this.cutsceneLineTimer -= dt;
    if (this.bubbles[0]) {
      this.bubbles[0].timer = Math.max(0, this.cutsceneLineTimer);
    }
    if (this.cutsceneLineTimer <= 0) {
      this.cutsceneIndex++;
      if (this.cutsceneIndex < VICTORY_LINES.length) {
        audio.playInteract();
        this.showCutsceneLine(this.cutsceneIndex);
        this.emitHud();
      } else {
        this.cutsceneFinishing = true;
        this.bubbles = [];
        audio.playVictoryFanfare();
        this.spawnSparkleBurst(this.lordPos.x, this.lordPos.y - 12, 34, [
          '#f7d972',
          '#42ed8e',
          '#fff8d6',
        ]);
        this.fadeDir = 'out';
        this.fadeCallback = () => {
          this.inCutscene = false;
          this.screen = 'victory';
          this.fadeAlpha = 0;
          this.fadeDir = 'none';
          audio.setTrack('victory');
          this.emitHud();
        };
      }
    }
  }

  // ==================== CAMERA & PARTICLES ====================

  private snapCameraToPlayer(): void {
    const mapW = this.activeMap.cols * TILE_SIZE;
    const mapH = this.activeMap.rows * TILE_SIZE;
    this.camX = this.clampCam(this.player.x - this.viewW / 2, mapW, this.viewW);
    this.camY = this.clampCam(this.player.y - this.viewH / 2, mapH, this.viewH);
  }

  private updateCamera(dt: number): void {
    const mapW = this.activeMap.cols * TILE_SIZE;
    const mapH = this.activeMap.rows * TILE_SIZE;
    const focusX = this.inCutscene ? (this.player.x + this.lordPos.x) * 0.5 : this.player.x;
    const focusY = this.inCutscene ? (this.player.y + this.lordPos.y) * 0.5 - 8 : this.player.y;
    const targetX = this.clampCam(focusX - this.viewW / 2, mapW, this.viewW);
    const targetY = this.clampCam(focusY - this.viewH / 2, mapH, this.viewH);
    const smooth = 1 - Math.exp(-8.5 * dt);
    this.camX += (targetX - this.camX) * smooth;
    this.camY += (targetY - this.camY) * smooth;
  }

  private clampCam(val: number, mapSize: number, viewSize: number): number {
    if (mapSize <= viewSize) return -(viewSize - mapSize) / 2;
    return Math.max(0, Math.min(mapSize - viewSize, val));
  }

  private seedAmbientParticles(scene: SceneId): void {
    this.particles = [];
    const map = scene === 'castle' ? this.castleMap : this.huntingMap;
    const mw = map.cols * TILE_SIZE;
    const mh = map.rows * TILE_SIZE;
    const count = scene === 'castle' ? 44 : 58;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * mw,
        y: Math.random() * mh,
        vx: scene === 'castle' ? (Math.random() - 0.5) * 4 : 4 + Math.random() * 5,
        vy: scene === 'castle' ? -1.5 - Math.random() * 2.5 : 8 + Math.random() * 6,
        life: Math.random() * 6,
        maxLife: 4 + Math.random() * 4,
        size: 1,
        color: scene === 'castle' ? '#f5dca8' : '#e6effa',
        alpha: scene === 'castle' ? 0.28 : 0.45,
        kind: scene === 'castle' ? 'dust' : 'snow',
      });
    }
  }

  private updateParticles(dt: number): void {
    const map = this.activeMap;
    const mw = map.cols * TILE_SIZE;
    const mh = map.rows * TILE_SIZE;

    // Occasionally spawn warm embers from torches/fireplaces/campfires
    if (Math.random() < dt * 11) {
      const fireLights = map.lights.filter(
        (l) => l.kind === 'torch' || l.kind === 'fire' || l.kind === 'brazier'
      );
      if (fireLights.length > 0) {
        const l = fireLights[Math.floor(Math.random() * fireLights.length)];
        this.particles.push({
          x: l.x + (Math.random() - 0.5) * 8,
          y: l.y - 3,
          vx: (Math.random() - 0.5) * 7,
          vy: -10 - Math.random() * 10,
          life: 0.7 + Math.random() * 0.6,
          maxLife: 1.3,
          size: 1,
          color: Math.random() > 0.5 ? '#ffba42' : '#ff7b29',
          alpha: 0.85,
          kind: 'ember',
        });
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'dust' || p.kind === 'snow') {
        p.x += Math.sin(this.worldTime * 1.4 + i) * 3 * dt;
        if (p.x < 0) p.x += mw;
        if (p.x > mw) p.x -= mw;
        if (p.y < 0) p.y += mh;
        if (p.y > mh) p.y -= mh;
      } else {
        p.life -= dt;
        if (p.kind === 'sparkle') {
          p.vx *= 0.94;
          p.vy *= 0.94;
        }
        if (p.life <= 0) this.particles.splice(i, 1);
      }
    }
  }

  // ==================== RENDERING ====================

  private render(): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    if (
      this.screen === 'menu' ||
      this.screen === 'victory' ||
      this.screen === 'credits' ||
      this.screen === 'exited'
    ) {
      const warmDawn = this.screen === 'victory' || this.screen === 'credits';
      renderCastleExteriorVista(ctx, this.viewW, this.viewH, this.menuTime, warmDawn);
      return;
    }

    const map = this.activeMap;
    const T = TILE_SIZE;
    const shakeX = this.screenShake > 0 ? Math.round((Math.random() - 0.5) * this.screenShake) : 0;
    const shakeY = this.screenShake > 0 ? Math.round((Math.random() - 0.5) * this.screenShake) : 0;
    const ox = -Math.round(this.camX) + shakeX;
    const oy = -Math.round(this.camY) + shakeY;

    // Clear outside map void
    ctx.fillStyle = this.scene === 'castle' ? '#0d0e14' : '#1b291d';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    ctx.save();
    ctx.translate(ox, oy);

    // 1. Visible tile range for crisp high-FPS rendering
    const startTx = Math.max(0, Math.floor(this.camX / T) - 1);
    const endTx = Math.min(map.cols - 1, Math.ceil((this.camX + this.viewW) / T) + 1);
    const startTy = Math.max(0, Math.floor(this.camY / T) - 1);
    const endTy = Math.min(map.rows - 1, Math.ceil((this.camY + this.viewH) / T) + 1);

    for (let ty = startTy; ty <= endTy; ty++) {
      for (let tx = startTx; tx <= endTx; tx++) {
        const kind = map.tiles[ty][tx];
        if (kind === 'wall') {
          // If the tile directly south is walkable floor, render rich 3/4 ashlar brick facade!
          const southIsFloor = ty + 1 < map.rows && !map.solidGrid[ty + 1][tx];
          ctx.drawImage(
            southIsFloor ? this.atlas.wallFacade : this.atlas.tiles.wall,
            tx * T,
            ty * T
          );
          // Crisp dark cap border along wall edges touching floor
          if (tx + 1 < map.cols && !map.solidGrid[ty][tx + 1]) {
            ctx.fillStyle = '#4f5669';
            ctx.fillRect(tx * T + 15, ty * T, 1, T);
          }
          if (tx - 1 >= 0 && !map.solidGrid[ty][tx - 1]) {
            ctx.fillStyle = '#4f5669';
            ctx.fillRect(tx * T, ty * T, 1, T);
          }
          if (ty - 1 >= 0 && !map.solidGrid[ty - 1][tx]) {
            ctx.fillStyle = '#4f5669';
            ctx.fillRect(tx * T, ty * T, T, 1);
          }
        } else {
          ctx.drawImage(this.atlas.tiles[kind], tx * T, ty * T);
          // Subtle ambient occlusion drop shadow cast south beneath wall facades
          if (this.scene === 'castle' && ty > 0 && map.tiles[ty - 1][tx] === 'wall') {
            ctx.fillStyle = 'rgba(8, 10, 16, 0.34)';
            ctx.fillRect(tx * T, ty * T, T, 4);
            ctx.fillStyle = 'rgba(8, 10, 16, 0.14)';
            ctx.fillRect(tx * T, ty * T + 4, T, 3);
          }
        }
      }
    }

    const propState = {
      time: this.worldTime,
      keyBook: this.quest.keyBook,
      keyCarpet: this.quest.keyCarpet,
      keyPortrait: this.quest.keyPortrait,
      chestUnlocked: this.quest.chestUnlocked,
      hasSash: this.quest.hasSash,
    };

    // 2. Floor-layer props (Green Carpet, warm rugs, golden pentangle mosaic)
    for (const p of map.props) {
      if (p.layer === 'floor') {
        drawProp(ctx, p.kind, p.x, p.y, propState, p.variant);
      }
    }

    // 2b. Atmospheric castle floor shafts beneath frosted windows & cobwebs in cellar corners
    if (this.scene === 'castle') {
      ctx.save();
      for (const p of map.props) {
        if (p.kind === 'window_north' || p.kind === 'window_stained') {
          const isStained = p.kind === 'window_stained';
          ctx.fillStyle = isStained
            ? 'rgba(72, 224, 140, 0.11)'
            : 'rgba(145, 182, 226, 0.09)';
          ctx.beginPath();
          ctx.moveTo(p.x + 2, p.y + 15);
          ctx.lineTo(p.x + 14, p.y + 15);
          ctx.lineTo(p.x + 22, p.y + (isStained ? 62 : 44));
          ctx.lineTo(p.x - 2, p.y + (isStained ? 62 : 44));
          ctx.closePath();
          ctx.fill();
        }
      }
      // Subtle pixel cobwebs in cellar storage & quiet alcove corners
      ctx.fillStyle = 'rgba(195, 205, 222, 0.2)';
      const drawCobweb = (wx: number, wy: number, flip = 1) => {
        for (let i = 0; i < 6; i++) {
          ctx.fillRect(wx + i * flip, wy, 1, 1);
          ctx.fillRect(wx, wy + i, 1, 1);
          if (i > 0 && i < 5) ctx.fillRect(wx + i * flip, wy + (5 - i), 1, 1);
        }
        ctx.fillRect(wx + 2 * flip, wy + 2, 1, 1);
      };
      drawCobweb(2 * T, 25 * T, 1);
      drawCobweb(6 * T - 1, 25 * T, -1);
      drawCobweb(7 * T, 25 * T, 1);
      drawCobweb(14 * T + 15, 25 * T, -1);
      drawCobweb(2 * T, 34 * T + 10, 1);

      // Subtle glowing emerald chevron on the Entrance Hall exit floor once holding the Green Sash
      if (this.quest.hasSash) {
        const pulse = 0.32 + 0.28 * Math.sin(this.worldTime * 4.2);
        const bob = Math.round(Math.sin(this.worldTime * 3.8) * 1.5);
        ctx.fillStyle = `rgba(82, 240, 148, ${pulse})`;
        const gx = 25 * T;
        const gy = 33.4 * T + bob;
        ctx.fillRect(gx - 5, gy, 10, 2);
        ctx.fillRect(gx - 3, gy + 2, 6, 2);
        ctx.fillRect(gx - 1, gy + 4, 2, 2);
      }
      ctx.restore();
    }

    // 3. Wall-mounted props (portraits, fireplaces, windows, banners, pale tapestry, exit gate)
    for (const p of map.props) {
      if (p.layer === 'wall') {
        drawProp(ctx, p.kind, p.x, p.y, propState, p.variant);
      }
    }

    // 4. Wall torches in Castle Interior
    if (this.scene === 'castle') {
      for (const l of map.lights) {
        if (l.kind === 'torch') {
          drawWallTorch(ctx, l.x, l.y, this.worldTime, l.phase ?? 0);
        }
      }
    }

    // 5. Subtle clipped vision cone on the floor for Lady Bertilak (honest stealth readability!)
    if (
      this.scene === 'castle' &&
      this.settings.showVisionCone &&
      this.lady.visionPoly.length > 2
    ) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(this.lady.visionPoly[0].x, this.lady.visionPoly[0].y);
      for (let i = 1; i < this.lady.visionPoly.length; i++) {
        ctx.lineTo(this.lady.visionPoly[i].x, this.lady.visionPoly[i].y);
      }
      ctx.closePath();

      const grad = ctx.createRadialGradient(
        this.lady.x,
        this.lady.y - 3,
        6,
        this.lady.x,
        this.lady.y - 3,
        this.lady.state === 'CHASE' ? 128 : 104
      );
      if (this.lady.state === 'CHASE') {
        grad.addColorStop(0, 'rgba(220, 62, 72, 0.24)');
        grad.addColorStop(0.7, 'rgba(210, 58, 68, 0.11)');
        grad.addColorStop(1, 'rgba(210, 58, 68, 0.0)');
      } else if (this.lady.state === 'SUSPICIOUS' || this.lady.state === 'SEARCH') {
        grad.addColorStop(0, 'rgba(242, 182, 82, 0.21)');
        grad.addColorStop(0.7, 'rgba(232, 152, 68, 0.09)');
        grad.addColorStop(1, 'rgba(232, 152, 68, 0.0)');
      } else {
        grad.addColorStop(0, 'rgba(232, 186, 150, 0.13)');
        grad.addColorStop(0.7, 'rgba(215, 165, 132, 0.05)');
        grad.addColorStop(1, 'rgba(215, 165, 132, 0.0)');
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    }

    // 6. Swinging wooden doors
    for (const d of map.doors) {
      this.drawDoor(ctx, d);
    }

    // 7. Y-sorted entities & furniture props for rich 3/4 depth!
    interface Drawable {
      y: number;
      draw: () => void;
    }
    const list: Drawable[] = [];

    for (const p of map.props) {
      if (p.layer === 'object') {
        list.push({
          y: p.sortY ?? p.y + T,
          draw: () => drawProp(ctx, p.kind, p.x, p.y, propState, p.variant),
        });
      }
    }

    // Sir Gawain
    list.push({
      y: this.player.y,
      draw: () => {
        const frames = this.quest.hasSash
          ? this.atlas.gawainSash[this.player.dir]
          : this.atlas.gawain[this.player.dir];
        const fIdx = this.player.isMoving ? Math.floor(this.player.animTime) % 4 : 0;
        const idleOff = !this.player.isMoving && Math.sin(this.worldTime * 2.6) > 0.72 ? -1 : 0;
        const pulseOff = this.player.interactPulse > 0.5 ? -1 : 0;
        ctx.drawImage(
          frames[fIdx],
          Math.round(this.player.x - 12),
          Math.round(this.player.y - 22 + idleOff + pulseOff)
        );
      },
    });

    if (this.scene === 'castle') {
      // Mysterious Old Woman (completely stationary, pure white robe & blindfold!)
      list.push({
        y: this.oldWomanPos.y,
        draw: () => {
          ctx.drawImage(
            this.atlas.oldWoman,
            Math.round(this.oldWomanPos.x - 10),
            Math.round(this.oldWomanPos.y - 23)
          );
        },
      });

      // Lady Bertilak
      list.push({
        y: this.lady.y,
        draw: () => {
          const isAlert = this.lady.state === 'CHASE' || this.lady.state === 'SUSPICIOUS';
          const frames = isAlert
            ? this.atlas.ladyAlert[this.lady.dir]
            : this.atlas.lady[this.lady.dir];
          const fIdx = this.lady.isMoving ? Math.floor(this.lady.animTime) % 4 : 0;
          ctx.drawImage(
            frames[fIdx],
            Math.round(this.lady.x - 11),
            Math.round(this.lady.y - 24)
          );
          this.drawLadyAlertSign(ctx);
        },
      });
    } else {
      // Lord Bertilak (vigorous, broad-shouldered, beaver-brown beard)
      list.push({
        y: this.lordPos.y,
        draw: () => {
          const fIdx = Math.sin(this.worldTime * 2.2) > 0.2 ? 1 : 0;
          ctx.drawImage(
            this.atlas.lordBertilak[fIdx],
            Math.round(this.lordPos.x - 13),
            Math.round(this.lordPos.y - 25)
          );
          // Subtle emerald/gold beacon glint above Lord Bertilak when returning with the sash
          if (this.quest.hasSash && !this.quest.sashDelivered) {
            const bob = Math.round(Math.sin(this.worldTime * 4) * 1.5);
            const bx = Math.round(this.lordPos.x);
            const by = Math.round(this.lordPos.y - 31 + bob);
            ctx.fillStyle = '#14171f';
            ctx.fillRect(bx - 3, by - 3, 6, 6);
            ctx.fillStyle = '#3ce886';
            ctx.fillRect(bx - 2, by - 2, 4, 4);
            ctx.fillStyle = '#fff3ad';
            ctx.fillRect(bx - 1, by - 1, 2, 2);
          }
        },
      });

      // Hunting Attendant beside striped pavilion tent
      list.push({
        y: this.attendantPos.y,
        draw: () => {
          const fIdx = Math.sin(this.worldTime * 1.8 + 1) > 0.3 ? 1 : 0;
          ctx.drawImage(
            this.atlas.attendant[fIdx],
            Math.round(this.attendantPos.x - 10),
            Math.round(this.attendantPos.y - 21)
          );
        },
      });
    }

    list.sort((a, b) => a.y - b.y);
    for (let i = 0; i < list.length; i++) {
      list[i].draw();
    }

    // 8. World particles (embers, sparkles, floating dust motes / winter snow)
    for (const p of this.particles) {
      const a =
        p.kind === 'dust' || p.kind === 'snow'
          ? p.alpha
          : p.alpha * Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // 9. Dynamic Atmospheric Lightmap (warm flickering torches & emerald clue gleams!)
    this.renderLighting(ctx, ox, oy);

    // 10. Subtle Lady Bertilak proximity / chase edge vignette
    if (this.scene === 'castle') {
      const dist = Math.hypot(this.lady.x - this.player.x, this.lady.y - this.player.y);
      const chaseAlpha =
        this.lady.state === 'CHASE'
          ? 0.28 + Math.sin(this.worldTime * 7.5) * 0.06
          : this.lady.state === 'SUSPICIOUS'
            ? 0.14 * this.lady.suspicion
            : Math.max(0, (1 - dist / 145) * 0.12);
      if (chaseAlpha > 0.01) {
        const vig = ctx.createRadialGradient(
          this.viewW / 2,
          this.viewH / 2,
          this.viewW * 0.22,
          this.viewW / 2,
          this.viewH / 2,
          this.viewW * 0.62
        );
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(
          1,
          this.lady.state === 'CHASE'
            ? `rgba(118, 18, 28, ${chaseAlpha})`
            : `rgba(18, 12, 24, ${chaseAlpha})`
        );
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, this.viewW, this.viewH);
      }
    }

    // 11. Subtle crimson-dark capture flash during death freeze frame
    if (this.deathFreezeTimer > 0) {
      const k = 1 - this.deathFreezeTimer / 0.42;
      ctx.fillStyle = `rgba(38, 6, 10, ${0.25 + k * 0.55})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
  }

  private drawDoor(ctx: CanvasRenderingContext2D, d: DoorObj): void {
    const T = TILE_SIZE;
    const x = d.tx * T;
    const y = d.ty * T;
    const closedFrac = 1 - d.openProgress;

    if (d.orientation === 'h') {
      const totalW = d.w * T;
      // Stone jamb brackets
      ctx.fillStyle = '#252934';
      ctx.fillRect(x, y + 3, 2, 10);
      ctx.fillRect(x + totalW - 2, y + 3, 2, 10);
      // Double swinging oak leaves
      const leafW = Math.round((totalW / 2 - 1) * Math.max(0.16, closedFrac));
      const swingY = Math.round(d.openProgress * 6);
      // Left leaf
      ctx.fillStyle = '#1a120c';
      ctx.fillRect(x + 1, y + 5 - swingY, leafW + 1, 6);
      ctx.fillStyle = '#69472b';
      ctx.fillRect(x + 2, y + 6 - swingY, Math.max(1, leafW - 1), 4);
      ctx.fillStyle = '#855c39';
      ctx.fillRect(x + 2, y + 6 - swingY, Math.max(1, leafW - 1), 1);
      // Right leaf
      ctx.fillStyle = '#1a120c';
      ctx.fillRect(x + totalW - 2 - leafW, y + 5 - swingY, leafW + 1, 6);
      ctx.fillStyle = '#69472b';
      ctx.fillRect(x + totalW - 1 - leafW, y + 6 - swingY, Math.max(1, leafW - 1), 4);
      ctx.fillStyle = '#855c39';
      ctx.fillRect(x + totalW - 1 - leafW, y + 6 - swingY, Math.max(1, leafW - 1), 1);
      // Brass door rings when closed
      if (d.openProgress < 0.35) {
        ctx.fillStyle = '#e0ba5a';
        ctx.fillRect(x + totalW / 2 - 3, y + 7, 2, 2);
        ctx.fillRect(x + totalW / 2 + 1, y + 7, 2, 2);
      }
    } else {
      const totalH = d.h * T;
      ctx.fillStyle = '#252934';
      ctx.fillRect(x + 3, y, 10, 2);
      ctx.fillRect(x + 3, y + totalH - 2, 10, 2);
      const leafH = Math.round((totalH / 2 - 1) * Math.max(0.14, closedFrac));
      const swingX = Math.round(d.openProgress * 5);
      // Top leaf
      ctx.fillStyle = '#1a120c';
      ctx.fillRect(x + 5 + swingX, y + 1, 6, leafH + 1);
      ctx.fillStyle = '#69472b';
      ctx.fillRect(x + 6 + swingX, y + 2, 4, Math.max(1, leafH - 1));
      ctx.fillStyle = '#855c39';
      ctx.fillRect(x + 6 + swingX, y + 2, 1, Math.max(1, leafH - 1));
      // Bottom leaf
      ctx.fillStyle = '#1a120c';
      ctx.fillRect(x + 5 + swingX, y + totalH - 2 - leafH, 6, leafH + 1);
      ctx.fillStyle = '#69472b';
      ctx.fillRect(x + 6 + swingX, y + totalH - 1 - leafH, 4, Math.max(1, leafH - 1));
      ctx.fillStyle = '#855c39';
      ctx.fillRect(x + 6 + swingX, y + totalH - 1 - leafH, 1, Math.max(1, leafH - 1));
      if (d.openProgress < 0.35) {
        ctx.fillStyle = '#e0ba5a';
        ctx.fillRect(x + 7, y + totalH / 2 - 3, 2, 2);
        ctx.fillRect(x + 7, y + totalH / 2 + 1, 2, 2);
      }
    }
  }

  private drawLadyAlertSign(ctx: CanvasRenderingContext2D): void {
    const lx = Math.round(this.lady.x);
    const ly = Math.round(this.lady.y - 31);

    if (this.lady.state === 'CHASE') {
      // Crisp pixel "!" exclamation glyph
      const pop = this.lady.alertFlashTimer > 0 ? -1 : 0;
      ctx.fillStyle = '#1a0a0d';
      ctx.fillRect(lx - 2, ly - 5 + pop, 4, 9);
      ctx.fillStyle = '#ff4d5a';
      ctx.fillRect(lx - 1, ly - 4 + pop, 2, 4);
      ctx.fillStyle = '#ffe994';
      ctx.fillRect(lx - 1, ly + 1 + pop, 2, 2);
    } else if (this.lady.state === 'SUSPICIOUS') {
      // Crisp pixel "?" + miniature rising suspicion fill bar!
      ctx.fillStyle = '#141218';
      ctx.fillRect(lx - 7, ly + 3, 14, 3);
      const fill = Math.round(12 * this.lady.suspicion);
      ctx.fillStyle = this.lady.suspicion > 0.68 ? '#ff5e4d' : '#f2c752';
      ctx.fillRect(lx - 6, ly + 4, fill, 1);

      ctx.fillStyle = '#171316';
      ctx.fillRect(lx - 3, ly - 6, 6, 8);
      ctx.fillStyle = '#ffe078';
      ctx.fillRect(lx - 2, ly - 5, 4, 1);
      ctx.fillRect(lx + 1, ly - 4, 1, 2);
      ctx.fillRect(lx - 1, ly - 2, 2, 1);
      ctx.fillRect(lx - 1, ly, 2, 1);
    } else if (this.lady.state === 'SEARCH') {
      // Muted amber "?" scanning last known location
      ctx.fillStyle = 'rgba(20, 18, 24, 0.8)';
      ctx.fillRect(lx - 3, ly - 5, 6, 8);
      ctx.fillStyle = '#d9b15e';
      ctx.fillRect(lx - 2, ly - 4, 4, 1);
      ctx.fillRect(lx + 1, ly - 3, 1, 2);
      ctx.fillRect(lx - 1, ly - 1, 2, 1);
      ctx.fillRect(lx - 1, ly + 1, 2, 1);
    }
  }

  private renderLighting(ctx: CanvasRenderingContext2D, ox: number, oy: number): void {
    const map = this.activeMap;
    const lctx = this.lightCtx;
    const w = this.viewW;
    const h = this.viewH;

    // 1. Fill cool ambient shadow blanket
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, w, h);
    lctx.fillStyle = `rgba(${map.ambientColor}, ${map.ambientAlpha})`;
    lctx.fillRect(0, 0, w, h);

    // 2. Carve warm illumination holes using destination-out
    lctx.globalCompositeOperation = 'destination-out';

    const punch = (sx: number, sy: number, rad: number, strength: number) => {
      if (sx + rad < 0 || sy + rad < 0 || sx - rad > w || sy - rad > h) return;
      const g = lctx.createRadialGradient(sx, sy, rad * 0.08, sx, sy, rad);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(0.55, `rgba(0,0,0,${strength * 0.45})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
    };

    // Focused chivalric clarity aura around Sir Gawain
    if (this.scene === 'castle') {
      // Clear personal core
      punch(this.player.x + ox, this.player.y - 6 + oy, 46, 0.96);
      // Soft halo fading out to ~84px
      punch(this.player.x + ox, this.player.y - 6 + oy, 84, 0.60);
    } else {
      punch(this.player.x + ox, this.player.y - 6 + oy, 96, 0.75);
    }

    // Faint eerie noble presence glow around Lady Bertilak so she always reads crisply in stone shadows
    if (this.scene === 'castle') {
      punch(this.lady.x + ox, this.lady.y - 8 + oy, 46, 0.52);
    }

    for (const l of map.lights) {
      const f =
        l.flicker && l.flicker > 0
          ? 1 +
            Math.sin(this.worldTime * 8.2 + (l.phase ?? 0)) * l.flicker * 0.65 +
            Math.cos(this.worldTime * 14.5 + (l.phase ?? 0) * 1.9) * l.flicker * 0.35
          : 1;
      punch(l.x + ox, l.y + oy, l.radius * f, Math.min(1, l.intensity));
    }

    ctx.drawImage(this.lightCanvas, 0, 0);

    // Castle darkness falloff: immediate vicinity of Sir Gawain is bright and readable,
    // while the distant perimeter of rooms and halls falls into dark stone gloom,
    // keeping furniture, pillars, and doors discernible as silhouettes without revealing the full chamber!
    if (this.scene === 'castle') {
      const px = this.player.x + ox;
      const py = this.player.y - 6 + oy;
      const pVig = ctx.createRadialGradient(px, py, 42, px, py, 175);
      pVig.addColorStop(0, 'rgba(0,0,0,0)');
      pVig.addColorStop(0.38, 'rgba(5, 7, 12, 0.08)');
      pVig.addColorStop(0.72, 'rgba(5, 7, 12, 0.35)');
      pVig.addColorStop(1, 'rgba(4, 5, 10, 0.64)');
      ctx.fillStyle = pVig;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // 3. Soft additive warm torchlight & emerald clue tint
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Subtle personal warmth on Sir Gawain in castle shadows
    if (this.scene === 'castle') {
      const px = this.player.x + ox;
      const py = this.player.y - 6 + oy;
      const g = ctx.createRadialGradient(px, py, 1, px, py, 48);
      g.addColorStop(0, 'rgba(255, 215, 140, 0.08)');
      g.addColorStop(1, 'rgba(255, 215, 140, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - 48, py - 48, 96, 96);
    }

    for (const l of map.lights) {
      const sx = l.x + ox;
      const sy = l.y + oy;
      const rad = l.radius * 0.78;
      if (sx + rad < 0 || sy + rad < 0 || sx - rad > w || sy - rad > h) continue;
      const f =
        l.flicker && l.flicker > 0
          ? 1 + Math.sin(this.worldTime * 9.5 + (l.phase ?? 0)) * l.flicker * 0.5
          : 1;
      const tintAlpha =
        l.kind === 'emerald'
          ? 0.14
          : l.kind === 'moon'
            ? 0.08
            : l.kind === 'fire' || l.kind === 'brazier'
              ? 0.13
              : 0.1;
      const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, rad * f);
      g.addColorStop(0, `rgba(${l.color}, ${tintAlpha})`);
      g.addColorStop(1, `rgba(${l.color}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(sx - rad * f, sy - rad * f, rad * f * 2, rad * f * 2);
    }
    // Gentle sunlit golden morning tint on Outdoor Hunting Grounds
    if (this.scene === 'hunting') {
      const sun = ctx.createLinearGradient(0, 0, w, h);
      sun.addColorStop(0, 'rgba(255, 224, 150, 0.08)');
      sun.addColorStop(1, 'rgba(130, 175, 195, 0.02)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  // ==================== HUD SNAPSHOT BRIDGE ====================

  private worldToScreen(wx: number, wy: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = ((wx - Math.round(this.camX)) / this.viewW) * rect.width;
    const sy = ((wy - Math.round(this.camY)) / this.viewH) * rect.height;
    return { x: sx, y: sy };
  }

  private getCurrentRoomName(): string {
    const tx = this.player.x / TILE_SIZE;
    const ty = this.player.y / TILE_SIZE;
    for (const r of this.activeMap.rooms) {
      if (tx >= r.x && tx <= r.x + r.w && ty >= r.y && ty <= r.y + r.h) {
        return r.name;
      }
    }
    return this.scene === 'castle' ? 'Hautdesert Corridor' : 'Hautdesert Hunting Grounds';
  }

  private getObjectiveTexts(): { text: string; sub: string } {
    const k = this.countKeys();
    if (this.quest.sashDelivered) {
      return {
        text: 'Task Complete',
        sub: 'The Green Sash has been returned to Lord Bertilak.',
      };
    }
    if (this.quest.hasSash) {
      return this.scene === 'castle'
        ? {
            text: 'Leave the castle and deliver the Green Sash to Lord Bertilak',
            sub: 'Return south through the Entrance Hall gate unseen.',
          }
        : {
            text: 'Deliver the Green Sash to Lord Bertilak',
            sub: 'He waits by the hunting camp ahead.',
          };
    }
    if (this.quest.chestUnlocked) {
      return {
        text: 'Take the Green Sash',
        sub: 'Retrieve the sash from the open chest in the Vaulted Chamber.',
      };
    }
    if (k === 3) {
      return {
        text: 'Unlock the chest',
        sub: 'Carry the three keys north to the Vaulted Chest Chamber.',
      };
    }
    return {
      text: `Find the three keys (${k}/3)`,
      sub: 'Inspect the green book, green carpet, and portrait of the Green Sash.',
    };
  }

  private emitHud(): void {
    const { text, sub } = this.getObjectiveTexts();

    let prompt: ScreenPrompt | null = null;
    if (
      this.screen === 'playing' &&
      !this.inCutscene &&
      this.deathFreezeTimer <= 0 &&
      this.fadeDir !== 'out'
    ) {
      const near = this.getNearestInteractable();
      if (near) {
        const sp = this.worldToScreen(near.x, near.y + (near.promptOffsetY ?? -18));
        prompt = {
          label: this.getInteractLabel(near),
          keyLabel: formatKeyCode(this.settings.keyBindings.interact),
          screenX: sp.x,
          screenY: sp.y,
        };
      }
    }

    const screenBubbles: ScreenSpeechBubble[] = this.bubbles.map((b) => {
      const sp = this.worldToScreen(b.worldX, b.worldY);
      return {
        id: b.id,
        speaker: b.speaker,
        text: b.text,
        screenX: sp.x,
        screenY: sp.y,
        isMystery: b.isMystery,
        isCutscene: b.isCutscene,
        progress: Math.max(0, Math.min(1, b.timer / Math.max(0.01, b.duration))),
      };
    });

    const ladyDist =
      this.scene === 'castle'
        ? Math.hypot(this.lady.x - this.player.x, this.lady.y - this.player.y)
        : 9999;
    const ladyProximity = this.scene === 'castle' ? Math.max(0, Math.min(1, 1 - ladyDist / 210)) : 0;

    const hasProgress =
      this.elapsedSeconds > 4 ||
      this.countKeys() > 0 ||
      this.quest.chestUnlocked ||
      this.quest.hasSash;

    this.onHudUpdate({
      screen: this.screen,
      scene: this.scene,
      roomName: this.getCurrentRoomName(),
      quest: { ...this.quest },
      objectiveText: text,
      objectiveSubtext: sub,
      stamina: this.player.stamina,
      isSprinting: this.player.isSprinting,
      ladyState: this.scene === 'castle' ? this.lady.state : 'PATROL',
      ladySuspicion: this.scene === 'castle' ? this.lady.suspicion : 0,
      ladyProximity,
      prompt,
      bubbles: screenBubbles,
      toast: this.toast ? { ...this.toast } : null,
      showTutorialHint: this.tutorialTimer > 0 && this.scene === 'castle',
      inCutscene: this.inCutscene,
      fadeAlpha: this.fadeAlpha,
      hasProgress,
      elapsedSeconds: this.elapsedSeconds,
      caughtCount: this.caughtCount,
      playerTileX: this.player.x / TILE_SIZE,
      playerTileY: this.player.y / TILE_SIZE,
    });
  }
}

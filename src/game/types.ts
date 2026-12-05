export const TILE_SIZE = 16;

export type ScreenMode =
  | 'menu'
  | 'playing'
  | 'paused'
  | 'dead'
  | 'victory'
  | 'credits'
  | 'exited';

export type SceneId = 'castle' | 'hunting';

export type Direction = 'down' | 'up' | 'left' | 'right';

export type ActionKey =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'interact'
  | 'sprint'
  | 'pause';

export interface KeyBindings {
  up: string;
  down: string;
  left: string;
  right: string;
  interact: string;
  sprint: string;
  pause: string;
}

export interface GameSettings {
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  objectivesCollapsed: boolean;
  showVisionCone: boolean;
  keyBindings: KeyBindings;
}

export interface QuestState {
  keyBook: boolean;
  keyCarpet: boolean;
  keyPortrait: boolean;
  chestUnlocked: boolean;
  hasSash: boolean;
  sashDelivered: boolean;
}

export type TileKind =
  | 'void'
  | 'wall'
  | 'stone'
  | 'stone_alt'
  | 'stone_crack'
  | 'stone_grate'
  | 'wood'
  | 'wood_alt'
  | 'marble_a'
  | 'marble_b'
  | 'dais'
  | 'runner_red'
  | 'runner_red_h'
  | 'grass'
  | 'grass_alt'
  | 'grass_flower'
  | 'dirt'
  | 'cobble'
  | 'castle_facade'
  | 'castle_roof'
  | 'water';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RoomZone {
  id: string;
  name: string;
  x: number; // tile coords
  y: number;
  w: number;
  h: number;
}

export type PropKind =
  | 'pillar'
  | 'bookshelf'
  | 'bookshelf_wide'
  | 'lectern_book'
  | 'table_banquet'
  | 'table_small'
  | 'table_note'
  | 'bench_h'
  | 'bench_v'
  | 'barrel'
  | 'crate'
  | 'sack'
  | 'fireplace_n'
  | 'fireplace_w'
  | 'fireplace_e'
  | 'brazier'
  | 'bed_canopy'
  | 'wardrobe'
  | 'screen_divider'
  | 'armor_stand'
  | 'armor_stand_green_knight'
  | 'banner_red'
  | 'banner_green'
  | 'tapestry_pale'
  | 'portrait_knight'
  | 'portrait_stag'
  | 'portrait_castle'
  | 'portrait_axe'
  | 'portrait_sash'
  | 'green_carpet'
  | 'chest_locked'
  | 'pentangle_mosaic'
  | 'green_man_relief'
  | 'window_north'
  | 'window_stained'
  | 'window_south'
  | 'candle_white'
  | 'candelabra'
  | 'lute_stand'
  | 'bust_pedestal'
  | 'rug_warm'
  | 'exit_gate_castle'
  | 'exit_gate_outdoor'
  | 'pine_tree'
  | 'oak_tree'
  | 'bush'
  | 'rock_moss'
  | 'log_seat'
  | 'campfire'
  | 'tent_hunting'
  | 'weapon_rack'
  | 'archery_target'
  | 'lantern_post'
  | 'horse'
  | 'hound'
  | 'attendant'
  | 'deer'
  | 'boar'
  | 'fox'
  | 'green_axe_stele'
  | 'castle_tower'
  | 'fence_h'
  | 'supply_pile';

export interface MapProp {
  id: string;
  kind: PropKind;
  x: number; // world logical pixels (top-left of tile anchor)
  y: number;
  layer: 'floor' | 'wall' | 'object' | 'high';
  solidRect?: Rect; // world logical px collision rect
  blocksSight?: boolean;
  sortY?: number; // y-sort baseline in world px
  variant?: number;
  flipX?: boolean;
}

export interface DoorObj {
  id: string;
  tx: number; // tile x
  ty: number; // tile y
  w: number; // tiles wide (usually 2)
  h: number; // tiles tall (usually 1)
  orientation: 'h' | 'v';
  open: boolean;
  openProgress: number; // 0 closed .. 1 open
  autoCloseTimer: number;
}

export interface LightSource {
  x: number; // world px
  y: number;
  radius: number; // world px
  color: string; // hex or rgb tuple string
  intensity: number;
  flicker?: number;
  phase?: number;
  kind?: 'torch' | 'fire' | 'moon' | 'candle' | 'emerald' | 'brazier' | 'sun';
}

export type InteractableKind =
  | 'green_book'
  | 'green_carpet'
  | 'portrait_sash'
  | 'chest'
  | 'old_woman'
  | 'lord_bertilak'
  | 'exit_to_hunting'
  | 'enter_castle'
  | 'note_poem'
  | 'green_man'
  | 'green_axe_stele'
  | 'green_knight_armor'
  | 'horse_interact'
  | 'door';

export interface Interactable {
  id: string;
  kind: InteractableKind;
  x: number; // center world px
  y: number;
  radius: number; // interaction distance world px
  label: string;
  promptOffsetY?: number;
  doorId?: string;
}

export type LadyState = 'PATROL' | 'SUSPICIOUS' | 'CHASE' | 'SEARCH' | 'RETURN';

export interface LadyAIEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: Direction;
  facingAngle: number; // radians
  animTime: number;
  isMoving: boolean;
  state: LadyState;
  suspicion: number; // 0..1
  detectCooldown: number; // seconds after losing player
  searchTimer: number;
  pauseTimer: number;
  searchBaseAngle: number;
  lastKnownX: number;
  lastKnownY: number;
  losMemoryTimer: number;
  canSeePlayer: boolean;
  path: Array<{ tx: number; ty: number }>;
  pathRecalcTimer: number;
  currentWaypointIdx: number;
  footstepTimer: number;
  stuckTimer: number;
  lastCheckX: number;
  lastCheckY: number;
  alertFlashTimer: number;
  visionPoly: Array<{ x: number; y: number }>;
}

export interface PlayerEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: Direction;
  animTime: number;
  isMoving: boolean;
  isSprinting: boolean;
  stamina: number; // 0..100
  staminaExhausted: boolean;
  footstepTimer: number;
  interactPulse: number;
}

export interface StaticNPC {
  id: 'old_woman' | 'lord_bertilak' | 'attendant';
  x: number;
  y: number;
  dir: Direction;
  animTime: number;
}

export interface SpeechBubble {
  id: string;
  speaker?: string;
  text: string;
  worldX: number;
  worldY: number;
  timer: number;
  duration: number;
  isMystery?: boolean;
  isCutscene?: boolean;
}

export interface ScreenSpeechBubble {
  id: string;
  speaker?: string;
  text: string;
  screenX: number;
  screenY: number;
  isMystery?: boolean;
  isCutscene?: boolean;
  progress: number;
}

export interface ScreenPrompt {
  label: string;
  keyLabel: string;
  screenX: number;
  screenY: number;
}

export interface ToastMessage {
  id: number;
  title: string;
  subtitle?: string;
  accent?: 'emerald' | 'gold' | 'slate';
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  alpha: number;
  kind: 'ember' | 'sparkle' | 'dust' | 'snow' | 'fog';
}

export interface GameMap {
  id: SceneId;
  cols: number;
  rows: number;
  tiles: TileKind[][];
  solidGrid: boolean[][]; // true if tile blocks walking (walls)
  sightGrid: boolean[][]; // true if tile blocks sight
  rooms: RoomZone[];
  props: MapProp[];
  doors: DoorObj[];
  lights: LightSource[];
  interactables: Interactable[];
  patrolPoints: Array<{ tx: number; ty: number; room: string }>;
  playerSpawn: { x: number; y: number; dir: Direction };
  ambientColor: string;
  ambientAlpha: number;
}

export interface HudSnapshot {
  screen: ScreenMode;
  scene: SceneId;
  roomName: string;
  quest: QuestState;
  objectiveText: string;
  objectiveSubtext: string;
  stamina: number;
  isSprinting: boolean;
  ladyState: LadyState;
  ladySuspicion: number;
  ladyProximity: number; // 0 far .. 1 very close
  prompt: ScreenPrompt | null;
  bubbles: ScreenSpeechBubble[];
  toast: ToastMessage | null;
  showTutorialHint: boolean;
  inCutscene: boolean;
  fadeAlpha: number;
  hasProgress: boolean;
  elapsedSeconds: number;
  caughtCount: number;
  playerTileX: number;
  playerTileY: number;
}

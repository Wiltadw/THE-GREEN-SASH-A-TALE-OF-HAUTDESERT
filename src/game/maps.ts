import {
  DoorObj,
  GameMap,
  Interactable,
  LightSource,
  MapProp,
  RoomZone,
  TILE_SIZE,
  TileKind,
} from './types';

function createGrid<T>(cols: number, rows: number, val: T): T[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => val));
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function buildCastleMap(): GameMap {
  const cols = 50;
  const rows = 38;
  const T = TILE_SIZE;

  const tiles = createGrid<TileKind>(cols, rows, 'void');
  const solidGrid = createGrid<boolean>(cols, rows, true);
  const sightGrid = createGrid<boolean>(cols, rows, true);

  const carveRect = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    floorFn: (x: number, y: number) => TileKind
  ) => {
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        tiles[y][x] = floorFn(x, y);
        solidGrid[y][x] = false;
        sightGrid[y][x] = false;
      }
    }
  };

  const placeWallRect = (x1: number, y1: number, x2: number, y2: number) => {
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        tiles[y][x] = 'wall';
        solidGrid[y][x] = true;
        sightGrid[y][x] = true;
      }
    }
  };

  const stoneFloor = (x: number, y: number): TileKind => {
    const r = hash2(x, y);
    if (r < 0.08) return 'stone_crack';
    if (r < 0.48) return 'stone_alt';
    return 'stone';
  };

  const woodFloor = (x: number, y: number): TileKind =>
    hash2(x, y) < 0.3 ? 'wood_alt' : 'wood';

  const marbleFloor = (x: number, y: number): TileKind =>
    (x + y) % 2 === 0 ? 'marble_a' : 'marble_b';

  // Solid castle footprint filled with walls first
  placeWallRect(1, 0, 48, 36);

  // ==================== CARVE THE 9 MEANINGFUL AREAS ====================

  // 1. Entrance Hall (south-center): x:17..32, y:25..34
  carveRect(17, 25, 32, 34, stoneFloor);
  // Crimson heraldic runner leading from south exit gate straight north into Great Hall
  for (let y = 25; y <= 34; y++) {
    tiles[y][24] = 'runner_red';
    tiles[y][25] = 'runner_red';
  }
  for (let x = 17; x <= 32; x++) {
    if (x < 24 || x > 25) tiles[29][x] = 'runner_red_h';
  }

  // 2. The Library (north-west): x:2..14, y:2..11
  carveRect(2, 2, 14, 11, woodFloor);

  // 3. Green-Carpet Room / The Solar (south-east): x:35..47, y:25..34
  carveRect(35, 25, 47, 34, woodFloor);

  // 4. Portrait Gallery (north-east): x:35..47, y:2..11
  carveRect(35, 2, 47, 11, marbleFloor);

  // 5. Vaulted Chest Chamber (north-center): x:18..31, y:2..11
  carveRect(18, 2, 31, 11, stoneFloor);
  // Elevated stone dais around chest & pentangle mosaic
  carveRect(21, 3, 28, 9, () => 'dais');
  tiles[10][20] = 'stone_grate';
  tiles[10][29] = 'stone_grate';

  // 6. Dining Hall (mid-west): x:2..14, y:14..23
  carveRect(2, 14, 14, 23, stoneFloor);
  carveRect(4, 16, 12, 21, woodFloor); // warm plank platform beneath banquet table

  // 7. Great Hall / Central Cloister (mid-center): x:18..31, y:14..23
  carveRect(18, 14, 31, 23, stoneFloor);
  for (let y = 14; y <= 23; y++) {
    tiles[y][24] = 'runner_red';
    tiles[y][25] = 'runner_red';
  }
  for (let x = 18; x <= 31; x++) {
    if (x < 24 || x > 25) tiles[18][x] = 'runner_red_h';
  }
  // Iron drainage grates for authentic medieval dungeon-castle detail
  tiles[15][19] = 'stone_grate';
  tiles[15][30] = 'stone_grate';
  tiles[22][19] = 'stone_grate';
  tiles[22][30] = 'stone_grate';

  // 8. Lord's Bedchamber (mid-east): x:35..47, y:14..23
  carveRect(35, 14, 47, 23, woodFloor);

  // 9. Cellar Storage & Quiet Mystery Corner (south-west): x:2..14, y:25..34
  carveRect(2, 25, 14, 34, stoneFloor);
  tiles[27][11] = 'stone_grate';
  tiles[32][10] = 'stone_grate';
  // Quiet stone divider creating the Mystery Corner (with TWO wide exits north & south so player can NEVER be trapped!)
  placeWallRect(6, 27, 6, 32);

  // ==================== GENEROUS LOOPING CORRIDORS & ARCHWAYS ====================

  // Entrance Hall <-> Great Hall (grand central corridor, 4 tiles wide)
  carveRect(23, 24, 26, 24, stoneFloor);
  tiles[24][24] = 'runner_red';
  tiles[24][25] = 'runner_red';

  // Entrance Hall <-> Storage Room (west south passage, 3 tiles tall)
  carveRect(15, 28, 16, 30, stoneFloor);
  tiles[29][15] = 'runner_red_h';
  tiles[29][16] = 'runner_red_h';

  // Entrance Hall <-> Green-Carpet Solar (east south passage, 3 tiles tall)
  carveRect(33, 28, 34, 30, stoneFloor);
  tiles[29][33] = 'runner_red_h';
  tiles[29][34] = 'runner_red_h';

  // Great Hall <-> Dining Hall (mid-west passage, 3 tiles tall)
  carveRect(15, 17, 17, 19, stoneFloor);
  tiles[18][15] = 'runner_red_h';
  tiles[18][16] = 'runner_red_h';
  tiles[18][17] = 'runner_red_h';

  // Great Hall <-> Lord's Bedchamber (mid-east passage, 3 tiles tall)
  carveRect(32, 17, 34, 19, stoneFloor);
  tiles[18][32] = 'runner_red_h';
  tiles[18][33] = 'runner_red_h';
  tiles[18][34] = 'runner_red_h';

  // Great Hall <-> Vaulted Chest Chamber (TWO flanking passages for safe escape loops!)
  carveRect(20, 12, 21, 13, stoneFloor);
  carveRect(28, 12, 29, 13, stoneFloor);

  // Library <-> Vaulted Chest Chamber (north-west corridor, 3 tiles tall)
  carveRect(15, 5, 17, 7, stoneFloor);

  // Vaulted Chest Chamber <-> Portrait Gallery (north-east corridor, 3 tiles tall)
  carveRect(32, 5, 34, 7, stoneFloor);

  // Library <-> Dining Hall (TWO north-south corridors!)
  carveRect(4, 12, 5, 13, stoneFloor);
  carveRect(11, 12, 12, 13, stoneFloor);

  // Dining Hall <-> Storage & Mystery Corner (TWO corridors!)
  carveRect(4, 24, 5, 24, stoneFloor);
  carveRect(11, 24, 12, 24, stoneFloor);

  // Portrait Gallery <-> Lord's Bedchamber (TWO corridors!)
  carveRect(37, 12, 38, 13, stoneFloor);
  carveRect(44, 12, 45, 13, stoneFloor);

  // Lord's Bedchamber <-> Green-Carpet Solar (TWO corridors!)
  carveRect(37, 24, 38, 24, stoneFloor);
  carveRect(44, 24, 45, 24, stoneFloor);

  // ==================== ROOM ZONES (for HUD banner) ====================
  const rooms: RoomZone[] = [
    { id: 'entrance', name: 'Entrance Hall', x: 17, y: 25, w: 16, h: 10 },
    { id: 'library', name: 'The Library', x: 2, y: 2, w: 13, h: 10 },
    { id: 'solar', name: 'Green-Carpet Room', x: 35, y: 25, w: 13, h: 10 },
    { id: 'gallery', name: 'Portrait Gallery', x: 35, y: 2, w: 13, h: 10 },
    { id: 'vault', name: 'Vaulted Chest Chamber', x: 18, y: 2, w: 14, h: 10 },
    { id: 'dining', name: 'Dining Hall', x: 2, y: 14, w: 13, h: 10 },
    { id: 'greathall', name: 'The Great Hall', x: 18, y: 14, w: 14, h: 10 },
    { id: 'bedroom', name: "Lord's Bedchamber", x: 35, y: 14, w: 13, h: 10 },
    { id: 'mystery', name: 'Quiet Alcove', x: 2, y: 25, w: 4, h: 10 },
    { id: 'storage', name: 'Cellar Storage', x: 7, y: 25, w: 8, h: 10 },
  ];

  // ==================== SWINGING WOODEN DOORS (block LOS when closed!) ====================
  const doors: DoorObj[] = [
    { id: 'door_lib_n', tx: 16, ty: 5, w: 1, h: 3, orientation: 'v', open: false, openProgress: 0, autoCloseTimer: 0 },
    { id: 'door_gal_n', tx: 33, ty: 5, w: 1, h: 3, orientation: 'v', open: false, openProgress: 0, autoCloseTimer: 0 },
    { id: 'door_din_c', tx: 16, ty: 17, w: 1, h: 3, orientation: 'v', open: false, openProgress: 0, autoCloseTimer: 0 },
    { id: 'door_bed_c', tx: 33, ty: 17, w: 1, h: 3, orientation: 'v', open: false, openProgress: 0, autoCloseTimer: 0 },
    { id: 'door_sto_s', tx: 15, ty: 28, w: 1, h: 3, orientation: 'v', open: false, openProgress: 0, autoCloseTimer: 0 },
    { id: 'door_sol_s', tx: 34, ty: 28, w: 1, h: 3, orientation: 'v', open: false, openProgress: 0, autoCloseTimer: 0 },
    { id: 'door_vault_w', tx: 20, ty: 13, w: 2, h: 1, orientation: 'h', open: false, openProgress: 0, autoCloseTimer: 0 },
    { id: 'door_vault_e', tx: 28, ty: 13, w: 2, h: 1, orientation: 'h', open: false, openProgress: 0, autoCloseTimer: 0 },
    { id: 'door_lib_s', tx: 11, ty: 13, w: 2, h: 1, orientation: 'h', open: false, openProgress: 0, autoCloseTimer: 0 },
    { id: 'door_gal_s', tx: 37, ty: 13, w: 2, h: 1, orientation: 'h', open: false, openProgress: 0, autoCloseTimer: 0 },
  ];

  // ==================== PROPS & FURNITURE ====================
  const props: MapProp[] = [];
  let pid = 0;
  const addProp = (
    kind: MapProp['kind'],
    tx: number,
    ty: number,
    layer: MapProp['layer'],
    opts?: {
      solid?: [number, number, number, number]; // offset x, y, w, h in world px
      blocksSight?: boolean;
      sortOffsetY?: number;
      variant?: number;
    }
  ) => {
    const x = tx * T;
    const y = ty * T;
    const solidRect = opts?.solid
      ? { x: x + opts.solid[0], y: y + opts.solid[1], w: opts.solid[2], h: opts.solid[3] }
      : undefined;
    props.push({
      id: `p_${pid++}_${kind}`,
      kind,
      x,
      y,
      layer,
      solidRect,
      blocksSight: opts?.blocksSight ?? false,
      sortY: y + (opts?.sortOffsetY ?? T),
      variant: opts?.variant ?? 0,
    });
  };

  // --- 1. ENTRANCE HALL ---
  // Four sturdy stealth pillars
  for (const [pxT, pyT] of [
    [20, 27],
    [29, 27],
    [20, 32],
    [29, 32],
  ]) {
    addProp('pillar', pxT, pyT, 'object', {
      solid: [2, 2, 12, 13],
      blocksSight: true,
      sortOffsetY: 15,
    });
  }
  // North wall banners flanking Great Hall arch
  addProp('banner_green', 22, 24, 'wall');
  addProp('banner_green', 27, 24, 'wall');
  addProp('banner_red', 18, 24, 'wall');
  addProp('banner_red', 31, 24, 'wall');
  // Suit of armor displays
  addProp('armor_stand', 18, 25, 'object', { solid: [3, 6, 10, 9] });
  addProp('armor_stand', 31, 25, 'object', { solid: [3, 6, 10, 9] });
  // Small table with atmospheric illuminated parchment note near spawn
  addProp('table_note', 21.5, 31.2, 'object', { solid: [1, 3, 22, 12], sortOffsetY: 14 });
  // Side benches
  addProp('bench_h', 17.5, 33.2, 'object', { solid: [2, 4, 28, 7], sortOffsetY: 10 });
  addProp('bench_h', 30.0, 33.2, 'object', { solid: [2, 4, 28, 7], sortOffsetY: 10 });
  // Braziers welcoming players near entrance gate
  addProp('brazier', 22, 33, 'object', { solid: [3, 5, 10, 9], sortOffsetY: 13 });
  addProp('brazier', 27, 33, 'object', { solid: [3, 5, 10, 9], sortOffsetY: 13 });
  // Grand Castle Exit Gate on south wall (x:23..26, y:35)
  addProp('exit_gate_castle', 23, 34.8, 'wall');

  // --- 2. THE LIBRARY (Key #1: Conspicuous Green Book) ---
  addProp('fireplace_n', 7, 1, 'wall');
  addProp('window_north', 4, 1, 'wall');
  addProp('window_north', 12, 1, 'wall');
  // Tall oak bookshelves creating stealth aisles (plenty of room around each!)
  addProp('bookshelf', 2, 2.1, 'object', { solid: [0, 0, 32, 14], blocksSight: true, variant: 1 });
  addProp('bookshelf', 12.5, 2.1, 'object', { solid: [0, 0, 32, 14], blocksSight: true, variant: 2 });
  addProp('bookshelf', 3, 6, 'object', { solid: [0, 1, 32, 13], blocksSight: true, variant: 3 });
  addProp('bookshelf', 11, 6, 'object', { solid: [0, 1, 32, 13], blocksSight: true, variant: 4 });
  addProp('bookshelf_wide', 6.5, 9, 'object', { solid: [0, 1, 48, 13], blocksSight: true, variant: 5 });
  // Warm rug & gilded lectern holding THE CONSPICUOUS GREEN BOOK
  addProp('rug_warm', 7, 4.4, 'floor');
  addProp('lectern_book', 8, 5, 'object', { solid: [2, 2, 12, 12], sortOffsetY: 14 });
  // Study candelabras
  addProp('candelabra', 6.2, 4.2, 'object', { solid: [4, 7, 8, 7] });
  addProp('candelabra', 10.2, 4.2, 'object', { solid: [4, 7, 8, 7] });
  addProp('table_small', 2.2, 9.2, 'object', { solid: [1, 3, 22, 12], sortOffsetY: 14 });

  // --- 3. GREEN-CARPET ROOM / SOLAR (Key #2: Distinctive Green Carpet) ---
  addProp('fireplace_e', 47, 28, 'wall');
  addProp('banner_green', 40, 24, 'wall');
  addProp('banner_green', 42, 24, 'wall');
  // THE DISTINCTIVE GREEN CARPET (5x4 tiles at x:39..43, y:28..31)
  addProp('green_carpet', 39, 28, 'floor');
  // Aristocratic sitting furnishings framing the carpet cleanly
  addProp('bench_h', 40.2, 26.2, 'object', { solid: [2, 4, 28, 7], sortOffsetY: 10 });
  addProp('bench_h', 40.2, 32.5, 'object', { solid: [2, 4, 28, 7], sortOffsetY: 10 });
  addProp('table_small', 35.4, 25.5, 'object', { solid: [1, 3, 22, 12], sortOffsetY: 14 });
  addProp('lute_stand', 46, 25.5, 'object', { solid: [4, 6, 8, 8] });
  addProp('candelabra', 38, 27, 'object', { solid: [4, 7, 8, 7] });
  addProp('candelabra', 44.5, 31.5, 'object', { solid: [4, 7, 8, 7] });
  addProp('pillar', 36.5, 32, 'object', { solid: [2, 2, 12, 13], blocksSight: true, sortOffsetY: 15 });
  addProp('pillar', 45.5, 32, 'object', { solid: [2, 2, 12, 13], blocksSight: true, sortOffsetY: 15 });

  // --- 4. PORTRAIT GALLERY (Key #3: Framed Portrait of the Green Sash) ---
  // North wall framed portrait lineup!
  addProp('portrait_knight', 36, 1, 'wall');
  addProp('portrait_stag', 38.4, 1, 'wall');
  // Centerpiece large gilded FRAMED PORTRAIT OF THE GREEN SASH!
  addProp('portrait_sash', 40.6, 0.9, 'wall');
  addProp('portrait_castle', 43.3, 1, 'wall');
  addProp('portrait_axe', 45.6, 1, 'wall');
  // Gallery viewing benches, sculpture pedestals & candelabras
  addProp('bust_pedestal', 35.5, 3.2, 'object', { solid: [3, 4, 10, 10], blocksSight: true });
  addProp('bust_pedestal', 46.5, 3.2, 'object', { solid: [3, 4, 10, 10], blocksSight: true });
  addProp('bench_h', 40.5, 5.8, 'object', { solid: [2, 4, 28, 7], sortOffsetY: 10 });
  addProp('pillar', 38, 8.2, 'object', { solid: [2, 2, 12, 13], blocksSight: true, sortOffsetY: 15 });
  addProp('pillar', 44, 8.2, 'object', { solid: [2, 2, 12, 13], blocksSight: true, sortOffsetY: 15 });
  addProp('candelabra', 39.8, 2.3, 'object', { solid: [4, 7, 8, 7] });
  addProp('candelabra', 42.8, 2.3, 'object', { solid: [4, 7, 8, 7] });

  // --- 5. VAULTED CHEST CHAMBER (The Locked Chest with the Green Sash) ---
  addProp('window_stained', 24.5, 1, 'wall');
  addProp('window_north', 20, 1, 'wall');
  addProp('window_north', 29, 1, 'wall');
  addProp('green_man_relief', 22.5, 1, 'wall');
  addProp('green_man_relief', 26.5, 1, 'wall');
  addProp('banner_green', 18.5, 1, 'wall');
  addProp('banner_green', 30.5, 1, 'wall');
  // Inlaid golden pentangle mosaic on the stone dais floor
  addProp('pentangle_mosaic', 23, 4.3, 'floor');
  // THE LOCKED CHEST requiring all 3 keys!
  addProp('chest_locked', 24, 4, 'object', { solid: [2, 2, 28, 14], sortOffsetY: 15 });
  // Flanking vaulted pillars & roaring braziers
  for (const [pxT, pyT] of [
    [20, 4],
    [29, 4],
    [20, 8],
    [29, 8],
  ]) {
    addProp('pillar', pxT, pyT, 'object', {
      solid: [2, 2, 12, 13],
      blocksSight: true,
      sortOffsetY: 15,
    });
  }
  addProp('brazier', 22, 4, 'object', { solid: [3, 5, 10, 9] });
  addProp('brazier', 27, 4, 'object', { solid: [3, 5, 10, 9] });

  // --- 6. DINING HALL ---
  addProp('fireplace_w', 1.2, 17, 'wall');
  addProp('banner_red', 7, 13, 'wall');
  addProp('banner_green', 9, 13, 'wall');
  // Long medieval banquet table in center — loopable all the way around to evade Lady Bertilak!
  addProp('table_banquet', 5.8, 17.6, 'object', { solid: [1, 4, 78, 20], sortOffsetY: 24 });
  addProp('bench_h', 6.3, 17.05, 'object', { solid: [2, 4, 28, 7], sortOffsetY: 11 });
  addProp('bench_h', 8.5, 17.05, 'object', { solid: [2, 4, 28, 7], sortOffsetY: 11 });
  addProp('bench_h', 6.3, 19.1, 'object', { solid: [2, 4, 28, 7], sortOffsetY: 10 });
  addProp('bench_h', 8.5, 19.1, 'object', { solid: [2, 4, 28, 7], sortOffsetY: 10 });
  // Wine barrels & serving crates by corners
  addProp('barrel', 2.2, 14.3, 'object', { solid: [2, 2, 12, 12] });
  addProp('barrel', 2.2, 15.3, 'object', { solid: [2, 2, 12, 12] });
  addProp('crate', 13.5, 14.3, 'object', { solid: [1, 2, 14, 12] });
  addProp('barrel', 13.5, 22, 'object', { solid: [2, 2, 12, 12] });
  addProp('table_small', 2.2, 21.8, 'object', { solid: [1, 3, 22, 12], sortOffsetY: 14 });

  // --- 7. GREAT HALL / CENTRAL CLOISTER ---
  addProp('pentangle_mosaic', 23, 16.5, 'floor');
  for (const [pxT, pyT] of [
    [21, 15.8],
    [28, 15.8],
    [21, 21],
    [28, 21],
  ]) {
    addProp('pillar', pxT, pyT, 'object', {
      solid: [2, 2, 12, 13],
      blocksSight: true,
      sortOffsetY: 15,
    });
  }
  addProp('banner_red', 23, 13, 'wall');
  addProp('banner_green', 24.5, 13, 'wall');
  addProp('banner_red', 26, 13, 'wall');
  addProp('armor_stand', 18.2, 14.3, 'object', { solid: [3, 6, 10, 9] });
  addProp('armor_stand', 30.8, 14.3, 'object', { solid: [3, 6, 10, 9] });
  addProp('brazier', 22.5, 14.5, 'object', { solid: [3, 5, 10, 9] });
  addProp('brazier', 26.5, 14.5, 'object', { solid: [3, 5, 10, 9] });
  addProp('bench_h', 18.4, 22.4, 'object', { solid: [2, 4, 28, 7], sortOffsetY: 10 });
  addProp('bench_h', 29.2, 22.4, 'object', { solid: [2, 4, 28, 7], sortOffsetY: 10 });

  // --- 8. LORD'S BEDCHAMBER ---
  addProp('fireplace_e', 47, 17.5, 'wall');
  addProp('banner_green', 40.5, 13, 'wall');
  addProp('rug_warm', 38.5, 17.5, 'floor');
  // Grand four-poster emerald canopy bed
  addProp('bed_canopy', 40.1, 15.2, 'object', {
    solid: [3, 6, 42, 34],
    blocksSight: true,
    sortOffsetY: 40,
  });
  // Tall wardrobe
  addProp('wardrobe', 35.0, 14.2, 'object', {
    solid: [1, 0, 26, 14],
    blocksSight: true,
    sortOffsetY: 15,
  });
  // The Green Knight's towering emerald plate armor stand!
  addProp('armor_stand_green_knight', 46.0, 14.5, 'object', {
    solid: [2, 4, 14, 11],
    blocksSight: true,
    sortOffsetY: 15,
  });
  // Folding wooden silk privacy screen (classic stealth line-of-sight break!)
  addProp('screen_divider', 38.2, 20.5, 'object', {
    solid: [1, 2, 38, 11],
    blocksSight: true,
    sortOffsetY: 14,
  });
  addProp('table_small', 45.2, 21.6, 'object', { solid: [1, 3, 22, 12], sortOffsetY: 14 });
  addProp('candelabra', 39.2, 15.6, 'object', { solid: [4, 7, 8, 7] });
  addProp('candelabra', 43.3, 15.6, 'object', { solid: [4, 7, 8, 7] });

  // --- 9. CELLAR STORAGE & MYSTERY CORNER ---
  // East storage barrels, crates, sacks (loopable around center crate island)
  addProp('barrel', 7.2, 25.3, 'object', { solid: [2, 2, 12, 12] });
  addProp('barrel', 8.2, 25.3, 'object', { solid: [2, 2, 12, 12] });
  addProp('crate', 13.5, 25.3, 'object', { solid: [1, 2, 14, 12] });
  addProp('crate', 9.2, 29.0, 'object', { solid: [1, 2, 14, 12], blocksSight: true });
  addProp('crate', 10.2, 29.0, 'object', { solid: [1, 2, 14, 12], blocksSight: true });
  addProp('barrel', 9.7, 30.0, 'object', { solid: [2, 2, 12, 12] });
  addProp('sack', 7.4, 33.2, 'object', { solid: [3, 5, 10, 9] });
  addProp('sack', 8.4, 33.4, 'object', { solid: [3, 5, 10, 9] });
  addProp('barrel', 13.4, 32.5, 'object', { solid: [2, 2, 12, 12] });
  addProp('barrel', 13.4, 33.5, 'object', { solid: [2, 2, 12, 12] });

  // West MYSTERY CORNER — serene, sparse, hushed, pale tapestry & single white candle beside the Old Woman
  addProp('tapestry_pale', 2.4, 24.1, 'wall');
  addProp('candle_white', 2.4, 29.8, 'object', { solid: [5, 8, 6, 5] });
  addProp('candle_white', 4.7, 29.8, 'object', { solid: [5, 8, 6, 5] });

  // ==================== WARM TORCHES & ATMOSPHERIC LIGHTING ====================
  const lights: LightSource[] = [];
  const addTorch = (tx: number, ty: number, radius = 64, intensity = 0.82) => {
    lights.push({
      x: tx * T,
      y: ty * T,
      radius,
      color: '255, 166, 72',
      intensity,
      flicker: 0.09,
      phase: tx * 1.7 + ty * 2.3,
      kind: 'torch',
    });
  };
  const addGlow = (
    tx: number,
    ty: number,
    radius: number,
    color: string,
    intensity: number,
    kind: LightSource['kind'],
    flicker = 0.04
  ) => {
    lights.push({
      x: tx * T,
      y: ty * T,
      radius,
      color,
      intensity,
      flicker,
      phase: tx * 0.9 + ty * 1.4,
      kind,
    });
  };

  // Entrance hall torches & braziers + cold winter threshold moonbeam
  addTorch(19.5, 24.6, 68);
  addTorch(30.5, 24.6, 68);
  addGlow(22.5, 33.4, 64, '255, 150, 58', 0.85, 'brazier', 0.12);
  addGlow(27.5, 33.4, 64, '255, 150, 58', 0.85, 'brazier', 0.12);
  addGlow(25.0, 34.4, 58, '145, 185, 230', 0.48, 'moon', 0.01);

  // Great Hall warm crossroads glow
  addTorch(20.0, 13.6, 66);
  addTorch(30.0, 13.6, 66);
  addGlow(23.0, 15.0, 72, '255, 154, 62', 0.85, 'brazier', 0.1);
  addGlow(27.0, 15.0, 72, '255, 154, 62', 0.85, 'brazier', 0.1);
  addGlow(25.0, 20.5, 68, '255, 178, 92', 0.48, 'candle', 0.04);

  // Vaulted Chest Chamber (dramatic stained glass emerald-silver moon + braziers)
  addGlow(22.5, 4.4, 72, '255, 152, 60', 0.82, 'brazier', 0.1);
  addGlow(27.5, 4.4, 72, '255, 152, 60', 0.82, 'brazier', 0.1);
  addGlow(25.0, 4.6, 68, '72, 224, 136', 0.52, 'emerald', 0.06);
  addGlow(20.5, 2.5, 48, '135, 175, 225', 0.4, 'moon', 0.01);
  addGlow(29.5, 2.5, 48, '135, 175, 225', 0.4, 'moon', 0.01);
  addTorch(19.0, 1.6, 60);
  addTorch(31.0, 1.6, 60);

  // Library hearth + emerald sheen around Green Book
  addGlow(8.5, 2.3, 82, '255, 138, 48', 0.92, 'fire', 0.14);
  addGlow(8.5, 5.5, 52, '66, 224, 130', 0.48, 'emerald', 0.06);
  addTorch(6.0, 1.6, 58);
  addTorch(11.0, 1.6, 58);
  addGlow(4.5, 2.6, 44, '135, 175, 225', 0.32, 'moon', 0.01);

  // Portrait Gallery sconces + gentle spotlight on Green Sash Portrait
  addTorch(37.5, 1.6, 62);
  addTorch(45.0, 1.6, 62);
  addGlow(41.6, 2.8, 56, '80, 232, 140', 0.48, 'emerald', 0.06);
  addGlow(41.6, 7.6, 62, '255, 175, 92', 0.46, 'candle', 0.04);

  // Dining Hall west hearth & banquet table candles
  addGlow(2.4, 18.2, 82, '255, 138, 48', 0.92, 'fire', 0.13);
  addGlow(8.3, 18.4, 64, '255, 184, 84', 0.58, 'candle', 0.07);
  addTorch(6.0, 13.6, 58);
  addTorch(10.5, 13.6, 58);

  // Lord's Bedchamber east hearth & bedside candelabras + Green Knight armor glow
  addGlow(46.8, 18.6, 82, '255, 138, 48', 0.9, 'fire', 0.13);
  addTorch(39.0, 13.6, 58);
  addTorch(43.2, 13.6, 58);
  addGlow(40.5, 15.8, 54, '255, 186, 94', 0.52, 'candle', 0.06);
  addGlow(46.2, 14.8, 48, '52, 214, 122', 0.45, 'emerald', 0.05); // Green Knight Armor mystic glow

  // Green-Carpet Solar east hearth & subtle emerald carpet aura
  addGlow(46.8, 29.2, 82, '255, 138, 48', 0.9, 'fire', 0.13);
  addGlow(41.5, 30.0, 62, '66, 224, 130', 0.4, 'emerald', 0.05);
  addTorch(36.8, 24.6, 58);
  addTorch(45.5, 24.6, 58);

  // Cellar Storage dim torch & Mystery Corner eerie pale silver candlelight
  addTorch(10.2, 24.6, 60, 0.68);
  addGlow(3.9, 30.2, 56, '212, 224, 245', 0.55, 'candle', 0.03);

  // ==================== INTERACTABLE OBJECTS ====================
  const interactables: Interactable[] = [
    {
      id: 'int_green_book',
      kind: 'green_book',
      x: 8.5 * T,
      y: 5.5 * T,
      radius: 26,
      label: 'Examine Green Book',
      promptOffsetY: -18,
    },
    {
      id: 'int_green_carpet',
      kind: 'green_carpet',
      x: 41.5 * T,
      y: 30.0 * T,
      radius: 46, // generous across the whole distinctive carpet!
      label: 'Inspect Green Carpet',
      promptOffsetY: -14,
    },
    {
      id: 'int_portrait_sash',
      kind: 'portrait_sash',
      x: 41.6 * T,
      y: 2.3 * T,
      radius: 28,
      label: 'Examine Portrait of the Sash',
      promptOffsetY: -22,
    },
    {
      id: 'int_chest',
      kind: 'chest',
      x: 25.0 * T,
      y: 4.8 * T,
      radius: 30,
      label: 'Open Locked Chest',
      promptOffsetY: -20,
    },
    {
      id: 'int_old_woman',
      kind: 'old_woman',
      x: 4.0 * T,
      y: 30.5 * T,
      radius: 26,
      label: 'Speak',
      promptOffsetY: -24,
    },
    {
      id: 'int_exit_gate',
      kind: 'exit_to_hunting',
      x: 25.0 * T,
      y: 34.4 * T,
      radius: 30,
      label: 'Exit Hautdesert',
      promptOffsetY: -14,
    },
    {
      id: 'int_note_poem',
      kind: 'note_poem',
      x: 22.2 * T,
      y: 31.7 * T,
      radius: 24,
      label: 'Read Parchment',
      promptOffsetY: -14,
    },
    {
      id: 'int_green_man',
      kind: 'green_man',
      x: 23.0 * T,
      y: 2.1 * T,
      radius: 22,
      label: 'Inspect Carving',
      promptOffsetY: -18,
    },
    {
      id: 'int_green_knight_armor',
      kind: 'green_knight_armor',
      x: 46.5 * T,
      y: 15.2 * T,
      radius: 28,
      label: "Examine Green Knight's Armor",
      promptOffsetY: -24,
    },
  ];

  // Register interactive doors (optional manual toggle with E; also gently auto-open on walk contact)
  for (const d of doors) {
    interactables.push({
      id: `int_${d.id}`,
      kind: 'door',
      doorId: d.id,
      x: (d.tx + d.w / 2) * T,
      y: (d.ty + d.h / 2) * T,
      radius: 21,
      label: 'Open Door',
      promptOffsetY: -14,
    });
  }

  // ==================== LADY BERTILAK PATROL WAYPOINTS ====================
  // Spread across all wings (never directly inside Mystery Corner so the old woman stays peaceful & undisturbed!)
  const patrolPoints = [
    { tx: 24, ty: 18, room: 'Great Hall' },
    { tx: 29, ty: 18, room: 'Great Hall East' },
    { tx: 20, ty: 18, room: 'Great Hall West' },
    { tx: 40, ty: 19, room: "Lord's Bedchamber" },
    { tx: 45, ty: 18, room: "Lord's Bedchamber East" },
    { tx: 37, ty: 10, room: 'Portrait Gallery West' },
    { tx: 44, ty: 7, room: 'Portrait Gallery East' },
    { tx: 25, ty: 10, room: 'Vaulted Chamber South' },
    { tx: 19, ty: 6, room: 'Vaulted Chamber West' },
    { tx: 13, ty: 5, room: 'Library East' },
    { tx: 5, ty: 10, room: 'Library South' },
    { tx: 12, ty: 16, room: 'Dining Hall North' },
    { tx: 5, ty: 22, room: 'Dining Hall South' },
    { tx: 11, ty: 27, room: 'Cellar Storage' },
    { tx: 25, ty: 27, room: 'Entrance Hall North' },
    { tx: 38, ty: 29, room: 'Green-Carpet Room West' },
    { tx: 44, ty: 27, room: 'Green-Carpet Room North' },
  ];

  return {
    id: 'castle',
    cols,
    rows,
    tiles,
    solidGrid,
    sightGrid,
    rooms,
    props,
    doors,
    lights,
    interactables,
    patrolPoints,
    playerSpawn: { x: 25 * T, y: 32.0 * T, dir: 'up' },
    ambientColor: '7, 9, 16',
    ambientAlpha: 0.74, // Moody, tense castle shadows where outlines remain discernible
  };
}

export function buildHuntingMap(): GameMap {
  const cols = 36;
  const rows = 24;
  const T = TILE_SIZE;

  const tiles = createGrid<TileKind>(cols, rows, 'grass');
  const solidGrid = createGrid<boolean>(cols, rows, false);
  const sightGrid = createGrid<boolean>(cols, rows, false);

  // Meadow grass variations
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const r = hash2(x * 1.3, y * 1.7);
      if (r < 0.08) tiles[y][x] = 'grass_flower';
      else if (r < 0.45) tiles[y][x] = 'grass_alt';
      else tiles[y][x] = 'grass';
    }
  }

  // Solid outer boundary ring
  for (let x = 0; x < cols; x++) {
    solidGrid[0][x] = true;
    solidGrid[rows - 1][x] = true;
  }
  for (let y = 0; y < rows; y++) {
    solidGrid[y][0] = true;
    solidGrid[y][cols - 1] = true;
  }

  // Towering exterior facade of Hautdesert Castle along the north (x: 8..27, y: 0..3)
  for (let x = 8; x <= 27; x++) {
    tiles[0][x] = 'castle_roof';
    tiles[1][x] = 'castle_facade';
    tiles[2][x] = 'castle_facade';
    tiles[3][x] = 'castle_facade';
    for (let y = 0; y <= 3; y++) {
      solidGrid[y][x] = true;
      sightGrid[y][x] = true;
    }
  }

  // Cobblestone road extending south from barbican gate
  for (let y = 4; y <= 9; y++) {
    for (let x = 16; x <= 19; x++) {
      tiles[y][x] = 'cobble';
    }
  }

  // Rustic dirt clearing for Lord Bertilak's hunting camp
  for (let y = 9; y <= 16; y++) {
    for (let x = 12; x <= 23; x++) {
      const dx = (x - 17.5) / 6.2;
      const dy = (y - 12.5) / 4.2;
      if (dx * dx + dy * dy <= 1.05) {
        tiles[y][x] = 'dirt';
      }
    }
  }
  // Forest footpath heading south out of camp
  for (let y = 16; y <= 23; y++) {
    const cx = 17 + Math.round(Math.sin(y * 0.45));
    tiles[y][cx] = 'dirt';
    tiles[y][cx + 1] = 'dirt';
  }
  // Small winding track toward west glade (stag) & east thicket (boar)
  for (let x = 7; x <= 12; x++) tiles[12][x] = 'dirt';
  for (let x = 23; x <= 28; x++) tiles[12][x] = 'dirt';

  const props: MapProp[] = [];
  let pid = 0;
  const addProp = (
    kind: MapProp['kind'],
    tx: number,
    ty: number,
    layer: MapProp['layer'],
    opts?: {
      solid?: [number, number, number, number];
      sortOffsetY?: number;
      variant?: number;
    }
  ) => {
    const x = tx * T;
    const y = ty * T;
    props.push({
      id: `hp_${pid++}_${kind}`,
      kind,
      x,
      y,
      layer,
      solidRect: opts?.solid
        ? { x: x + opts.solid[0], y: y + opts.solid[1], w: opts.solid[2], h: opts.solid[3] }
        : undefined,
      sortY: y + (opts?.sortOffsetY ?? T),
      variant: opts?.variant ?? 0,
    });
  };

  // Hautdesert exterior gate & flanking circular turrets + windows
  addProp('exit_gate_outdoor', 16, 1, 'wall');
  addProp('castle_tower', 7, 0, 'wall');
  addProp('castle_tower', 27, 0, 'wall');
  addProp('window_north', 11, 2, 'wall');
  addProp('window_north', 14, 2, 'wall');
  addProp('window_north', 21, 2, 'wall');
  addProp('window_north', 24, 2, 'wall');
  addProp('banner_green', 15, 2, 'wall');
  addProp('banner_green', 20, 2, 'wall');

  // --- LORD BERTILAK'S HUNTING CAMP & EQUIPMENT ---
  addProp('tent_hunting', 20.6, 7.6, 'object', { solid: [5, 16, 46, 26], sortOffsetY: 42 });
  addProp('campfire', 17.2, 13.7, 'object', { solid: [4, 6, 16, 10], sortOffsetY: 14 });
  addProp('log_seat', 16.9, 15.2, 'object', { solid: [3, 5, 26, 7], sortOffsetY: 11 });
  addProp('weapon_rack', 19.6, 11.4, 'object', { solid: [3, 5, 26, 12], sortOffsetY: 17 });
  addProp('archery_target', 22.8, 13.5, 'object', { solid: [4, 6, 12, 12], sortOffsetY: 18 });
  addProp('supply_pile', 14.2, 13.4, 'object', { solid: [2, 3, 25, 18], sortOffsetY: 19 });
  addProp('lantern_post', 15.0, 6.2, 'object', { solid: [6, 10, 4, 5], sortOffsetY: 15 });
  addProp('lantern_post', 20.0, 6.2, 'object', { solid: [6, 10, 4, 5], sortOffsetY: 15 });
  addProp('lantern_post', 14.0, 9.2, 'object', { solid: [6, 10, 4, 5], sortOffsetY: 15 });

  // Saddled hunting horse near Lord Bertilak!
  addProp('horse', 11.8, 9.6, 'object', { solid: [6, 10, 26, 14], sortOffsetY: 23 });
  // Two hunting hounds
  addProp('hound', 21.4, 13.2, 'object', { solid: [4, 7, 10, 6], sortOffsetY: 12, variant: 0 });
  addProp('hound', 14.9, 12.1, 'object', { solid: [4, 7, 10, 6], sortOffsetY: 12, variant: 1 });

  // --- THE THREE HUNTING ANIMALS (positioned at a clear, atmospheric distance!) ---
  // 1. Deer / Stag (west glade)
  addProp('deer', 4.6, 9.8, 'object', { solid: [6, 12, 16, 10], sortOffsetY: 22 });
  // 2. Wild Boar (east thicket)
  addProp('boar', 29.2, 10.2, 'object', { solid: [4, 7, 16, 9], sortOffsetY: 15 });
  // 3. Red Fox (southeast forest edge)
  addProp('fox', 28.4, 18.2, 'object', { solid: [4, 7, 14, 7], sortOffsetY: 13 });

  // Subtle Green Knight stone carving stele (southwest glade)
  addProp('green_axe_stele', 5.8, 17.6, 'object', { solid: [5, 10, 14, 11], sortOffsetY: 20 });

  // Decorative mossy rocks & holly bushes
  for (const [rx, ry] of [
    [3.5, 12.6],
    [8.6, 8.2],
    [27.5, 12.5],
    [31.0, 14.2],
    [9.2, 18.5],
    [25.2, 18.8],
  ]) {
    addProp('rock_moss', rx, ry, 'object', { solid: [3, 6, 12, 7], sortOffsetY: 13 });
  }
  for (const [bx, by] of [
    [6.5, 8.2],
    [3.8, 15.2],
    [10.2, 14.8],
    [26.2, 8.5],
    [31.5, 16.5],
    [23.2, 17.5],
    [13.0, 18.6],
    [8.2, 19.6],
  ]) {
    addProp('bush', bx, by, 'object', { solid: [3, 7, 10, 6], sortOffsetY: 13 });
  }

  // Dense framing winter pines & golden-russet autumn oaks encircling the hunting grounds
  const treeList: Array<[number, number, 'pine_tree' | 'oak_tree']> = [
    // Northwest border
    [0.5, 0.5, 'pine_tree'],
    [2.5, 0.2, 'oak_tree'],
    [4.6, 0.6, 'pine_tree'],
    [1.0, 2.6, 'pine_tree'],
    [3.5, 2.8, 'pine_tree'],
    [5.5, 2.9, 'oak_tree'],
    [0.4, 5.2, 'pine_tree'],
    [2.6, 5.4, 'oak_tree'],
    [5.2, 5.3, 'pine_tree'],
    [8.2, 4.4, 'pine_tree'],
    // Northeast border
    [29.2, 0.4, 'pine_tree'],
    [31.5, 0.2, 'oak_tree'],
    [33.4, 0.6, 'pine_tree'],
    [29.6, 2.9, 'oak_tree'],
    [32.0, 2.8, 'pine_tree'],
    [33.6, 5.2, 'pine_tree'],
    [30.5, 5.2, 'pine_tree'],
    [27.8, 5.1, 'oak_tree'],
    // West flank
    [0.2, 8.0, 'pine_tree'],
    [0.4, 11.0, 'oak_tree'],
    [0.2, 14.0, 'pine_tree'],
    [0.5, 17.0, 'pine_tree'],
    [0.8, 19.8, 'oak_tree'],
    [2.6, 19.2, 'pine_tree'],
    // East flank
    [33.5, 8.2, 'oak_tree'],
    [33.5, 11.2, 'pine_tree'],
    [33.4, 14.4, 'pine_tree'],
    [33.2, 17.4, 'oak_tree'],
    [32.5, 20.0, 'pine_tree'],
    // South forest edge
    [4.0, 21.0, 'pine_tree'],
    [6.6, 21.2, 'oak_tree'],
    [9.4, 21.0, 'pine_tree'],
    [12.0, 21.2, 'pine_tree'],
    [14.4, 21.1, 'oak_tree'],
    [20.2, 21.0, 'pine_tree'],
    [22.8, 21.2, 'oak_tree'],
    [25.6, 21.0, 'pine_tree'],
    [28.4, 21.2, 'pine_tree'],
    [30.8, 21.0, 'oak_tree'],
  ];
  for (const [tx, ty, kind] of treeList) {
    addProp(kind, tx, ty, 'object', {
      solid: [10, 17, 12, 10],
      sortOffsetY: 26,
    });
  }

  // Warm outdoor camp lights + soft winter dawn atmosphere
  const lights: LightSource[] = [
    { x: 18.0 * T, y: 14.4 * T, radius: 112, color: '255, 146, 54', intensity: 0.9, flicker: 0.12, kind: 'fire' },
    { x: 15.6 * T, y: 6.0 * T, radius: 74, color: '255, 186, 86', intensity: 0.65, flicker: 0.06, kind: 'candle' },
    { x: 20.6 * T, y: 6.0 * T, radius: 74, color: '255, 186, 86', intensity: 0.65, flicker: 0.06, kind: 'candle' },
    { x: 14.6 * T, y: 9.0 * T, radius: 68, color: '255, 186, 86', intensity: 0.6, flicker: 0.06, kind: 'candle' },
    { x: 16.4 * T, y: 2.6 * T, radius: 70, color: '255, 160, 68', intensity: 0.7, flicker: 0.08, kind: 'torch' },
    { x: 19.6 * T, y: 2.6 * T, radius: 70, color: '255, 160, 68', intensity: 0.7, flicker: 0.08, kind: 'torch' },
    { x: 6.5 * T, y: 18.2 * T, radius: 58, color: '72, 224, 136', intensity: 0.28, flicker: 0.03, kind: 'emerald' },
  ];

  const interactables: Interactable[] = [
    {
      id: 'int_lord_bertilak',
      kind: 'lord_bertilak',
      x: 18.0 * T,
      y: 11.7 * T,
      radius: 34,
      label: 'Speak to Lord Bertilak',
      promptOffsetY: -26,
    },
    {
      id: 'int_enter_castle',
      kind: 'enter_castle',
      x: 18.0 * T,
      y: 4.3 * T,
      radius: 28,
      label: 'Re-enter Hautdesert',
      promptOffsetY: -18,
    },
    {
      id: 'int_green_axe_stele',
      kind: 'green_axe_stele',
      x: 6.5 * T,
      y: 18.6 * T,
      radius: 26,
      label: 'Examine Carved Stone',
      promptOffsetY: -20,
    },
    {
      id: 'int_horse',
      kind: 'horse_interact',
      x: 13.0 * T,
      y: 10.9 * T,
      radius: 28,
      label: 'Pat Hunting Steed',
      promptOffsetY: -22,
    },
  ];

  const rooms: RoomZone[] = [
    { id: 'grounds', name: 'Hautdesert Hunting Grounds', x: 0, y: 0, w: cols, h: rows },
  ];

  return {
    id: 'hunting',
    cols,
    rows,
    tiles,
    solidGrid,
    sightGrid,
    rooms,
    props,
    doors: [],
    lights,
    interactables,
    patrolPoints: [],
    playerSpawn: { x: 18.0 * T, y: 5.5 * T, dir: 'down' },
    ambientColor: '34, 46, 62',
    ambientAlpha: 0.24, // crisp misty winter-dawn daylight!
  };
}

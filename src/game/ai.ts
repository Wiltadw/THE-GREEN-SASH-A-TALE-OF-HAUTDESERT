import { Direction, DoorObj, GameMap, LadyAIEntity, Rect, TILE_SIZE } from './types';

export function angleToDir(angle: number): Direction {
  const a = Math.atan2(Math.sin(angle), Math.cos(angle));
  if (a >= -Math.PI / 4 && a <= Math.PI / 4) return 'right';
  if (a > Math.PI / 4 && a < (3 * Math.PI) / 4) return 'down';
  if (a < -Math.PI / 4 && a > -(3 * Math.PI) / 4) return 'up';
  return 'left';
}

export function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function lerpAngle(cur: number, target: number, maxStep: number): number {
  const diff = normalizeAngle(target - cur);
  if (Math.abs(diff) <= maxStep) return target;
  return cur + Math.sign(diff) * maxStep;
}

export function getDoorRect(d: DoorObj): Rect {
  const T = TILE_SIZE;
  if (d.orientation === 'h') {
    return { x: d.tx * T, y: d.ty * T + 5, w: d.w * T, h: 6 };
  }
  return { x: d.tx * T + 5, y: d.ty * T, w: 6, h: d.h * T };
}

/** Check if a world coordinate blocks sight (walls, tall props, closed doors) */
export function pointBlocksSight(map: GameMap, wx: number, wy: number): boolean {
  const tx = Math.floor(wx / TILE_SIZE);
  const ty = Math.floor(wy / TILE_SIZE);
  if (tx < 0 || ty < 0 || tx >= map.cols || ty >= map.rows) return true;
  if (map.sightGrid[ty][tx]) return true;

  for (let i = 0; i < map.doors.length; i++) {
    const d = map.doors[i];
    if (d.openProgress >= 0.55) continue;
    const r = getDoorRect(d);
    if (wx >= r.x && wx <= r.x + r.w && wy >= r.y && wy <= r.y + r.h) return true;
  }

  for (let i = 0; i < map.props.length; i++) {
    const p = map.props[i];
    if (!p.blocksSight || !p.solidRect) continue;
    const r = p.solidRect;
    if (wx >= r.x && wx <= r.x + r.w && wy >= r.y && wy <= r.y + r.h) return true;
  }
  return false;
}

/** Cast a ray and return first hit distance (or maxDist if unobstructed) */
export function castSightRay(
  map: GameMap,
  ox: number,
  oy: number,
  angle: number,
  maxDist: number,
  step = 3
): { x: number; y: number; dist: number; hit: boolean } {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  for (let d = step; d <= maxDist; d += step) {
    const px = ox + dx * d;
    const py = oy + dy * d;
    if (pointBlocksSight(map, px, py)) {
      // Binary refine for crisp polygon edge against walls/pillars
      let lo = d - step;
      let hi = d;
      for (let k = 0; k < 3; k++) {
        const mid = (lo + hi) * 0.5;
        if (pointBlocksSight(map, ox + dx * mid, oy + dy * mid)) hi = mid;
        else lo = mid;
      }
      return { x: ox + dx * lo, y: oy + dy * lo, dist: lo, hit: true };
    }
  }
  return { x: ox + dx * maxDist, y: oy + dy * maxDist, dist: maxDist, hit: false };
}

/** Exact unobstructed line of sight test between two world positions */
export function hasLineOfSight(
  map: GameMap,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return true;
  const step = 3;
  const steps = Math.floor(dist / step);
  const ux = dx / dist;
  const uy = dy / dist;
  for (let i = 1; i < steps; i++) {
    const px = x1 + ux * i * step;
    const py = y1 + uy * i * step;
    if (pointBlocksSight(map, px, py)) return false;
  }
  return true;
}

/** Compute clipped vision cone polygon for honest visual readability */
export function computeVisionPolygon(
  map: GameMap,
  ox: number,
  oy: number,
  facingAngle: number,
  halfFov: number,
  range: number,
  rays = 24
): Array<{ x: number; y: number }> {
  const poly: Array<{ x: number; y: number }> = [{ x: ox, y: oy }];
  for (let i = 0; i <= rays; i++) {
    const t = i / rays;
    const ang = facingAngle - halfFov + t * halfFov * 2;
    const res = castSightRay(map, ox, oy, ang, range, 3.5);
    poly.push({ x: res.x, y: res.y });
  }
  return poly;
}

/** Push a circular entity cleanly out of an AABB rectangle */
function pushCircleOutOfRect(
  pos: { x: number; y: number },
  radius: number,
  rect: Rect
): void {
  const closestX = Math.max(rect.x, Math.min(pos.x, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(pos.y, rect.y + rect.h));
  const dx = pos.x - closestX;
  const dy = pos.y - closestY;
  const d2 = dx * dx + dy * dy;
  if (d2 >= radius * radius) return;

  if (d2 > 0.0001) {
    const d = Math.sqrt(d2);
    const overlap = radius - d;
    pos.x += (dx / d) * overlap;
    pos.y += (dy / d) * overlap;
  } else {
    // Center inside rect — push out along shallowest axis
    const left = Math.abs(pos.x - rect.x);
    const right = Math.abs(rect.x + rect.w - pos.x);
    const top = Math.abs(pos.y - rect.y);
    const bottom = Math.abs(rect.y + rect.h - pos.y);
    const m = Math.min(left, right, top, bottom);
    if (m === left) pos.x = rect.x - radius;
    else if (m === right) pos.x = rect.x + rect.w + radius;
    else if (m === top) pos.y = rect.y - radius;
    else pos.y = rect.y + rect.h + radius;
  }
}

/** Resolve circle entity against all walls, solid furniture, NPCs, and closed doors */
export function moveWithCollision(
  map: GameMap,
  x: number,
  y: number,
  dx: number,
  dy: number,
  radius: number,
  extraSolidRects: Rect[] = [],
  onTouchDoor?: (door: DoorObj) => void
): { x: number; y: number } {
  const pos = { x: x + dx, y: y + dy };
  const T = TILE_SIZE;

  // Trigger door nudge if approaching closely
  if (onTouchDoor) {
    for (const d of map.doors) {
      if (d.open) continue;
      const r = getDoorRect(d);
      const pad = radius + 6;
      if (
        pos.x >= r.x - pad &&
        pos.x <= r.x + r.w + pad &&
        pos.y >= r.y - pad &&
        pos.y <= r.y + r.h + pad
      ) {
        onTouchDoor(d);
      }
    }
  }

  // Two solver iterations guarantee rock-solid corner sliding with zero wall clipping
  for (let iter = 0; iter < 2; iter++) {
    const minTx = Math.max(0, Math.floor((pos.x - radius) / T) - 1);
    const maxTx = Math.min(map.cols - 1, Math.floor((pos.x + radius) / T) + 1);
    const minTy = Math.max(0, Math.floor((pos.y - radius) / T) - 1);
    const maxTy = Math.min(map.rows - 1, Math.floor((pos.y + radius) / T) + 1);

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (!map.solidGrid[ty][tx]) continue;
        pushCircleOutOfRect(pos, radius, { x: tx * T, y: ty * T, w: T, h: T });
      }
    }

    for (let i = 0; i < map.props.length; i++) {
      const r = map.props[i].solidRect;
      if (!r) continue;
      pushCircleOutOfRect(pos, radius, r);
    }

    for (let i = 0; i < map.doors.length; i++) {
      const d = map.doors[i];
      if (d.openProgress > 0.6) continue;
      pushCircleOutOfRect(pos, radius, getDoorRect(d));
    }

    for (let i = 0; i < extraSolidRects.length; i++) {
      pushCircleOutOfRect(pos, radius, extraSolidRects[i]);
    }
  }

  // Clamp strictly within world bounds
  pos.x = Math.max(radius, Math.min(map.cols * T - radius, pos.x));
  pos.y = Math.max(radius, Math.min(map.rows * T - radius, pos.y));
  return pos;
}

/** Build static walkability grid for A* navigation (true = walkable) */
export function buildWalkableGrid(map: GameMap): boolean[][] {
  const T = TILE_SIZE;
  const grid: boolean[][] = Array.from({ length: map.rows }, (_, ty) =>
    Array.from({ length: map.cols }, (_, tx) => !map.solidGrid[ty][tx])
  );

  // Mark tiles whose center area is significantly blocked by a solid prop
  for (const p of map.props) {
    const r = p.solidRect;
    if (!r) continue;
    const minTx = Math.max(0, Math.floor(r.x / T));
    const maxTx = Math.min(map.cols - 1, Math.floor((r.x + r.w - 0.5) / T));
    const minTy = Math.max(0, Math.floor(r.y / T));
    const maxTy = Math.min(map.rows - 1, Math.floor((r.y + r.h - 0.5) / T));
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        // Compute intersection area with tile
        const ix = Math.max(0, Math.min((tx + 1) * T, r.x + r.w) - Math.max(tx * T, r.x));
        const iy = Math.max(0, Math.min((ty + 1) * T, r.y + r.h) - Math.max(ty * T, r.y));
        if (ix * iy >= 62) {
          grid[ty][tx] = false;
        }
      }
    }
  }

  // Keep the Mystery Corner quiet (Lady Bertilak never randomly wanders inside to disturb the Old Woman)
  // She CAN still chase a player there if they run straight inside while in sight via fallback steering,
  // wait — actually letting A* cover it if chasing ensures she doesn't stall; we only keep patrol points outside!
  return grid;
}

function findNearestWalkable(
  grid: boolean[][],
  tx: number,
  ty: number
): { tx: number; ty: number } {
  const rows = grid.length;
  const cols = grid[0].length;
  const cx = Math.max(0, Math.min(cols - 1, tx));
  const cy = Math.max(0, Math.min(rows - 1, ty));
  if (grid[cy][cx]) return { tx: cx, ty: cy };
  for (let rad = 1; rad <= 5; rad++) {
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && grid[ny][nx]) {
          return { tx: nx, ty: ny };
        }
      }
    }
  }
  return { tx: cx, ty: cy };
}

/** Fast A* pathfinding with safe diagonal corner checks */
export function findPath(
  grid: boolean[][],
  startTx: number,
  startTy: number,
  goalTx: number,
  goalTy: number
): Array<{ tx: number; ty: number }> {
  const rows = grid.length;
  const cols = grid[0].length;
  const s = findNearestWalkable(grid, startTx, startTy);
  const g = findNearestWalkable(grid, goalTx, goalTy);
  if (s.tx === g.tx && s.ty === g.ty) return [];

  const total = cols * rows;
  const gScore = new Float32Array(total).fill(Infinity);
  const fScore = new Float32Array(total).fill(Infinity);
  const cameFrom = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const inOpen = new Uint8Array(total);

  const key = (x: number, y: number) => y * cols + x;
  const startK = key(s.tx, s.ty);
  const goalK = key(g.tx, g.ty);

  const open: number[] = [startK];
  inOpen[startK] = 1;
  gScore[startK] = 0;
  fScore[startK] = Math.hypot(g.tx - s.tx, g.ty - s.ty);

  const dirs = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.414],
    [1, -1, 1.414],
    [-1, 1, 1.414],
    [-1, -1, 1.414],
  ];

  let iter = 0;
  const maxIter = 750;
  let bestK = startK;
  let bestH = fScore[startK];

  while (open.length > 0 && iter++ < maxIter) {
    // Pick lowest fScore in open list
    let minIdx = 0;
    let cur = open[0];
    let minF = fScore[cur];
    for (let i = 1; i < open.length; i++) {
      const k = open[i];
      if (fScore[k] < minF) {
        minF = fScore[k];
        cur = k;
        minIdx = i;
      }
    }

    if (cur === goalK) {
      bestK = cur;
      break;
    }

    open[minIdx] = open[open.length - 1];
    open.pop();
    inOpen[cur] = 0;
    closed[cur] = 1;

    const cx = cur % cols;
    const cy = Math.floor(cur / cols);
    const curH = Math.hypot(g.tx - cx, g.ty - cy);
    if (curH < bestH) {
      bestH = curH;
      bestK = cur;
    }

    for (let d = 0; d < dirs.length; d++) {
      const [dx, dy, cost] = dirs[d];
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!grid[ny][nx]) continue;
      // Disallow cutting tightly across diagonal corners
      if (dx !== 0 && dy !== 0 && (!grid[cy][nx] || !grid[ny][cx])) continue;

      const nk = key(nx, ny);
      if (closed[nk]) continue;
      const tent = gScore[cur] + cost;
      if (tent < gScore[nk]) {
        cameFrom[nk] = cur;
        gScore[nk] = tent;
        fScore[nk] = tent + Math.hypot(g.tx - nx, g.ty - ny);
        if (!inOpen[nk]) {
          open.push(nk);
          inOpen[nk] = 1;
        }
      }
    }
  }

  // Reconstruct path from bestK back to start
  const result: Array<{ tx: number; ty: number }> = [];
  let trace = bestK;
  while (trace !== -1 && trace !== startK) {
    result.push({ tx: trace % cols, ty: Math.floor(trace / cols) });
    trace = cameFrom[trace];
  }
  result.reverse();
  return result;
}

// ==================== LADY BERTILAK AI CONTROLLER ====================

export function createLadyBertilak(): LadyAIEntity {
  const T = TILE_SIZE;
  // Spawn gracefully in the north-east Great Hall / Bedchamber border, giving Gawain breathing room at start
  const sx = 28.5 * T;
  const sy = 17.5 * T;
  return {
    x: sx,
    y: sy,
    vx: 0,
    vy: 0,
    dir: 'left',
    facingAngle: Math.PI,
    animTime: 0,
    isMoving: false,
    state: 'PATROL',
    suspicion: 0,
    detectCooldown: 1.5, // small spawn grace
    searchTimer: 0,
    pauseTimer: 0.8,
    searchBaseAngle: Math.PI,
    lastKnownX: sx,
    lastKnownY: sy,
    losMemoryTimer: 0,
    canSeePlayer: false,
    path: [],
    pathRecalcTimer: 0,
    currentWaypointIdx: 3,
    footstepTimer: 0,
    stuckTimer: 0,
    lastCheckX: sx,
    lastCheckY: sy,
    alertFlashTimer: 0,
    visionPoly: [],
  };
}

export interface LadyUpdateCallbacks {
  onSuspicious: () => void;
  onChaseStart: () => void;
  onChaseEscape: () => void;
  onFootstep: (pan: number, gain: number, chasing: boolean) => void;
  onTouchDoor: (door: DoorObj) => void;
  onCatchPlayer: () => void;
}

const LADY_RADIUS = 5.1;
const PATROL_SPEED = 48; // Crisp, purposeful noble stride (was 42)
const SUSPICIOUS_SPEED = 32; // Actively strides toward what caught her eye (was 16)
const CHASE_SPEED = 77; // Tense pursuit: faster than Gawain's walk (68), evadable with sprint (96) and doors/corners
const SEARCH_SPEED = 60; // Fast search sweep (was 56)
const RETURN_SPEED = 50; // was 46

const DETECT_RANGE_PATROL = 124; // ~7.75 tiles (was 104)
const DETECT_RANGE_CHASE = 148; // ~9.25 tiles (was 128)
const CLOSE_SENSE_RANGE = 28; // ~1.75 tiles (was 21)
const HALF_FOV = (47 * Math.PI) / 180; // 94 deg total vision cone (was 82)
const CATCH_DISTANCE = 11.5;

export function updateLadyBertilak(
  lady: LadyAIEntity,
  map: GameMap,
  navGrid: boolean[][],
  playerX: number,
  playerY: number,
  playerIsSprinting: boolean,
  extraSolidRects: Rect[],
  dt: number,
  cb: LadyUpdateCallbacks
): void {
  const T = TILE_SIZE;
  const dxP = playerX - lady.x;
  const dyP = playerY - lady.y;
  const distToPlayer = Math.hypot(dxP, dyP);
  const angleToPlayer = Math.atan2(dyP, dxP);

  if (lady.detectCooldown > 0) lady.detectCooldown = Math.max(0, lady.detectCooldown - dt);
  if (lady.alertFlashTimer > 0) lady.alertFlashTimer = Math.max(0, lady.alertFlashTimer - dt);

  // 1. Honest Line-of-Sight & Field-of-View check (blocked by walls, pillars, bookcases, closed doors!)
  const maxSight = lady.state === 'CHASE' ? DETECT_RANGE_CHASE : DETECT_RANGE_PATROL;
  // Sprinting in armor clatters on stone, making Gawain visible down longer corridors
  const effectiveRange = playerIsSprinting ? maxSight + 26 : maxSight;
  const angleDiff = Math.abs(normalizeAngle(angleToPlayer - lady.facingAngle));
  const inCone = distToPlayer <= effectiveRange && angleDiff <= (lady.state === 'CHASE' ? HALF_FOV + 0.28 : HALF_FOV);
  const inCloseBump = distToPlayer <= CLOSE_SENSE_RANGE;

  const directLos =
    (inCone || inCloseBump) &&
    distToPlayer <= effectiveRange + 8 &&
    hasLineOfSight(map, lady.x, lady.y - 3, playerX, playerY - 3);

  lady.canSeePlayer = lady.detectCooldown <= 0 && directLos;

  // Update suspicion & state transitions
  const prevState = lady.state;

  if (lady.state === 'PATROL' || lady.state === 'RETURN') {
    if (lady.canSeePlayer) {
      const distFactor = Math.max(0.65, 1.45 - distToPlayer / effectiveRange);
      const sprintMult = playerIsSprinting ? 1.45 : 1.0;
      const fillRate = (inCloseBump ? 3.8 : 2.1 * distFactor) * sprintMult;
      lady.suspicion = Math.min(1, lady.suspicion + fillRate * dt);
      lady.lastKnownX = playerX;
      lady.lastKnownY = playerY;
      if (lady.suspicion >= 0.08) {
        lady.state = 'SUSPICIOUS';
        lady.path = [];
        cb.onSuspicious();
      }
    } else {
      lady.suspicion = Math.max(0, lady.suspicion - 0.48 * dt);
    }
  } else if (lady.state === 'SUSPICIOUS') {
    if (lady.canSeePlayer) {
      const distFactor = Math.max(0.75, 1.5 - distToPlayer / effectiveRange);
      const sprintMult = playerIsSprinting ? 1.4 : 1.0;
      lady.suspicion = Math.min(1, lady.suspicion + (inCloseBump ? 4.2 : 2.25 * distFactor) * sprintMult * dt);
      lady.lastKnownX = playerX;
      lady.lastKnownY = playerY;
      if (lady.suspicion >= 1) {
        lady.state = 'CHASE';
        lady.losMemoryTimer = 0.38;
        lady.alertFlashTimer = 0.9;
        lady.pathRecalcTimer = 0;
        cb.onChaseStart();
      }
    } else {
      // Player ducked behind cover during grace period!
      lady.suspicion = Math.max(0, lady.suspicion - 0.5 * dt);
      if (lady.suspicion <= 0) {
        lady.state = 'PATROL';
        lady.pauseTimer = 0.4;
        lady.path = [];
      }
    }
  } else if (lady.state === 'CHASE') {
    if (directLos) {
      lady.lastKnownX = playerX;
      lady.lastKnownY = playerY;
      lady.losMemoryTimer = 0.38;
      lady.suspicion = 1;
    } else {
      lady.losMemoryTimer -= dt;
      if (lady.losMemoryTimer <= 0) {
        // Strictly stop knowing player's position and switch to thorough SEARCH!
        lady.state = 'SEARCH';
        lady.searchTimer = 4.4; // Searches last known location longer before returning
        lady.searchBaseAngle = lady.facingAngle;
        lady.path = findPath(
          navGrid,
          Math.floor(lady.x / T),
          Math.floor(lady.y / T),
          Math.floor(lady.lastKnownX / T),
          Math.floor(lady.lastKnownY / T)
        );
      }
    }
  } else if (lady.state === 'SEARCH') {
    if (lady.canSeePlayer) {
      // Spotted again while searching: react swiftly!
      lady.suspicion = Math.min(1, lady.suspicion + 2.5 * dt);
      lady.lastKnownX = playerX;
      lady.lastKnownY = playerY;
      if (lady.suspicion >= 0.85) {
        lady.state = 'CHASE';
        lady.losMemoryTimer = 0.35;
        lady.alertFlashTimer = 0.75;
        lady.pathRecalcTimer = 0;
        cb.onChaseStart();
      }
    } else {
      lady.suspicion = Math.max(0.28, lady.suspicion - 0.22 * dt);
    }
  }

  // 2. Movement & Path Following per State
  let moveX = 0;
  let moveY = 0;
  let desiredSpeed = 0;
  let targetAngle = lady.facingAngle;

  const followPath = (speed: number): boolean => {
    if (lady.path.length === 0) return true;
    const node = lady.path[0];
    const tx = (node.tx + 0.5) * T;
    const ty = (node.ty + 0.5) * T;
    const ddx = tx - lady.x;
    const ddy = ty - lady.y;
    const dist = Math.hypot(ddx, ddy);
    if (dist < 6.5) {
      lady.path.shift();
      if (lady.path.length === 0) return true;
      return followPath(speed);
    }
    const desiredAng = Math.atan2(ddy, ddx);
    // Gentle corner turn slowdown keeps evasion super fair even without sprinting
    const turnDelta = Math.abs(normalizeAngle(desiredAng - lady.facingAngle));
    const cornerMult = lady.state === 'CHASE' && turnDelta > 0.75 ? 0.85 : 1.0;
    moveX = ddx / dist;
    moveY = ddy / dist;
    desiredSpeed = speed * cornerMult;
    targetAngle = desiredAng;
    return false;
  };

  if (lady.state === 'PATROL' || lady.state === 'RETURN') {
    if (lady.pauseTimer > 0) {
      lady.pauseTimer -= dt;
      // Graceful look left/right while lingering in a room
      targetAngle = lady.searchBaseAngle + Math.sin(lady.pauseTimer * 2.1) * 0.75;
    } else {
      if (lady.path.length === 0 && map.patrolPoints.length > 0) {
        // Pick a strategic patrol destination orbiting 1-3 rooms around the player
        let nextIdx = pickNextWaypoint(map, lady, playerX, playerY, playerIsSprinting, lady.state === 'RETURN');
        lady.currentWaypointIdx = nextIdx;
        const wp = map.patrolPoints[nextIdx];
        lady.path = findPath(
          navGrid,
          Math.floor(lady.x / T),
          Math.floor(lady.y / T),
          wp.tx,
          wp.ty
        );
      }
      const reached = followPath(lady.state === 'RETURN' ? RETURN_SPEED : PATROL_SPEED);
      if (reached) {
        if (lady.state === 'RETURN') lady.state = 'PATROL';
        lady.pauseTimer = 0.5 + Math.random() * 0.7; // Active prowling with shorter idle pauses
        lady.searchBaseAngle = lady.facingAngle;
      }
    }
  } else if (lady.state === 'SUSPICIOUS') {
    // Pause gracefully, turn intently toward the player's sighting spot
    const ldx = lady.lastKnownX - lady.x;
    const ldy = lady.lastKnownY - lady.y;
    const ld = Math.hypot(ldx, ldy);
    if (ld > 8) {
      targetAngle = Math.atan2(ldy, ldx);
      moveX = ldx / ld;
      moveY = ldy / ld;
      desiredSpeed = SUSPICIOUS_SPEED;
    }
  } else if (lady.state === 'CHASE') {
    lady.pathRecalcTimer -= dt;
    // Direct pursuit if clear & close, otherwise smooth A* navigation around walls/furniture
    if (directLos && distToPlayer < 56 && hasLineOfSight(map, lady.x, lady.y, playerX, playerY)) {
      moveX = dxP / Math.max(0.01, distToPlayer);
      moveY = dyP / Math.max(0.01, distToPlayer);
      desiredSpeed = CHASE_SPEED;
      targetAngle = angleToPlayer;
    } else {
      if (lady.pathRecalcTimer <= 0 || lady.path.length === 0) {
        lady.pathRecalcTimer = 0.25;
        lady.path = findPath(
          navGrid,
          Math.floor(lady.x / T),
          Math.floor(lady.y / T),
          Math.floor(lady.lastKnownX / T),
          Math.floor(lady.lastKnownY / T)
        );
      }
      const reached = followPath(CHASE_SPEED);
      if (reached && distToPlayer > 2) {
        moveX = (lady.lastKnownX - lady.x) / Math.max(1, Math.hypot(lady.lastKnownX - lady.x, lady.lastKnownY - lady.y));
        moveY = (lady.lastKnownY - lady.y) / Math.max(1, Math.hypot(lady.lastKnownX - lady.x, lady.lastKnownY - lady.y));
        desiredSpeed = CHASE_SPEED * 0.9;
        targetAngle = Math.atan2(moveY, moveX);
      }
    }
  } else if (lady.state === 'SEARCH') {
    const distLast = Math.hypot(lady.lastKnownX - lady.x, lady.lastKnownY - lady.y);
    if (distLast > 12 && lady.path.length > 0) {
      followPath(SEARCH_SPEED);
      lady.searchBaseAngle = lady.facingAngle;
    } else {
      // Reached player's last known location — sweep gaze left & right before giving up!
      lady.searchTimer -= dt;
      targetAngle = lady.searchBaseAngle + Math.sin(lady.searchTimer * 2.6) * 1.35;
      if (lady.searchTimer <= 0) {
        lady.state = 'RETURN';
        lady.suspicion = 0;
        lady.detectCooldown = 2.2; // Fair post-escape cooldown!
        lady.path = [];
        lady.pauseTimer = 0;
        cb.onChaseEscape();
      }
    }
  }

  // Smooth facing rotation
  const turnSpeed = lady.state === 'CHASE' ? 8.5 : lady.state === 'SUSPICIOUS' ? 6.5 : 4.2;
  lady.facingAngle = lerpAngle(lady.facingAngle, targetAngle, turnSpeed * dt);
  lady.dir = angleToDir(lady.facingAngle);

  // Move with identical solid collision physics (never walks through walls/furniture!)
  const vx = moveX * desiredSpeed;
  const vy = moveY * desiredSpeed;
  const nextPos = moveWithCollision(
    map,
    lady.x,
    lady.y,
    vx * dt,
    vy * dt,
    LADY_RADIUS,
    extraSolidRects,
    cb.onTouchDoor
  );

  const actualMoved = Math.hypot(nextPos.x - lady.x, nextPos.y - lady.y);
  lady.vx = (nextPos.x - lady.x) / Math.max(0.0001, dt);
  lady.vy = (nextPos.y - lady.y) / Math.max(0.0001, dt);
  lady.x = nextPos.x;
  lady.y = nextPos.y;
  lady.isMoving = actualMoved > 0.14;

  // Anti-stuck safeguard
  if (desiredSpeed > 12) {
    lady.stuckTimer += dt;
    if (lady.stuckTimer >= 0.85) {
      const progressed = Math.hypot(lady.x - lady.lastCheckX, lady.y - lady.lastCheckY);
      lady.lastCheckX = lady.x;
      lady.lastCheckY = lady.y;
      lady.stuckTimer = 0;
      if (progressed < 4) {
        lady.path = [];
        if (lady.state === 'SEARCH') {
          lady.searchTimer = Math.min(lady.searchTimer, 1.4);
        } else if (lady.state === 'PATROL' || lady.state === 'RETURN') {
          lady.currentWaypointIdx = (lady.currentWaypointIdx + 1) % Math.max(1, map.patrolPoints.length);
        }
      }
    }
  } else {
    lady.stuckTimer = 0;
    lady.lastCheckX = lady.x;
    lady.lastCheckY = lady.y;
  }

  // Walk animation & directional stereo footsteps!
  if (lady.isMoving) {
    const animRate = lady.state === 'CHASE' ? 9.4 : lady.state === 'SEARCH' ? 7.2 : 5.6;
    lady.animTime += dt * animRate;

    lady.footstepTimer -= dt;
    if (lady.footstepTimer <= 0) {
      lady.footstepTimer = lady.state === 'CHASE' ? 0.28 : lady.state === 'SEARCH' ? 0.37 : 0.48;
      const maxHearDist = 230; // ~14.4 tiles spatial hearing radius
      if (distToPlayer < maxHearDist) {
        const gain = Math.pow(1 - distToPlayer / maxHearDist, 1.65);
        const pan = Math.max(-0.92, Math.min(0.92, (lady.x - playerX) / 145));
        cb.onFootstep(pan, gain, lady.state === 'CHASE');
      }
    }
  } else {
    lady.animTime = 0;
    lady.footstepTimer = 0.12;
  }

  // 3. Recompute clipped floor vision cone polygon for rendering
  const coneRange = lady.state === 'CHASE' ? DETECT_RANGE_CHASE : DETECT_RANGE_PATROL;
  lady.visionPoly = computeVisionPolygon(
    map,
    lady.x,
    lady.y - 3,
    lady.facingAngle,
    HALF_FOV,
    coneRange,
    22
  );

  // 4. Fair & reliable capture check (never through walls or closed doors!)
  if (
    prevState === 'CHASE' &&
    lady.state === 'CHASE' &&
    distToPlayer <= CATCH_DISTANCE &&
    hasLineOfSight(map, lady.x, lady.y - 3, playerX, playerY - 3)
  ) {
    cb.onCatchPlayer();
  }
}

function pickNextWaypoint(
  map: GameMap,
  lady: LadyAIEntity,
  playerX: number,
  playerY: number,
  playerIsSprinting: boolean,
  preferFar: boolean
): number {
  const T = TILE_SIZE;
  const pts = map.patrolPoints;
  if (pts.length <= 1) return 0;

  // If returning after search / giving up, prefer moving away so player has a fair chance to slip by
  if (preferFar) {
    const farPts: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      if (i === lady.currentWaypointIdx) continue;
      const d = Math.hypot((pts[i].tx + 0.5) * T - lady.x, (pts[i].ty + 0.5) * T - lady.y);
      if (d > 170) farPts.push(i);
    }
    if (farPts.length > 0) {
      return farPts[Math.floor(Math.random() * farPts.length)];
    }
  }

  // Active predatory patrol: roam within 1 to 3 rooms around the player!
  // In the castle (50x38 tiles), 1 tile = 16px.
  // ~1 room = ~140-200px, ~2 rooms = ~200-290px, ~3 rooms = ~290-380px.
  const nearbyCandidates: number[] = [];
  const mediumCandidates: number[] = [];

  for (let i = 0; i < pts.length; i++) {
    if (i === lady.currentWaypointIdx) continue;
    const ptX = (pts[i].tx + 0.5) * T;
    const ptY = (pts[i].ty + 0.5) * T;
    const distToGawain = Math.hypot(ptX - playerX, ptY - playerY);
    const distToLady = Math.hypot(ptX - lady.x, ptY - lady.y);

    // Don't pick the exact tile Gawain is standing on (fairness),
    // but patrol adjoining rooms & hallways within ~75px to 270px of Gawain (~1-3 rooms away)!
    if (distToGawain >= 70 && distToGawain <= 270 && distToLady >= 45) {
      nearbyCandidates.push(i);
    } else if (distToGawain <= 380 && distToLady >= 55) {
      mediumCandidates.push(i);
    }
  }

  // If Gawain is sprinting, armor clatters on stone — Lady Bertilak hones in on that wing!
  if (playerIsSprinting && nearbyCandidates.length > 0) {
    nearbyCandidates.sort((a, b) => {
      const da = Math.hypot((pts[a].tx + 0.5) * T - playerX, (pts[a].ty + 0.5) * T - playerY);
      const db = Math.hypot((pts[b].tx + 0.5) * T - playerX, (pts[b].ty + 0.5) * T - playerY);
      return da - db;
    });
    return nearbyCandidates[Math.floor(Math.random() * Math.min(2, nearbyCandidates.length))];
  }

  // 80% chance: prowl within 1-3 rooms of the player!
  // 20% chance: roam connecting corridors to prevent predictable camping
  const roll = Math.random();
  if (roll < 0.80 && nearbyCandidates.length > 0) {
    return nearbyCandidates[Math.floor(Math.random() * nearbyCandidates.length)];
  }
  if (mediumCandidates.length > 0) {
    return mediumCandidates[Math.floor(Math.random() * mediumCandidates.length)];
  }
  const pool = pts.map((_, i) => i).filter((i) => i !== lady.currentWaypointIdx);
  return pool[Math.floor(Math.random() * pool.length)];
}

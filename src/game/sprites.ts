import { Direction, TileKind } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  w = 1,
  h = 1
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

function drawShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha = 0.42
): void {
  ctx.save();
  ctx.fillStyle = `rgba(8, 9, 14, ${alpha})`;
  for (let y = -ry; y <= ry; y++) {
    const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.01))));
    if (span > 0) {
      ctx.fillRect(Math.floor(cx - span), Math.floor(cy + y), span * 2, 1);
    }
  }
  ctx.restore();
}

/** Crisp 11x12 pixel-art red heater shield with readable 5-pointed golden pentangle */
function drawPentangleShield(ctx: CanvasRenderingContext2D, ox: number, oy: number): void {
  const map = [
    '..GGGGGGG..',
    '.GRRRRRRRG.',
    'GRRRRPRRRRG',
    'GRRRPRPRRRG',
    'GPPPPPPPPPG',
    'GRPPPRPPPRG',
    'GRRRPPPRRRG',
    'GRRPRRRPRRG',
    '.GPRRRRRPG.',
    '.GRRRRRRRG.',
    '..GRRRRRG..',
    '...GGGGG...',
  ];
  // Outer subtle dark outline first
  for (let y = 0; y < map.length; y++) {
    for (let x = 0; x < map[y].length; x++) {
      if (map[y][x] !== '.') {
        for (const [dx, dy] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ]) {
          const nx = x + dx;
          const ny = y + dy;
          if (ny < 0 || ny >= map.length || nx < 0 || nx >= map[y].length || map[ny][nx] === '.') {
            px(ctx, ox + nx, oy + ny, '#1b1114');
          }
        }
      }
    }
  }
  for (let y = 0; y < map.length; y++) {
    for (let x = 0; x < map[y].length; x++) {
      const ch = map[y][x];
      if (ch === 'G') {
        px(ctx, ox + x, oy + y, y < 5 ? '#e6bf5a' : '#b88e32');
      } else if (ch === 'R') {
        px(ctx, ox + x, oy + y, y < 4 ? '#d93236' : y < 8 ? '#b82226' : '#8f181c');
      } else if (ch === 'P') {
        // Golden five-pointed pentangle star (bright specular gold)
        px(ctx, ox + x, oy + y, (x + y) % 3 === 0 ? '#fff0a6' : '#f7cf54');
      }
    }
  }
}

/** Generate Sir Gawain sprite (24x26 px canvas, feet anchor at x=12, y=23) */
function buildGawainFrame(
  dir: Direction,
  frame: number,
  hasSash: boolean
): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(24, 26);
  const walkBob = frame === 1 || frame === 3 ? -1 : 0;
  const legL = frame === 1 ? -1 : frame === 3 ? 1 : 0;
  const legR = -legL;

  drawShadow(ctx, 12, 23, 6, 2, 0.48);

  const by = 1 + walkBob;

  // Sword scabbard peeking on hip/back
  if (dir === 'down' || dir === 'right') {
    px(ctx, 5, by + 13, '#17171f', 2, 7);
    px(ctx, 5, by + 13, '#5c4632', 1, 6);
    px(ctx, 4, by + 12, '#e3be59', 3, 1); // crossguard
    px(ctx, 5, by + 10, '#7c3228', 1, 2); // grip
    px(ctx, 5, by + 9, '#f2cf68', 1, 1); // pommel
  } else if (dir === 'up') {
    px(ctx, 16, by + 13, '#17171f', 2, 7);
    px(ctx, 17, by + 13, '#5c4632', 1, 6);
    px(ctx, 16, by + 12, '#e3be59', 3, 1);
    px(ctx, 17, by + 10, '#f2cf68', 1, 2);
  }

  // Flowing dark crimson cape behind when facing down/side
  if (dir === 'down') {
    px(ctx, 7, by + 9, '#4f1216', 10, 10);
    px(ctx, 8, by + 10, '#6e191f', 8, 9);
  }

  // Steel-armored legs / boots
  px(ctx, 8, by + 18 + legL, '#151720', 4, 5);
  px(ctx, 9, by + 18 + legL, '#7c8596', 2, 2);
  px(ctx, 9, by + 20 + legL, '#474e5c', 2, 2);
  px(ctx, 12, by + 18 + legR, '#151720', 4, 5);
  px(ctx, 13, by + 18 + legR, '#7c8596', 2, 2);
  px(ctx, 13, by + 20 + legR, '#474e5c', 2, 2);

  // Surcoat & torso armor
  px(ctx, 7, by + 9, '#161720', 10, 10);
  if (dir === 'up') {
    // Crimson heraldic cloak on back
    px(ctx, 8, by + 10, '#8f1b20', 8, 8);
    px(ctx, 9, by + 10, '#ad2329', 6, 7);
    px(ctx, 8, by + 17, '#c79b3c', 8, 1);
  } else {
    // Red knightly surcoat over silver chainmail
    px(ctx, 8, by + 10, '#9e1f24', 8, 8);
    px(ctx, 9, by + 10, '#bd292e', 6, 6);
    // Steel breastplate glint & chainmail skirt
    px(ctx, 9, by + 10, '#adb6c7', 6, 2);
    px(ctx, 10, by + 10, '#d5ddeb', 4, 1);
    px(ctx, 8, by + 16, '#6e7687', 8, 2);
    px(ctx, 9, by + 16, '#8f98aa', 2, 1);
    px(ctx, 13, by + 16, '#8f98aa', 2, 1);
    // Gold belt / leather girdle
    px(ctx, 8, by + 14, '#47301e', 8, 2);
    px(ctx, 11, by + 14, '#ecc458', 2, 2);
  }

  // Worn Green Sash once collected! (Gleaming emerald ribbon & gold tassels)
  if (hasSash) {
    px(ctx, 8, by + 14, '#1b8a4b', 8, 2);
    px(ctx, 9, by + 14, '#36c975', 5, 1);
    px(ctx, 10, by + 15, '#f2cf68', 2, 1);
    // Hanging emerald sash tail with gold fringe
    px(ctx, 8, by + 16, '#1f9e55', 2, 3);
    px(ctx, 8, by + 19, '#f2cf68', 2, 1);
  }

  // Steel pauldrons (shoulders)
  px(ctx, 6, by + 9, '#161720', 3, 4);
  px(ctx, 7, by + 10, '#9aa4b8', 2, 2);
  px(ctx, 7, by + 10, '#d8e0ef', 1, 1);
  px(ctx, 15, by + 9, '#161720', 3, 4);
  px(ctx, 15, by + 10, '#9aa4b8', 2, 2);
  px(ctx, 16, by + 10, '#d8e0ef', 1, 1);

  // Arms
  if (dir === 'left') {
    px(ctx, 14, by + 12 + legL, '#161720', 3, 5);
    px(ctx, 15, by + 12 + legL, '#858fa3', 1, 4);
  } else if (dir === 'right') {
    px(ctx, 7, by + 12 + legR, '#161720', 3, 5);
    px(ctx, 8, by + 12 + legR, '#858fa3', 1, 4);
  } else {
    px(ctx, 6, by + 12 + legR, '#161720', 2, 5);
    px(ctx, 7, by + 12 + legR, '#858fa3', 1, 4);
    px(ctx, 16, by + 12 + legL, '#161720', 2, 5);
    px(ctx, 16, by + 12 + legL, '#858fa3', 1, 4);
  }

  // Head & steel knightly open bascinet helm + mail coif + subtle gold circlet
  px(ctx, 7, by + 1, '#161720', 10, 9);
  px(ctx, 8, by + 2, '#7c8599', 8, 7); // steel helm base
  px(ctx, 9, by + 2, '#aeb7ca', 6, 3); // top dome
  px(ctx, 10, by + 2, '#dfe6f5', 3, 1); // steel glint
  px(ctx, 8, by + 4, '#d9b148', 8, 1); // gold chivalric band on helm
  // Small red/gold crest feather on crown
  px(ctx, 11, by + 0, '#161720', 2, 2);
  px(ctx, 11, by + 0, '#c7262b', 2, 1);

  if (dir === 'down') {
    // Open face inside mail coif
    px(ctx, 9, by + 5, '#e8c1a0', 6, 4);
    px(ctx, 9, by + 5, '#593922', 6, 1); // hair fringe
    px(ctx, 10, by + 6, '#1f232e', 1, 2); // eyes
    px(ctx, 13, by + 6, '#1f232e', 1, 2);
    px(ctx, 10, by + 8, '#c99375', 4, 1); // jaw/chin
    px(ctx, 8, by + 7, '#646d80', 1, 2); // mail coif sides
    px(ctx, 15, by + 7, '#646d80', 1, 2);
  } else if (dir === 'up') {
    px(ctx, 8, by + 5, '#687185', 8, 4);
    px(ctx, 9, by + 5, '#8c96ab', 6, 2);
    px(ctx, 9, by + 8, '#545c6e', 6, 1);
  } else if (dir === 'left') {
    px(ctx, 8, by + 5, '#e8c1a0', 4, 4);
    px(ctx, 8, by + 5, '#593922', 4, 1);
    px(ctx, 9, by + 6, '#1f232e', 1, 2);
    px(ctx, 12, by + 5, '#7c8599', 4, 4);
  } else if (dir === 'right') {
    px(ctx, 12, by + 5, '#e8c1a0', 4, 4);
    px(ctx, 12, by + 5, '#593922', 4, 1);
    px(ctx, 14, by + 6, '#1f232e', 1, 2);
    px(ctx, 8, by + 5, '#7c8599', 4, 4);
  }

  // Prominent RED PENTANGLE SHIELD — always clearly visible & readable!
  if (dir === 'down') {
    drawPentangleShield(ctx, 12, by + 10);
  } else if (dir === 'up') {
    // Carried prominently across his back so pentangle shines while walking north!
    drawPentangleShield(ctx, 6, by + 9);
  } else if (dir === 'left') {
    drawPentangleShield(ctx, 3, by + 10);
  } else if (dir === 'right') {
    drawPentangleShield(ctx, 11, by + 10);
  }

  return c;
}

/** Generate Lady Bertilak sprite (22x28 px — tall, poised, rosy cheeks, laughing eyes, noble gown) */
function buildLadyFrame(dir: Direction, frame: number, alert: boolean): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(22, 28);
  const glideBob = frame === 1 || frame === 3 ? -1 : 0;
  const sway = frame === 1 ? -1 : frame === 3 ? 1 : 0;

  drawShadow(ctx, 11, 25, 6, 2, 0.45);
  const by = 1 + glideBob;

  // Flowing long velvet gown (deep noble crimson-plum with gold brocade hem & ivory underskirt)
  px(ctx, 5 + (sway > 0 ? 1 : 0), by + 14, '#18111a', 12, 11);
  px(ctx, 6 + (sway > 0 ? 1 : 0), by + 15, '#5e1a32', 10, 9);
  px(ctx, 7, by + 15, '#7d2442', 8, 8);
  // Central ivory-gold brocade front panel
  if (dir !== 'up') {
    px(ctx, 9, by + 15, '#e6d8c3', 4, 8);
    px(ctx, 10, by + 16, '#d6ae52', 2, 6);
  } else {
    px(ctx, 9, by + 15, '#6b1d38', 4, 8);
    px(ctx, 10, by + 15, '#8c2b4c', 2, 7);
  }
  // Ornate golden embroidery along bottom skirt hem
  px(ctx, 6, by + 23, '#d9b152', 10, 1);
  px(ctx, 8, by + 23, '#f7dc88', 6, 1);
  // Subtle peek of slippers when gliding
  if (frame === 1) px(ctx, 8, by + 24, '#29151d', 2, 1);
  if (frame === 3) px(ctx, 12, by + 24, '#29151d', 2, 1);

  // Fitted slender bodice & golden girdle
  px(ctx, 7, by + 9, '#18111a', 8, 7);
  px(ctx, 8, by + 10, '#78223f', 6, 5);
  px(ctx, 9, by + 10, '#962e50', 4, 4);
  if (dir === 'down') {
    // Graceful pale neckline & pearl necklace
    px(ctx, 9, by + 10, '#f5e2d7', 4, 2);
    px(ctx, 10, by + 11, '#fffaf2', 2, 1);
  }
  px(ctx, 8, by + 14, '#e0ba5a', 6, 1); // gold waist belt

  // Flowing graceful hanging sleeves
  px(ctx, 5, by + 10, '#18111a', 3, 8);
  px(ctx, 6, by + 11, '#78223f', 1, 6);
  px(ctx, 6, by + 16, '#f2e4d8', 1, 1); // pale hand
  px(ctx, 14, by + 10, '#18111a', 3, 8);
  px(ctx, 15, by + 11, '#78223f', 1, 6);
  px(ctx, 15, by + 16, '#f2e4d8', 1, 1);

  // Flowing sheer white silk veil behind headdress
  px(ctx, 5, by + 3, '#c8c3cf', 12, 8);
  px(ctx, 6, by + 2, '#ece7f0', 10, 7);

  // Head & medieval jeweled gold/pearl crespine headdress
  px(ctx, 6, by + 1, '#1a121b', 10, 9);
  // Gold coronet with tiny emerald & pearls (literary medieval beauty!)
  px(ctx, 7, by + 1, '#d9b14e', 8, 2);
  px(ctx, 8, by + 1, '#fff3c2', 1, 1);
  px(ctx, 10, by + 0, '#2aa862', 2, 2); // emerald gem at brow
  px(ctx, 13, by + 1, '#fff3c2', 1, 1);

  // Warm golden-auburn hair framing face
  px(ctx, 7, by + 3, '#6e3723', 8, 6);
  px(ctx, 8, by + 3, '#8f4c30', 6, 2);

  if (dir === 'down') {
    // Radiant white-and-rose complexion
    px(ctx, 8, by + 4, '#f7e6dc', 6, 5);
    px(ctx, 9, by + 4, '#fff2ea', 4, 1);
    // Expressive laughing emerald eyes
    px(ctx, 9, by + 5, alert ? '#39db82' : '#256e58', 1, 1);
    px(ctx, 12, by + 5, alert ? '#39db82' : '#256e58', 1, 1);
    px(ctx, 9, by + 4, '#592c1d', 1, 1); // delicate brows
    px(ctx, 12, by + 4, '#592c1d', 1, 1);
    // Distinct rosy red cheeks!
    px(ctx, 8, by + 6, '#e87988', 1, 1);
    px(ctx, 13, by + 6, '#e87988', 1, 1);
    // Laughing crimson lips
    px(ctx, 10, by + 7, '#c7344a', 2, 1);
  } else if (dir === 'left') {
    px(ctx, 7, by + 4, '#f7e6dc', 4, 5);
    px(ctx, 8, by + 5, alert ? '#39db82' : '#256e58', 1, 1);
    px(ctx, 9, by + 6, '#e87988', 1, 1); // rosy cheek
    px(ctx, 7, by + 7, '#c7344a', 2, 1); // smiling lip
    px(ctx, 11, by + 3, '#ece7f0', 4, 6); // veil back
  } else if (dir === 'right') {
    px(ctx, 11, by + 4, '#f7e6dc', 4, 5);
    px(ctx, 13, by + 5, alert ? '#39db82' : '#256e58', 1, 1);
    px(ctx, 12, by + 6, '#e87988', 1, 1); // rosy cheek
    px(ctx, 13, by + 7, '#c7344a', 2, 1); // smiling lip
    px(ctx, 7, by + 3, '#ece7f0', 4, 6); // veil back
  } else {
    // Back view: crisp ivory silk veil cascading over golden-auburn braid
    px(ctx, 7, by + 3, '#e8e3ec', 8, 7);
    px(ctx, 8, by + 3, '#f7f4fa', 6, 5);
    px(ctx, 10, by + 7, '#6e3723', 2, 4); // braid
  }

  return c;
}

/** Generate the Mysterious Old Woman sprite (20x26 px — completely still, white robes, white blindfold) */
function buildOldWomanSprite(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(20, 26);
  drawShadow(ctx, 10, 23, 5, 2, 0.42);

  // Flowing pale white / silver robe
  px(ctx, 4, 10, '#1f222b', 12, 14);
  px(ctx, 5, 11, '#d6dae2', 10, 12);
  px(ctx, 6, 11, '#ebedf2', 8, 11);
  // Vertical serene fabric folds
  px(ctx, 7, 13, '#b8bec9', 1, 10);
  px(ctx, 12, 13, '#b8bec9', 1, 10);
  px(ctx, 9, 15, '#c7ccd6', 2, 8);
  // White shawl draped across shoulders
  px(ctx, 5, 10, '#f5f6f9', 10, 4);
  px(ctx, 6, 13, '#d0d5df', 8, 1);
  // Pale weathered hands clasped quietly in front
  px(ctx, 8, 15, '#c9c2b8', 4, 2);
  px(ctx, 9, 15, '#ded8ce', 2, 1);

  // Slightly bowed hooded head & pure white wimple
  px(ctx, 5, 2, '#1f222b', 10, 9);
  px(ctx, 6, 3, '#eceef3', 8, 8);
  px(ctx, 7, 3, '#ffffff', 6, 2);
  // Aged pale face shadow under hood
  px(ctx, 7, 5, '#cfc8be', 6, 5);
  px(ctx, 7, 5, '#d8dde6', 1, 5); // wimple edges
  px(ctx, 12, 5, '#d8dde6', 1, 5);
  // Unmistakable pure WHITE BLINDFOLD wrapped across her eyes!
  px(ctx, 6, 6, '#ffffff', 8, 2);
  px(ctx, 7, 7, '#dce1ea', 6, 1); // subtle bottom fold
  px(ctx, 5, 7, '#eef1f6', 1, 2); // tiny tied ribbon end
  // Faint still mouth
  px(ctx, 9, 9, '#9e958b', 2, 1);

  return c;
}

/** Generate Lord Bertilak sprite (26x28 px — big, stalwart, beaver-brown beard, fiery face, noble hunting coat) */
function buildLordBertilakFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(26, 28);
  const breath = frame === 1 ? 1 : 0;

  drawShadow(ctx, 13, 25, 8, 3, 0.48);

  // Sturdy leather riding boots & broad stance
  px(ctx, 7, 20, '#16141a', 5, 6);
  px(ctx, 8, 20, '#4f3320', 3, 5);
  px(ctx, 9, 21, '#6b472e', 1, 3);
  px(ctx, 14, 20, '#16141a', 5, 6);
  px(ctx, 15, 20, '#4f3320', 3, 5);
  px(ctx, 16, 21, '#6b472e', 1, 3);

  // Flowing rich russet-crimson cloak behind broad shoulders
  px(ctx, 4, 10 + breath, '#181216', 18, 12);
  px(ctx, 5, 11 + breath, '#752321', 16, 10);
  px(ctx, 6, 11 + breath, '#8f2d2a', 14, 8);

  // Broad forest-green & gold hunting tunic
  px(ctx, 6, 9 + breath, '#14171c', 14, 12);
  px(ctx, 7, 10 + breath, '#1f5434', 12, 10);
  px(ctx, 8, 10 + breath, '#2b6e45', 10, 8);
  px(ctx, 7, 19 + breath, '#d4aa4c', 12, 1); // gold hem trim

  // Thick brown wolf/beaver fur mantle over shoulders
  px(ctx, 5, 8 + breath, '#181414', 16, 5);
  px(ctx, 6, 9 + breath, '#593d2b', 14, 3);
  px(ctx, 7, 9 + breath, '#75533c', 12, 2);
  px(ctx, 8, 10 + breath, '#8f694e', 3, 1);
  px(ctx, 15, 10 + breath, '#8f694e', 3, 1);
  // Golden brooch clasp
  px(ctx, 12, 11 + breath, '#f2cc5c', 2, 2);

  // Heavy belt & curved brass hunting horn baldric
  px(ctx, 7, 16 + breath, '#3b2416', 12, 2);
  px(ctx, 12, 16 + breath, '#ebc352', 2, 2);
  // Horn hanging at left hip
  px(ctx, 17, 15 + breath, '#d4ab48', 2, 3);
  px(ctx, 18, 17 + breath, '#f5da7d', 2, 2);

  // Stalwart arms & leather gauntlets
  px(ctx, 4, 12 + breath, '#16141a', 3, 7);
  px(ctx, 5, 12 + breath, '#2b6e45', 1, 4);
  px(ctx, 5, 16 + breath, '#5c3c24', 1, 2);
  px(ctx, 19, 12 + breath, '#16141a', 3, 7);
  px(ctx, 20, 12 + breath, '#2b6e45', 1, 4);
  px(ctx, 20, 16 + breath, '#5c3c24', 1, 2);

  // Strong middle-aged head, feathered green hunting cap, fiery ruddy face & BEAVER-BROWN BEARD
  px(ctx, 7, 1 + breath, '#181316', 12, 9);
  // Noble hunting cap & gold trim
  px(ctx, 8, 1 + breath, '#1e4d30', 10, 3);
  px(ctx, 9, 1 + breath, '#2d6e46', 8, 2);
  px(ctx, 8, 3 + breath, '#d9b14e', 10, 1);
  px(ctx, 17, 0 + breath, '#e8ddc8', 2, 3); // jaunty white feather plume
  // Fierce fiery-looking ruddy face
  px(ctx, 9, 4 + breath, '#e09675', 8, 4);
  px(ctx, 9, 6 + breath, '#d16d56', 2, 1); // fiery ruddy cheeks
  px(ctx, 15, 6 + breath, '#d16d56', 2, 1);
  // Bold bushy brows & bright commanding eyes
  px(ctx, 9, 4 + breath, '#5e3920', 3, 1);
  px(ctx, 14, 4 + breath, '#5e3920', 3, 1);
  px(ctx, 10, 5 + breath, '#1e1b22', 1, 1);
  px(ctx, 15, 5 + breath, '#1e1b22', 1, 1);
  // Thick, full beaver-colored (warm brown) beard!
  px(ctx, 8, 6 + breath, '#59361f', 10, 5);
  px(ctx, 9, 7 + breath, '#784c2e', 8, 4);
  px(ctx, 10, 8 + breath, '#8f5d3b', 6, 2);
  px(ctx, 10, 11 + breath, '#59361f', 6, 1);
  px(ctx, 11, 7 + breath, '#d48668', 4, 1); // hearty mouth peek beneath mustache
  px(ctx, 10, 6 + breath, '#6b4126', 6, 1); // mustache

  return c;
}

/** Generate hunting attendant sprite */
function buildAttendantFrame(frame: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(20, 24);
  const b = frame === 1 ? 1 : 0;
  drawShadow(ctx, 10, 22, 5, 2, 0.4);
  px(ctx, 7, 17, '#16161c', 3, 5);
  px(ctx, 8, 17, '#4d3a29', 1, 4);
  px(ctx, 10, 17, '#16161c', 3, 5);
  px(ctx, 11, 17, '#4d3a29', 1, 4);
  px(ctx, 6, 9 + b, '#16161c', 8, 9);
  px(ctx, 7, 10 + b, '#345939', 6, 7);
  px(ctx, 7, 14 + b, '#47301e', 6, 1);
  px(ctx, 7, 3 + b, '#16161c', 6, 7);
  px(ctx, 8, 3 + b, '#345939', 4, 3); // hood
  px(ctx, 8, 6 + b, '#e3ba98', 4, 3);
  px(ctx, 9, 7 + b, '#1e1d24', 1, 1);
  px(ctx, 11, 7 + b, '#1e1d24', 1, 1);
  // Spear / stave held quietly
  px(ctx, 15, 2, '#4a3523', 1, 20);
  px(ctx, 15, 1, '#b8c2d4', 1, 3);
  return c;
}

/** Build all 16x16 terrain & wall tiles */
function buildTiles(): Record<TileKind, HTMLCanvasElement> {
  const out = {} as Record<TileKind, HTMLCanvasElement>;

  const tile = (fn: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement => {
    const [c, ctx] = makeCanvas(16, 16);
    fn(ctx);
    return c;
  };

  out.void = tile((ctx) => {
    px(ctx, 0, 0, '#0d0e14', 16, 16);
  });

  // Top-cap of cut castle wall
  out.wall = tile((ctx) => {
    px(ctx, 0, 0, '#1e212b', 16, 16);
    px(ctx, 1, 1, '#2a2e3c', 6, 6);
    px(ctx, 8, 1, '#252936', 7, 6);
    px(ctx, 1, 8, '#262a37', 9, 7);
    px(ctx, 11, 8, '#2c303e', 4, 7);
    px(ctx, 1, 1, '#34394a', 5, 1);
    px(ctx, 11, 8, '#34394a', 4, 1);
  });

  // Flagstone floor variants (authentic muted slate-greys!)
  out.stone = tile((ctx) => {
    px(ctx, 0, 0, '#272b35', 16, 16); // mortar
    px(ctx, 1, 1, '#363b47', 6, 6);
    px(ctx, 8, 1, '#323743', 7, 6);
    px(ctx, 1, 8, '#333844', 9, 7);
    px(ctx, 11, 8, '#383e4b', 4, 7);
    // Subtle bevel highlight
    px(ctx, 1, 1, '#414756', 6, 1);
    px(ctx, 8, 1, '#3d4352', 7, 1);
    px(ctx, 1, 8, '#3e4453', 9, 1);
    px(ctx, 11, 8, '#434a59', 4, 1);
    // Tiny worn speckles
    px(ctx, 4, 4, '#2d313d');
    px(ctx, 12, 5, '#3f4554');
    px(ctx, 6, 12, '#2d313d');
  });

  out.stone_alt = tile((ctx) => {
    px(ctx, 0, 0, '#262a34', 16, 16);
    px(ctx, 1, 1, '#313642', 8, 7);
    px(ctx, 10, 1, '#373d4a', 5, 7);
    px(ctx, 1, 9, '#353a46', 5, 6);
    px(ctx, 7, 9, '#313642', 8, 6);
    px(ctx, 1, 1, '#3c4250', 8, 1);
    px(ctx, 10, 1, '#424957', 5, 1);
    px(ctx, 7, 9, '#3c4250', 8, 1);
    px(ctx, 3, 5, '#2b3330'); // tiny moss trace
    px(ctx, 13, 13, '#3c4250');
  });

  out.stone_crack = tile((ctx) => {
    ctx.drawImage(out.stone, 0, 0);
    px(ctx, 5, 2, '#20232c', 1, 2);
    px(ctx, 6, 4, '#20232c', 1, 2);
    px(ctx, 7, 5, '#20232c', 2, 1);
    px(ctx, 3, 11, '#20232c', 2, 1);
    px(ctx, 5, 12, '#20232c', 1, 2);
  });

  out.stone_grate = tile((ctx) => {
    ctx.drawImage(out.stone, 0, 0);
    px(ctx, 2, 2, '#171921', 12, 12);
    px(ctx, 3, 3, '#0b0c12', 10, 10);
    for (let x = 4; x <= 12; x += 2) {
      px(ctx, x, 3, '#4c5261', 1, 10);
    }
    px(ctx, 3, 7, '#4c5261', 10, 1);
    px(ctx, 2, 2, '#5c6375', 12, 1);
  });

  out.wood = tile((ctx) => {
    px(ctx, 0, 0, '#36271b', 16, 16);
    for (let y = 0; y < 16; y += 4) {
      px(ctx, 0, y, y % 8 === 0 ? '#4f3a29' : '#473424', 16, 3);
      px(ctx, 0, y, y % 8 === 0 ? '#5c4431' : '#533d2b', 16, 1);
    }
    px(ctx, 5, 0, '#302217', 1, 3);
    px(ctx, 12, 4, '#302217', 1, 3);
    px(ctx, 3, 8, '#302217', 1, 3);
    px(ctx, 10, 12, '#302217', 1, 3);
    // Tiny wood nails
    px(ctx, 4, 1, '#261b12');
    px(ctx, 11, 5, '#261b12');
  });

  out.wood_alt = tile((ctx) => {
    ctx.drawImage(out.wood, 0, 0);
    px(ctx, 8, 2, '#402e20', 3, 1);
    px(ctx, 2, 10, '#5f4733', 4, 1);
  });

  // Portrait Gallery checkered marble/slate
  out.marble_a = tile((ctx) => {
    px(ctx, 0, 0, '#2a2e38', 16, 16);
    px(ctx, 1, 1, '#4c5260', 14, 14);
    px(ctx, 1, 1, '#5a6170', 14, 1);
    px(ctx, 4, 5, '#434957', 4, 1);
    px(ctx, 9, 10, '#585f6e', 3, 1);
  });

  out.marble_b = tile((ctx) => {
    px(ctx, 0, 0, '#1e212a', 16, 16);
    px(ctx, 1, 1, '#2d323e', 14, 14);
    px(ctx, 1, 1, '#363c4a', 14, 1);
    px(ctx, 6, 8, '#3a424d', 3, 1);
  });

  // Chest chamber elevated stone dais
  out.dais = tile((ctx) => {
    px(ctx, 0, 0, '#2e3340', 16, 16);
    px(ctx, 1, 1, '#454c5c', 14, 14);
    px(ctx, 1, 1, '#586073', 14, 1);
    px(ctx, 2, 2, '#3d4554', 12, 12);
    px(ctx, 1, 14, '#2a2f3b', 14, 1);
  });

  // Heraldic crimson & gold runner carpets
  out.runner_red = tile((ctx) => {
    ctx.drawImage(out.stone, 0, 0);
    px(ctx, 1, 0, '#59161b', 14, 16);
    px(ctx, 2, 0, '#c79b3e', 1, 16);
    px(ctx, 13, 0, '#c79b3e', 1, 16);
    px(ctx, 3, 0, '#7c1f26', 10, 16);
    px(ctx, 6, 4, '#942830', 4, 8);
    px(ctx, 7, 6, '#c79b3e', 2, 4);
  });

  out.runner_red_h = tile((ctx) => {
    ctx.drawImage(out.stone, 0, 0);
    px(ctx, 0, 1, '#59161b', 16, 14);
    px(ctx, 0, 2, '#c79b3e', 16, 1);
    px(ctx, 0, 13, '#c79b3e', 16, 1);
    px(ctx, 0, 3, '#7c1f26', 16, 10);
    px(ctx, 4, 6, '#942830', 8, 4);
    px(ctx, 6, 7, '#c79b3e', 4, 2);
  });

  // Outdoor frost-kissed meadow grass
  out.grass = tile((ctx) => {
    px(ctx, 0, 0, '#364a32', 16, 16);
    px(ctx, 2, 3, '#41593c', 2, 1);
    px(ctx, 10, 6, '#2d3f2a', 2, 1);
    px(ctx, 5, 11, '#445e3e', 2, 1);
    px(ctx, 12, 13, '#2d3f2a', 1, 2);
    px(ctx, 7, 2, '#4b6645', 1, 1);
  });

  out.grass_alt = tile((ctx) => {
    px(ctx, 0, 0, '#32452e', 16, 16);
    px(ctx, 3, 2, '#3d5438', 1, 2);
    px(ctx, 4, 3, '#496343', 1, 1);
    px(ctx, 11, 9, '#3e5739', 1, 2);
    px(ctx, 12, 10, '#4f6b49', 1, 1);
    // Subtle winter frost tuft
    px(ctx, 6, 13, '#738577', 2, 1);
  });

  out.grass_flower = tile((ctx) => {
    ctx.drawImage(out.grass, 0, 0);
    px(ctx, 4, 5, '#4b6645', 2, 2);
    px(ctx, 4, 4, '#d9cfad', 1, 1);
    px(ctx, 11, 11, '#c99b49', 1, 1);
    px(ctx, 12, 10, '#7b9178', 1, 1);
  });

  out.dirt = tile((ctx) => {
    px(ctx, 0, 0, '#5e4c3a', 16, 16);
    px(ctx, 2, 2, '#6c5844', 3, 2);
    px(ctx, 10, 5, '#524232', 3, 2);
    px(ctx, 4, 11, '#6b5743', 4, 2);
    px(ctx, 12, 12, '#78624c', 2, 1);
    px(ctx, 7, 7, '#4d3e2e', 1, 1);
  });

  out.cobble = tile((ctx) => {
    px(ctx, 0, 0, '#3a3d45', 16, 16);
    px(ctx, 1, 1, '#585d68', 5, 4);
    px(ctx, 7, 1, '#4f545f', 4, 4);
    px(ctx, 12, 1, '#5b606c', 3, 4);
    px(ctx, 1, 6, '#525762', 4, 4);
    px(ctx, 6, 6, '#5e6470', 6, 4);
    px(ctx, 13, 6, '#4d525c', 2, 4);
    px(ctx, 1, 11, '#5a5f6b', 6, 4);
    px(ctx, 8, 11, '#505560', 7, 4);
    px(ctx, 1, 1, '#6c7280', 4, 1);
    px(ctx, 6, 6, '#6f7684', 5, 1);
    px(ctx, 1, 11, '#6c7280', 5, 1);
  });

  out.castle_facade = tile((ctx) => {
    px(ctx, 0, 0, '#1e212b', 16, 16);
    for (let row = 0; row < 4; row++) {
      const y = row * 4;
      const off = (row % 2) * 4;
      for (let x = -4; x < 16; x += 8) {
        const bx = Math.max(0, x + off);
        const bw = Math.min(16 - bx, 7);
        if (bw > 0) {
          px(ctx, bx, y, row === 0 ? '#4d5363' : '#404554', bw, 3);
          px(ctx, bx, y, '#596073', bw, 1);
        }
      }
    }
    px(ctx, 3, 9, '#313c36', 2, 2); // subtle ivy/moss fleck
  });

  out.castle_roof = tile((ctx) => {
    px(ctx, 0, 0, '#161922', 16, 16);
    // Crenellations along top edge
    px(ctx, 0, 2, '#343947', 6, 14);
    px(ctx, 0, 2, '#4e5568', 6, 2);
    px(ctx, 10, 2, '#343947', 6, 14);
    px(ctx, 10, 2, '#4e5568', 6, 2);
    px(ctx, 6, 8, '#262b36', 4, 8);
    px(ctx, 6, 8, '#3f4657', 4, 1);
  });

  out.water = tile((ctx) => {
    px(ctx, 0, 0, '#223647', 16, 16);
    px(ctx, 2, 5, '#304c63', 5, 1);
    px(ctx, 9, 11, '#3b5c78', 4, 1);
  });

  return out;
}

/** Build south-facing brick wall facade tile (drawn where a wall sits north of a floor tile) */
function buildWallFacade(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(16, 16);
  px(ctx, 0, 0, '#181b23', 16, 16); // deep mortar
  // Top stone trim ledge
  px(ctx, 0, 0, '#596073', 16, 2);
  px(ctx, 0, 2, '#2d313d', 16, 1);
  // Three rows of medieval ashlar bricks
  const rows = [
    { y: 3, h: 4, off: 0, col: '#484e5e', hi: '#5a6173' },
    { y: 8, h: 3, off: 4, col: '#3e4452', hi: '#4e5566' },
    { y: 12, h: 3, off: 1, col: '#353a47', hi: '#434959' },
  ];
  for (const r of rows) {
    for (let x = -8; x < 16; x += 8) {
      const bx = Math.max(0, x + r.off);
      const ex = Math.min(16, x + r.off + 7);
      const bw = ex - bx;
      if (bw > 0) {
        px(ctx, bx, r.y, r.col, bw, r.h);
        px(ctx, bx, r.y, r.hi, bw, 1);
      }
    }
  }
  // Base ambient occlusion skirt where wall meets floor
  px(ctx, 0, 15, '#181a22', 16, 1);
  return c;
}

export interface SpriteAtlas {
  tiles: Record<TileKind, HTMLCanvasElement>;
  wallFacade: HTMLCanvasElement;
  gawain: Record<Direction, HTMLCanvasElement[]>;
  gawainSash: Record<Direction, HTMLCanvasElement[]>;
  lady: Record<Direction, HTMLCanvasElement[]>;
  ladyAlert: Record<Direction, HTMLCanvasElement[]>;
  oldWoman: HTMLCanvasElement;
  lordBertilak: HTMLCanvasElement[];
  attendant: HTMLCanvasElement[];
}

let cachedAtlas: SpriteAtlas | null = null;

export function getSpriteAtlas(): SpriteAtlas {
  if (cachedAtlas) return cachedAtlas;

  const dirs: Direction[] = ['down', 'up', 'left', 'right'];
  const gawain = {} as Record<Direction, HTMLCanvasElement[]>;
  const gawainSash = {} as Record<Direction, HTMLCanvasElement[]>;
  const lady = {} as Record<Direction, HTMLCanvasElement[]>;
  const ladyAlert = {} as Record<Direction, HTMLCanvasElement[]>;

  for (const d of dirs) {
    gawain[d] = [0, 1, 2, 3].map((f) => buildGawainFrame(d, f, false));
    gawainSash[d] = [0, 1, 2, 3].map((f) => buildGawainFrame(d, f, true));
    lady[d] = [0, 1, 2, 3].map((f) => buildLadyFrame(d, f, false));
    ladyAlert[d] = [0, 1, 2, 3].map((f) => buildLadyFrame(d, f, true));
  }

  cachedAtlas = {
    tiles: buildTiles(),
    wallFacade: buildWallFacade(),
    gawain,
    gawainSash,
    lady,
    ladyAlert,
    oldWoman: buildOldWomanSprite(),
    lordBertilak: [buildLordBertilakFrame(0), buildLordBertilakFrame(1)],
    attendant: [buildAttendantFrame(0), buildAttendantFrame(1)],
  };
  return cachedAtlas;
}

// ==================== PROCEDURAL PROP RENDERER ====================

export interface PropRenderState {
  time: number;
  keyBook: boolean;
  keyCarpet: boolean;
  keyPortrait: boolean;
  chestUnlocked: boolean;
  hasSash: boolean;
}

export function drawProp(
  ctx: CanvasRenderingContext2D,
  kind: string,
  x: number,
  y: number,
  state: PropRenderState,
  variant = 0
): void {
  const t = state.time;
  const flick = Math.sin(t * 11 + x * 0.3 + y * 0.2) > 0 ? 1 : 0;
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.4);

  switch (kind) {
    case 'pillar': {
      drawShadow(ctx, x + 8, y + 15, 7, 3, 0.45);
      // Stone pillar column extending upward (3/4 depth)
      px(ctx, x + 2, y - 14, '#181a22', 12, 30);
      px(ctx, x + 3, y - 13, '#4c5263', 10, 27);
      px(ctx, x + 4, y - 12, '#626a7f', 3, 25); // vertical left bevel
      px(ctx, x + 10, y - 12, '#383d4b', 3, 25); // vertical shade
      // Capital & plinth
      px(ctx, x + 1, y - 15, '#181a22', 14, 5);
      px(ctx, x + 2, y - 14, '#6b7388', 12, 3);
      px(ctx, x + 2, y - 14, '#838ca3', 12, 1);
      px(ctx, x + 1, y + 12, '#181a22', 14, 4);
      px(ctx, x + 2, y + 12, '#5a6173', 12, 3);
      px(ctx, x + 2, y + 12, '#747c91', 12, 1);
      break;
    }

    case 'bookshelf':
    case 'bookshelf_wide': {
      const w = kind === 'bookshelf_wide' ? 48 : 32;
      drawShadow(ctx, x + w / 2, y + 16, w / 2, 2, 0.42);
      px(ctx, x, y - 10, '#1a120d', w, 26);
      px(ctx, x + 1, y - 9, '#573b26', w - 2, 24);
      px(ctx, x + 1, y - 9, '#735035', w - 2, 2); // top cornice
      const bookColors = ['#7c282b', '#2e4569', '#6e522d', '#4f3557', '#63432c', '#3c4a3e'];
      for (let shelf = 0; shelf < 3; shelf++) {
        const sy = y - 5 + shelf * 6;
        px(ctx, x + 2, sy, '#24170f', w - 4, 5);
        for (let bx = x + 3; bx < x + w - 4; bx += 3) {
          const seed = (bx * 7 + shelf * 13 + variant * 5) % bookColors.length;
          const bh = 3 + ((bx + shelf) % 2);
          px(ctx, bx, sy + (5 - bh), bookColors[seed], 2, bh);
          if ((bx + shelf) % 5 === 0) {
            px(ctx, bx, sy + (5 - bh) + 1, '#c9a44a', 2, 1); // gold spine band
          }
        }
        px(ctx, x + 2, sy + 4, '#6b4a30', w - 4, 1);
      }
      px(ctx, x + 1, y + 13, '#3b2618', w - 2, 2);
      break;
    }

    case 'lectern_book': {
      // Ornate carved oak lectern holding the CONSPICUOUS GREEN BOOK!
      drawShadow(ctx, x + 8, y + 15, 7, 3, 0.45);
      // Pedestal
      px(ctx, x + 4, y + 11, '#1a120d', 8, 5);
      px(ctx, x + 5, y + 12, '#69472c', 6, 3);
      px(ctx, x + 6, y + 4, '#1a120d', 4, 8);
      px(ctx, x + 7, y + 4, '#7d5536', 2, 8);
      // Slanted desk top
      px(ctx, x + 1, y - 3, '#1a120d', 14, 9);
      px(ctx, x + 2, y - 2, '#634229', 12, 7);
      px(ctx, x + 2, y - 2, '#875d3b', 12, 2);
      px(ctx, x + 2, y + 4, '#c79b3e', 12, 1); // gold trim rail

      if (!state.keyBook) {
        // Subtle luminous emerald aura pulsing around the closed/clasp green tome
        ctx.fillStyle = `rgba(54, 214, 122, ${0.14 + pulse * 0.16})`;
        ctx.fillRect(x, y - 5, 16, 11);
        // The Conspicuous Green Book!
        px(ctx, x + 3, y - 4, '#0c2918', 10, 8);
        px(ctx, x + 4, y - 3, '#1b8a4b', 8, 6);
        px(ctx, x + 4, y - 3, '#33c974', 8, 1);
        px(ctx, x + 5, y - 1, '#f2cf68', 6, 2); // gold pentangle emblem cover
        px(ctx, x + 7, y - 2, '#f2cf68', 2, 4);
        px(ctx, x + 11, y + 2, '#4ee38d', 1, 3); // green silk bookmark ribbon
        if (Math.sin(t * 5) > 0.55) {
          px(ctx, x + 10, y - 4, '#fff8c9', 1, 1); // sparkle glint
        }
      } else {
        // Opened hollowed tome (key retrieved!)
        px(ctx, x + 2, y - 4, '#0d2919', 12, 8);
        px(ctx, x + 3, y - 3, '#1e7543', 10, 6);
        px(ctx, x + 4, y - 2, '#e6dcc3', 4, 4); // left parchment page
        px(ctx, x + 8, y - 2, '#d4c7a8', 4, 4); // right hollowed recess
        px(ctx, x + 9, y - 1, '#614f38', 2, 2); // empty key indent
      }
      break;
    }

    case 'green_carpet': {
      // Grand distinctive 5x4 tile (80x64 logical px) woven emerald carpet!
      const w = 80;
      const h = 64;
      // Subtle floor drop rim
      px(ctx, x + 1, y + 1, 'rgba(0,0,0,0.35)', w, h);
      // Gold tassels left & right
      for (let ty = y + 2; ty < y + h - 2; ty += 3) {
        px(ctx, x - 2, ty, '#c9a043', 2, 2);
        px(ctx, x + w, ty, '#c9a043', 2, 2);
      }
      // Deep emerald outer weave
      px(ctx, x, y, '#0e3b22', w, h);
      px(ctx, x + 2, y + 2, '#17663a', w - 4, h - 4);
      // Ornate double golden border
      px(ctx, x + 4, y + 4, '#d9b14e', w - 8, 2);
      px(ctx, x + 4, y + h - 6, '#d9b14e', w - 8, 2);
      px(ctx, x + 4, y + 4, '#d9b14e', 2, h - 8);
      px(ctx, x + w - 6, y + 4, '#d9b14e', 2, h - 8);
      // Inner luminous heraldic green field
      px(ctx, x + 7, y + 7, '#1d7d47', w - 14, h - 14);
      px(ctx, x + 9, y + 9, '#228f52', w - 18, h - 18);
      // Corner holly-knot diamond motifs
      for (const [cx, cy] of [
        [x + 12, y + 12],
        [x + w - 16, y + 12],
        [x + 12, y + h - 16],
        [x + w - 16, y + h - 16],
      ]) {
        px(ctx, cx, cy, '#d9b14e', 4, 4);
        px(ctx, cx + 1, cy + 1, '#124d2b', 2, 2);
      }
      // Central woven golden endless-knot / diamond medallion
      const mx = x + w / 2;
      const my = y + h / 2;
      for (let dy = -12; dy <= 12; dy++) {
        const span = 12 - Math.abs(dy);
        px(ctx, mx - span, my + dy, Math.abs(dy) % 10 === 0 ? '#e3bd5b' : '#135731', span * 2, 1);
      }
      // Golden border diamond ring
      for (let i = 0; i <= 12; i++) {
        px(ctx, mx - i, my - (12 - i), '#e8c460', 1, 1);
        px(ctx, mx + i, my - (12 - i), '#e8c460', 1, 1);
        px(ctx, mx - i, my + (12 - i), '#e8c460', 1, 1);
        px(ctx, mx + i, my + (12 - i), '#e8c460', 1, 1);
      }
      // Tiny woven 5-point star motif in center
      px(ctx, mx - 1, my - 5, '#f2d26b', 2, 10);
      px(ctx, mx - 5, my - 1, '#f2d26b', 10, 2);
      px(ctx, mx - 3, my + 2, '#f2d26b', 1, 3);
      px(ctx, mx + 2, my + 2, '#f2d26b', 1, 3);

      // Interactive southeast corner
      if (!state.keyCarpet) {
        // Subtly bulging/turned corner with golden key glint underneath!
        ctx.fillStyle = `rgba(92, 238, 152, ${0.14 + pulse * 0.16})`;
        ctx.fillRect(x + w - 14, y + h - 14, 15, 15);
        px(ctx, x + w - 7, y + h - 7, '#1d2028', 7, 7);
        px(ctx, x + w - 10, y + h - 10, '#2ea863', 7, 7);
        px(ctx, x + w - 10, y + h - 10, '#e8c460', 7, 1);
        if (Math.sin(t * 4.5 + 1) > 0.35) {
          px(ctx, x + w - 4, y + h - 4, '#fff29c', 2, 2);
        }
      } else {
        // Turned back showing loose empty stone cache
        px(ctx, x + w - 12, y + h - 12, '#242833', 12, 12);
        px(ctx, x + w - 9, y + h - 9, '#12141a', 7, 7); // empty recessed stone box
        px(ctx, x + w - 16, y + h - 16, '#14522f', 9, 9); // folded flap
        px(ctx, x + w - 15, y + h - 15, '#c9a043', 7, 1);
      }
      break;
    }

    case 'portrait_sash': {
      // Prominent gilded framed portrait depicting the GREEN SASH (32x24 px on north wall)
      const ox = state.keyPortrait ? 3 : 0; // subtly slid ajar after finding hidden key!
      if (state.keyPortrait) {
        // Tiny empty iron wall-niche behind frame
        px(ctx, x + 2, y + 3, '#101218', 8, 12);
        px(ctx, x + 3, y + 4, '#242834', 5, 10);
      }
      // Subtle warm glow around the portrait when uncollected
      if (!state.keyPortrait) {
        ctx.fillStyle = `rgba(74, 230, 140, ${0.13 + pulse * 0.16})`;
        ctx.fillRect(x - 2, y - 2, 36, 24);
      }
      px(ctx, x + ox, y, '#1c150c', 32, 20);
      px(ctx, x + ox + 1, y + 1, '#c79a3b', 30, 18); // ornate gold frame
      px(ctx, x + ox + 1, y + 1, '#f5d97a', 30, 1);
      px(ctx, x + ox + 2, y + 2, '#8c6922', 28, 16);
      // Dark velvet painting backdrop
      px(ctx, x + ox + 3, y + 3, '#1a1f29', 26, 14);
      px(ctx, x + ox + 4, y + 4, '#242c38', 24, 10);
      // Painted flowing GREEN SASH with golden knotted belt & fringed tassels!
      for (let i = 0; i < 18; i++) {
        const sy = Math.round(Math.sin(i * 0.35) * 2.5);
        px(ctx, x + ox + 7 + i, y + 8 + sy, '#198749', 2, 4);
        px(ctx, x + ox + 7 + i, y + 8 + sy, '#45e088', 2, 1);
        px(ctx, x + ox + 7 + i, y + 11 + sy, '#e8c460', 2, 1);
      }
      // Hanging tassel ends
      px(ctx, x + ox + 14, y + 11, '#26b866', 2, 4);
      px(ctx, x + ox + 14, y + 15, '#f5d97a', 2, 1);
      px(ctx, x + ox + 17, y + 10, '#26b866', 2, 5);
      px(ctx, x + ox + 17, y + 15, '#f5d97a', 2, 1);
      // Little glint
      if (!state.keyPortrait && Math.sin(t * 4.8 + 2) > 0.45) {
        px(ctx, x + ox + 22, y + 5, '#fff7c2', 2, 1);
      }
      // Small brass nameplate underneath
      px(ctx, x + ox + 11, y + 18, '#e3bd5b', 10, 2);
      break;
    }

    case 'portrait_knight':
    case 'portrait_stag':
    case 'portrait_castle':
    case 'portrait_axe': {
      px(ctx, x, y + 2, '#1c150c', 22, 16);
      px(ctx, x + 1, y + 3, '#8f7139', 20, 14);
      px(ctx, x + 2, y + 4, '#212530', 18, 12);
      if (kind === 'portrait_knight') {
        px(ctx, x + 9, y + 6, '#aeb7ca', 4, 4); // helm
        px(ctx, x + 7, y + 10, '#9c2328', 8, 5); // red cloak
        px(ctx, x + 12, y + 11, '#e6bf5a', 2, 2); // tiny gold star
      } else if (kind === 'portrait_stag') {
        px(ctx, x + 4, y + 5, '#2b3d30', 14, 10);
        px(ctx, x + 9, y + 9, '#7a5233', 4, 5); // stag head
        px(ctx, x + 7, y + 6, '#d9cdb4', 2, 3); // antlers
        px(ctx, x + 13, y + 6, '#d9cdb4', 2, 3);
      } else if (kind === 'portrait_castle') {
        px(ctx, x + 3, y + 5, '#2d3a52', 16, 10);
        px(ctx, x + 6, y + 8, '#535a6b', 10, 7);
        px(ctx, x + 9, y + 6, '#646c80', 4, 4);
        px(ctx, x + 10, y + 11, '#f2b84b', 2, 2);
      } else {
        // Green Knight's axe & holly reference!
        px(ctx, x + 3, y + 5, '#1d2d23', 16, 10);
        px(ctx, x + 10, y + 6, '#705132', 2, 9); // haft
        px(ctx, x + 12, y + 6, '#2ea863', 4, 5); // emerald axe blade
        px(ctx, x + 14, y + 7, '#d9b14e', 1, 3);
        px(ctx, x + 6, y + 10, '#2aa35f', 3, 2); // holly leaf
      }
      break;
    }

    case 'chest_locked': {
      // Heavy iron-bound oak chest holding THE GREEN SASH (32x24 px)
      drawShadow(ctx, x + 16, y + 16, 15, 4, 0.5);
      const keysCount =
        (state.keyBook ? 1 : 0) + (state.keyCarpet ? 1 : 0) + (state.keyPortrait ? 1 : 0);

      if (!state.chestUnlocked) {
        // Subtle aura once all 3 keys are ready!
        if (keysCount === 3) {
          ctx.fillStyle = `rgba(242, 207, 104, ${0.14 + pulse * 0.18})`;
          ctx.fillRect(x - 2, y - 6, 36, 26);
        }
        px(ctx, x + 2, y - 4, '#141114', 28, 20);
        px(ctx, x + 3, y - 3, '#6e492b', 26, 7); // arched lid
        px(ctx, x + 3, y - 3, '#8c5f3a', 26, 2);
        px(ctx, x + 3, y + 4, '#4d321c', 26, 11); // chest base
        // Heavy iron/gold bands
        px(ctx, x + 5, y - 3, '#3c4252', 3, 18);
        px(ctx, x + 24, y - 3, '#3c4252', 3, 18);
        px(ctx, x + 3, y + 4, '#c79a3b', 26, 2);
        // THREE DISTINCT KEYHOLE LOCKS (light up emerald-gold as player collects each key!)
        const lockStates = [state.keyBook, state.keyCarpet, state.keyPortrait];
        [10, 15, 20].forEach((lx, i) => {
          px(ctx, x + lx, y + 4, '#1c150c', 3, 5);
          px(ctx, x + lx + 1, y + 5, lockStates[i] ? '#3ce886' : '#a88435', 1, 3);
        });
      } else {
        // OPEN CHEST!
        px(ctx, x + 2, y - 10, '#141114', 28, 12); // flipped-back lid
        px(ctx, x + 3, y - 9, '#3d2817', 26, 9);
        px(ctx, x + 4, y - 8, '#541b22', 24, 7); // crimson velvet inner lid
        px(ctx, x + 2, y + 1, '#141114', 28, 15);
        px(ctx, x + 3, y + 2, '#1d1410', 26, 5); // dark interior bay
        px(ctx, x + 3, y + 6, '#573920', 26, 9); // front wall
        px(ctx, x + 5, y + 6, '#3c4252', 3, 9);
        px(ctx, x + 24, y + 6, '#3c4252', 3, 9);
        px(ctx, x + 3, y + 6, '#e0ba5a', 26, 1);

        if (!state.hasSash) {
          // RADIANT FOLDED GREEN SASH resting inside on velvet!
          ctx.fillStyle = `rgba(60, 232, 134, ${0.22 + pulse * 0.24})`;
          ctx.fillRect(x + 2, y - 6, 28, 16);
          px(ctx, x + 8, y + 1, '#178748', 16, 6);
          px(ctx, x + 9, y + 1, '#39e383', 14, 3);
          px(ctx, x + 11, y + 2, '#fff0a6', 10, 1); // gold silk thread
          px(ctx, x + 18, y + 5, '#26c46b', 3, 5); // trailing ribbon spilling over front edge
          px(ctx, x + 18, y + 10, '#f7d972', 3, 1); // gold fringe
        }
      }
      break;
    }

    case 'pentangle_mosaic': {
      // Floor inlaid heraldic gold & green pentangle mosaic inside the Vaulted Chamber (64x64)
      const cx = x + 32;
      const cy = y + 32;
      ctx.save();
      ctx.strokeStyle = 'rgba(204, 166, 78, 0.42)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(42, 163, 95, 0.35)';
      ctx.beginPath();
      ctx.arc(cx, cy, 21, 0, Math.PI * 2);
      ctx.stroke();
      // 5-pointed endless knot pentangle
      ctx.strokeStyle = 'rgba(224, 186, 90, 0.48)';
      ctx.beginPath();
      const order = [0, 2, 4, 1, 3, 0];
      order.forEach((idx, i) => {
        const ang = -Math.PI / 2 + (idx * Math.PI * 2) / 5;
        const pxX = cx + Math.cos(ang) * 20;
        const pxY = cy + Math.sin(ang) * 20;
        if (i === 0) ctx.moveTo(pxX, pxY);
        else ctx.lineTo(pxX, pxY);
      });
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'green_man_relief': {
      // Subtle Green Knight / Green Man stone carving on wall
      px(ctx, x, y, '#2b303b', 16, 16);
      px(ctx, x + 2, y + 2, '#495261', 12, 12);
      px(ctx, x + 3, y + 2, '#2d5c40', 10, 3); // holly crown
      px(ctx, x + 4, y + 5, '#596370', 8, 6); // carved face
      px(ctx, x + 5, y + 7, '#1d2d23', 2, 1); // hollow eyes
      px(ctx, x + 9, y + 7, '#1d2d23', 2, 1);
      px(ctx, x + 4, y + 10, '#2d5c40', 8, 4); // leafy beard
      px(ctx, x + 7, y + 11, '#41805a', 2, 2);
      break;
    }

    case 'table_banquet': {
      // 5x2 tile (80x28 px) medieval banquet table with candles, goblets, platter
      drawShadow(ctx, x + 40, y + 27, 40, 4, 0.45);
      px(ctx, x, y + 2, '#1a120d', 80, 24);
      px(ctx, x + 1, y + 3, '#63432a', 78, 16);
      px(ctx, x + 1, y + 3, '#7d5637', 78, 2);
      // Crimson-and-gold linen runner down center
      px(ctx, x + 6, y + 8, '#7a1f26', 68, 6);
      px(ctx, x + 6, y + 8, '#c79b3e', 68, 1);
      px(ctx, x + 6, y + 13, '#c79b3e', 68, 1);
      // Side apron & sturdy legs
      px(ctx, x + 1, y + 19, '#3e2919', 78, 6);
      px(ctx, x + 4, y + 22, '#2b1c11', 5, 4);
      px(ctx, x + 71, y + 22, '#2b1c11', 5, 4);
      // Pewter goblets & plates
      for (const gx of [14, 28, 52, 66]) {
        px(ctx, x + gx, y + 5, '#a8b0bf', 3, 2);
        px(ctx, x + gx + 2, y + 15, '#c9a44a', 2, 2);
      }
      // Center feast platter (boar roast nod)
      px(ctx, x + 36, y + 8, '#b8c0cf', 8, 5);
      px(ctx, x + 37, y + 9, '#8c4c2b', 6, 3);
      // Lit taper candles
      for (const cx of [21, 58]) {
        px(ctx, x + cx, y + 7, '#c79a3b', 2, 4);
        px(ctx, x + cx, y + 5, '#ede6d3', 2, 3);
        px(ctx, x + cx, y + 3 - flick, '#ffcf54', 2, 2);
      }
      break;
    }

    case 'table_small':
    case 'table_note': {
      drawShadow(ctx, x + 12, y + 16, 12, 3, 0.4);
      px(ctx, x, y + 2, '#1a120d', 24, 14);
      px(ctx, x + 1, y + 3, '#63432a', 22, 9);
      px(ctx, x + 1, y + 3, '#7d5637', 22, 2);
      px(ctx, x + 1, y + 12, '#3d2818', 22, 3);
      if (kind === 'table_note') {
        // Illuminated parchment scroll note (subtle atmospheric poem fragment!)
        px(ctx, x + 5, y + 5, '#e8dcc0', 8, 6);
        px(ctx, x + 6, y + 6, '#5c4632', 5, 1);
        px(ctx, x + 6, y + 8, '#1e7a48', 4, 1);
        px(ctx, x + 10, y + 9, '#b8252a', 2, 2); // wax seal
        // Small candle
        px(ctx, x + 17, y + 4, '#ede6d3', 2, 4);
        px(ctx, x + 17, y + 2 - flick, '#ffcf54', 2, 2);
      } else {
        px(ctx, x + 6, y + 5, '#c79a3b', 3, 3); // goblet
        px(ctx, x + 15, y + 6, '#6e2329', 3, 3); // wine jug
      }
      break;
    }

    case 'bench_h': {
      drawShadow(ctx, x + 16, y + 11, 15, 2, 0.35);
      px(ctx, x + 1, y + 3, '#1a120d', 30, 8);
      px(ctx, x + 2, y + 4, '#5e3f27', 28, 4);
      px(ctx, x + 2, y + 4, '#785235', 28, 1);
      px(ctx, x + 4, y + 8, '#382517', 3, 2);
      px(ctx, x + 25, y + 8, '#382517', 3, 2);
      break;
    }

    case 'bench_v': {
      drawShadow(ctx, x + 6, y + 16, 5, 3, 0.35);
      px(ctx, x + 2, y, '#1a120d', 8, 28);
      px(ctx, x + 3, y + 1, '#5e3f27', 6, 25);
      px(ctx, x + 3, y + 1, '#785235', 2, 25);
      break;
    }

    case 'barrel': {
      drawShadow(ctx, x + 8, y + 14, 6, 3, 0.42);
      px(ctx, x + 2, y, '#17110d', 12, 15);
      px(ctx, x + 3, y + 1, '#6e492b', 10, 12);
      px(ctx, x + 4, y + 1, '#8c603c', 8, 3); // lid
      px(ctx, x + 3, y + 4, '#363b47', 10, 2); // iron hoop
      px(ctx, x + 3, y + 10, '#363b47', 10, 2); // iron hoop
      break;
    }

    case 'crate': {
      drawShadow(ctx, x + 8, y + 15, 7, 2, 0.4);
      px(ctx, x + 1, y + 1, '#1a120d', 14, 14);
      px(ctx, x + 2, y + 2, '#6b492c', 12, 12);
      px(ctx, x + 2, y + 2, '#875e3a', 12, 4);
      px(ctx, x + 3, y + 6, '#523720', 10, 7);
      px(ctx, x + 3, y + 6, '#7a5434', 10, 1);
      px(ctx, x + 4, y + 7, '#7a5434', 2, 5);
      px(ctx, x + 10, y + 7, '#7a5434', 2, 5);
      break;
    }

    case 'sack': {
      drawShadow(ctx, x + 8, y + 14, 6, 2, 0.35);
      px(ctx, x + 3, y + 4, '#1c1813', 10, 10);
      px(ctx, x + 4, y + 5, '#9e8b6a', 8, 8);
      px(ctx, x + 5, y + 5, '#b8a480', 5, 3);
      px(ctx, x + 6, y + 3, '#6e5c42', 4, 2);
      break;
    }

    case 'fireplace_n': {
      // Wide stone hearth recessed in north wall (48x24 px)
      px(ctx, x, y - 6, '#15171f', 48, 24);
      px(ctx, x + 2, y - 5, '#4c5263', 44, 22);
      px(ctx, x + 1, y - 6, '#697187', 46, 4); // carved mantle
      px(ctx, x + 1, y - 6, '#828ba3', 46, 1);
      // Heraldic green shield crest on mantle
      px(ctx, x + 21, y - 5, '#1e7a48', 6, 5);
      px(ctx, x + 23, y - 4, '#e6bf5a', 2, 3);
      // Dark arched firebox
      px(ctx, x + 10, y + 3, '#100c0b', 28, 14);
      // Stacked burning logs
      px(ctx, x + 15, y + 12, '#4a2c17', 18, 4);
      px(ctx, x + 18, y + 10, '#61391d', 12, 3);
      // Animated warm flames!
      px(ctx, x + 16, y + 6 + flick, '#e85a1c', 16, 6);
      px(ctx, x + 19, y + 4 - flick, '#ff9c2a', 10, 7);
      px(ctx, x + 21, y + 6, '#ffe875', 6, 4);
      // Hearth floor ash apron
      px(ctx, x + 6, y + 17, '#303440', 36, 4);
      break;
    }

    case 'fireplace_w':
    case 'fireplace_e': {
      const isW = kind === 'fireplace_w';
      px(ctx, x, y, '#15171f', 16, 36);
      px(ctx, x + 1, y + 1, '#525869', 14, 34);
      const fx = isW ? x + 6 : x + 2;
      px(ctx, fx, y + 8, '#120d0c', 8, 20);
      px(ctx, fx + 1, y + 12, '#5c361a', 6, 12);
      px(ctx, fx + 1, y + 13 + flick, '#e85a1c', 6, 10);
      px(ctx, fx + 2, y + 15 - flick, '#ffaa33', 4, 6);
      px(ctx, fx + 3, y + 16, '#ffe875', 2, 4);
      break;
    }

    case 'brazier': {
      drawShadow(ctx, x + 8, y + 14, 6, 3, 0.45);
      px(ctx, x + 3, y + 4, '#14151c', 10, 10);
      px(ctx, x + 4, y + 5, '#3b404d', 8, 5);
      px(ctx, x + 3, y + 5, '#596073', 10, 2);
      px(ctx, x + 4, y + 10, '#2a2e38', 2, 4);
      px(ctx, x + 10, y + 10, '#2a2e38', 2, 4);
      // Glowing coals & dancing flame
      px(ctx, x + 5, y + 3, '#c73a16', 6, 3);
      px(ctx, x + 5, y + flick, '#ff8e24', 6, 4);
      px(ctx, x + 6, y - 1 + (1 - flick), '#ffea80', 4, 3);
      break;
    }

    case 'bed_canopy': {
      // Grand medieval four-poster canopy bed (48x44 px)
      drawShadow(ctx, x + 24, y + 42, 24, 4, 0.48);
      px(ctx, x + 2, y + 4, '#1a120d', 44, 38);
      px(ctx, x + 4, y + 6, '#573b26', 40, 34); // oak frame
      // Plump pillows
      px(ctx, x + 8, y + 9, '#e6dfd0', 14, 8);
      px(ctx, x + 26, y + 9, '#e6dfd0', 14, 8);
      px(ctx, x + 9, y + 10, '#f7f3e9', 12, 4);
      px(ctx, x + 27, y + 10, '#f7f3e9', 12, 4);
      // Folded ivory sheet
      px(ctx, x + 6, y + 17, '#dcd4c4', 36, 4);
      // Rich emerald-and-gold brocade quilt (Lord Bertilak's house colors!)
      px(ctx, x + 6, y + 21, '#1a5e39', 36, 17);
      px(ctx, x + 8, y + 23, '#227547', 32, 13);
      px(ctx, x + 6, y + 21, '#d9b14e', 36, 2);
      px(ctx, x + 21, y + 26, '#d9b14e', 6, 6);
      px(ctx, x + 22, y + 27, '#1a5e39', 4, 4);
      // Four carved tall posts with burgundy-gold drapes
      for (const [pxX, pxY] of [
        [x + 2, y - 6],
        [x + 41, y - 6],
        [x + 2, y + 28],
        [x + 41, y + 28],
      ]) {
        px(ctx, pxX, pxY, '#1a120d', 5, 14);
        px(ctx, pxX + 1, pxY + 1, '#6e492b', 3, 12);
        px(ctx, pxX + 1, pxY, '#d9b14e', 3, 2);
      }
      // Headboard carving
      px(ctx, x + 4, y - 4, '#472e1c', 40, 10);
      px(ctx, x + 6, y - 2, '#69462c', 36, 6);
      px(ctx, x + 20, y - 1, '#d9b14e', 8, 4);
      break;
    }

    case 'wardrobe': {
      drawShadow(ctx, x + 14, y + 16, 13, 3, 0.42);
      px(ctx, x, y - 12, '#1a120d', 28, 28);
      px(ctx, x + 1, y - 11, '#543824', 26, 26);
      px(ctx, x + 1, y - 11, '#734f34', 26, 3);
      px(ctx, x + 3, y - 6, '#3d2818', 10, 18);
      px(ctx, x + 15, y - 6, '#3d2818', 10, 18);
      px(ctx, x + 11, y + 2, '#d9b14e', 2, 2);
      px(ctx, x + 15, y + 2, '#d9b14e', 2, 2);
      break;
    }

    case 'screen_divider': {
      // Folding medieval wood & green-silk privacy screen (stealth cover in Bedchamber!)
      drawShadow(ctx, x + 20, y + 15, 19, 2, 0.4);
      for (let i = 0; i < 3; i++) {
        const sx = x + i * 13;
        const sy = y - 10 + (i === 1 ? -2 : 0);
        px(ctx, sx, sy, '#1a120d', 13, 25);
        px(ctx, sx + 1, sy + 1, '#634329', 11, 22);
        px(ctx, sx + 2, sy + 3, '#22593b', 9, 17);
        px(ctx, sx + 3, sy + 4, '#2d754e', 7, 15);
        px(ctx, sx + 5, sy + 9, '#d9b14e', 3, 5);
      }
      break;
    }

    case 'armor_stand': {
      drawShadow(ctx, x + 8, y + 15, 5, 2, 0.42);
      px(ctx, x + 4, y + 12, '#47301e', 8, 4);
      px(ctx, x + 5, y - 4, '#151720', 6, 16);
      px(ctx, x + 6, y - 3, '#80899c', 4, 4); // helm
      px(ctx, x + 7, y - 1, '#1b1e26', 2, 1); // visor slit
      px(ctx, x + 4, y + 2, '#697285', 8, 6); // pauldrons & cuirass
      px(ctx, x + 6, y + 2, '#aeb7ca', 4, 4);
      px(ctx, x + 6, y + 8, '#5a6273', 4, 4);
      break;
    }

    case 'armor_stand_green_knight': {
      // The Green Knight's towering emerald plate armor, holly crest & massive Danish axe!
      drawShadow(ctx, x + 9, y + 16, 8, 3, 0.48);
      // Dark oak pedestal with gold filigree corner brackets
      px(ctx, x + 3, y + 12, '#18120d', 12, 4);
      px(ctx, x + 4, y + 13, '#4a2f1b', 10, 3);
      px(ctx, x + 3, y + 12, '#d9b14e', 2, 2);
      px(ctx, x + 13, y + 12, '#d9b14e', 2, 2);

      // Greaves & sabatons (dark moss-green steel with gold knee-cops)
      px(ctx, x + 5, y + 8, '#123820', 3, 5);
      px(ctx, x + 10, y + 8, '#123820', 3, 5);
      px(ctx, x + 5, y + 8, '#e6bf5a', 3, 1);
      px(ctx, x + 10, y + 8, '#e6bf5a', 3, 1);

      // Armored pole armature
      px(ctx, x + 7, y - 5, '#14181f', 4, 18);

      // Towering Emerald Breastplate & Fauld
      px(ctx, x + 4, y + 1, '#0e2b19', 10, 8);
      px(ctx, x + 5, y + 2, '#1e753f', 8, 7);
      px(ctx, x + 6, y + 2, '#2da85c', 6, 5);
      px(ctx, x + 7, y + 2, '#48d67e', 2, 4); // specular green glint
      // Gold endless-knot emblem carved across chest
      px(ctx, x + 7, y + 4, '#f5d56c', 4, 2);
      px(ctx, x + 8, y + 3, '#f5d56c', 2, 4);
      px(ctx, x + 5, y + 8, '#c99b38', 8, 1); // gold belt trim

      // Broad leaf-shaped green pauldrons (shoulders)
      px(ctx, x + 2, y + 1, '#0e2b19', 3, 5);
      px(ctx, x + 2, y + 2, '#2da85c', 2, 4);
      px(ctx, x + 2, y + 1, '#d9b14e', 3, 1); // gold rim
      px(ctx, x + 13, y + 1, '#0e2b19', 3, 5);
      px(ctx, x + 14, y + 2, '#2da85c', 2, 4);
      px(ctx, x + 13, y + 1, '#d9b14e', 3, 1); // gold rim

      // Towering Green Great-Helm
      px(ctx, x + 5, y - 5, '#0e2b19', 8, 7);
      px(ctx, x + 6, y - 4, '#1e753f', 6, 6);
      px(ctx, x + 7, y - 4, '#38ba6b', 3, 5);
      px(ctx, x + 6, y - 2, '#0d1410', 6, 1); // dark visor slit
      px(ctx, x + 8, y - 4, '#d9b14e', 2, 5); // gold vertical nasal guard
      // Holly leaf crown & scarlet winter berries atop helm!
      px(ctx, x + 6, y - 7, '#1b6336', 6, 3);
      px(ctx, x + 7, y - 8, '#2bb560', 4, 2);
      px(ctx, x + 8, y - 7, '#d6242c', 2, 2); // holly berry
      px(ctx, x + 6, y - 6, '#d6242c', 1, 1);

      // The Green Knight's massive broad-headed Danish Battleaxe resting upright!
      px(ctx, x + 15, y - 8, '#4a331f', 2, 24); // stout ash haft
      px(ctx, x + 15, y + 2, '#d9b14e', 2, 3);  // gold leather wire wrap
      // Huge emerald crescent battleaxe head
      px(ctx, x + 16, y - 7, '#113821', 4, 9);
      px(ctx, x + 17, y - 6, '#2ea863', 3, 7);
      px(ctx, x + 19, y - 5, '#56ea94', 1, 5); // razor edge
      px(ctx, x + 17, y - 3, '#f2cf68', 1, 1); // rune inlay

      // Subtle mystical emerald shimmer
      if (Math.sin(t * 3.4) > 0.45) {
        px(ctx, x + 18, y - 5, '#c9ffdf', 1, 1);
        px(ctx, x + 7, y + 3, '#fff4b8', 1, 1);
      }
      break;
    }

    case 'banner_red':
    case 'banner_green': {
      const main = kind === 'banner_green' ? '#1c7845' : '#8f2026';
      const hi = kind === 'banner_green' ? '#2da864' : '#b52b32';
      px(ctx, x + 2, y, '#c79a3b', 12, 2); // brass rod
      px(ctx, x + 3, y + 2, '#14151c', 10, 14);
      px(ctx, x + 4, y + 2, main, 8, 11);
      px(ctx, x + 5, y + 2, hi, 6, 9);
      px(ctx, x + 6, y + 13, main, 4, 2);
      px(ctx, x + 7, y + 5, '#e8c460', 2, 5); // heraldic gold emblem
      px(ctx, x + 5, y + 7, '#e8c460', 6, 1);
      break;
    }

    case 'tapestry_pale': {
      // Quiet eerie pale linen tapestry in the Mystery Corner
      px(ctx, x + 2, y, '#8f96a6', 20, 2);
      px(ctx, x + 3, y + 2, '#222530', 18, 16);
      px(ctx, x + 4, y + 2, '#b9c0cc', 16, 14);
      px(ctx, x + 6, y + 4, '#d9dee8', 12, 10);
      px(ctx, x + 10, y + 6, '#8c94a3', 4, 6); // faded crescent/knot shape
      break;
    }

    case 'window_north':
    case 'window_stained': {
      const isStained = kind === 'window_stained';
      px(ctx, x + 1, y, '#171a24', 14, 15);
      px(ctx, x + 3, y + 1, isStained ? '#2b5e4c' : '#4a6285', 10, 12);
      px(ctx, x + 4, y + 2, isStained ? '#45ab7b' : '#7393bd', 8, 9);
      if (isStained) {
        px(ctx, x + 7, y + 4, '#f2d26b', 2, 5);
        px(ctx, x + 5, y + 6, '#f2d26b', 6, 1);
      }
      // Stone mullion bars
      px(ctx, x + 7, y + 1, '#262a36', 2, 12);
      px(ctx, x + 3, y + 7, '#262a36', 10, 1);
      // Frost sill
      px(ctx, x + 1, y + 13, '#8da0b8', 14, 2);
      break;
    }

    case 'candle_white': {
      drawShadow(ctx, x + 8, y + 13, 3, 1, 0.3);
      px(ctx, x + 6, y + 10, '#8a91a0', 4, 3); // silver holder
      px(ctx, x + 7, y + 4, '#eef0f5', 2, 6); // pure white wax
      px(ctx, x + 7, y + 2 - flick, '#f5f0c4', 2, 2); // gentle pale flame
      break;
    }

    case 'candelabra': {
      drawShadow(ctx, x + 8, y + 15, 5, 2, 0.35);
      px(ctx, x + 6, y + 12, '#a88332', 4, 3);
      px(ctx, x + 7, y + 1, '#d9b14e', 2, 12);
      px(ctx, x + 3, y + 3, '#d9b14e', 10, 2);
      for (const cx of [3, 7, 11]) {
        px(ctx, x + cx, y, '#efe7d2', 2, 3);
        px(ctx, x + cx, y - 2 + (cx === 7 ? flick : 1 - flick), '#ffcf54', 2, 2);
      }
      break;
    }

    case 'lute_stand': {
      drawShadow(ctx, x + 8, y + 14, 4, 2, 0.35);
      px(ctx, x + 5, y + 7, '#21150d', 6, 7);
      px(ctx, x + 6, y + 8, '#a66d37', 4, 5);
      px(ctx, x + 7, y + 9, '#3d2512', 2, 2); // rosette
      px(ctx, x + 7, y + 1, '#694423', 2, 7); // neck
      break;
    }

    case 'bust_pedestal': {
      drawShadow(ctx, x + 8, y + 15, 5, 2, 0.4);
      px(ctx, x + 3, y + 2, '#1c1f29', 10, 13);
      px(ctx, x + 4, y + 3, '#6c7385', 8, 11);
      px(ctx, x + 4, y + 3, '#8b93a8', 8, 2);
      // Marble bust
      px(ctx, x + 6, y - 4, '#cfd5e0', 4, 5);
      px(ctx, x + 5, y + 1, '#b0b7c7', 6, 2);
      break;
    }

    case 'rug_warm': {
      px(ctx, x, y, '#4a1b22', 48, 32);
      px(ctx, x + 2, y + 2, '#b88e3d', 44, 28);
      px(ctx, x + 4, y + 4, '#6e2630', 40, 24);
      px(ctx, x + 16, y + 10, '#8c3541', 16, 12);
      px(ctx, x + 20, y + 13, '#d9b14e', 8, 6);
      break;
    }

    case 'exit_gate_castle': {
      // Grand arched south exit gate inside Entrance Hall (64x20 px)
      px(ctx, x, y, '#171922', 64, 18);
      px(ctx, x + 2, y, '#545b6e', 8, 18);
      px(ctx, x + 54, y, '#545b6e', 8, 18);
      // Heavy double oak doors with iron portcullis & brass rings
      px(ctx, x + 10, y + 2, '#4a311d', 44, 14);
      px(ctx, x + 11, y + 3, '#614127', 20, 12);
      px(ctx, x + 33, y + 3, '#614127', 20, 12);
      for (let gx = 15; gx < 52; gx += 6) {
        px(ctx, x + gx, y + 2, '#2d323e', 1, 14);
      }
      px(ctx, x + 10, y + 7, '#2d323e', 44, 2);
      // Brass pull rings
      px(ctx, x + 27, y + 9, '#e8c460', 3, 3);
      px(ctx, x + 34, y + 9, '#e8c460', 3, 3);
      // Cold morning winter light streaming beneath threshold!
      ctx.fillStyle = state.hasSash
        ? `rgba(120, 245, 175, ${0.28 + pulse * 0.25})`
        : 'rgba(155, 185, 220, 0.22)';
      ctx.fillRect(x + 11, y - 6, 42, 8);
      px(ctx, x + 12, y + 1, state.hasSash ? '#78f5af' : '#a8c2de', 40, 1);
      break;
    }

    case 'exit_gate_outdoor': {
      // Towering barbican gate arch on outdoor Hautdesert facade (64x48 px)
      px(ctx, x, y, '#181a24', 64, 48);
      px(ctx, x + 2, y + 2, '#4c5263', 60, 46);
      px(ctx, x + 2, y + 2, '#646c80', 60, 3);
      // Green & gold crest above arch
      px(ctx, x + 26, y + 7, '#1d7a47', 12, 10);
      px(ctx, x + 28, y + 9, '#f0cc62', 8, 6);
      px(ctx, x + 30, y + 11, '#1d7a47', 4, 2);
      // Deep arched doorway + raised iron portcullis teeth
      px(ctx, x + 12, y + 20, '#101218', 40, 28);
      px(ctx, x + 14, y + 22, '#4a311d', 17, 26);
      px(ctx, x + 33, y + 22, '#4a311d', 17, 26);
      for (let gx = 16; gx < 50; gx += 5) {
        px(ctx, x + gx, y + 20, '#363b47', 2, 8);
      }
      px(ctx, x + 27, y + 36, '#e6bf5a', 2, 3);
      px(ctx, x + 35, y + 36, '#e6bf5a', 2, 3);
      // Flanking wall torches
      for (const tx of [x + 6, x + 56]) {
        px(ctx, tx, y + 28, '#4a321d', 2, 7);
        px(ctx, tx - 1, y + 24 + flick, '#ff8e24', 4, 4);
        px(ctx, tx, y + 23, '#ffea80', 2, 3);
      }
      break;
    }

    case 'castle_tower': {
      // Flanking exterior circular stone turret (32x64 px)
      px(ctx, x, y, '#141720', 32, 64);
      px(ctx, x + 2, y + 4, '#444a59', 28, 60);
      px(ctx, x + 4, y + 4, '#596175', 8, 58);
      px(ctx, x + 22, y + 4, '#333845', 8, 58);
      // Battlement crown
      for (let bx = 0; bx < 32; bx += 8) {
        px(ctx, x + bx, y, '#596175', 5, 8);
        px(ctx, x + bx, y, '#727b94', 5, 2);
      }
      // Glowing arrow-slit windows
      px(ctx, x + 14, y + 20, '#1a1c24', 4, 10);
      px(ctx, x + 15, y + 22, '#ffbe55', 2, 6);
      px(ctx, x + 14, y + 42, '#1a1c24', 4, 8);
      px(ctx, x + 15, y + 44, '#ffa83b', 2, 4);
      break;
    }

    // ==================== OUTDOOR HUNTING GROUNDS PROPS ====================

    case 'pine_tree': {
      const sway = Math.round(Math.sin(t * 1.4 + x * 0.08) * 0.7);
      drawShadow(ctx, x + 16, y + 26, 13, 5, 0.42);
      // Trunk
      px(ctx, x + 13, y + 16, '#1c140e', 6, 12);
      px(ctx, x + 14, y + 16, '#523824', 4, 11);
      // Tiered dark winter pine foliage with faint frost tips
      const tiers = [
        { ty: y + 8, w: 28, h: 11, col: '#1c2e22', hi: '#2b4532' },
        { ty: y - 2, w: 22, h: 12, col: '#213627', hi: '#32523a' },
        { ty: y - 12, w: 14, h: 12, col: '#28422f', hi: '#3d6346' },
      ];
      tiers.forEach((tr, i) => {
        const ox = sway * (i === 2 ? 1 : 0);
        for (let r = 0; r < tr.h; r++) {
          const span = Math.max(2, Math.round((tr.w * (r + 2)) / (tr.h + 1)));
          const lx = x + 16 - Math.floor(span / 2) + ox;
          px(ctx, lx, tr.ty + r, r < tr.h - 2 ? tr.col : '#132118', span, 1);
          if (span > 4 && r < tr.h - 3) {
            px(ctx, lx + 1, tr.ty + r, tr.hi, Math.floor(span * 0.45), 1);
          }
          // Subtle pale winter frost fleck on upper crown
          if (i >= 1 && r === 2 && span > 4) {
            px(ctx, lx + 1, tr.ty + r, '#7d9488', 2, 1);
          }
        }
      });
      break;
    }

    case 'oak_tree': {
      // Autumn-russet oak tree for rich medieval color contrast
      drawShadow(ctx, x + 16, y + 26, 14, 5, 0.42);
      px(ctx, x + 12, y + 13, '#1c140e', 8, 14);
      px(ctx, x + 13, y + 13, '#573d29', 6, 13);
      px(ctx, x + 14, y + 14, '#705037', 2, 11);
      // Layered golden-russet canopy
      px(ctx, x + 3, y - 6, '#3d2817', 26, 21);
      px(ctx, x + 4, y - 9, '#694422', 24, 20);
      px(ctx, x + 6, y - 11, '#8c5d2c', 18, 14);
      px(ctx, x + 8, y - 10, '#b37e3b', 10, 7);
      px(ctx, x + 20, y - 3, '#a66e2e', 5, 5);
      break;
    }

    case 'bush': {
      drawShadow(ctx, x + 8, y + 13, 7, 3, 0.32);
      px(ctx, x + 2, y + 5, '#192b1e', 12, 8);
      px(ctx, x + 3, y + 4, '#2a4731', 10, 7);
      px(ctx, x + 4, y + 4, '#3c6345', 6, 3);
      // Holly berries! (Sir Gawain seasonal motif)
      px(ctx, x + 5, y + 7, '#c72c32', 1, 1);
      px(ctx, x + 10, y + 6, '#c72c32', 1, 1);
      px(ctx, x + 8, y + 9, '#c72c32', 1, 1);
      break;
    }

    case 'rock_moss': {
      drawShadow(ctx, x + 9, y + 13, 8, 3, 0.35);
      px(ctx, x + 2, y + 5, '#252932', 14, 8);
      px(ctx, x + 3, y + 4, '#565c6b', 12, 7);
      px(ctx, x + 4, y + 4, '#6f778a', 7, 3);
      px(ctx, x + 4, y + 4, '#3b5c3f', 5, 2); // moss patch
      break;
    }

    case 'campfire': {
      drawShadow(ctx, x + 12, y + 14, 10, 4, 0.35);
      // Ring of fieldstones
      for (const [rx, ry] of [
        [4, 10],
        [8, 12],
        [13, 12],
        [17, 10],
        [5, 6],
        [16, 6],
        [10, 5],
      ]) {
        px(ctx, x + rx, y + ry, '#5c6270', 4, 3);
        px(ctx, x + rx, y + ry, '#788091', 3, 1);
      }
      // Crossed firewood
      px(ctx, x + 7, y + 8, '#4f301a', 10, 4);
      px(ctx, x + 9, y + 6, '#663e22', 6, 5);
      // Dancing campfire flame
      px(ctx, x + 8, y + 2 + flick, '#e8581a', 8, 6);
      px(ctx, x + 9, y - 1 - flick, '#ff9d26', 6, 7);
      px(ctx, x + 10, y + 2, '#fff08a', 4, 4);
      break;
    }

    case 'log_seat': {
      drawShadow(ctx, x + 16, y + 12, 15, 3, 0.35);
      px(ctx, x + 2, y + 4, '#1c130d', 28, 8);
      px(ctx, x + 3, y + 5, '#5e4028', 26, 6);
      px(ctx, x + 3, y + 5, '#785436', 26, 2);
      px(ctx, x + 26, y + 5, '#9c7853', 3, 6); // cut grain ring
      break;
    }

    case 'tent_hunting': {
      // Noble emerald-and-cream striped hunting pavilion tent (56x46 px)
      drawShadow(ctx, x + 28, y + 43, 28, 5, 0.42);
      // Peaked roof stripes
      for (let r = 0; r < 22; r++) {
        const w = 6 + Math.round((r / 22) * 50);
        const lx = x + 28 - Math.floor(w / 2);
        for (let sx = 0; sx < w; sx++) {
          const stripe = Math.floor((sx / Math.max(1, w)) * 5) % 2 === 0;
          px(ctx, lx + sx, y + r, stripe ? '#1d663c' : '#e0d6bf', 1, 1);
        }
      }
      // Golden finial & fluttering pennant
      px(ctx, x + 27, y - 6, '#e6bf5a', 2, 7);
      px(ctx, x + 29, y - 6 + flick, '#b8252a', 7, 3);
      // Scalloped gold valance
      px(ctx, x + 2, y + 22, '#d9b14e', 52, 3);
      // Tent walls & open entrance flap
      px(ctx, x + 3, y + 25, '#195432', 50, 18);
      px(ctx, x + 12, y + 25, '#cfc4ab', 8, 18);
      px(ctx, x + 36, y + 25, '#cfc4ab', 8, 18);
      px(ctx, x + 21, y + 26, '#14171d', 14, 17); // dark tent interior
      break;
    }

    case 'weapon_rack': {
      // Hunting rack with longbows, quivers of arrows & boar spear (32x24 px)
      drawShadow(ctx, x + 16, y + 18, 14, 3, 0.38);
      px(ctx, x + 3, y + 2, '#4a311d', 2, 16);
      px(ctx, x + 27, y + 2, '#4a311d', 2, 16);
      px(ctx, x + 2, y + 6, '#634329', 28, 2);
      px(ctx, x + 2, y + 14, '#634329', 28, 2);
      // Two curved wooden longbows
      for (const bx of [8, 14]) {
        px(ctx, x + bx, y, '#8f5e32', 2, 15);
        px(ctx, x + bx - 1, y + 3, '#8f5e32', 1, 9);
        px(ctx, x + bx + 2, y + 1, '#ded7c8', 1, 13); // bowstring
      }
      // Quiver stuffed with feathered arrows
      px(ctx, x + 20, y + 6, '#5c381f', 4, 10);
      px(ctx, x + 20, y + 2, '#d9d2c5', 1, 4);
      px(ctx, x + 22, y + 1, '#c93838', 1, 5);
      px(ctx, x + 23, y + 3, '#d9d2c5', 1, 3);
      break;
    }

    case 'archery_target': {
      drawShadow(ctx, x + 10, y + 18, 8, 3, 0.35);
      px(ctx, x + 5, y + 12, '#573b24', 2, 7);
      px(ctx, x + 13, y + 12, '#573b24', 2, 7);
      px(ctx, x + 4, y + 2, '#1c1610', 12, 12);
      px(ctx, x + 5, y + 3, '#d9c589', 10, 10); // straw butt
      px(ctx, x + 7, y + 5, '#b8252a', 6, 6); // red ring
      px(ctx, x + 9, y + 7, '#f2cf68', 2, 2); // gold bullseye
      // Embedded arrow!
      px(ctx, x + 10, y + 7, '#5c3c22', 6, 1);
      px(ctx, x + 15, y + 6, '#e6dfd0', 2, 3);
      break;
    }

    case 'lantern_post': {
      drawShadow(ctx, x + 8, y + 15, 4, 2, 0.38);
      px(ctx, x + 7, y - 10, '#3d291a', 2, 25);
      px(ctx, x + 7, y - 10, '#593c26', 6, 2);
      px(ctx, x + 11, y - 8, '#282c36', 4, 6);
      px(ctx, x + 12, y - 7, flick ? '#ffe078' : '#ffb845', 2, 4);
      break;
    }

    case 'supply_pile': {
      drawProp(ctx, 'barrel', x, y, state);
      drawProp(ctx, 'crate', x + 13, y + 2, state);
      drawProp(ctx, 'sack', x + 6, y + 9, state);
      break;
    }

    case 'green_axe_stele': {
      // Weathered stone monument carved with a Green Knight holly-crowned axe (easter egg!)
      drawShadow(ctx, x + 12, y + 20, 10, 3, 0.42);
      px(ctx, x + 4, y - 4, '#181b22', 16, 24);
      px(ctx, x + 5, y - 3, '#525866', 14, 22);
      px(ctx, x + 6, y - 2, '#646b7d', 12, 19);
      px(ctx, x + 6, y - 4, '#366141', 7, 4); // creeping ivy moss
      // Carved emerald Danish axe rune
      px(ctx, x + 11, y + 2, '#244d35', 2, 13);
      px(ctx, x + 13, y + 2, '#2ea863', 4, 6);
      px(ctx, x + 14, y + 3, '#4ae08c', 2, 4);
      px(ctx, x + 8, y + 11, '#2d5c40', 3, 2);
      break;
    }

    // ==================== HUNTING HORSE & ANIMALS ====================

    case 'horse': {
      // Saddled bay-brown hunting horse tethered to hitching post (36x28 px)
      const headBob = Math.sin(t * 1.9) > 0.55 ? 1 : 0;
      const tailSwish = Math.sin(t * 2.8) > 0.4 ? 1 : 0;
      drawShadow(ctx, x + 18, y + 23, 14, 4, 0.42);
      // Wooden hitching post & reins
      px(ctx, x + 31, y + 10, '#4d331f', 3, 14);
      px(ctx, x + 28, y + 12 + headBob, '#2e1f14', 4, 1);
      // Four sturdy legs & hooves
      for (const lx of [8, 12, 21, 25]) {
        px(ctx, x + lx, y + 15, '#472a18', 3, 8);
        px(ctx, x + lx, y + 22, '#1a1517', 3, 2);
      }
      // Flowing black tail
      px(ctx, x + 4 - tailSwish, y + 10, '#171418', 3, 9);
      // Muscular bay body
      px(ctx, x + 6, y + 7, '#1a120e', 22, 11);
      px(ctx, x + 7, y + 8, '#6e3f22', 20, 9);
      px(ctx, x + 8, y + 8, '#874f2c', 18, 4);
      // Emerald & gold noble saddlecloth + leather saddle
      px(ctx, x + 13, y + 8, '#1e7543', 9, 6);
      px(ctx, x + 13, y + 13, '#e3bd5b', 9, 1);
      px(ctx, x + 14, y + 7, '#3d2415', 7, 4);
      // Arched neck, black mane & proud head
      px(ctx, x + 23, y + 1 + headBob, '#6e3f22', 6, 9);
      px(ctx, x + 22, y + 1 + headBob, '#171418', 2, 7); // mane
      px(ctx, x + 25, y + headBob, '#7c4828', 8, 5); // snout
      px(ctx, x + 26, y - 2 + headBob, '#59321b', 2, 2); // ear
      px(ctx, x + 29, y + 2 + headBob, '#181414', 1, 1); // eye
      px(ctx, x + 32, y + 2 + headBob, '#d9cfbe', 1, 2); // blaze/muzzle
      break;
    }

    case 'hound': {
      // Resting/attentive hunting dog (18x14 px)
      const wag = Math.sin(t * 5.2 + x) > 0 ? -1 : 0;
      drawShadow(ctx, x + 9, y + 11, 7, 2, 0.35);
      px(ctx, x + 4, y + 6, '#1a1512', 10, 6);
      px(ctx, x + 5, y + 7, variant % 2 === 0 ? '#a8845c' : '#cfc2aa', 8, 4);
      px(ctx, x + 7, y + 7, '#5c3f26', 4, 2); // saddle spot
      px(ctx, x + 2, y + 5 + wag, '#8c6b48', 3, 2); // tail
      px(ctx, x + 12, y + 4, variant % 2 === 0 ? '#a8845c' : '#cfc2aa', 5, 4); // head
      px(ctx, x + 12, y + 5, '#4f3520', 2, 2); // floppy ear
      px(ctx, x + 16, y + 5, '#171414', 1, 1); // nose
      px(ctx, x + 6, y + 11, '#8c6b48', 2, 2);
      px(ctx, x + 11, y + 11, '#8c6b48', 2, 2);
      break;
    }

    case 'deer': {
      // Majestic Stag / Deer with branched antlers (28x26 px) — Day 1 of the poem!
      const graze = Math.sin(t * 0.9) > 0.72 ? 2 : 0;
      const ear = Math.sin(t * 3.1) > 0.7 ? -1 : 0;
      drawShadow(ctx, x + 14, y + 22, 10, 3, 0.38);
      // Slender legs
      for (const lx of [7, 10, 17, 20]) {
        px(ctx, x + lx, y + 15, '#5c3e26', 2, 7);
        px(ctx, x + lx, y + 21, '#1d1612', 2, 2);
      }
      // White bob-tail
      px(ctx, x + 4, y + 10, '#ebe5d8', 2, 2);
      // Warm tawny-russet body & pale belly
      px(ctx, x + 6, y + 9, '#1f1610', 16, 8);
      px(ctx, x + 7, y + 10, '#8f5f38', 14, 5);
      px(ctx, x + 8, y + 10, '#a87245', 11, 2);
      px(ctx, x + 8, y + 14, '#d9ccb2', 11, 2);
      // Graceful neck & alert head
      px(ctx, x + 18, y + 4 + graze, '#8f5f38', 4, 8);
      px(ctx, x + 20, y + 3 + graze, '#a36e42', 6, 4);
      px(ctx, x + 23, y + 4 + graze, '#171414', 1, 1); // dark eye
      px(ctx, x + 25, y + 5 + graze, '#171414', 1, 1); // nose
      px(ctx, x + 19, y + 2 + graze + ear, '#754c2a', 2, 2); // ear
      // Branched ivory-bone antlers!
      px(ctx, x + 19, y - 3 + graze, '#dfd5be', 1, 6);
      px(ctx, x + 17, y - 4 + graze, '#dfd5be', 2, 1);
      px(ctx, x + 20, y - 2 + graze, '#dfd5be', 2, 1);
      px(ctx, x + 22, y - 4 + graze, '#dfd5be', 1, 7);
      px(ctx, x + 23, y - 5 + graze, '#dfd5be', 2, 1);
      px(ctx, x + 23, y - 2 + graze, '#dfd5be', 2, 1);
      break;
    }

    case 'boar': {
      // Stocky dark-bristled Wild Boar with curved white tusks (24x18 px) — Day 2 of the poem!
      const sniff = Math.sin(t * 2.4) > 0.6 ? 1 : 0;
      drawShadow(ctx, x + 12, y + 15, 9, 3, 0.38);
      // Short sturdy legs
      for (const lx of [6, 9, 15, 18]) {
        px(ctx, x + lx, y + 12, '#241b17', 2, 4);
      }
      // Curled little tail
      px(ctx, x + 20, y + 7, '#3b2e28', 2, 2);
      // Heavy bristled body facing left toward clearing
      px(ctx, x + 4, y + 4, '#14100f', 17, 9);
      px(ctx, x + 5, y + 5, '#42332c', 15, 7);
      px(ctx, x + 6, y + 4, '#2b201c', 11, 2); // dark ridge bristles
      px(ctx, x + 7, y + 6, '#57443b', 10, 3);
      // Low head, snout & unmistakable white tusks!
      px(ctx, x + 2, y + 7 + sniff, '#3d2f28', 5, 4);
      px(ctx, x + 1, y + 8 + sniff, '#6e5046', 2, 3); // snout
      px(ctx, x + 4, y + 7 + sniff, '#140f0f', 1, 1); // eye
      px(ctx, x + 5, y + 4, '#362923', 2, 2); // ear
      px(ctx, x + 1, y + 6 + sniff, '#f5efe0', 2, 2); // curved ivory tusk!
      px(ctx, x + 0, y + 5 + sniff, '#f5efe0', 1, 2);
      break;
    }

    case 'fox': {
      // Clever Red Fox with bushy white-tipped tail (22x16 px) — Day 3 of the poem!
      const tailFlick = Math.sin(t * 2.1 + 1.5) > 0.4 ? -1 : 0;
      const blink = Math.sin(t * 1.1) > 0.94;
      drawShadow(ctx, x + 11, y + 13, 8, 2, 0.35);
      // Bushy russet tail with bright WHITE tip
      px(ctx, x + 13, y + 7 + tailFlick, '#c95224', 6, 4);
      px(ctx, x + 14, y + 7 + tailFlick, '#e06734', 4, 2);
      px(ctx, x + 18, y + 7 + tailFlick, '#f5f2eb', 3, 3); // white tail tip!
      // Dark slender legs (seated/alert pose)
      px(ctx, x + 6, y + 9, '#241916', 2, 4);
      px(ctx, x + 9, y + 9, '#241916', 2, 4);
      px(ctx, x + 12, y + 10, '#241916', 2, 3);
      // Bright orange-red coat & white chest
      px(ctx, x + 6, y + 6, '#c74f20', 8, 5);
      px(ctx, x + 7, y + 6, '#e36934', 6, 2);
      px(ctx, x + 5, y + 7, '#f2ede2', 3, 3); // fluffy white chest
      // Pointed triangular head & ears
      px(ctx, x + 3, y + 3, '#d45826', 6, 4);
      px(ctx, x + 1, y + 5, '#d45826', 3, 2); // pointed muzzle
      px(ctx, x + 1, y + 5, '#171312', 1, 1); // black nose
      px(ctx, x + 3, y + 6, '#f2ede2', 3, 1); // white cheek
      px(ctx, x + 4, y + 1, '#261814', 2, 2); // dark-tipped ear
      px(ctx, x + 7, y + 1, '#261814', 2, 2);
      if (!blink) {
        px(ctx, x + 4, y + 4, '#141212', 1, 1);
      }
      break;
    }

    case 'fence_h': {
      px(ctx, x, y + 5, '#47301e', 32, 2);
      px(ctx, x, y + 10, '#47301e', 32, 2);
      for (const fx of [2, 15, 28]) {
        px(ctx, x + fx, y + 2, '#5e4028', 3, 12);
      }
      break;
    }

    default:
      break;
  }
}

/** Draw a flickering medieval wall torch mounted on a wall facade */
export function drawWallTorch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  phase = 0
): void {
  const f = Math.sin(time * 12 + phase) > 0 ? 1 : 0;
  const f2 = Math.cos(time * 9 + phase * 1.7) > 0.2 ? 1 : 0;
  // Iron bracket
  px(ctx, x - 2, y + 1, '#2a2e38', 4, 2);
  px(ctx, x - 1, y - 2, '#573b24', 2, 6);
  // Flame
  px(ctx, x - 2, y - 5 + f, '#e85a1c', 4, 4);
  px(ctx, x - 1, y - 7 + f2, '#ffa82e', 2, 5);
  px(ctx, x - 1, y - 5, '#fff08a', 2, 2);
}

/** Generate crisp base64 data URLs for pixel-art UI icons (Key, Green Sash, Pentangle Shield) */
export function buildUiIcons(): {
  keyGold: string;
  keyDim: string;
  sash: string;
  sashDim: string;
  shield: string;
} {
  const makeKey = (lit: boolean) => {
    const [c, ctx] = makeCanvas(14, 14);
    const out = lit ? '#1a1408' : '#151821';
    const body = lit ? '#e8c15a' : '#3a4050';
    const hi = lit ? '#fff2a6' : '#4a5266';
    const gem = lit ? '#36db7e' : '#262b36';
    // Ring bow
    px(ctx, 2, 3, out, 6, 7);
    px(ctx, 3, 4, body, 4, 5);
    px(ctx, 3, 4, hi, 4, 1);
    px(ctx, 4, 5, gem, 2, 3);
    // Shaft & teeth
    px(ctx, 7, 5, out, 6, 3);
    px(ctx, 7, 6, body, 5, 1);
    px(ctx, 9, 7, out, 2, 3);
    px(ctx, 9, 7, body, 1, 2);
    px(ctx, 11, 7, out, 2, 4);
    px(ctx, 11, 7, body, 1, 3);
    return c.toDataURL();
  };

  const makeSash = (lit: boolean) => {
    const [c, ctx] = makeCanvas(16, 14);
    const col = lit ? '#22a65c' : '#353b4a';
    const hi = lit ? '#52eb94' : '#454c5e';
    const gold = lit ? '#f2cf68' : '#4a5263';
    px(ctx, 1, 4, '#11161b', 14, 6);
    px(ctx, 2, 5, col, 12, 4);
    px(ctx, 2, 5, hi, 12, 1);
    px(ctx, 2, 8, gold, 12, 1);
    // Knot & dangling fringe tails
    px(ctx, 6, 4, col, 4, 6);
    px(ctx, 5, 9, col, 2, 4);
    px(ctx, 5, 12, gold, 2, 1);
    px(ctx, 9, 9, col, 2, 4);
    px(ctx, 9, 12, gold, 2, 1);
    return c.toDataURL();
  };

  const [sc, sctx] = makeCanvas(15, 16);
  drawPentangleShield(sctx, 2, 2);

  return {
    keyGold: makeKey(true),
    keyDim: makeKey(false),
    sash: makeSash(true),
    sashDim: makeSash(false),
    shield: sc.toDataURL(),
  };
}

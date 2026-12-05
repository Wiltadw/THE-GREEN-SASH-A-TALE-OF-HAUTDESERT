function rect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

export function renderCastleExteriorVista(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  warmDawn = false
): void {
  ctx.imageSmoothingEnabled = false;

  // 1. Pixel-banded medieval sky
  const skyBands = warmDawn
    ? ['#1d2838', '#26364a', '#354a5c', '#4e6163', '#7a7a62', '#a88f60', '#c9a166']
    : ['#0b0e18', '#111626', '#161e32', '#1d273f', '#24314a', '#2c3d54', '#374c5f'];

  const horizonY = Math.floor(h * 0.66);
  const bandH = Math.ceil(horizonY / skyBands.length);
  for (let i = 0; i < skyBands.length; i++) {
    rect(ctx, 0, i * bandH, w, bandH + 1, skyBands[i]);
    // Crisp 1px dither stripe along band seam
    if (i > 0) {
      ctx.fillStyle = skyBands[i];
      for (let dx = (i % 2) * 2; dx < w; dx += 4) {
        ctx.fillRect(dx, i * bandH - 1, 2, 1);
      }
    }
  }

  // 2. Subtle twinkling stars
  if (!warmDawn) {
    for (let i = 0; i < 42; i++) {
      const sx = Math.floor(((i * 97.3 + 23) % 100) * 0.01 * w);
      const sy = Math.floor(((i * 53.7 + 7) % 100) * 0.01 * (horizonY * 0.72));
      const tw = Math.sin(time * (1.2 + (i % 4) * 0.5) + i * 2.1);
      if (tw > -0.25) {
        rect(ctx, sx, sy, 1, 1, tw > 0.6 ? '#eef2ff' : '#8598bd');
      }
    }
  }

  // 3. Pale winter moon / golden dawn sun
  const moonX = Math.floor(w * 0.76);
  const moonY = Math.floor(h * (warmDawn ? 0.34 : 0.22));
  const halo = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, warmDawn ? 90 : 62);
  if (warmDawn) {
    halo.addColorStop(0, 'rgba(255, 224, 150, 0.42)');
    halo.addColorStop(0.5, 'rgba(235, 178, 92, 0.14)');
    halo.addColorStop(1, 'rgba(235, 178, 92, 0)');
  } else {
    halo.addColorStop(0, 'rgba(190, 215, 245, 0.34)');
    halo.addColorStop(0.5, 'rgba(120, 155, 200, 0.1)');
    halo.addColorStop(1, 'rgba(120, 155, 200, 0)');
  }
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, horizonY + 20);

  // Pixel disk
  const mr = warmDawn ? 13 : 11;
  for (let dy = -mr; dy <= mr; dy++) {
    const span = Math.round(Math.sqrt(mr * mr - dy * dy));
    rect(
      ctx,
      moonX - span,
      moonY + dy,
      span * 2,
      1,
      warmDawn ? '#ffe9ad' : '#dce6f5'
    );
  }
  if (!warmDawn) {
    rect(ctx, moonX - 4, moonY - 3, 3, 2, '#bccade');
    rect(ctx, moonX + 2, moonY + 2, 4, 3, '#c5d2e6');
  }

  // 4. Slowly drifting pixel clouds
  const drawCloud = (cx: number, cy: number, cw: number, ch: number, col: string, hi: string) => {
    const wx = ((cx % (w + cw + 60)) + (w + cw + 60)) % (w + cw + 60) - cw - 20;
    rect(ctx, wx, cy, cw, ch, col);
    rect(ctx, wx + 6, cy - 3, cw - 14, 4, col);
    rect(ctx, wx + 12, cy - 5, cw - 28, 3, hi);
    rect(ctx, wx + 4, cy + ch - 2, cw - 8, 2, warmDawn ? '#665f5c' : '#1b2436');
  };
  const cCol = warmDawn ? 'rgba(218, 189, 146, 0.34)' : 'rgba(64, 82, 110, 0.42)';
  const cHi = warmDawn ? 'rgba(255, 232, 186, 0.42)' : 'rgba(96, 120, 152, 0.44)';
  drawCloud(time * 2.1 + 30, h * 0.18, 68, 7, cCol, cHi);
  drawCloud(time * 1.4 + 190, h * 0.29, 86, 8, cCol, cHi);
  drawCloud(time * 2.7 + 310, h * 0.14, 54, 6, cCol, cHi);
  drawCloud(time * 1.1 + 85, h * 0.38, 102, 7, cCol, cHi);

  // 5. Distant mountain & misty ridge silhouettes
  for (let x = 0; x < w; x += 2) {
    const m1 =
      Math.sin(x * 0.014 + 0.6) * 18 +
      Math.sin(x * 0.037) * 8 +
      Math.cos(x * 0.008) * 12;
    const my1 = Math.floor(horizonY - 22 + m1);
    rect(ctx, x, my1, 2, h - my1, warmDawn ? '#2c3c3e' : '#182233');

    const m2 = Math.sin(x * 0.022 + 2.1) * 12 + Math.cos(x * 0.048) * 5;
    const my2 = Math.floor(horizonY - 6 + m2);
    rect(ctx, x, my2, 2, h - my2, warmDawn ? '#22332c' : '#141c28');
  }

  // 6. HAUTDESERT CASTLE rising proudly on the central rocky crag!
  const cx = Math.floor(w * 0.5);
  const baseY = Math.floor(h * 0.68);
  const swayFlag = Math.sin(time * 3.8) > 0 ? 1 : 0;
  const flick = Math.sin(time * 11.5) > 0 ? 1 : 0;

  // Rocky crag cliff beneath castle
  for (let r = 0; r < 28; r++) {
    const span = 128 + r * 3 + Math.round(Math.sin(r * 0.7) * 5);
    rect(
      ctx,
      cx - span / 2,
      baseY - 6 + r,
      span,
      1,
      r < 8 ? '#232833' : r < 18 ? '#1b1f29' : '#151921'
    );
  }
  // Subtle moonlit rock facets
  rect(ctx, cx - 56, baseY, 18, 5, '#343b4a');
  rect(ctx, cx + 32, baseY + 4, 22, 6, '#303745');

  const drawSpire = (
    tx: number,
    topY: number,
    tw: number,
    th: number,
    roofH: number,
    windows: Array<[number, number]>,
    hasFlag = false
  ) => {
    // Stone tower shaft
    rect(ctx, tx, topY, tw, th, '#272c38');
    rect(ctx, tx + 1, topY, Math.max(2, Math.floor(tw * 0.35)), th, '#353c4c'); // moonlit left bevel
    rect(ctx, tx + tw - Math.max(2, Math.floor(tw * 0.28)), topY, Math.max(2, Math.floor(tw * 0.28)), th, '#1b1f29');
    // Subtle brick lines
    for (let by = topY + 6; by < topY + th; by += 7) {
      rect(ctx, tx + 2, by, tw - 4, 1, 'rgba(16,18,26,0.45)');
    }
    // Crenellated parapet collar
    rect(ctx, tx - 2, topY - 2, tw + 4, 4, '#3d4557');
    for (let bx = tx - 2; bx < tx + tw + 2; bx += 4) {
      rect(ctx, bx, topY - 4, 2, 2, '#4b5469');
    }
    // Steep gothic slate roof spire
    for (let r = 0; r < roofH; r++) {
      const rw = Math.max(2, Math.round(((r + 1) / roofH) * (tw + 4)));
      const rx = tx + Math.floor(tw / 2) - Math.floor(rw / 2);
      rect(ctx, rx, topY - 4 - roofH + r, rw, 1, r % 4 === 0 ? '#24343c' : '#1a262e');
      if (rw > 3) rect(ctx, rx, topY - 4 - roofH + r, Math.ceil(rw * 0.32), 1, '#2f454d');
    }
    // Glowing amber gothic windows
    for (const [wx, wy] of windows) {
      rect(ctx, tx + wx - 1, topY + wy - 1, 5, 8, '#141720');
      rect(ctx, tx + wx, topY + wy, 3, 6, '#e89535');
      rect(ctx, tx + wx + 1, topY + wy + 1, 1, 4, flick ? '#ffe68c' : '#ffcf5e');
    }
    // Heraldic emerald & gold fluttering banner atop spire!
    if (hasFlag) {
      const fx = tx + Math.floor(tw / 2);
      const fy = topY - 4 - roofH - 11;
      rect(ctx, fx, fy, 1, 11, '#c79a3b');
      rect(ctx, fx + 1, fy + 1, 5, 4, '#1f8f50');
      rect(ctx, fx + 6, fy + 1 + swayFlag, 5, 3, '#2ab366');
      rect(ctx, fx + 11, fy + 2 + swayFlag, 2, 2, '#e8c460');
      rect(ctx, fx + 2, fy + 2, 3, 1, '#f2cf68');
    }
  };

  // Back tall inner keep & spires (inspired by classic Arthurian Hautdesert description — soaring pinnacles!)
  drawSpire(cx - 26, baseY - 96, 14, 58, 22, [[5, 14], [5, 32]], true);
  drawSpire(cx + 12, baseY - 92, 14, 54, 20, [[5, 12], [5, 30]], true);
  // Central Sovereign Keep
  drawSpire(cx - 14, baseY - 108, 28, 72, 28, [[7, 14], [18, 14], [12, 32], [7, 46], [18, 46]], true);
  // Subtle stained-glass emerald rose window in central keep!
  rect(ctx, cx - 4, baseY - 82, 8, 8, '#151821');
  rect(ctx, cx - 3, baseY - 81, 6, 6, '#2aa862');
  rect(ctx, cx - 1, baseY - 79, 2, 2, '#f5d97a');

  // Main curtain wall body
  rect(ctx, cx - 64, baseY - 52, 128, 48, '#232834');
  rect(ctx, cx - 62, baseY - 50, 124, 44, '#2d3342');
  for (let by = baseY - 46; by < baseY - 6; by += 6) {
    rect(ctx, cx - 62, by, 124, 1, '#202430');
  }
  // Curtain battlements
  for (let bx = cx - 64; bx < cx + 64; bx += 6) {
    rect(ctx, bx, baseY - 56, 4, 4, '#434b5e');
    rect(ctx, bx, baseY - 56, 4, 1, '#58627a');
  }
  // Glowing curtain hall windows
  for (const wx of [cx - 46, cx - 34, cx + 31, cx + 43]) {
    rect(ctx, wx - 1, baseY - 40, 5, 11, '#141720');
    rect(ctx, wx, baseY - 39, 3, 9, '#de8a2f');
    rect(ctx, wx + 1, baseY - 37, 1, 5, '#ffe078');
  }

  // Flanking outer bastion towers
  drawSpire(cx - 72, baseY - 70, 18, 66, 18, [[7, 16], [7, 36]], false);
  drawSpire(cx + 54, baseY - 70, 18, 66, 18, [[7, 16], [7, 36]], false);
  // Gatehouse twin turrets
  drawSpire(cx - 22, baseY - 68, 12, 64, 14, [[4, 18]], false);
  drawSpire(cx + 10, baseY - 68, 12, 64, 14, [[4, 18]], false);

  // Grand arched barbican entrance gate
  rect(ctx, cx - 10, baseY - 34, 20, 30, '#12141c');
  rect(ctx, cx - 12, baseY - 36, 24, 3, '#4c5468');
  rect(ctx, cx - 8, baseY - 30, 16, 26, '#3d2819'); // oak gate
  // Raised portcullis teeth
  for (let gx = cx - 7; gx <= cx + 6; gx += 3) {
    rect(ctx, gx, baseY - 32, 1, 9, '#576075');
  }
  // Heraldic green banner shield above gate
  rect(ctx, cx - 3, baseY - 46, 6, 7, '#1d7a47');
  rect(ctx, cx - 2, baseY - 44, 4, 3, '#e8c460');

  // Blazing flickering torches flanking the main gate!
  for (const tx of [cx - 15, cx + 14]) {
    const tGlow = ctx.createRadialGradient(tx, baseY - 19, 1, tx, baseY - 19, 24 + flick * 3);
    tGlow.addColorStop(0, 'rgba(255, 178, 72, 0.55)');
    tGlow.addColorStop(0.5, 'rgba(255, 118, 38, 0.16)');
    tGlow.addColorStop(1, 'rgba(255, 100, 20, 0)');
    ctx.fillStyle = tGlow;
    ctx.fillRect(tx - 28, baseY - 47, 56, 56);

    rect(ctx, tx, baseY - 17, 2, 6, '#382516');
    rect(ctx, tx - 1, baseY - 21 + flick, 4, 4, '#eb601e');
    rect(ctx, tx, baseY - 23 + (1 - flick), 2, 4, '#ffba38');
    rect(ctx, tx, baseY - 21, 2, 2, '#fff29c');
  }

  // 7. Rolling dark pine hillside & winding approach road
  rect(ctx, 0, baseY + 12, w, h - baseY, warmDawn ? '#1b2b22' : '#0f161b');
  // Winding cobblestone road receding to the castle gate
  for (let ry = 0; ry < h - baseY; ry++) {
    const t = ry / Math.max(1, h - baseY);
    const rw = 12 + t * 52;
    const rx = cx + Math.sin(t * 3.1) * 18 - rw / 2;
    rect(ctx, rx, baseY - 4 + ry, rw, 1, warmDawn ? '#3d4147' : '#252a34');
    if (ry % 4 === 0) {
      rect(ctx, rx + 3, baseY - 4 + ry, rw - 6, 1, warmDawn ? '#4e5259' : '#303744');
    }
  }

  // Distant subtle silhouette of a Stag watching from the left misty ridge!
  const stagX = Math.floor(w * 0.19);
  const stagY = baseY + 6;
  rect(ctx, stagX, stagY, 8, 4, '#0c1117');
  rect(ctx, stagX + 1, stagY + 4, 1, 4, '#0c1117');
  rect(ctx, stagX + 6, stagY + 4, 1, 4, '#0c1117');
  rect(ctx, stagX + 6, stagY - 4, 2, 4, '#0c1117');
  rect(ctx, stagX + 7, stagY - 5, 3, 2, '#0c1117');
  rect(ctx, stagX + 6, stagY - 8, 1, 3, '#0c1117'); // antlers
  rect(ctx, stagX + 8, stagY - 8, 1, 3, '#0c1117');

  // 8. Midground & foreground swaying winter pine silhouettes framing the castle
  const drawBgPine = (pxX: number, py: number, size: number, col: string) => {
    const sw = Math.round(Math.sin(time * 1.1 + pxX * 0.05) * (size > 24 ? 1.2 : 0.6));
    for (let r = 0; r < size; r++) {
      const frac = r / size;
      const tierMod = ((r % Math.max(4, Math.floor(size / 4))) / Math.max(4, size / 4)) * 0.45;
      const swx = Math.round(sw * (1 - frac));
      const rw = Math.max(1, Math.round((frac * 0.8 + tierMod * frac) * size * 0.95));
      rect(ctx, pxX - rw / 2 + swx, py - size + r, rw, 1, col);
    }
    rect(ctx, pxX - 1, py, 3, 8, '#090c10');
  };

  for (let x = 8; x < w; x += 22) {
    if (Math.abs(x - cx) < 62) continue;
    const ph = 24 + ((x * 13) % 18);
    drawBgPine(x, baseY + 18 + (x % 7), ph, warmDawn ? '#15241b' : '#0e161c');
  }
  // Closer framing pines along extreme left & right
  const fgCol = warmDawn ? '#0e1913' : '#080c10';
  for (const [fx, fy, fh] of [
    [14, h + 2, 68],
    [42, h + 4, 54],
    [68, h + 6, 40],
    [w - 16, h + 2, 72],
    [w - 46, h + 4, 52],
    [w - 74, h + 6, 38],
  ]) {
    drawBgPine(fx, fy, fh, fgCol);
  }

  // 9. Drifting layered valley fog ribbons
  for (let f = 0; f < 5; f++) {
    const fy = baseY + 2 + f * 9;
    const speed = (f % 2 === 0 ? 1 : -0.7) * (3.5 + f * 1.2);
    const fx = ((time * speed + f * 95) % (w + 180)) - 90;
    ctx.fillStyle = warmDawn
      ? `rgba(235, 224, 196, ${0.06 + (f % 2) * 0.03})`
      : `rgba(155, 180, 210, ${0.055 + (f % 2) * 0.03})`;
    ctx.fillRect(Math.floor(fx), Math.floor(fy), 160, 6);
    ctx.fillRect(Math.floor(fx + 220), Math.floor(fy + 3), 130, 5);
  }

  // 10. Drifting torch sparks & soft falling winter snow motes
  for (let i = 0; i < 36; i++) {
    const sx =
      ((i * 41.3 + time * (4 + (i % 3) * 2) + Math.sin(time + i) * 6) % w + w) % w;
    const sy = ((i * 29.7 + time * (7 + (i % 4) * 3)) % h + h) % h;
    ctx.fillStyle = warmDawn ? 'rgba(255, 240, 196, 0.35)' : 'rgba(218, 232, 248, 0.36)';
    ctx.fillRect(Math.floor(sx), Math.floor(sy), 1, 1);
  }
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -15 : 14;
    const age = (time * 1.1 + i * 0.43) % 1;
    const ex = cx + side + Math.sin(time * 5 + i) * 3;
    const ey = baseY - 22 - age * 22;
    ctx.fillStyle = `rgba(255, 195, 92, ${(1 - age) * 0.75})`;
    ctx.fillRect(Math.floor(ex), Math.floor(ey), 1, 1);
  }

  // 11. Subtle cinematic edge vignette
  const vig = ctx.createRadialGradient(cx, h * 0.48, w * 0.22, cx, h * 0.5, w * 0.68);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(6, 7, 12, 0.58)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

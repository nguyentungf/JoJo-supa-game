/**
 * Pixel-Crisp Canvas2D Primitives (640x360, Zero-AA, Zero-Blur).
 * Rasterizes shapes via integer fillRect spans and Bresenham pixels
 * so Canvas2D never emits soft vector anti-aliased edges.
 */

const TAU = Math.PI * 2;

const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

export function snap(v: number): number {
  return Math.round(v);
}

/**
 * Deterministic 4x4 Bayer ordered dither check at integer pixel grid (x, y).
 * strength in [0..1]: 1 keeps all pixels, 0 drops all pixels.
 */
export function bayerKeep(x: number, y: number, strength: number): boolean {
  if (strength >= 0.999) return true;
  if (strength <= 0.001) return false;
  const level = Math.round(strength * 16);
  const bx = ((Math.floor(x) % 4) + 4) % 4;
  const by = ((Math.floor(y) % 4) + 4) % 4;
  return BAYER_4[by][bx] < level;
}

/**
 * Hash deterministic pseudo-random in [0, 1) from integer seed values.
 */
export function hash01(seedA: number, seedB = 0, seedC = 0): number {
  let h =
    Math.imul(seedA | 0, 374761393) +
    Math.imul(seedB | 0, 668265263) +
    Math.imul(seedC | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

export function drawPixelRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  ditherStrength = 1
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const iw = Math.round(w);
  const ih = Math.round(h);
  if (iw <= 0 || ih <= 0) return;

  ctx.fillStyle = color;
  if (ditherStrength >= 0.999) {
    ctx.fillRect(ix, iy, iw, ih);
    return;
  }

  for (let py = iy; py < iy + ih; py += 2) {
    for (let px = ix; px < ix + iw; px += 2) {
      if (bayerKeep(px >> 1, py >> 1, ditherStrength)) {
        ctx.fillRect(px, py, Math.min(2, ix + iw - px), Math.min(2, iy + ih - py));
      }
    }
  }
}

export function drawPixelBlock(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
  ditherStrength = 1
): void {
  const s = Math.max(1, Math.round(size));
  const half = Math.floor(s / 2);
  drawPixelRect(ctx, Math.round(cx) - half, Math.round(cy) - half, s, s, color, ditherStrength);
}

/**
 * Integer Bresenham line with square pixel brush of size `thickness`.
 */
export function drawPixelLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  thickness = 1,
  ditherStrength = 1
): void {
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const t = Math.max(1, Math.round(thickness));
  const half = Math.floor(t / 2);

  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;

  ctx.fillStyle = color;
  while (true) {
    if (ditherStrength >= 0.999 || bayerKeep(ix0, iy0, ditherStrength)) {
      ctx.fillRect(ix0 - half, iy0 - half, t, t);
    }
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      ix0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      iy0 += sy;
    }
  }
}

/**
 * Crisp integer-scanline filled ellipse.
 */
export function fillPixelEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  ditherStrength = 1
): void {
  const icx = Math.round(cx);
  const icy = Math.round(cy);
  const irx = Math.max(1, Math.round(rx));
  const iry = Math.max(1, Math.round(ry));

  ctx.fillStyle = color;
  for (let dy = -iry; dy <= iry; dy++) {
    const ny = dy / iry;
    const span = Math.round(irx * Math.sqrt(Math.max(0, 1 - ny * ny)));
    if (span <= 0) continue;
    const py = icy + dy;
    if (ditherStrength >= 0.999) {
      ctx.fillRect(icx - span, py, span * 2, 1);
    } else {
      for (let px = icx - span; px < icx + span; px += 2) {
        if (bayerKeep(px >> 1, py >> 1, ditherStrength)) {
          ctx.fillRect(px, py, Math.min(2, icx + span - px), 1);
        }
      }
    }
  }
}

export function fillPixelCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  ditherStrength = 1
): void {
  fillPixelEllipse(ctx, cx, cy, radius, radius, color, ditherStrength);
}

/**
 * Crisp integer-scanline filled triangle.
 */
export function fillPixelTriangle(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  color: string,
  ditherStrength = 1
): void {
  const pts = [
    { x: Math.round(ax), y: Math.round(ay) },
    { x: Math.round(bx), y: Math.round(by) },
    { x: Math.round(cx), y: Math.round(cy) },
  ].sort((p1, p2) => p1.y - p2.y);

  const [p0, p1, p2] = pts;
  const totalH = p2.y - p0.y;
  if (totalH <= 0) {
    const minX = Math.min(p0.x, p1.x, p2.x);
    const maxX = Math.max(p0.x, p1.x, p2.x);
    drawPixelRect(ctx, minX, p0.y, Math.max(1, maxX - minX + 1), 1, color, ditherStrength);
    return;
  }

  ctx.fillStyle = color;
  for (let y = p0.y; y <= p2.y; y++) {
    const secondHalf = y > p1.y || p1.y === p0.y;
    const segH = secondHalf ? p2.y - p1.y : p1.y - p0.y;
    const alpha = (y - p0.y) / totalH;
    const beta = segH === 0 ? 0 : (y - (secondHalf ? p1.y : p0.y)) / segH;

    let xA = Math.round(p0.x + (p2.x - p0.x) * alpha);
    let xB = secondHalf
      ? Math.round(p1.x + (p2.x - p1.x) * beta)
      : Math.round(p0.x + (p1.x - p0.x) * beta);
    if (xA > xB) [xA, xB] = [xB, xA];
    const width = Math.max(1, xB - xA + 1);
    if (ditherStrength >= 0.999) {
      ctx.fillRect(xA, y, width, 1);
    } else {
      for (let px = xA; px < xA + width; px += 2) {
        if (bayerKeep(px >> 1, y >> 1, ditherStrength)) {
          ctx.fillRect(px, y, Math.min(2, xA + width - px), 1);
        }
      }
    }
  }
}

export function fillPixelQuad(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
  color: string,
  ditherStrength = 1
): void {
  fillPixelTriangle(ctx, ax, ay, bx, by, cx, cy, color, ditherStrength);
  fillPixelTriangle(ctx, ax, ay, cx, cy, dx, dy, color, ditherStrength);
}

/**
 * Outward spike ray: wide base at `startRadius`, sharp tip at `endRadius`.
 */
export function drawOutwardRay(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  startRadius: number,
  endRadius: number,
  halfWidth: number,
  color: string,
  ditherStrength = 1
): void {
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const px = -uy;
  const py = ux;
  const hw = Math.max(1, Math.round(halfWidth));

  fillPixelTriangle(
    ctx,
    cx + ux * startRadius + px * hw,
    cy + uy * startRadius + py * hw,
    cx + ux * endRadius,
    cy + uy * endRadius,
    cx + ux * startRadius - px * hw,
    cy + uy * startRadius - py * hw,
    color,
    ditherStrength
  );
}

/**
 * Converging anime speedline (Shuchusen): wide base at outer `endRadius`,
 * razor tip pointing INWARD toward `startRadius`.
 */
export function drawConvergingRay(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  startRadius: number,
  endRadius: number,
  outerHalfWidth: number,
  color: string,
  ditherStrength = 1
): void {
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const px = -uy;
  const py = ux;
  const hw = Math.max(1, Math.round(outerHalfWidth));

  fillPixelTriangle(
    ctx,
    cx + ux * startRadius,
    cy + uy * startRadius,
    cx + ux * endRadius + px * hw,
    cy + uy * endRadius + py * hw,
    cx + ux * endRadius - px * hw,
    cy + uy * endRadius - py * hw,
    color,
    ditherStrength
  );
}

/**
 * Segmented pixel shockwave ring.
 */
export function drawSegmentedPixelRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  thickness: number,
  color: string,
  segments = 24,
  gapRatio = 0.18,
  phase = 0,
  ditherStrength = 1
): void {
  if (rx <= 0 || ry <= 0) return;
  const innerRx = Math.max(1, rx - thickness);
  const innerRy = Math.max(1, ry - thickness);
  const step = TAU / segments;
  const gap = step * gapRatio;

  for (let i = 0; i < segments; i++) {
    const a = phase + i * step + gap * 0.5;
    const b = phase + (i + 1) * step - gap * 0.5;
    if (b <= a) continue;
    fillPixelQuad(
      ctx,
      cx + innerRx * Math.cos(a),
      cy + innerRy * Math.sin(a),
      cx + rx * Math.cos(a),
      cy + ry * Math.sin(a),
      cx + rx * Math.cos(b),
      cy + ry * Math.sin(b),
      cx + innerRx * Math.cos(b),
      cy + innerRy * Math.sin(b),
      color,
      ditherStrength
    );
  }
}

/**
 * Deterministic radial particles that expand smoothly across frames (zero random teleport).
 */
export function drawRadialParticles(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  count: number,
  minRadius: number,
  maxRadius: number,
  progress: number,
  palette: readonly string[],
  blockSize = 2,
  seed = 42,
  ditherStrength = 1
): void {
  for (let i = 0; i < count; i++) {
    const angle = (TAU * i) / count + (hash01(seed, i, 1) - 0.5) * 0.35;
    const speedFactor = 0.6 + hash01(seed, i, 2) * 0.4;
    const dist = minRadius + (maxRadius - minRadius) * progress * speedFactor;
    const px = Math.round(cx + Math.cos(angle) * dist);
    const py = Math.round(cy + Math.sin(angle) * dist);
    drawPixelBlock(
      ctx,
      px,
      py,
      blockSize,
      palette[i % palette.length],
      ditherStrength
    );
  }
}

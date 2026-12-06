import type { ProceduralVfxRenderer } from '../VfxTypes';
import {
  drawConvergingRay,
  drawOutwardRay,
  drawPixelBlock,
  drawPixelLine,
  drawPixelRect,
  drawRadialParticles,
  drawSegmentedPixelRing,
  fillPixelCircle,
  fillPixelEllipse,
  fillPixelTriangle,
  hash01,
} from '../PixelPrimitives';

const TAU = Math.PI * 2;

export const renderHitLight: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
  progress,
}) => {
  const [white, pale, orange] = spec.palette;
  const cx = 32;
  const cy = 32;
  const dither = frame >= 4 ? 0.45 : frame >= 3 ? 0.75 : 1;

  if (frame < 4) {
    const reach = 12 + frame * 5;
    for (let i = 0; i < 4; i++) {
      const angle = (i * TAU) / 4;
      drawOutwardRay(ctx, cx, cy, angle, 2, reach, Math.max(2, 5 - frame), orange, dither);
      drawOutwardRay(ctx, cx, cy, angle, 2, reach - 4, Math.max(1, 3 - frame), pale, dither);
    }
    drawSegmentedPixelRing(ctx, cx, cy, 8 + frame * 5, 8 + frame * 5, 2, orange, 16, 0.22, 0, dither);
    drawPixelBlock(ctx, cx, cy, 6 - frame, white, 1);
  }
  drawRadialParticles(ctx, cx, cy, 10, 6, 26, progress, spec.palette, 2, 101, dither);
};

export const renderHitMedium: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
  progress,
}) => {
  const [white, yellow, orange] = spec.palette;
  const cx = 48;
  const cy = 48;
  const dither = frame >= 6 ? 0.42 : frame >= 4 ? 0.75 : 1;

  if (frame < 2) {
    fillPixelCircle(ctx, cx, cy, 12 + frame * 3, orange);
    fillPixelCircle(ctx, cx, cy, 8 + frame * 2, yellow);
    fillPixelCircle(ctx, cx, cy, 5, white);
  } else {
    const rx = 14 + frame * 4;
    const ry = 10 + frame * 3;
    drawSegmentedPixelRing(ctx, cx, cy, rx, ry, 3, orange, 20, 0.16, frame * 0.08, dither);
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6 + Math.PI / 6;
      drawOutwardRay(
        ctx,
        cx,
        cy,
        a,
        4 + frame,
        16 + frame * 4,
        Math.max(1, 4 - Math.floor(frame / 2)),
        i % 2 === 0 ? white : yellow,
        dither
      );
    }
  }
  drawRadialParticles(ctx, cx, cy, 12, 10, 40, progress, spec.palette, 2, 202, dither);
};

export const renderHitHeavy: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
  progress,
}) => {
  const [white, yellow, red] = spec.palette;
  const cx = 64;
  const cy = 64;
  const dither = frame >= 9 ? 0.35 : frame >= 7 ? 0.68 : 1;

  if (frame < 8) {
    const reach = Math.min(58, 22 + frame * 6);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      drawOutwardRay(ctx, cx, cy, a, 2, reach, Math.max(3, 9 - frame), red, dither);
      drawOutwardRay(ctx, cx, cy, a, 2, reach - 7, Math.max(2, 6 - frame), yellow, dither);
    }
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * TAU) / 8;
      drawOutwardRay(ctx, cx, cy, a, 8, reach * 0.72, Math.max(1, 5 - Math.floor(frame / 2)), yellow, dither);
    }
    const r = Math.max(4, 13 - frame);
    fillPixelCircle(ctx, cx, cy, r + 3, red, dither);
    fillPixelCircle(ctx, cx, cy, r, white, dither);
  } else {
    const ringR = 40 + (frame - 8) * 4;
    drawSegmentedPixelRing(ctx, cx, cy, ringR, ringR, 4, red, 16, 0.35, frame * 0.06, dither);
    drawSegmentedPixelRing(ctx, cx, cy, ringR - 5, ringR - 5, 2, yellow, 16, 0.4, -frame * 0.06, dither);
  }
  drawRadialParticles(ctx, cx, cy, 16, 14, 54, progress, spec.palette, 2, 303, dither);
};

export const renderHitCounter: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
  progress,
}) => {
  const [white, cyan, red] = spec.palette;
  const cx = 80;
  const cy = 80;
  const dither = frame >= 11 ? 0.32 : frame >= 8 ? 0.62 : 1;

  if (frame < 9) {
    const reach = Math.min(72, 24 + frame * 6);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      drawOutwardRay(ctx, cx, cy, a, 3, reach, Math.max(2, 10 - frame), red, dither);
      drawOutwardRay(ctx, cx, cy, a, 3, reach - 6, Math.max(1, 5 - Math.floor(frame / 2)), white, dither);
    }
    drawPixelBlock(ctx, cx, cy, 8, white, dither);
  }

  drawSegmentedPixelRing(
    ctx,
    cx,
    cy,
    Math.min(72, 16 + frame * 4),
    Math.min(72, 16 + frame * 4),
    3,
    cyan,
    24,
    0.15,
    frame * 0.07,
    dither
  );
  drawSegmentedPixelRing(
    ctx,
    cx,
    cy,
    Math.min(68, 10 + frame * 4.5),
    Math.min(68, 10 + frame * 4.5),
    3,
    red,
    20,
    0.18,
    -frame * 0.08,
    dither
  );

  // Jagged JoJo counter bolts
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6 + 0.3;
    const r = Math.min(50, 16 + frame * 3);
    const p0x = cx + Math.cos(a) * r;
    const p0y = cy + Math.sin(a) * r;
    const p1x = cx + Math.cos(a + 0.1) * (r + 9);
    const p1y = cy + Math.sin(a + 0.1) * (r + 9);
    const p2x = cx + Math.cos(a - 0.05) * (r + 18);
    const p2y = cy + Math.sin(a - 0.05) * (r + 18);
    const col = i % 2 === 0 ? cyan : white;
    drawPixelLine(ctx, p0x, p0y, p1x, p1y, col, 2, dither);
    drawPixelLine(ctx, p1x, p1y, p2x, p2y, col, 2, dither);
  }
  drawRadialParticles(ctx, cx, cy, 16, 16, 68, progress, spec.palette, 2, 404, dither);
};

export const renderBlockGuard: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
}) => {
  const [white, blue, violet] = spec.palette;
  const cx = 40;
  const cy = 48;
  const dither = frame >= 6 ? 0.42 : frame >= 4 ? 0.72 : 1;

  // Bounded inside 80x96 without clipping top/bottom tips
  const rings: Array<[number, number, string, number]> = [
    [16, 26, blue, 3],
    [20 + Math.min(12, frame * 2), 29 + Math.min(13, frame * 2), violet, 2],
  ];

  for (const [rx, ry, col, width] of rings) {
    const pts = [
      [cx, cy - ry],
      [cx + rx, cy - Math.round(ry * 0.5)],
      [cx + rx, cy + Math.round(ry * 0.5)],
      [cx, cy + ry],
      [cx - rx, cy + Math.round(ry * 0.5)],
      [cx - rx, cy - Math.round(ry * 0.5)],
    ];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      drawPixelLine(ctx, a[0], a[1], b[0], b[1], col, width, dither);
    }
  }

  if (frame < 5) {
    fillPixelTriangle(ctx, cx, cy - 12, cx + 6, cy, cx - 6, cy, white, dither);
    fillPixelTriangle(ctx, cx, cy + 12, cx + 6, cy, cx - 6, cy, white, dither);
  }

  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = cx + side * Math.min(34, 22 + frame * 2 + j * 2);
      const y = cy - 16 + j * 15;
      drawPixelRect(ctx, x, y, 2, 4, j % 2 === 0 ? blue : violet, dither);
    }
  }
};

export const renderGuardCrushShatter: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
  progress,
}) => {
  const [red, yellow, ice] = spec.palette;
  const cx = 80;
  const cy = 80;
  const dither = frame >= 12 ? 0.32 : frame >= 9 ? 0.65 : 1;

  if (frame < 2) {
    const pts = [
      [80, 34],
      [112, 52],
      [112, 106],
      [80, 126],
      [48, 106],
      [48, 52],
    ];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      drawPixelLine(ctx, a[0], a[1], b[0], b[1], yellow, 4);
    }
    for (let i = 0; i < 9; i++) {
      const a = (TAU * i) / 9;
      drawPixelLine(ctx, cx, cy, cx + Math.cos(a) * 18, cy + Math.sin(a) * 18, ice, 2);
      drawPixelLine(
        ctx,
        cx + Math.cos(a) * 18,
        cy + Math.sin(a) * 18,
        cx + Math.cos(a - 0.1) * 42,
        cy + Math.sin(a - 0.1) * 42,
        i % 2 === 0 ? red : ice,
        2
      );
    }
  } else {
    const step = frame - 1;
    for (let i = 0; i < 18; i++) {
      const a = (TAU * i) / 18 + 0.11;
      const dist = Math.min(68, 14 + step * (3.2 + (i % 3) * 0.5));
      const sx = cx + Math.cos(a) * dist;
      const sy = cy + Math.sin(a) * dist;
      const sz = Math.max(3, 11 - Math.floor(step / 2) + (i % 3));
      const rot = a + Math.PI / 2 + step * 0.14;
      fillPixelTriangle(
        ctx,
        sx,
        sy,
        sx + Math.cos(rot) * sz,
        sy + Math.sin(rot) * sz,
        sx + Math.cos(rot + 1.65) * (sz + 3),
        sy + Math.sin(rot + 1.65) * (sz + 3),
        spec.palette[i % 3],
        dither
      );
    }
  }
  drawRadialParticles(ctx, cx, cy, 14, 14, 70, progress, spec.palette, 2, 505, dither);
};

export const renderStandCrashShatter: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
  progress,
}) => {
  const [purple, magenta, white] = spec.palette;
  const cx = 96;
  const cy = 96;
  const phase = frame * 0.07;
  const dither = frame >= 14 ? 0.3 : frame >= 10 ? 0.65 : 1;

  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12 + phase;
    const len = Math.min(84, 20 + frame * 3.8 + (i % 3) * 3);
    const r0 = 7 + frame;
    const p0x = cx + Math.cos(a) * r0;
    const p0y = cy + Math.sin(a) * r0;
    const p1x = cx + Math.cos(a + 0.11) * (len * 0.55);
    const p1y = cy + Math.sin(a + 0.11) * (len * 0.55);
    const p2x = cx + Math.cos(a - 0.06) * (len * 0.78);
    const p2y = cy + Math.sin(a - 0.06) * (len * 0.78);
    const p3x = cx + Math.cos(a + 0.08) * len;
    const p3y = cy + Math.sin(a + 0.08) * len;

    const w = Math.max(2, 6 - Math.floor(frame / 4));
    drawPixelLine(ctx, p0x, p0y, p1x, p1y, purple, w, dither);
    drawPixelLine(ctx, p1x, p1y, p2x, p2y, purple, w, dither);
    drawPixelLine(ctx, p2x, p2y, p3x, p3y, purple, w, dither);

    drawPixelLine(ctx, p0x, p0y, p1x, p1y, magenta, 2, dither);
    drawPixelLine(ctx, p1x, p1y, p2x, p2y, magenta, 2, dither);
    drawPixelLine(ctx, p2x, p2y, p3x, p3y, magenta, 2, dither);

    if (i % 3 === 0 && frame < 11) {
      drawOutwardRay(ctx, cx, cy, a + 0.18, 12, len - 4, 2, white, dither);
    }
  }
  drawSegmentedPixelRing(ctx, cx, cy, Math.min(80, 18 + frame * 3.5), Math.min(80, 18 + frame * 3.5), 4, purple, 28, 0.22, phase, dither);
  drawSegmentedPixelRing(ctx, cx, cy, Math.min(74, 12 + frame * 3.8), Math.min(74, 12 + frame * 3.8), 2, magenta, 24, 0.25, -phase, dither);
  drawRadialParticles(ctx, cx, cy, 16, 18, 84, progress, [white, magenta, purple], 2, 606, dither);
};

export const renderDustDash: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
}) => {
  const [sand, dark, pale] = spec.palette;
  const dither = frame >= 7 ? 0.38 : frame >= 5 ? 0.68 : 1;
  const ground = 45;
  const baseX = 44 - frame * 2;

  for (let i = 0; i < 6; i++) {
    const r = Math.max(2, 7 - Math.floor(frame / 2) + (i % 2));
    const x = Math.max(r + 2, Math.min(58, baseX - i * (3 + Math.floor(frame * 0.5))));
    const y = Math.min(ground - r, ground - 2 - (i % 3) * (3 + Math.floor(frame / 2)));
    fillPixelCircle(ctx, x, y, r, spec.palette[i % 3], dither);
    drawPixelRect(ctx, x - r, ground - 3, r * 2, 3, sand, dither);
  }

  for (let i = 0; i < 10; i++) {
    const px = 4 + Math.round(hash01(707, i, 1) * 44 - frame * 1.6);
    const py = 18 + Math.round(hash01(707, i, 2) * 24 - frame * 0.8);
    drawPixelBlock(ctx, Math.max(2, px), Math.max(2, py), 2, i % 2 === 0 ? pale : dark, dither);
  }
};

export const renderDustLand: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
}) => {
  const [sand, dark] = spec.palette;
  const cx = 48;
  const ground = 37;
  const dither = frame >= 6 ? 0.35 : frame >= 4 ? 0.68 : 1;

  for (const side of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const rx = Math.max(2, 8 - Math.floor(frame / 2) - Math.floor(j / 2));
      const dist = Math.min(39 - rx, 6 + frame * 3.5 + j * (3 + Math.floor(frame / 2)));
      const x = cx + side * dist;
      const y = ground - 3 - (j % 3) * 3;
      fillPixelEllipse(ctx, x, y, rx, 3, j % 2 === 0 ? sand : dark, dither);
    }
    const lineEnd = Math.min(44, 18 + frame * 3);
    drawPixelLine(ctx, cx + side * (6 + frame * 2), ground - 2, cx + side * lineEnd, ground - 2, sand, 2, dither);
  }
};

export const renderDustKnockdown: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
}) => {
  const [pale, dark, sand] = spec.palette;
  const cx = 72;
  const ground = 53;
  const dither = frame >= 9 ? 0.32 : frame >= 6 ? 0.68 : 1;

  for (const side of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const r = Math.max(3, 9 - Math.floor(frame / 2) + (j % 3));
      const dist = Math.min(66 - r, 8 + frame * 3.2 + j * 5.2);
      const x = cx + side * dist;
      const y = Math.max(
        r + 2,
        ground - 5 - (j % 3) * 4 - Math.max(0, 3 - Math.abs(j - 2)) * (2 + Math.floor(frame / 2))
      );
      fillPixelCircle(ctx, x, y, r, [pale, sand, dark][j % 3], dither);
      drawPixelRect(ctx, x - r, ground - 3, r * 2, 3, sand, dither);
    }
  }

  for (let i = 0; i < 14; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const dist = 6 + (hash01(808, i, 1) * 32 + frame * 2.5);
    const x = Math.max(4, Math.min(139, Math.round(cx + dir * dist)));
    const y = Math.max(4, Math.round(ground - 10 - hash01(808, i, 2) * (14 + frame * 2)));
    drawPixelBlock(ctx, x, y, 2, i % 3 === 0 ? pale : dark, dither);
  }
};

export const renderSuperFreezeLines: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
}) => {
  const [white, gold, amber] = spec.palette;
  const cx = 320;
  const cy = 180;
  const count = 48;

  for (let i = 0; i < count; i++) {
    const angle = (TAU * i) / count + 0.015 * (frame % 4) * Math.sin(i * 2.1);
    const start = 92 + ((i * 13 + frame * 9) % 28);
    const end = 345 + ((i * 19 + frame * 15) % 85);
    const outerWidth = 3 + ((i * 7 + frame) % 6);
    const col = [white, gold, amber][i % 3];

    // Converging manga speedline: wide at outer screen border, sharp tip pointing inward!
    drawConvergingRay(ctx, cx, cy, angle, start, end, outerWidth, col, 1);
    if (i % 4 === 0) {
      drawConvergingRay(ctx, cx, cy, angle + 0.018, start + 14, end - 30, 2, white, 1);
    }
  }
};

export const renderKoImpactFlash: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
}) => {
  const [black, white, red] = spec.palette;
  const cx = 320;
  const cy = 180;

  if (frame < 3) {
    for (let i = 0; i < 42; i++) {
      const a = (TAU * i) / 42 + frame * 0.03;
      const start = 14 + (i % 4) * 5;
      drawConvergingRay(ctx, cx, cy, a, start, 420, 8 + (i % 4) * 5, i % 2 === 0 ? white : black);
    }
    fillPixelCircle(ctx, cx, cy, 14 - frame * 2, white);
  } else {
    const step = frame - 3;
    const count = Math.max(3, 12 - step);
    const dither = step >= 7 ? 0.45 : 1;
    for (let i = 0; i < count; i++) {
      const y = 24 + ((i * 71 + frame * 33) % 312);
      const x0 = -16 + (i % 3) * 18;
      const x1 = 656 - (i % 4) * 20;
      const bend = 96 + ((i * 53 + frame * 17) % 410);
      const zig = 8 + (i % 3) * 5;
      const colA = i % 2 === 0 ? white : red;
      const colB = i % 2 === 0 ? red : white;
      const pts = [
        [x0, y],
        [bend, y - zig],
        [bend + 29, y + zig],
        [bend + 96, y - Math.floor(zig / 2)],
        [x1, y],
      ];
      const thickness = Math.max(2, 6 - Math.floor(step / 2));
      for (let p = 0; p < pts.length - 1; p++) {
        drawPixelLine(ctx, pts[p][0], pts[p][1], pts[p + 1][0], pts[p + 1][1], colA, thickness, dither);
        drawPixelLine(ctx, pts[p][0], pts[p][1] + 3, pts[p + 1][0], pts[p + 1][1] + 3, colB, 2, dither);
      }
    }
  }
};

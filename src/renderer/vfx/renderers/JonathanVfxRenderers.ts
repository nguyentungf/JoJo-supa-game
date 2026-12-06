import type { ProceduralVfxRenderer } from '../VfxTypes';
import {
  drawPixelBlock,
  drawPixelLine,
  drawPixelRect,
  drawSegmentedPixelRing,
  fillPixelCircle,
  fillPixelEllipse,
  fillPixelQuad,
  fillPixelTriangle,
  hash01,
} from '../PixelPrimitives';

const TAU = Math.PI * 2;

export const renderHamonChargeAura: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
}) => {
  const [gold, orange, pale] = spec.palette;
  const cx = 72;
  const phase = (frame % 16) / 16;
  const dither = 1;

  // Rising golden Hamon rings spanning full 160px height (covers 138px Jonathan cleanly)
  for (let i = 0; i < 4; i++) {
    const t = (phase + i * 0.25) % 1;
    const y = Math.round(150 - t * 136);
    const rx = Math.round(34 + Math.sin(t * Math.PI) * 18);
    const ry = 9;
    drawSegmentedPixelRing(ctx, cx, y, rx, ry, 2, i % 2 === 0 ? gold : orange, 16, 0.22, t * 2.4, dither);
  }

  // Vertical crackling Hamon arcs wrapping body silhouette
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const baseX = cx + side * (22 + ((i * 7 + frame * 3) % 24));
    const yStart = 148 - ((i * 19 + frame * 8) % 60);
    const yEnd = Math.max(10, yStart - 46);
    const midY = Math.round((yStart + yEnd) / 2);
    const zig = side * (4 + ((i + frame) % 6));
    drawPixelLine(ctx, baseX, yStart, baseX + zig, midY, gold, 2);
    drawPixelLine(ctx, baseX + zig, midY, baseX - zig * 0.5, yEnd, pale, 1);
  }

  // Floating sunlit Hamon motes above head (y=8..148)
  for (let i = 0; i < 12; i++) {
    const t = (phase + hash01(110, i, 1)) % 1;
    const x = cx + Math.round((hash01(110, i, 2) - 0.5) * 96);
    const y = Math.round(152 - t * 142);
    drawPixelBlock(ctx, x, y, i % 3 === 0 ? 3 : 2, i % 2 === 0 ? pale : gold);
  }
};

export const renderHamonSlashArc: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
}) => {
  // LEFT_CENTER anchor: (0, 56) -> arcs reach forward x=4..140
  const [white, yellow, orange] = spec.palette;
  const cy = 56;
  const dither = frame >= 7 ? 0.42 : frame >= 5 ? 0.72 : 1;
  const reach = Math.min(138, 56 + frame * 15);
  const thick = Math.max(4, 16 - frame);

  // Outer crescent arc built from quad segments anchored near x=4..reach
  const segs = 10;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const a0 = -1.15 + t0 * 2.3;
    const a1 = -1.15 + t1 * 2.3;
    const rxOuter = reach;
    const rxInner = Math.max(6, reach - thick * (1 + Math.sin(t0 * Math.PI) * 0.8));
    const ry = 46;

    const ox0 = Math.max(2, Math.round(Math.cos(a0) * rxOuter));
    const oy0 = Math.round(cy + Math.sin(a0) * ry);
    const ox1 = Math.max(2, Math.round(Math.cos(a1) * rxOuter));
    const oy1 = Math.round(cy + Math.sin(a1) * ry);

    const ix0 = Math.max(2, Math.round(Math.cos(a0) * rxInner));
    const iy0 = Math.round(cy + Math.sin(a0) * (ry - 6));
    const ix1 = Math.max(2, Math.round(Math.cos(a1) * rxInner));
    const iy1 = Math.round(cy + Math.sin(a1) * (ry - 6));

    fillPixelQuad(ctx, ix0, iy0, ox0, oy0, ox1, oy1, ix1, iy1, orange, dither);
    fillPixelQuad(
      ctx,
      Math.round((ix0 + ox0) / 2),
      Math.round((iy0 + oy0) / 2),
      ox0,
      oy0,
      ox1,
      oy1,
      Math.round((ix1 + ox1) / 2),
      Math.round((iy1 + oy1) / 2),
      yellow,
      dither
    );
    if (frame < 5) {
      drawPixelLine(ctx, ox0, oy0, ox1, oy1, white, 2, dither);
    }
  }

  // Forward Hamon crackle sparks
  for (let i = 0; i < 8; i++) {
    const x = 14 + Math.round(hash01(210, i, 1) * (reach - 18));
    const y = cy + Math.round((hash01(210, i, 2) - 0.5) * 76);
    drawPixelBlock(ctx, x, y, 2, i % 2 === 0 ? white : yellow, dither);
  }
};

export const renderZoomPunchSteam: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
  progress,
}) => {
  const [white, cool] = spec.palette;
  const cx = 40;
  const cy = 32;
  const dither = frame >= 7 ? 0.38 : frame >= 5 ? 0.72 : 1;

  ctx.save();
  ctx.globalAlpha = 0.85;
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8 + 0.2;
    const dist = 5 + progress * 24;
    const r = Math.max(3, Math.round(9 - progress * 5 + (i % 2) * 2));
    const px = Math.round(cx + Math.cos(a) * dist);
    const py = Math.round(cy + Math.sin(a) * dist * 0.75);
    fillPixelCircle(ctx, px, py, r, i % 2 === 0 ? white : cool, dither);
  }
  ctx.restore();
};

export const renderScarletOverdriveFlame: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
}) => {
  // LEFT_CENTER anchor: (0, 56) -> flame surges forward x=2..140
  const [white, orange, crimson] = spec.palette;
  const cy = 56;
  const dither = frame >= 10 ? 0.42 : frame >= 8 ? 0.75 : 1;
  const maxReach = Math.min(138, 48 + frame * 11);

  // Outer crimson flame tongues
  for (let i = 0; i < 12; i++) {
    const lane = ((i % 5) - 2) * 11;
    const wave = Math.round(Math.sin(frame * 0.65 + i * 1.3) * 6);
    const startX = 4 + (i % 3) * 12;
    const tipX = Math.min(140, startX + Math.round(maxReach * (0.45 + hash01(310, i, 1) * 0.55)));
    const baseY = cy + lane + wave;
    const h = Math.max(4, 14 - Math.floor(frame / 2));
    fillPixelTriangle(ctx, startX, baseY - h, tipX, baseY + Math.round(wave * 0.5), startX, baseY + h, crimson, dither);
  }

  // Mid orange fire body
  for (let i = 0; i < 8; i++) {
    const x = 10 + Math.round((i / 8) * maxReach * 0.72);
    const r = Math.max(4, Math.round(18 - i * 1.4 - frame * 0.5));
    const y = cy + Math.round(Math.sin(frame * 0.7 + i) * 7);
    fillPixelEllipse(ctx, x, y, r + 4, r, orange, dither);
  }

  // White-hot Hamon fist core near socket (x=4..32)
  if (frame < 10) {
    const coreW = Math.max(10, 34 - frame * 2);
    fillPixelEllipse(ctx, 18, cy, coreW, Math.max(5, 13 - frame), white, dither);
  }

  // Trailing crimson/orange pixel embers
  for (let i = 0; i < 12; i++) {
    const ex = Math.min(140, 22 + Math.round(hash01(311, i, 1) * 95 + frame * 3));
    const ey = cy + Math.round((hash01(311, i, 2) - 0.5) * 74);
    drawPixelBlock(ctx, ex, ey, 2, i % 2 === 0 ? crimson : orange, dither);
  }
};

export const renderSendoWaveRing: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
}) => {
  const [gold, pale, orange] = spec.palette;
  const cx = 48;
  const cy = 64;
  const dither = frame >= 9 ? 0.42 : frame >= 7 ? 0.72 : 1;

  const rx = Math.min(40, 8 + frame * 3);
  const ry = Math.min(58, 22 + frame * 3.5);
  drawSegmentedPixelRing(ctx, cx, cy, rx, ry, 4, orange, 20, 0.14, frame * 0.08, dither);
  drawSegmentedPixelRing(ctx, cx, cy, Math.max(4, rx - 4), Math.max(10, ry - 4), 2, gold, 18, 0.18, -frame * 0.08, dither);

  // Inner Hamon ripple lightning
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6 + frame * 0.15;
    const x0 = cx + Math.cos(a) * (rx * 0.4);
    const y0 = cy + Math.sin(a) * (ry * 0.4);
    const x1 = cx + Math.cos(a + 0.12) * rx;
    const y1 = cy + Math.sin(a + 0.12) * ry;
    drawPixelLine(ctx, x0, y0, x1, y1, pale, 2, dither);
  }
};

export const renderSunlightOverdriveBarrage: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
}) => {
  // LEFT_CENTER anchor: (0, 72) -> barrage of golden fists & trails across x=8..172
  const [white, gold, amber] = spec.palette;
  const cy = 72;
  const phase = frame % 12;

  const lanes = [-46, -24, -4, 18, 40];
  for (let i = 0; i < lanes.length; i++) {
    const laneProgress = ((phase * 0.18 + i * 0.23) % 1);
    const fistX = Math.round(24 + laneProgress * 136);
    const fistY = cy + lanes[i] + ((frame + i) % 2 === 0 ? -2 : 2);

    // Horizontal golden speed trail from socket x=4 -> fist
    const trailStart = Math.max(4, fistX - 58);
    drawPixelRect(ctx, trailStart, fistY - 5, fistX - trailStart, 10, amber, 0.75);
    drawPixelRect(ctx, trailStart + 10, fistY - 3, Math.max(4, fistX - trailStart - 10), 6, gold, 1);

    // Pixelated fist silhouette + shock ring
    fillPixelEllipse(ctx, fistX, fistY, 12, 8, gold);
    fillPixelEllipse(ctx, fistX + 2, fistY, 8, 5, white);
    drawPixelRect(ctx, fistX + 9, fistY - 6, 4, 12, white);

    // Impact micro-burst at peak extension
    if (laneProgress > 0.72) {
      drawSegmentedPixelRing(ctx, fistX + 10, fistY, 12, 16, 2, white, 12, 0.35, i);
    }
  }
};

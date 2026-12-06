import type { ProceduralVfxRenderer } from '../VfxTypes';
import {
  drawOutwardRay,
  drawPixelBlock,
  drawPixelLine,
  drawPixelRect,
  fillPixelCircle,
  fillPixelEllipse,
  fillPixelQuad,
  fillPixelTriangle,
} from '../PixelPrimitives';

const TAU = Math.PI * 2;

export const renderClawSlashPurple: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
}) => {
  // LEFT_CENTER anchor: (0, 60) -> 4 parallel vampire claw slashes x=2..140
  const [white, neon, dark] = spec.palette;
  const cy = 60;
  const dither = frame >= 7 ? 0.38 : frame >= 5 ? 0.72 : 1;
  const reach = Math.min(138, 46 + frame * 18);

  const clawOffsets = [-32, -11, 11, 32];
  for (let c = 0; c < clawOffsets.length; c++) {
    const startY = cy + clawOffsets[c];
    const curveY = startY + (c - 1.5) * 6;
    const endY = startY - 12 + c * 4;
    const xStart = frame >= 4 ? Math.min(reach - 18, (frame - 3) * 20) : 2;
    const midX = Math.round((xStart + reach) * 0.52);

    drawPixelLine(ctx, xStart, startY, midX, curveY, dark, 5, dither);
    drawPixelLine(ctx, midX, curveY, reach, endY, dark, 4, dither);

    drawPixelLine(ctx, xStart, startY, midX, curveY, neon, 3, dither);
    drawPixelLine(ctx, midX, curveY, reach, endY, neon, 2, dither);

    if (frame < 5) {
      drawPixelLine(ctx, xStart + 4, startY, midX, curveY, white, 1, dither);
      drawPixelLine(ctx, midX, curveY, reach - 2, endY, white, 1, dither);
    }
  }
};

const tintedSpriteCache = new Map<string, HTMLCanvasElement>();

function getTintedSpriteSilhouette(
  sprite: CanvasImageSource,
  fill: string
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const img = sprite as { width?: number; height?: number; src?: string };
  const w = img.width ?? 0;
  const h = img.height ?? 0;
  if (w <= 0 || h <= 0) return null;

  const cacheKey = img.src ? `${img.src}::${fill}` : null;
  if (cacheKey) {
    const cached = tintedSpriteCache.get(cacheKey);
    if (cached) return cached;
  }

  const offscreen = document.createElement('canvas');
  offscreen.width = w;
  offscreen.height = h;
  const offCtx = offscreen.getContext('2d');
  if (!offCtx) return null;

  offCtx.imageSmoothingEnabled = false;
  offCtx.drawImage(sprite, 0, 0);
  offCtx.globalCompositeOperation = 'source-atop';
  offCtx.fillStyle = fill;
  offCtx.fillRect(0, 0, w, h);

  if (cacheKey) {
    tintedSpriteCache.set(cacheKey, offscreen);
  }
  return offscreen;
}

export const renderShadowAfterimage: ProceduralVfxRenderer = ({
  ctx,
  spec,
  instance,
  frame,
}) => {
  // Dynamic 3-ghost trail (2S) using pose/sprite info calibrated to 192x192 sprites
  const [violet, cyan, dark] = spec.palette;
  const pose = instance.context.afterimagePose;
  const bodyW = Math.min(72, Math.max(36, pose?.width ?? 64));
  const bodyH = Math.min(138, Math.max(76, pose?.height ?? 134));
  const cx = 64;
  const bottomY = 148;

  const layers: Array<{ offsetX: number; alpha: number; fill: string; rim: string }> = [
    { offsetX: -28 - frame * 2, alpha: 0.18, fill: dark, rim: violet },
    { offsetX: -14 - frame, alpha: 0.40, fill: violet, rim: cyan },
    { offsetX: -2, alpha: 0.65, fill: violet, rim: cyan },
  ];

  const fadeOut = frame >= 8 ? Math.max(0.25, 1 - (frame - 7) * 0.16) : 1;

  for (let idx = 0; idx < layers.length; idx++) {
    const layer = layers[idx];
    const gx = Math.round(cx + layer.offsetX);
    const topY = bottomY - bodyH;
    const dither = fadeOut * (idx === 0 ? 0.65 : 1);

    ctx.save();
    ctx.globalAlpha = layer.alpha * fadeOut;

    const tintedSprite = instance.context.afterimageSprite
      ? getTintedSpriteSilhouette(instance.context.afterimageSprite, layer.fill)
      : null;

    if (tintedSprite) {
      // 1:1 pixel scale bottom-center aligned with CanvasRenderer.drawRealFighterSprite
      ctx.drawImage(
        tintedSprite,
        Math.round(gx - tintedSprite.width / 2),
        Math.round(bottomY - tintedSprite.height)
      );
    } else {
      // Crisp vampire cape + body silhouette matching 192x192 Dio height (98..134px)
      drawPixelRect(ctx, gx - Math.round(bodyW / 2), topY, bodyW, bodyH, layer.fill, dither);
      // Billowing cape triangle behind
      fillPixelTriangle(
        ctx,
        gx - Math.round(bodyW / 2),
        topY + 18,
        gx - Math.round(bodyW / 2) - 22,
        bottomY - 6,
        gx - Math.round(bodyW / 2),
        bottomY - 1,
        layer.fill,
        dither
      );
      // Crisp 2px Vampire rim highlight
      drawPixelLine(ctx, gx + Math.round(bodyW / 2), topY, gx + Math.round(bodyW / 2), bottomY - 1, layer.rim, 2, dither);
      drawPixelLine(ctx, gx - Math.round(bodyW / 2), topY, gx + Math.round(bodyW / 2), topY, layer.rim, 2, dither);
    }
    ctx.restore();
  }
};

export const renderFreezeParryBurst: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
  progress,
}) => {
  const [white, iceCyan, deepBlue] = spec.palette;
  const cx = 64;
  const cy = 64;
  const dither = frame >= 7 ? 0.42 : frame >= 5 ? 0.75 : 1;

  // 8-pointed ice crystal star
  const reach = Math.min(58, 20 + frame * 5);
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8;
    const len = i % 2 === 0 ? reach : Math.round(reach * 0.68);
    drawOutwardRay(ctx, cx, cy, a, 2, len, i % 2 === 0 ? 5 : 3, deepBlue, dither);
    drawOutwardRay(ctx, cx, cy, a, 2, len - 5, i % 2 === 0 ? 3 : 2, iceCyan, dither);
    drawOutwardRay(ctx, cx, cy, a, 2, Math.max(4, len - 12), 1, white, dither);
  }

  // Diamond ice shards flying outward
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10 + 0.15;
    const dist = 12 + progress * 44;
    const sx = cx + Math.cos(a) * dist;
    const sy = cy + Math.sin(a) * dist;
    const s = Math.max(3, 7 - Math.floor(frame / 2));
    fillPixelQuad(ctx, sx, sy - s, sx + s, sy, sx, sy + s, sx - s, sy, i % 2 === 0 ? white : iceCyan, dither);
  }
};

export const renderIcePrison: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
}) => {
  // 55f total inside 128x160 (wraps 138px Jonathan cleanly):
  // In (0..5), Hold (6..48), Tremor & Shatter (49..54)
  const [iceLight, iceMid, white] = spec.palette;
  const cx = 64;
  const bottom = 153;
  const top = 7;

  // Frame 50-55 tremor warning (+-1px) before shatter
  const tremorX = frame >= 49 && frame < 52 ? (frame % 2 === 0 ? -1 : 1) : 0;

  if (frame >= 52) {
    // Final 3f shatter burst
    const shatterStep = frame - 51;
    const dither = shatterStep >= 3 ? 0.38 : 0.72;
    for (let i = 0; i < 18; i++) {
      const a = (TAU * i) / 18;
      const dist = 18 + shatterStep * 14;
      const sx = cx + Math.cos(a) * dist;
      const sy = 80 + Math.sin(a) * (dist * 1.15);
      const sz = 9 - shatterStep;
      fillPixelTriangle(
        ctx,
        sx,
        sy - sz,
        sx + sz,
        sy + sz,
        sx - sz,
        sy + Math.round(sz * 0.5),
        spec.palette[i % 3],
        dither
      );
    }
    return;
  }

  const growRatio = frame < 6 ? (frame + 1) / 6 : 1;
  const currentTop = Math.round(bottom - (bottom - top) * growRatio);
  const icx = cx + tremorX;

  ctx.save();
  ctx.globalAlpha = 0.80;

  // Main polygonal crystal prism spanning up to 146px height, widened for 192x192 sprites
  const prismPts: Array<[number, number]> = [
    [icx - 36, bottom],
    [icx - 48, Math.round(currentTop + (bottom - currentTop) * 0.45)],
    [icx - 28, currentTop + 10],
    [icx, currentTop],
    [icx + 28, currentTop + 12],
    [icx + 48, Math.round(currentTop + (bottom - currentTop) * 0.48)],
    [icx + 36, bottom],
  ];

  // Fill prism body with crisp triangles
  const centerY = Math.round((currentTop + bottom) / 2);
  for (let i = 0; i < prismPts.length - 1; i++) {
    fillPixelTriangle(
      ctx,
      icx,
      centerY,
      prismPts[i][0],
      prismPts[i][1],
      prismPts[i + 1][0],
      prismPts[i + 1][1],
      i % 2 === 0 ? iceLight : iceMid
    );
  }
  fillPixelTriangle(
    ctx,
    icx,
    centerY,
    prismPts[prismPts.length - 1][0],
    prismPts[prismPts.length - 1][1],
    prismPts[0][0],
    prismPts[0][1],
    iceMid
  );

  // Side crystal spikes
  fillPixelTriangle(ctx, icx - 40, bottom, icx - 58, bottom - 48 * growRatio, icx - 26, bottom - 22 * growRatio, iceMid);
  fillPixelTriangle(ctx, icx + 40, bottom, icx + 58, bottom - 52 * growRatio, icx + 26, bottom - 24 * growRatio, iceLight);

  ctx.restore();

  // Sharp opaque white crystal edges & internal frost cracks
  for (let i = 0; i < prismPts.length; i++) {
    const a = prismPts[i];
    const b = prismPts[(i + 1) % prismPts.length];
    drawPixelLine(ctx, a[0], a[1], b[0], b[1], white, 2);
  }
  if (frame >= 6) {
    drawPixelLine(ctx, icx - 16, currentTop + 26, icx + 8, centerY - 12, white, 1);
    drawPixelLine(ctx, icx + 8, centerY - 12, icx - 10, bottom - 28, white, 1);
    drawPixelLine(ctx, icx + 18, currentTop + 34, icx + 4, centerY + 18, white, 1);
  }
};

export const renderSpaceRipperBeam: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
}) => {
  // CRITICAL LEFT_CENTER: (0, 24) -> 2 parallel beams starting strictly at x=0 -> x=639
  const [white, magenta, deepViolet] = spec.palette;
  const yTopBeam = 19;
  const yBotBeam = 29;
  const isStartup = frame < 2;
  const isDecay = frame >= 12;
  const dither = isDecay ? Math.max(0.22, 1 - (frame - 11) * 0.14) : 1;

  // Muzzle pressure flash anchored strictly >= 0 (zero bleed behind eye socket)
  if (frame < 14) {
    const flashR = isStartup ? 6 + frame * 2 : Math.max(4, 12 - Math.floor(frame / 2));
    const coreR = Math.max(2, flashR - 3);
    fillPixelEllipse(ctx, flashR, 24, flashR, flashR, magenta, dither);
    fillPixelEllipse(ctx, coreR, 24, coreR, coreR, white, dither);
  }

  const beamLength = isStartup ? (frame === 0 ? 420 : 640) : 640;
  const outerHalf = isStartup ? 2 : isDecay ? Math.max(1, 5 - Math.floor((frame - 11) / 2)) : 5;
  const coreHalf = isStartup ? 1 : isDecay ? 1 : 2;

  for (const by of [yTopBeam, yBotBeam]) {
    // Deep violet aura & sawtooth pressure barbs along beam
    drawPixelRect(ctx, 0, by - outerHalf - 1, beamLength, (outerHalf + 1) * 2, deepViolet, dither);
    drawPixelRect(ctx, 0, by - outerHalf, beamLength, outerHalf * 2, magenta, dither);
    drawPixelRect(ctx, 0, by - coreHalf, beamLength, coreHalf * 2, white, dither);

    if (!isStartup && !isDecay) {
      const offset = (frame * 19) % 32;
      for (let x = offset; x < beamLength - 8; x += 32) {
        fillPixelTriangle(ctx, x, by - outerHalf, x + 10, by - outerHalf - 5, x + 16, by - outerHalf, magenta);
        fillPixelTriangle(ctx, x + 8, by + outerHalf, x + 18, by + outerHalf + 5, x + 24, by + outerHalf, deepViolet);
      }
    }
  }
};

export const renderBloodDrainStream: ProceduralVfxRenderer = ({
  ctx,
  spec,
  instance,
  frame,
}) => {
  const [crimson, darkRed, pink] = spec.palette;
  const dither = frame >= 14 ? Math.max(0.3, 1 - (frame - 13) * 0.15) : 1;

  // Dynamic vector between Target and Dio's hand if supplied; otherwise local 112x64
  const hasDynamicEndpoints =
    instance.context.selfHandX !== undefined &&
    instance.context.selfHandY !== undefined &&
    instance.context.targetX !== undefined &&
    instance.context.targetY !== undefined;

  let startX = 104;
  let startY = 32;
  let endX = 8;
  let endY = 32;

  if (hasDynamicEndpoints) {
    // Transform world delta relative to instance center (56, 32) with facing compensation
    const dx = (instance.context.selfHandX! - instance.context.targetX!) * instance.facing;
    const dy = instance.context.selfHandY! - instance.context.targetY!;
    startX = 56;
    startY = 32;
    endX = Math.round(56 + dx);
    endY = Math.round(32 + dy);
  }

  const steps = 18;
  const flowPhase = frame * 0.55;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const bx = startX + (endX - startX) * t;
    const by = startY + (endY - startY) * t;
    const waveA = Math.sin(t * 9 - flowPhase) * 8;
    const waveB = Math.sin(t * 9 - flowPhase + Math.PI) * 8;

    drawPixelBlock(ctx, Math.round(bx), Math.round(by + waveA), 4, darkRed, dither);
    drawPixelBlock(ctx, Math.round(bx), Math.round(by + waveA), 2, crimson, dither);
    drawPixelBlock(ctx, Math.round(bx), Math.round(by + waveB), 3, i % 3 === 0 ? pink : crimson, dither);
  }
};

export const renderKnifeProjectile: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
}) => {
  const [steel, shadow, glint] = spec.palette;
  const cy = 8 + (frame % 2 === 0 ? 0 : -1);

  // Handle (x=4..14)
  drawPixelRect(ctx, 4, cy - 2, 10, 4, shadow);
  drawPixelRect(ctx, 13, cy - 4, 2, 8, shadow);
  // Blade pointing right (x=15..44)
  fillPixelTriangle(ctx, 15, cy - 3, 45, cy, 15, cy + 3, steel);
  drawPixelRect(ctx, 15, cy, 22, 2, shadow);
  // Animated metallic glint along blade spine
  const glintX = 17 + ((frame % 2) * 10);
  drawPixelRect(ctx, glintX, cy - 2, 10, 2, glint);
};

export const renderKnifeGlint: ProceduralVfxRenderer = ({
  ctx,
  spec,
  frame,
}) => {
  const [white, paleYellow, iceBlue] = spec.palette;
  const cx = 24;
  const cy = 24;
  const dither = frame >= 4 ? 0.5 : 1;

  if (frame === 0) {
    fillPixelCircle(ctx, cx, cy, 3, white);
    return;
  }

  const arm = frame === 1 ? 21 : frame === 2 ? 17 : Math.max(4, 15 - frame * 2);
  const w = frame === 1 ? 3 : 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    drawOutwardRay(ctx, cx, cy, a, 1, arm, w, i % 2 === 0 ? iceBlue : paleYellow, dither);
    drawOutwardRay(ctx, cx, cy, a, 1, Math.max(3, arm - 4), 1, white, dither);
  }
  if (frame <= 2) {
    drawPixelLine(ctx, cx - 7, cy - 7, cx + 7, cy + 7, paleYellow, 1);
    drawPixelLine(ctx, cx - 7, cy + 7, cx + 7, cy - 7, paleYellow, 1);
  }
  fillPixelCircle(ctx, cx, cy, frame <= 2 ? 4 : 2, white, dither);
};

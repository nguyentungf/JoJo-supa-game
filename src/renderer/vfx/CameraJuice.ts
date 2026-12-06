import { COMBAT_CONFIG } from '../../core/config/CombatConfig';
import type {
  ScreenShakePresetId,
  SuperCasterId,
  SuperFreezeTier,
  SuperFreezeVisualState,
} from './VfxTypes';

export interface ScreenShakePreset {
  id: ScreenShakePresetId;
  ampX: number;
  ampY: number;
  durationFrames: number;
  earlyFlipPeriod: number;
  lateFlipPeriod: number;
  lateStartFrame: number;
  diagonalMode?: boolean;
  whiteFlashFrames?: number;
}

/**
 * Exact Screen Shake Table — VFX Spec v1.0 (640x360 logical pixels)
 */
export const SCREEN_SHAKE_PRESETS: Record<ScreenShakePresetId, ScreenShakePreset> = {
  '5H': {
    id: '5H',
    ampX: 4,
    ampY: 2,
    durationFrames: 8,
    earlyFlipPeriod: 2,
    lateFlipPeriod: 2,
    lateStartFrame: 8,
  },
  '2H': {
    id: '2H',
    ampX: 2,
    ampY: 5,
    durationFrames: 10,
    earlyFlipPeriod: 2,
    lateFlipPeriod: 2,
    lateStartFrame: 10,
  },
  SPECIAL: {
    id: 'SPECIAL',
    ampX: 5,
    ampY: 4,
    durationFrames: 10,
    earlyFlipPeriod: 1,
    lateFlipPeriod: 2,
    lateStartFrame: 4,
  },
  GUARD_CRUSH: {
    id: 'GUARD_CRUSH',
    ampX: 8,
    ampY: 6,
    durationFrames: 14,
    earlyFlipPeriod: 1,
    lateFlipPeriod: 2,
    lateStartFrame: 6,
    whiteFlashFrames: 1,
  },
  SUPER: {
    id: 'SUPER',
    ampX: 7,
    ampY: 7,
    durationFrames: 14,
    earlyFlipPeriod: 1,
    lateFlipPeriod: 1,
    lateStartFrame: 14,
    diagonalMode: true,
  },
  KO: {
    id: 'KO',
    ampX: 10,
    ampY: 10,
    durationFrames: 22,
    earlyFlipPeriod: 1,
    lateFlipPeriod: 2,
    lateStartFrame: 10,
    diagonalMode: true,
  },
};

export const SUPER_FREEZE_TIMELINE = {
  LV1: {
    totalFrames: COMBAT_CONFIG.super.lv1FreezeFrames,
    flashEndFrame: 3, // f1-f3
    releaseDurationFrames: 3, // final 3f release
    dimSnapAlpha: 0.85,
    dimHoldAlpha: 0.65,
  },
  LV3: {
    totalFrames: COMBAT_CONFIG.super.lv3FreezeFrames,
    flashEndFrame: 3, // f1-f3
    releaseDurationFrames: 3, // final 3f release
    dimSnapAlpha: 0.92,
    dimHoldAlpha: 0.72,
  },
} as const;

export class CameraJuiceController {
  private activeShake: {
    preset: ScreenShakePreset;
    elapsed: number;
    scale: number;
  } | null = null;
  private whiteFlashRemaining = 0;

  private activeFreeze: {
    tier: SuperFreezeTier;
    caster: SuperCasterId;
    elapsed: number;
    totalFrames: number;
  } | null = null;

  public triggerShake(
    presetId: ScreenShakePresetId,
    options?: { blocked?: boolean }
  ): void {
    const preset = SCREEN_SHAKE_PRESETS[presetId];
    const scale = options?.blocked && presetId === 'SPECIAL' ? 0.5 : 1;
    this.activeShake = {
      preset,
      elapsed: 0,
      scale,
    };
    if (preset.whiteFlashFrames) {
      this.whiteFlashRemaining = preset.whiteFlashFrames;
    }
  }

  public triggerSuperFreeze(
    tier: SuperFreezeTier,
    caster: SuperCasterId,
    totalFrames?: number
  ): void {
    const resolvedTotal = Math.max(
      6,
      totalFrames ?? SUPER_FREEZE_TIMELINE[tier].totalFrames
    );
    this.activeFreeze = {
      tier,
      caster,
      elapsed: 0,
      totalFrames: resolvedTotal,
    };
  }

  public step(): void {
    if (this.activeShake) {
      this.activeShake.elapsed += 1;
      if (this.activeShake.elapsed >= this.activeShake.preset.durationFrames) {
        this.activeShake = null;
      }
    }
    if (this.whiteFlashRemaining > 0) {
      this.whiteFlashRemaining -= 1;
    }
    if (this.activeFreeze) {
      this.activeFreeze.elapsed += 1;
      if (this.activeFreeze.elapsed >= this.activeFreeze.totalFrames) {
        this.activeFreeze = null;
      }
    }
  }

  public getShakeOffset(): { x: number; y: number; whiteFlashAlpha: number } {
    const whiteFlashAlpha = this.whiteFlashRemaining > 0 ? 0.45 : 0;
    if (!this.activeShake) {
      return { x: 0, y: 0, whiteFlashAlpha };
    }

    const { preset, elapsed, scale } = this.activeShake;
    const decay = Math.max(0, 1 - elapsed / preset.durationFrames);
    const period =
      elapsed < preset.lateStartFrame
        ? preset.earlyFlipPeriod
        : preset.lateFlipPeriod;
    const stepIndex = Math.floor(elapsed / period);
    const signX = stepIndex % 2 === 0 ? 1 : -1;
    const signY = preset.diagonalMode
      ? (stepIndex % 4 < 2 ? 1 : -1)
      : -signX;

    return {
      x: Math.round(preset.ampX * scale * decay * signX),
      y: Math.round(preset.ampY * scale * decay * signY),
      whiteFlashAlpha,
    };
  }

  public getSuperFreezeVisualState(): SuperFreezeVisualState {
    if (!this.activeFreeze) {
      return {
        active: false,
        tier: null,
        caster: null,
        frame: 0,
        totalFrames: 0,
        dimAlpha: 0,
        invertBackground: false,
        paletteShiftTint: null,
        characterHighlightColor: null,
        restoreOriginalFighterColors: true,
      };
    }

    const { tier, caster, elapsed, totalFrames } = this.activeFreeze;
    const frame1Based = elapsed + 1;
    const cfg = SUPER_FREEZE_TIMELINE[tier];
    const holdEndFrame = Math.max(
      cfg.flashEndFrame,
      totalFrames - cfg.releaseDurationFrames
    );

    if (frame1Based <= cfg.flashEndFrame) {
      // Impact Snap / Dramatic Palette Shift (f1-f3)
      return {
        active: true,
        tier,
        caster,
        frame: frame1Based,
        totalFrames,
        dimAlpha: cfg.dimSnapAlpha,
        invertBackground: true,
        paletteShiftTint:
          tier === 'LV3'
            ? caster === 'jonathan'
              ? '#0A1931'
              : '#1A001A'
            : '#05020A',
        characterHighlightColor:
          tier === 'LV3'
            ? caster === 'jonathan'
              ? '#FFE600'
              : '#00FF88'
            : caster === 'jonathan'
              ? '#FFD700'
              : '#D500F9',
        restoreOriginalFighterColors: false,
      };
    }

    if (frame1Based <= holdEndFrame) {
      // Focus Hold: fighters 100% readable, background dimmed
      return {
        active: true,
        tier,
        caster,
        frame: frame1Based,
        totalFrames,
        dimAlpha: cfg.dimHoldAlpha,
        invertBackground: false,
        paletteShiftTint: null,
        characterHighlightColor: null,
        restoreOriginalFighterColors: true,
      };
    }

    // Release Fade (final 3f): linear ramp down to 0 before active combat resumes
    const releaseFrames = Math.max(1, totalFrames - holdEndFrame);
    const releaseStep = frame1Based - holdEndFrame;
    const ratio = Math.max(0, 1 - releaseStep / releaseFrames);

    return {
      active: true,
      tier,
      caster,
      frame: frame1Based,
      totalFrames,
      dimAlpha: Number((cfg.dimHoldAlpha * ratio).toFixed(2)),
      invertBackground: false,
      paletteShiftTint: null,
      characterHighlightColor: null,
      restoreOriginalFighterColors: true,
    };
  }

  /**
   * Renders Stage Dimming & Manga Inversion BEHIND fighters so hurtboxes/silhouettes
   * stay 100% clear as combat resumes.
   */
  public renderBehindFighters(
    ctx: CanvasRenderingContext2D,
    viewportWidth: number,
    viewportHeight: number
  ): void {
    const state = this.getSuperFreezeVisualState();
    if (!state.active) return;

    ctx.save();
    if (state.invertBackground) {
      // High-contrast JoJo palette inversion on stage background only
      ctx.globalCompositeOperation = 'difference';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, viewportWidth, viewportHeight);
      ctx.globalCompositeOperation = 'source-over';
    }

    if (state.paletteShiftTint) {
      ctx.fillStyle = state.paletteShiftTint;
      ctx.globalAlpha = state.dimAlpha;
      ctx.fillRect(0, 0, viewportWidth, viewportHeight);
    } else if (state.dimAlpha > 0) {
      ctx.fillStyle = '#05020A';
      ctx.globalAlpha = state.dimAlpha;
      ctx.fillRect(0, 0, viewportWidth, viewportHeight);
    }
    ctx.restore();
  }

  public renderScreenFlash(
    ctx: CanvasRenderingContext2D,
    viewportWidth: number,
    viewportHeight: number
  ): void {
    const { whiteFlashAlpha } = this.getShakeOffset();
    if (whiteFlashAlpha <= 0) return;

    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha = whiteFlashAlpha;
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);
    ctx.restore();
  }

  public clear(): void {
    this.activeShake = null;
    this.whiteFlashRemaining = 0;
    this.activeFreeze = null;
  }
}

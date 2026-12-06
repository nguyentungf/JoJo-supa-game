import { COMBAT_CONFIG } from '../core/config/CombatConfig';
import type { FighterRenderState } from '../core/types/SnapshotTypes';

const PHASE_COLORS: Record<FighterRenderState['phaseLabel'], string> = {
  IDLE: '#64748b',
  STARTUP: '#eab308',
  ACTIVE: '#ef4444',
  RECOVERY: '#3b82f6',
  STUN: '#a855f7',
  BLOCK: '#06b6d4',
};

const PALETTE_COLORS: Record<string, Record<1 | 2 | 3, string>> = {
  jonathan: { 1: '#2563eb', 2: '#06b6d4', 3: '#e11d48' },
  dio: { 1: '#eab308', 2: '#10b981', 3: '#a855f7' },
};

const PALETTE_FALLBACK_ACCENTS: Record<1 | 2 | 3, string> = {
  1: '#FFD600',
  2: '#00E5FF',
  3: '#E53935',
};

export class PlaceholderRenderer {
  public static drawFighter(
    ctx: CanvasRenderingContext2D,
    fighter: FighterRenderState,
    screenX: number,
    screenY: number
  ): void {
    const isCrouching =
      fighter.stateId === 'crouch' ||
      fighter.stateId === 'block_low' ||
      fighter.stateId === 'hitstun_low' ||
      fighter.stateId === '2L' ||
      fighter.stateId === '2M';

    const boxW = 46;
    const boxH = isCrouching ? 84 : 124;
    const left = Math.round(screenX - boxW / 2);
    const top = Math.round(screenY - boxH);

    // Shadow on ground
    if (fighter.y < 0) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(
        screenX,
        COMBAT_CONFIG.stage.floorScreenY + 2,
        24,
        6,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Body silhouette box (palette-aware for Mirror Match clarity)
    const paletteColor =
      PALETTE_COLORS[fighter.characterId]?.[fighter.palette] ??
      (fighter.palette === 1
        ? fighter.themeColor
        : PALETTE_FALLBACK_ACCENTS[fighter.palette]);
    ctx.fillStyle = fighter.flashColor ?? paletteColor;
    ctx.globalAlpha = fighter.isFrozen ? 0.72 : 0.85;
    ctx.fillRect(left, top, boxW, boxH);
    ctx.globalAlpha = 1;

    // Palette trim stripe at bottom-center for instant P1/P2 visual separation
    ctx.fillStyle = PALETTE_FALLBACK_ACCENTS[fighter.palette];
    ctx.fillRect(left + 4, Math.round(screenY) - 6, boxW - 8, 4);

    // Phase border
    ctx.lineWidth = 2;
    ctx.strokeStyle = fighter.isFrozen
      ? '#67e8f9'
      : PHASE_COLORS[fighter.phaseLabel];
    ctx.strokeRect(left, top, boxW, boxH);

    // Facing indicator chevron
    const dir = fighter.facing;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(screenX + dir * (boxW / 2 + 8), top + 24);
    ctx.lineTo(screenX + dir * (boxW / 2 + 1), top + 18);
    ctx.lineTo(screenX + dir * (boxW / 2 + 1), top + 30);
    ctx.closePath();
    ctx.fill();

    // Stand Aura indicator if Stand is ON
    if (fighter.isStandOn) {
      ctx.strokeStyle = '#c084fc';
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(
        left - dir * 18,
        top - 10,
        boxW - 6,
        boxH - 10
      );
      ctx.setLineDash([]);
    }

    // Label: State + Frame
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    const label = `${fighter.stateId} f${fighter.stateFrame}`;
    const labelW = Math.max(54, ctx.measureText(label).width + 8);
    ctx.fillStyle = 'rgba(9, 9, 11, 0.85)';
    ctx.fillRect(screenX - labelW / 2, top - 16, labelW, 13);
    ctx.fillStyle = PHASE_COLORS[fighter.phaseLabel];
    ctx.fillText(label, screenX, top - 6);
  }
}

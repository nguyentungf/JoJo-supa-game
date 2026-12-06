import type { DebugRenderBoxes } from '../core/types/SnapshotTypes';
import type { BoxRect } from '../core/types/BlueprintTypes';

export interface DebugBoxVisibility {
  pushbox: boolean;
  hurtbox: boolean;
  hitbox: boolean;
  throwbox: boolean;
}

export class DebugBoxOverlay {
  private static drawBox(
    ctx: CanvasRenderingContext2D,
    box: BoxRect,
    camOffsetX: number,
    floorScreenY: number,
    stroke: string,
    fill: string
  ): void {
    const sx = Math.round(box.x - camOffsetX);
    const sy = Math.round(floorScreenY + box.y);
    ctx.fillStyle = fill;
    ctx.fillRect(sx, sy, box.w, box.h);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.strokeRect(sx + 0.5, sy + 0.5, box.w, box.h);
  }

  public static renderPlayerBoxes(
    ctx: CanvasRenderingContext2D,
    boxes: DebugRenderBoxes,
    camOffsetX: number,
    floorScreenY: number,
    visibility: DebugBoxVisibility
  ): void {
    if (visibility.pushbox) {
      this.drawBox(
        ctx,
        boxes.pushbox,
        camOffsetX,
        floorScreenY,
        '#22c55e',
        'rgba(34, 197, 94, 0.16)'
      );
    }

    if (visibility.hurtbox) {
      for (const hb of boxes.hurtboxes) {
        this.drawBox(
          ctx,
          hb,
          camOffsetX,
          floorScreenY,
          boxes.isInvuln ? '#f8fafc' : '#38bdf8',
          boxes.isParryActive
            ? 'rgba(103, 232, 249, 0.35)'
            : 'rgba(56, 189, 248, 0.2)'
        );
      }
    }

    if (visibility.hitbox) {
      for (const hit of boxes.hitboxes) {
        this.drawBox(
          ctx,
          hit,
          camOffsetX,
          floorScreenY,
          '#ef4444',
          'rgba(239, 68, 68, 0.32)'
        );
      }
    }

    if (visibility.throwbox) {
      for (const tb of boxes.throwboxes) {
        this.drawBox(
          ctx,
          tb,
          camOffsetX,
          floorScreenY,
          '#facc15',
          'rgba(250, 204, 21, 0.32)'
        );
      }
    }
  }
}

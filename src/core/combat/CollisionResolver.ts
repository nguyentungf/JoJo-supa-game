import { COMBAT_CONFIG } from '../config/CombatConfig';
import type { BoxRect, FrameBoxData, HitboxRect } from '../types/BlueprintTypes';
import type { FighterRuntime } from '../fighter/FighterRuntime';

export interface WorldBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export class CollisionResolver {
  public static toWorldBox(fighter: FighterRuntime, local: BoxRect): WorldBox {
    if (fighter.facing === 1) {
      return {
        x: fighter.x + local.x,
        y: fighter.y + local.y,
        w: local.w,
        h: local.h,
      };
    }
    return {
      x: fighter.x - (local.x + local.w),
      y: fighter.y + local.y,
      w: local.w,
      h: local.h,
    };
  }

  public static intersects(a: WorldBox, b: WorldBox): boolean {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  public static getActiveFrameBox(fighter: FighterRuntime): FrameBoxData | null {
    const move = fighter.activeMove;
    if (!move) return null;
    for (const seg of move.timeline) {
      if (fighter.stateFrame >= seg.startFrame && fighter.stateFrame <= seg.endFrame) {
        return seg;
      }
    }
    return move.timeline[move.timeline.length - 1] ?? null;
  }

  public static getPushboxWorld(fighter: FighterRuntime): WorldBox {
    const seg = this.getActiveFrameBox(fighter);
    const local = seg?.pushbox ?? fighter.blueprint.pushboxDefault;
    return this.toWorldBox(fighter, local);
  }

  public static getHurtboxesWorld(fighter: FighterRuntime): WorldBox[] {
    if (
      fighter.stateId === 'ko' ||
      fighter.stateId === 'knockdown' ||
      fighter.stateId === 'air_tech' ||
      fighter.stateId === 'wakeup'
    ) {
      return [];
    }
    const seg = this.getActiveFrameBox(fighter);
    if (seg) {
      return seg.hurtboxes.map((b) => this.toWorldBox(fighter, b));
    }

    if (fighter.y < 0) {
      return [this.toWorldBox(fighter, fighter.blueprint.hurtboxAir)];
    }
    if (
      fighter.stateId === 'crouch' ||
      fighter.stateId === 'block_low' ||
      fighter.stateId === 'hitstun_low'
    ) {
      return [this.toWorldBox(fighter, fighter.blueprint.hurtboxCrouching)];
    }
    return [this.toWorldBox(fighter, fighter.blueprint.hurtboxStanding)];
  }

  public static getHitboxesWorld(
    fighter: FighterRuntime
  ): { box: WorldBox; raw: HitboxRect }[] {
    const move = fighter.activeMove;
    if (!move) return [];
    // Active window check: [startup .. startup + active - 1]
    if (
      fighter.stateFrame < move.startup ||
      fighter.stateFrame >= move.startup + move.active
    ) {
      return [];
    }
    const seg = this.getActiveFrameBox(fighter);
    if (!seg) return [];
    return seg.hitboxes.map((raw) => ({
      raw,
      box: this.toWorldBox(fighter, raw),
    }));
  }

  public static getThrowboxWorld(fighter: FighterRuntime): WorldBox[] {
    if (
      fighter.stateId !== 'throw_start' ||
      fighter.stateFrame !== COMBAT_CONFIG.throw.startupFrames
    ) {
      return [];
    }
    const local: BoxRect = { x: 8, y: -96, w: 46, h: 90 };
    return [this.toWorldBox(fighter, local)];
  }

  public static resolvePushboxesAndBounds(
    p1: FighterRuntime,
    p2: FighterRuntime
  ): void {
    const b1 = this.getPushboxWorld(p1);
    const b2 = this.getPushboxWorld(p2);

    if (this.intersects(b1, b2)) {
      const center1 = b1.x + b1.w / 2;
      const center2 = b2.x + b2.w / 2;
      const overlapX =
        Math.min(b1.x + b1.w, b2.x + b2.w) - Math.max(b1.x, b2.x);

      if (overlapX > 0) {
        const half = overlapX / 2;
        if (center1 <= center2) {
          p1.x -= half;
          p2.x += half;
        } else {
          p1.x += half;
          p2.x -= half;
        }
      }
    }

    // Clamp to world stage walls
    const minX =
      -COMBAT_CONFIG.stage.worldHalfWidth + COMBAT_CONFIG.stage.wallPushMargin;
    const maxX =
      COMBAT_CONFIG.stage.worldHalfWidth - COMBAT_CONFIG.stage.wallPushMargin;

    p1.x = Math.max(minX, Math.min(maxX, p1.x));
    p2.x = Math.max(minX, Math.min(maxX, p2.x));

    // Prevent exceeding viewport max separation
    const dist = Math.abs(p1.x - p2.x);
    if (dist > COMBAT_CONFIG.stage.maxFighterDistance) {
      const mid = (p1.x + p2.x) / 2;
      const halfMax = COMBAT_CONFIG.stage.maxFighterDistance / 2;
      if (p1.x < p2.x) {
        p1.x = mid - halfMax;
        p2.x = mid + halfMax;
      } else {
        p2.x = mid - halfMax;
        p1.x = mid + halfMax;
      }
    }
  }
}

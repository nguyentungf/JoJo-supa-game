import { COMBAT_CONFIG } from '../config/CombatConfig';
import type { MoveData } from '../types/BlueprintTypes';
import type { FighterRuntime } from './FighterRuntime';

export interface ScalingResult {
  multiplier: number;
  scalingPct: number;
  scaledDamage: number;
  effectiveHitstun: number;
  triggerFlipOut: boolean;
}

export class ScalingTracker {
  public static resetCombo(defender: FighterRuntime): void {
    defender.comboHitsReceived = 0;
    defender.comboDamageReceived = 0;
    defender.comboLastScalingPct = 100;
    defender.comboStarterCategory = null;
    defender.juggleHitsReceived = 0;
    defender.hasUsedFreezeInCombo = false;
  }

  public static registerHitAndScale(
    defender: FighterRuntime,
    move: MoveData,
    rawDamage: number,
    isAirborneTarget: boolean
  ): ScalingResult {
    const hitIndex = defender.comboHitsReceived + 1;

    if (hitIndex === 1) {
      if (move.strength === 'LIGHT') {
        defender.comboStarterCategory = 'LIGHT';
      } else if (move.category === 'THROW') {
        defender.comboStarterCategory = 'THROW';
      } else {
        defender.comboStarterCategory = 'OTHER';
      }
    }

    const table = COMBAT_CONFIG.scaling.comboMultipliers;
    const baseMult =
      hitIndex - 1 < table.length
        ? table[hitIndex - 1]
        : table[table.length - 1];

    // Starter L / Throw extra -10% starting from Hit 2
    const starterPenalty =
      hitIndex >= 2 &&
      (defender.comboStarterCategory === 'LIGHT' ||
        defender.comboStarterCategory === 'THROW')
        ? COMBAT_CONFIG.scaling.lightOrThrowStarterExtraPenalty
        : 0;

    let floor: number = COMBAT_CONFIG.scaling.minFloorNormal;
    if (move.category === 'SUPER_LV1') {
      floor = COMBAT_CONFIG.scaling.minFloorSuperLv1;
    } else if (move.category === 'SUPER_LV3') {
      floor = COMBAT_CONFIG.scaling.minFloorSuperLv3;
    }

    const multiplier = Math.max(floor, Number((baseMult - starterPenalty).toFixed(4)));
    const scalingPct = Math.round(multiplier * 100);
    const scaledDamage = Math.max(1, Math.round(rawDamage * multiplier));

    // Hitstun decay from Hit 8: -2f every 2 hits (8, 10, 12...)
    let decay = 0;
    if (hitIndex >= COMBAT_CONFIG.scaling.hitstunDecayStartHit) {
      const steps =
        Math.floor(
          (hitIndex - COMBAT_CONFIG.scaling.hitstunDecayStartHit) /
            COMBAT_CONFIG.scaling.hitstunDecayEveryNHits
        ) + 1;
      decay = steps * COMBAT_CONFIG.scaling.hitstunDecayFrames;
    }
    const effectiveHitstun = Math.max(
      COMBAT_CONFIG.scaling.minHitstunFrames,
      move.hitstun - decay
    );

    defender.comboHitsReceived = hitIndex;
    defender.comboDamageReceived += scaledDamage;
    defender.comboLastScalingPct = scalingPct;

    let triggerFlipOut = false;
    if (isAirborneTarget) {
      defender.juggleHitsReceived += Math.max(1, move.juggleCost);
      if (defender.juggleHitsReceived >= COMBAT_CONFIG.scaling.juggleLimit) {
        triggerFlipOut = true;
      }
    }

    return {
      multiplier,
      scalingPct,
      scaledDamage,
      effectiveHitstun,
      triggerFlipOut,
    };
  }

  public static getEffectiveGravity(defender: FighterRuntime): number {
    const base = defender.blueprint.stats.gravity;
    if (defender.comboHitsReceived >= COMBAT_CONFIG.scaling.gravityBoostStartHit) {
      return base * COMBAT_CONFIG.scaling.gravityBoostMultiplier;
    }
    return base;
  }
}

import { COMBAT_CONFIG } from '../config/CombatConfig';
import type { MoveData } from '../types/BlueprintTypes';
import type { FighterRuntime } from './FighterRuntime';

export class DualEraController {
  public static tickPerFrame(fighter: FighterRuntime): void {
    if (fighter.blueprint.eraMode !== 'STAND_TOGGLE') {
      return;
    }

    // Stand Crash Lockout countdown (4s + requires >= 50 Stand Gauge to unlock)
    if (fighter.isStandLocked) {
      if (fighter.standLockFramesRemaining > 0) {
        fighter.standLockFramesRemaining -= 1;
      }
      const regenPerFrame =
        (fighter.standBlueprint?.regenPerSecondWhenOff ??
          COMBAT_CONFIG.era.standRegenPerSecondOff) / COMBAT_CONFIG.fps;
      fighter.styleGauge = Math.min(
        COMBAT_CONFIG.era.standMax,
        fighter.styleGauge + regenPerFrame
      );
      const unlockThreshold =
        fighter.standBlueprint?.unlockGaugeThreshold ??
        COMBAT_CONFIG.era.standUnlockThreshold;
      if (
        fighter.standLockFramesRemaining <= 0 &&
        fighter.styleGauge >= unlockThreshold
      ) {
        fighter.isStandLocked = false;
      }
      return;
    }

    // Regenerate Stand Gauge when Stand is OFF
    if (!fighter.isStandOn && fighter.stateId !== 'stand_crash') {
      const regenPerFrame =
        (fighter.standBlueprint?.regenPerSecondWhenOff ??
          COMBAT_CONFIG.era.standRegenPerSecondOff) / COMBAT_CONFIG.fps;
      fighter.styleGauge = Math.min(
        COMBAT_CONFIG.era.standMax,
        fighter.styleGauge + regenPerFrame
      );
    }
  }

  public static applyStandDamageDrain(
    defender: FighterRuntime,
    drainAmount: number
  ): boolean {
    if (
      defender.blueprint.eraMode !== 'STAND_TOGGLE' ||
      !defender.isStandOn ||
      drainAmount <= 0
    ) {
      return false;
    }

    defender.styleGauge = Math.max(0, defender.styleGauge - drainAmount);
    if (defender.styleGauge <= 0) {
      // Trigger Stand Crash (48f) and 4s Lockout until gauge >= 50
      defender.isStandOn = false;
      defender.isStandLocked = true;
      defender.standLockFramesRemaining = COMBAT_CONFIG.era.standLockoutFrames;
      defender.stateId = 'stand_crash';
      defender.stateFrame = 1;
      defender.stateDuration =
        defender.standBlueprint?.crashDurationFrames ??
        COMBAT_CONFIG.era.standCrashDurationFrames;
      defender.activeMove = null;
      defender.vx = -defender.facing * 2.5;
      defender.activePopup = {
        type: 'STAND_CRASH',
        ttlFrames: COMBAT_CONFIG.match.popupTtlFrames,
      };
      return true;
    }
    return false;
  }

  public static applyEraMoveActivation(
    fighter: FighterRuntime,
    move: MoveData
  ): void {
    const mod = move.eraModifier;
    if (!mod) return;

    if (fighter.blueprint.eraMode === 'PRE_STAND') {
      // Jonathan 5S: Charge Hamon
      if (
        fighter.blueprint.eraConfig.resourceName === 'HAMON' &&
        mod.chargeResourceAmount
      ) {
        fighter.styleGauge = Math.min(
          COMBAT_CONFIG.era.hamonMax,
          fighter.styleGauge + mod.chargeResourceAmount
        );
      }

      // Jonathan Special: consume Hamon to empower
      if (
        fighter.blueprint.eraConfig.resourceName === 'HAMON' &&
        mod.consumeHamonIfAvailable &&
        fighter.styleGauge >= COMBAT_CONFIG.era.hamonChargePerUse
      ) {
        fighter.styleGauge -= COMBAT_CONFIG.era.hamonChargePerUse;
        fighter.hamonEmpoweredActive = true;
      } else if (move.category === 'SPECIAL') {
        fighter.hamonEmpoweredActive = false;
      }
    } else if (fighter.blueprint.eraMode === 'STAND_TOGGLE') {
      if (mod.isStandToggleAction && !fighter.isStandLocked) {
        fighter.isStandOn = !fighter.isStandOn;
      }
      if (mod.standGaugeCost && mod.standGaugeCost > 0) {
        fighter.styleGauge = Math.max(0, fighter.styleGauge - mod.standGaugeCost);
      }
    }
  }
}

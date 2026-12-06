import { COMBAT_CONFIG } from '../config/CombatConfig';
import type { MoveData } from '../types/BlueprintTypes';
import type { BufferedInputFrame } from '../types/InputTypes';
import type { FighterRuntime } from '../fighter/FighterRuntime';
import { DualEraController } from '../fighter/DualEraController';
import { ScalingTracker } from '../fighter/ScalingTracker';
import { CollisionResolver } from './CollisionResolver';

export interface HitResolutionOutcome {
  type: 'NONE' | 'HIT' | 'BLOCK' | 'PARRY' | 'GUARD_CRUSH' | 'STAND_CRASH';
  damageDealt: number;
  isCounterHit: boolean;
  isChipKo: boolean;
}

export class DamageCalculator {
  public static isDefenderBlocking(
    defender: FighterRuntime,
    defenderInput: BufferedInputFrame | undefined,
    move: MoveData,
    forceBlockMode: 'NONE' | 'ALL' | 'CROUCH'
  ): boolean {
    if (move.hitHeight === 'UNBLOCKABLE') return false;

    // Anti-Air 2H / 623 cannot be air-blocked per Combat Bible V1.0
    const isAntiAir = move.id === '2H' || move.motion === '623';
    if (isAntiAir && defender.y < 0) return false;

    const canEnterBlockState =
      defender.stateId === 'idle' ||
      defender.stateId === 'walk_b' ||
      defender.stateId === 'crouch' ||
      defender.stateId === 'block_high' ||
      defender.stateId === 'block_low' ||
      defender.stateId === 'jump_n' ||
      defender.stateId === 'jump_f' ||
      defender.stateId === 'jump_b' ||
      defender.stateId === 'pre_jump';

    if (!canEnterBlockState) return false;

    let holdingBack = false;
    let holdingDownBack = false;

    if (forceBlockMode === 'ALL') {
      holdingBack = true;
      holdingDownBack = move.hitHeight === 'LOW';
    } else if (forceBlockMode === 'CROUCH') {
      holdingBack = true;
      holdingDownBack = true;
    } else if (defenderInput) {
      const dir = defenderInput.numpadDir;
      holdingBack = dir === 4 || dir === 1 || dir === 7;
      holdingDownBack = dir === 1;
    }

    if (!holdingBack) return false;

    if (defender.y < 0) {
      // Air block blocks non-anti-air attacks
      return true;
    }
    if (move.hitHeight === 'LOW') {
      return holdingDownBack;
    }
    if (move.hitHeight === 'OVERHEAD') {
      return !holdingDownBack;
    }
    return true;
  }

  public static resolveStrike(
    attacker: FighterRuntime,
    defender: FighterRuntime,
    move: MoveData,
    defenderInput: BufferedInputFrame | undefined,
    forceBlockMode: 'NONE' | 'ALL' | 'CROUCH',
    isFirstAttackOfRound: boolean
  ): HitResolutionOutcome {
    const defSeg = CollisionResolver.getActiveFrameBox(defender);

    // Check Dio 5S Vaporization Freeze Parry window
    if (
      defSeg?.parryWindow &&
      defSeg.parryWindow.types.includes('STRIKE')
    ) {
      defender.styleGauge = Math.min(
        COMBAT_CONFIG.era.bloodMax,
        defender.styleGauge + 25
      );
      if (!attacker.hasUsedFreezeInCombo) {
        attacker.hasUsedFreezeInCombo = true;
        attacker.stateId = 'freeze_stun';
        attacker.stateFrame = 1;
        attacker.stateDuration = defSeg.parryWindow.freezeDurationFrames;
        attacker.activeMove = null;
        attacker.vx = 0;
        attacker.vy = 0;
      }
      defender.activePopup = {
        type: 'PARRY',
        ttlFrames: COMBAT_CONFIG.match.popupTtlFrames,
      };
      return {
        type: 'PARRY',
        damageDealt: 0,
        isCounterHit: false,
        isChipKo: false,
      };
    }

    // Invulnerability check
    const invuln = defSeg?.invulnerability ?? [];
    if (
      invuln.includes('ALL') ||
      invuln.includes('STRIKE') ||
      (move.id === '2H' && invuln.includes('AIR') && attacker.y < 0)
    ) {
      return {
        type: 'NONE',
        damageDealt: 0,
        isCounterHit: false,
        isChipKo: false,
      };
    }

    const blocked = this.isDefenderBlocking(
      defender,
      defenderInput,
      move,
      forceBlockMode
    );

    if (blocked) {
      return this.applyBlock(attacker, defender, move);
    }
    return this.applyHit(attacker, defender, move, isFirstAttackOfRound);
  }

  private static applyBlock(
    attacker: FighterRuntime,
    defender: FighterRuntime,
    move: MoveData
  ): HitResolutionOutcome {
    attacker.moveConnected = true;
    attacker.moveWasBlocked = true;
    attacker.hitstopRemaining = move.hitstop.onBlock;
    defender.hitstopRemaining = move.hitstop.onBlock;

    // Chip damage (Hamon boosts chip damage per Combat Bible)
    let chipRatio = move.chipDamageRatio;
    if (attacker.hamonEmpoweredActive && move.category === 'SPECIAL') {
      chipRatio += COMBAT_CONFIG.era.hamonChipBoost;
    }
    const chipDmg = Math.round(move.damage * chipRatio);

    let isChipKo = false;
    if (chipDmg > 0) {
      if (move.canChipKo) {
        defender.hp = Math.max(0, defender.hp - chipDmg);
        isChipKo = defender.hp === 0;
      } else {
        defender.hp = Math.max(1, defender.hp - chipDmg);
      }
      defender.delayedHpHoldTimer = COMBAT_CONFIG.match.delayedHpHoldFrames;
    }

    // Super gain on block
    attacker.superGauge = Math.min(
      COMBAT_CONFIG.super.maxGauge,
      attacker.superGauge + move.superGain.onBlock
    );

    // Guard Gauge Drain
    defender.guardRegenDelayFrames = COMBAT_CONFIG.guard.regenDelayFrames;
    defender.guardGauge = Math.max(0, defender.guardGauge - move.guardGaugeDrain);

    const isCrouchBlock = move.hitHeight === 'LOW';
    defender.vx = attacker.facing * move.pushbackOnBlock;

    if (isChipKo) {
      defender.stateId = 'ko';
      defender.stateFrame = 1;
      defender.activeMove = null;
      defender.activePopup = {
        type: 'CHIP_KO',
        ttlFrames: COMBAT_CONFIG.match.popupTtlFrames,
      };
      return {
        type: 'BLOCK',
        damageDealt: chipDmg,
        isCounterHit: false,
        isChipKo: true,
      };
    }

    if (defender.guardGauge <= 0) {
      defender.guardGauge = 0;
      defender.stateId = 'guard_crush';
      defender.stateFrame = 0;
      defender.stateDuration = COMBAT_CONFIG.guard.crushDurationFrames;
      defender.activeMove = null;
      defender.activePopup = {
        type: 'GUARD_CRUSH',
        ttlFrames: COMBAT_CONFIG.match.popupTtlFrames,
      };
      return {
        type: 'GUARD_CRUSH',
        damageDealt: chipDmg,
        isCounterHit: false,
        isChipKo: false,
      };
    }

    defender.stateId = isCrouchBlock ? 'block_low' : 'block_high';
    defender.stateFrame = 0;
    defender.stateDuration = move.blockstun;
    defender.activeMove = null;

    return {
      type: 'BLOCK',
      damageDealt: chipDmg,
      isCounterHit: false,
      isChipKo: false,
    };
  }

  private static applyHit(
    attacker: FighterRuntime,
    defender: FighterRuntime,
    move: MoveData,
    isFirstAttackOfRound: boolean
  ): HitResolutionOutcome {
    const isCounterHit =
      defender.activeMove !== null &&
      defender.stateFrame <
        defender.activeMove.startup + defender.activeMove.active;

    attacker.moveConnected = true;
    attacker.moveWasBlocked = false;

    const hitstopBonus = isCounterHit ? move.hitstop.counterHitBonus : 0;
    attacker.hitstopRemaining = move.hitstop.onHit + hitstopBonus;
    defender.hitstopRemaining = move.hitstop.onHit + hitstopBonus;

    let rawDamage = move.damage;
    if (isCounterHit) {
      rawDamage = Math.round(rawDamage * 1.1);
    }
    if (attacker.hamonEmpoweredActive && move.category === 'SPECIAL') {
      const boost =
        move.eraModifier?.hamonBoostDmgRatio ??
        COMBAT_CONFIG.era.hamonSpecialDamageBoost;
      rawDamage = Math.round(rawDamage * (1 + boost));
    } else if (
      attacker.blueprint.eraMode === 'PRE_STAND' &&
      attacker.blueprint.eraConfig.resourceName === 'HAMON' &&
      attacker.styleGauge >= COMBAT_CONFIG.era.hamonHeavyBoostMinGauge
    ) {
      const hamonNormalRatio =
        move.id === '5H' || move.id === '2H' || move.id === '6H'
          ? COMBAT_CONFIG.era.hamonHeavyDamageBoost
          : move.id === '5M' || move.id === '2M' || move.id === 'jM'
            ? COMBAT_CONFIG.era.hamonMediumDamageBoost
            : 0;
      if (hamonNormalRatio > 0) {
        rawDamage = Math.round(rawDamage * (1 + hamonNormalRatio));
      }
    }

    const isAirTarget = defender.y < 0 || Boolean(move.launchVelocity);
    const scaling = ScalingTracker.registerHitAndScale(
      defender,
      move,
      rawDamage,
      isAirTarget
    );

    defender.hp = Math.max(0, defender.hp - scaling.scaledDamage);
    defender.delayedHpHoldTimer = COMBAT_CONFIG.match.delayedHpHoldFrames;

    // Dio Blood gain / Super 3 lifesteal heal
    if (move.eraModifier?.bloodGainOnHit) {
      attacker.styleGauge = Math.min(
        COMBAT_CONFIG.era.bloodMax,
        attacker.styleGauge + move.eraModifier.bloodGainOnHit
      );
    }
    if (move.eraModifier?.selfHealOnHit && attacker.hp > 0) {
      attacker.hp = Math.min(
        attacker.maxHp,
        attacker.hp + move.eraModifier.selfHealOnHit
      );
    }

    // Super gain on hit
    attacker.superGauge = Math.min(
      COMBAT_CONFIG.super.maxGauge,
      attacker.superGauge + move.superGain.onHit
    );

    // Popups
    if (isCounterHit) {
      attacker.activePopup = {
        type: 'COUNTER_HIT',
        ttlFrames: COMBAT_CONFIG.match.popupTtlFrames,
      };
    } else if (isFirstAttackOfRound) {
      attacker.activePopup = {
        type: 'FIRST_ATTACK',
        ttlFrames: COMBAT_CONFIG.match.popupTtlFrames,
      };
    }

    // Stand gauge drain if defender has Stand ON
    const standCrashed = DualEraController.applyStandDamageDrain(
      defender,
      Math.round(move.guardGaugeDrain * 0.8)
    );

    if (defender.hp <= 0) {
      defender.stateId = 'ko';
      defender.stateFrame = 1;
      defender.activeMove = null;
      defender.vx = attacker.facing * 3.5;
      defender.vy = -4.5;
      return {
        type: 'HIT',
        damageDealt: scaling.scaledDamage,
        isCounterHit,
        isChipKo: false,
      };
    }

    if (standCrashed) {
      return {
        type: 'STAND_CRASH',
        damageDealt: scaling.scaledDamage,
        isCounterHit,
        isChipKo: false,
      };
    }

    // Flip out / Air Tech if Juggle limit exceeded
    if (scaling.triggerFlipOut) {
      defender.stateId = 'air_tech';
      defender.stateFrame = 1;
      defender.stateDuration = COMBAT_CONFIG.scaling.airTechDurationFrames;
      defender.activeMove = null;
      defender.vx = -defender.facing * Math.abs(COMBAT_CONFIG.scaling.airTechVx);
      defender.vy = COMBAT_CONFIG.scaling.airTechVy;
      ScalingTracker.resetCombo(defender);
      return {
        type: 'HIT',
        damageDealt: scaling.scaledDamage,
        isCounterHit,
        isChipKo: false,
      };
    }

    defender.activeMove = null;
    if (move.knockdown && !move.launchVelocity) {
      defender.stateId = 'knockdown';
      defender.stateFrame = 0;
      defender.stateDuration = move.knockdown.durationFrames;
      defender.vx = attacker.facing * move.pushbackOnHit;
      defender.vy = 0;
    } else if (move.launchVelocity || defender.y < 0) {
      defender.stateId = 'hitstun_air';
      defender.stateFrame = 0;
      defender.stateDuration = scaling.effectiveHitstun + (isCounterHit ? 3 : 0);
      const lv = move.launchVelocity ?? { vx: 2.2, vy: -5.2 };
      defender.vx = attacker.facing * lv.vx;
      defender.vy = lv.vy;
    } else {
      defender.stateId =
        move.hitHeight === 'LOW' ? 'hitstun_low' : 'hitstun';
      defender.stateFrame = 0;
      defender.stateDuration = scaling.effectiveHitstun + (isCounterHit ? 3 : 0);
      defender.vx = attacker.facing * move.pushbackOnHit;
    }

    defender.flashFrames = 4;
    defender.flashColor = isCounterHit ? '#fbbf24' : '#ef4444';

    return {
      type: 'HIT',
      damageDealt: scaling.scaledDamage,
      isCounterHit,
      isChipKo: false,
    };
  }
}

import { COMBAT_CONFIG } from '../config/CombatConfig';
import type { MoveData } from '../types/BlueprintTypes';
import type { AttackStateId } from '../types/StateIds';
import type { FighterRuntime } from './FighterRuntime';

export type CancelRequestType =
  | { kind: 'MOVE'; targetMove: MoveData }
  | { kind: 'JUMP_CANCEL' }
  | { kind: 'STAND_RUSH' };

export class CancelEvaluator {
  /**
   * Combat Bible V1.0:
   * - No Whiff Cancel (only on Hit or Block).
   * - Window: from first Active frame up to Hitstop end + 2 frames.
   * - Chain: L -> M -> H -> Special -> Super; 5L/2L self-chain max 2x.
   * - 2H has [JC] Jump Cancel On Hit.
   */
  public static isCancelWindowOpen(fighter: FighterRuntime): boolean {
    const move = fighter.activeMove;
    if (!move) return false;
    if (!move.cancelRules.allowWhiffCancel && !fighter.moveConnected) {
      return false;
    }
    if (fighter.stateFrame < move.startup) {
      return false;
    }
    return (
      fighter.hitstopRemaining > 0 ||
      fighter.framesSinceHitstopEnd <=
        COMBAT_CONFIG.hitstop.cancelWindowAfterHitstopFrames
    );
  }

  public static canCancelInto(
    fighter: FighterRuntime,
    request: CancelRequestType
  ): boolean {
    const current = fighter.activeMove;
    if (!current) return false;
    if (!this.isCancelWindowOpen(fighter)) return false;

    if (request.kind === 'JUMP_CANCEL') {
      return (
        current.cancelRules.jumpCancelOnHit &&
        fighter.moveConnected &&
        !fighter.moveWasBlocked
      );
    }

    if (request.kind === 'STAND_RUSH') {
      return (
        fighter.blueprint.eraMode === 'STAND_TOGGLE' &&
        !fighter.isStandOn &&
        !fighter.isStandLocked &&
        current.cancelRules.standRushCancelable
      );
    }

    const target = request.targetMove;
    const targetId = target.id as AttackStateId;

    // Super cancel (Lv1 / Lv3)
    if (target.category === 'SUPER_LV1' || target.category === 'SUPER_LV3') {
      return (
        current.cancelRules.superCancelable &&
        fighter.superGauge >= target.superCost
      );
    }

    // Special cancel
    if (target.category === 'SPECIAL') {
      return current.cancelRules.specialCancelable;
    }

    // Self-chain limit for 5L / 2L (max 2x total = 1 self-chain repeat after initial hit)
    if (targetId === current.id && (targetId === '5L' || targetId === '2L')) {
      const maxChain =
        current.cancelRules.selfChainMax ?? COMBAT_CONFIG.cancel.lightSelfChainMax;
      if (fighter.selfChainCount >= maxChain - 1) {
        return false;
      }
      return current.cancelRules.chainTargets.includes(targetId);
    }

    // Standard chain targets (L -> M -> H, etc.)
    return current.cancelRules.chainTargets.includes(targetId);
  }
}

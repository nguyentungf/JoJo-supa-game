import { COMBAT_CONFIG } from '../config/CombatConfig';
import type { MoveData } from '../types/BlueprintTypes';
import type { BufferedInputFrame } from '../types/InputTypes';
import type { AttackStateId, StateId } from '../types/StateIds';
import { InputBuffer } from '../input/InputBuffer';
import { MotionParser } from '../input/MotionParser';
import { CancelEvaluator } from './CancelEvaluator';
import { DualEraController } from './DualEraController';
import { ScalingTracker } from './ScalingTracker';
import type { FighterRuntime } from './FighterRuntime';

export interface MoveStartEvent {
  move: MoveData;
  superFreezeFrames: number;
  hasCutIn: boolean;
}

export class FighterStateMachine {
  public static getTotalMoveFrames(move: MoveData): number {
    return move.startup - 1 + move.active + move.recovery;
  }

  public static resolveMove(
    fighter: FighterRuntime,
    moveId: AttackStateId
  ): MoveData | null {
    if (
      fighter.blueprint.eraMode === 'STAND_TOGGLE' &&
      fighter.isStandOn &&
      fighter.standBlueprint?.standMoves[moveId]
    ) {
      return fighter.standBlueprint.standMoves[moveId] ?? null;
    }
    return fighter.blueprint.moves[moveId] ?? null;
  }

  public static enterMove(
    fighter: FighterRuntime,
    move: MoveData,
    isCancel: boolean
  ): MoveStartEvent {
    if (isCancel && fighter.activeMove?.id === move.id) {
      fighter.selfChainCount += 1;
    } else if (!isCancel) {
      fighter.selfChainCount = 0;
    }

    if (move.superCost > 0) {
      fighter.superGauge = Math.max(0, fighter.superGauge - move.superCost);
    } else {
      fighter.superGauge = Math.min(
        COMBAT_CONFIG.super.maxGauge,
        fighter.superGauge + move.superGain.onWhiff
      );
    }

    fighter.stateId = move.id;
    fighter.stateFrame = 1;
    fighter.stateDuration = this.getTotalMoveFrames(move);
    fighter.activeMove = move;
    fighter.moveConnected = false;
    fighter.moveWasBlocked = false;
    fighter.framesSinceHitstopEnd = 999;
    fighter.currentMoveDidDamage = false;
    fighter.lastChainMoveId = move.id as AttackStateId;

    if (fighter.y === 0) {
      fighter.vx = 0;
    }

    DualEraController.applyEraMoveActivation(fighter, move);

    return {
      move,
      superFreezeFrames: move.superFreezeFrames ?? 0,
      hasCutIn: Boolean(move.hasCutIn),
    };
  }

  public static enterLocomotion(
    fighter: FighterRuntime,
    stateId: StateId,
    duration = 0
  ): void {
    fighter.stateId = stateId;
    fighter.stateFrame = 1;
    fighter.stateDuration = duration;
    fighter.activeMove = null;
    fighter.moveConnected = false;
    fighter.moveWasBlocked = false;
    fighter.selfChainCount = 0;
    fighter.hamonEmpoweredActive = false;
  }

  private static detectRequestedMove(
    fighter: FighterRuntime,
    inputBuffer: InputBuffer,
    latest: BufferedInputFrame
  ): MoveData | null {
    const frames = inputBuffer.getFrames();
    const isAirborne = fighter.y < 0;
    const numpad = latest.numpadDir;
    const isCrouchingInput = numpad === 1 || numpad === 2 || numpad === 3;
    const isForwardInput = numpad === 6 || numpad === 3;

    // 1. Supers (Classic: 236236 / 214214; Simple: SP + M/L for Lv1, SP + H for Lv3)
    if (!isAirborne) {
      const simpleSuper3Pressed =
        (latest.simpleSpecialPressed && latest.held.H) ||
        (Boolean(latest.simpleSpecialHeld) && latest.justPressed.H);
      const super3 = this.resolveMove(fighter, 'super_3');
      if (
        super3 &&
        fighter.superGauge >= super3.superCost &&
        (simpleSuper3Pressed ||
          (latest.justPressed.H &&
            MotionParser.hasMotion(frames, super3.motion ?? '214214')))
      ) {
        return super3;
      }

      const simpleSuper1Pressed =
        (latest.simpleSpecialPressed && (latest.held.M || latest.held.L)) ||
        (Boolean(latest.simpleSpecialHeld) &&
          (latest.justPressed.M || latest.justPressed.L));
      const super1 = this.resolveMove(fighter, 'super_1');
      if (
        super1 &&
        fighter.superGauge >= super1.superCost &&
        (simpleSuper1Pressed ||
          ((latest.justPressed.M || latest.justPressed.L) &&
            MotionParser.hasMotion(frames, super1.motion ?? '236236')))
      ) {
        return super1;
      }
    }

    // 2. Specials (236 / 214 / 623 + L/M/H or Simple Special shortcut)
    if (!isAirborne) {
      if (latest.simpleSpecialPressed) {
        if (isForwardInput) return this.resolveMove(fighter, 'special_3');
        if (isCrouchingInput) return this.resolveMove(fighter, 'special_2');
        return this.resolveMove(fighter, 'special_1');
      }

      const anyAttackPressed =
        latest.justPressed.L || latest.justPressed.M || latest.justPressed.H;
      if (anyAttackPressed) {
        const sp1 = this.resolveMove(fighter, 'special_1');
        const sp2 = this.resolveMove(fighter, 'special_2');
        const sp3 = this.resolveMove(fighter, 'special_3');

        // Prioritize 236 when ending on 6 so walk-forward 236 is never stolen by 623
        if (numpad === 6 && sp1 && MotionParser.hasMotion(frames, sp1.motion ?? '236')) {
          return sp1;
        }
        // Prioritize 623 when ending on 3
        if (numpad === 3 && sp3 && MotionParser.hasMotion(frames, sp3.motion ?? '623')) {
          return sp3;
        }
        if (sp1 && MotionParser.hasMotion(frames, sp1.motion ?? '236')) {
          return sp1;
        }
        if (sp2 && MotionParser.hasMotion(frames, sp2.motion ?? '214')) {
          return sp2;
        }
        if (sp3 && MotionParser.hasMotion(frames, sp3.motion ?? '623')) {
          return sp3;
        }
      }
    }

    // 3. Era Action (S / 2S)
    if (latest.justPressed.S && !isAirborne) {
      if (fighter.blueprint.eraMode === 'STAND_TOGGLE' && fighter.isStandLocked) {
        return null;
      }
      if (isCrouchingInput) {
        const s2 = this.resolveMove(fighter, '2S_action');
        if (s2) return s2;
      }
      return this.resolveMove(fighter, 'S_action');
    }

    // 4. Air Normals
    if (isAirborne) {
      if (latest.justPressed.H) return this.resolveMove(fighter, 'jH');
      if (latest.justPressed.M) return this.resolveMove(fighter, 'jM');
      if (latest.justPressed.L) return this.resolveMove(fighter, 'jL');
      return null;
    }

    // 5. Command Normals (6M / 6H)
    if (isForwardInput) {
      if (latest.justPressed.M) {
        const m6 = this.resolveMove(fighter, '6M');
        if (m6) return m6;
      }
      if (latest.justPressed.H) {
        const h6 = this.resolveMove(fighter, '6H');
        if (h6) return h6;
      }
    }

    // 6. Crouching / Standing Normals
    if (isCrouchingInput) {
      if (latest.justPressed.H) return this.resolveMove(fighter, '2H');
      if (latest.justPressed.M) return this.resolveMove(fighter, '2M');
      if (latest.justPressed.L) return this.resolveMove(fighter, '2L');
    } else {
      if (latest.justPressed.H) return this.resolveMove(fighter, '5H');
      if (latest.justPressed.M) return this.resolveMove(fighter, '5M');
      if (latest.justPressed.L) return this.resolveMove(fighter, '5L');
    }

    return null;
  }

  public static updateFighter(
    fighter: FighterRuntime,
    opponent: FighterRuntime,
    inputBuffer: InputBuffer
  ): MoveStartEvent | null {
    const latest = inputBuffer.getLatest();
    if (!latest) return null;

    // Update facing automatically only when idle/walking/crouching
    if (
      fighter.y === 0 &&
      (fighter.stateId === 'idle' ||
        fighter.stateId === 'walk_f' ||
        fighter.stateId === 'walk_b' ||
        fighter.stateId === 'crouch')
    ) {
      if (opponent.x > fighter.x + 1) fighter.facing = 1;
      else if (opponent.x < fighter.x - 1) fighter.facing = -1;
    }

    // Check Cancels first if currently inside an attack move (even during Hitstop!)
    if (fighter.activeMove) {
      // Jump Cancel on 2H Hit
      if (
        (latest.numpadDir === 7 || latest.numpadDir === 8 || latest.numpadDir === 9) &&
        CancelEvaluator.canCancelInto(fighter, { kind: 'JUMP_CANCEL' })
      ) {
        fighter.hitstopRemaining = 0;
        fighter.jumpDirection =
          latest.numpadDir === 9 ? 1 : latest.numpadDir === 7 ? -1 : 0;
        this.enterLocomotion(
          fighter,
          'pre_jump',
          fighter.blueprint.stats.preJumpFrames
        );
        return null;
      }

      // Stand Rush Cancel
      if (
        latest.justPressed.S &&
        CancelEvaluator.canCancelInto(fighter, { kind: 'STAND_RUSH' })
      ) {
        fighter.hitstopRemaining = 0;
        fighter.isStandOn = true;
        const sMove = this.resolveMove(fighter, 'S_action');
        if (sMove) return this.enterMove(fighter, sMove, true);
      }

      const requestedCancel = this.detectRequestedMove(fighter, inputBuffer, latest);
      if (
        requestedCancel &&
        CancelEvaluator.canCancelInto(fighter, {
          kind: 'MOVE',
          targetMove: requestedCancel,
        })
      ) {
        fighter.hitstopRemaining = 0;
        return this.enterMove(fighter, requestedCancel, true);
      }
    }

    // If frozen in Hitstop, do not advance state frames or physics
    if (fighter.hitstopRemaining > 0) {
      fighter.hitstopRemaining -= 1;
      if (fighter.hitstopRemaining === 0) {
        fighter.framesSinceHitstopEnd = 0;
      }
      return null;
    }

    if (fighter.framesSinceHitstopEnd < 999) {
      fighter.framesSinceHitstopEnd += 1;
    }

    // Handle active attack progression
    if (fighter.activeMove) {
      const seg = fighter.activeMove.timeline.find(
        (t) => fighter.stateFrame >= t.startFrame && fighter.stateFrame <= t.endFrame
      );
      if (seg?.velocity) {
        const vxSigned = (seg.velocity.vx ?? 0) * fighter.facing;
        const vyVal = seg.velocity.vy ?? 0;
        if (seg.velocity.mode === 'SET') {
          if (seg.velocity.vx !== undefined) fighter.vx = vxSigned;
          if (seg.velocity.vy !== undefined) fighter.vy = vyVal;
        } else {
          fighter.vx += vxSigned;
          fighter.vy += vyVal;
        }
      }

      this.applyPhysics(fighter);

      if (fighter.activeMove.airborneOnly && fighter.y === 0) {
        fighter.vx = 0;
        this.enterLocomotion(fighter, 'idle');
        return null;
      }

      if (fighter.stateFrame >= fighter.stateDuration) {
        this.enterLocomotion(fighter, fighter.y < 0 ? 'jump_n' : 'idle');
      } else {
        fighter.stateFrame += 1;
      }
      return null;
    }

    // Handle Stun / Freeze / Knockdown / Throw / Dash / Pre-jump states
    if (
      fighter.stateId === 'hitstun' ||
      fighter.stateId === 'hitstun_low' ||
      fighter.stateId === 'hitstun_air' ||
      fighter.stateId === 'block_high' ||
      fighter.stateId === 'block_low' ||
      fighter.stateId === 'guard_crush' ||
      fighter.stateId === 'stand_crash' ||
      fighter.stateId === 'freeze_stun' ||
      fighter.stateId === 'knockdown' ||
      fighter.stateId === 'wakeup' ||
      fighter.stateId === 'air_tech' ||
      fighter.stateId === 'throw_start' ||
      fighter.stateId === 'throw_whiff' ||
      fighter.stateId === 'throw_hit' ||
      fighter.stateId === 'throw_tech' ||
      fighter.stateId === 'dash_f' ||
      fighter.stateId === 'dash_b' ||
      fighter.stateId === 'pre_jump' ||
      fighter.stateId === 'ko'
    ) {
      this.stepLockedState(fighter, inputBuffer, latest);
      return null;
    }

    // Free neutral / walk / crouch / jump states: check attacks & throws first
    if (fighter.y === 0 && inputBuffer.isThrowPressed()) {
      this.enterLocomotion(fighter, 'throw_start', COMBAT_CONFIG.throw.startupFrames);
      fighter.vx = 0;
      return null;
    }

    const requestedMove = this.detectRequestedMove(fighter, inputBuffer, latest);
    if (requestedMove) {
      return this.enterMove(fighter, requestedMove, false);
    }

    // Airborne neutral movement & landing
    if (
      fighter.y < 0 ||
      fighter.vy < 0 ||
      fighter.stateId === 'jump_n' ||
      fighter.stateId === 'jump_f' ||
      fighter.stateId === 'jump_b'
    ) {
      this.applyPhysics(fighter);
      fighter.stateFrame += 1;
      if (fighter.y >= 0) {
        fighter.y = 0;
        fighter.vy = 0;
        fighter.vx = 0;
        this.enterLocomotion(fighter, 'idle');
      }
      return null;
    }

    // Grounded Dash (66 / 44)
    const frames = inputBuffer.getFrames();
    if (MotionParser.hasMotion(frames, '66')) {
      this.enterLocomotion(fighter, 'dash_f', fighter.blueprint.stats.dashDurationF);
      fighter.vx = fighter.facing * fighter.blueprint.stats.dashSpeedF;
      return null;
    }
    if (MotionParser.hasMotion(frames, '44')) {
      this.enterLocomotion(fighter, 'dash_b', fighter.blueprint.stats.dashDurationB);
      fighter.vx = -fighter.facing * fighter.blueprint.stats.dashSpeedB;
      return null;
    }

    // Jump initiation (7 / 8 / 9)
    if (
      latest.numpadDir === 7 ||
      latest.numpadDir === 8 ||
      latest.numpadDir === 9
    ) {
      fighter.jumpDirection =
        latest.numpadDir === 9 ? 1 : latest.numpadDir === 7 ? -1 : 0;
      this.enterLocomotion(
        fighter,
        'pre_jump',
        fighter.blueprint.stats.preJumpFrames
      );
      fighter.vx = 0;
      return null;
    }

    // Crouch / Walk / Idle
    const dir = latest.numpadDir;
    if (dir === 1 || dir === 2 || dir === 3) {
      if (fighter.stateId !== 'crouch') {
        this.enterLocomotion(fighter, 'crouch');
      } else {
        fighter.stateFrame += 1;
      }
      fighter.vx = 0;
    } else if (dir === 6) {
      if (fighter.stateId !== 'walk_f') {
        this.enterLocomotion(fighter, 'walk_f');
      } else {
        fighter.stateFrame += 1;
      }
      fighter.vx = fighter.facing * fighter.blueprint.stats.walkSpeedF;
    } else if (dir === 4) {
      if (fighter.stateId !== 'walk_b') {
        this.enterLocomotion(fighter, 'walk_b');
      } else {
        fighter.stateFrame += 1;
      }
      fighter.vx = -fighter.facing * fighter.blueprint.stats.walkSpeedB;
    } else {
      if (fighter.stateId !== 'idle') {
        this.enterLocomotion(fighter, 'idle');
      } else {
        fighter.stateFrame += 1;
      }
      fighter.vx = 0;
    }

    this.applyPhysics(fighter);
    return null;
  }

  private static stepLockedState(
    fighter: FighterRuntime,
    inputBuffer: InputBuffer,
    latest: BufferedInputFrame
  ): void {
    if (fighter.stateId === 'ko') {
      this.applyPhysics(fighter);
      fighter.stateFrame += 1;
      return;
    }

    if (fighter.stateId === 'pre_jump') {
      if (fighter.stateFrame >= fighter.stateDuration) {
        const jumpState: StateId =
          fighter.jumpDirection === 1
            ? 'jump_f'
            : fighter.jumpDirection === -1
              ? 'jump_b'
              : 'jump_n';
        this.enterLocomotion(fighter, jumpState);
        fighter.vy = fighter.blueprint.stats.jumpVelocityY;
        fighter.vx =
          fighter.jumpDirection === 1
            ? fighter.facing * fighter.blueprint.stats.jumpForwardVx
            : fighter.jumpDirection === -1
              ? -fighter.facing * fighter.blueprint.stats.jumpBackVx
              : 0;
        this.applyPhysics(fighter);
      } else {
        fighter.stateFrame += 1;
      }
      return;
    }

    // Air hitstun & air tech physics
    this.applyPhysics(fighter);

    // Friction on ground stun / dash
    if (
      fighter.y === 0 &&
      fighter.stateId !== 'dash_f' &&
      fighter.stateId !== 'dash_b'
    ) {
      fighter.vx *= 0.78;
      if (Math.abs(fighter.vx) < 0.1) fighter.vx = 0;
    }

    // Air hitstun lands into knockdown when touching ground
    if (fighter.stateId === 'hitstun_air' && fighter.y >= 0 && fighter.vy >= 0) {
      fighter.y = 0;
      fighter.vy = 0;
      fighter.vx = 0;
      ScalingTracker.resetCombo(fighter);
      this.enterLocomotion(fighter, 'knockdown', 28);
      return;
    }

    if (fighter.stateId === 'air_tech' && fighter.y >= 0 && fighter.vy >= 0) {
      fighter.y = 0;
      fighter.vy = 0;
      fighter.vx = 0;
      this.enterLocomotion(fighter, 'idle');
      return;
    }

    // Dash cancel into attacks allowed after frame 4 of dash_f
    if (fighter.stateId === 'dash_f' && fighter.stateFrame >= 4) {
      const requested = this.detectRequestedMove(fighter, inputBuffer, latest);
      if (requested) {
        this.enterMove(fighter, requested, false);
        return;
      }
    }

    if (fighter.stateFrame >= fighter.stateDuration) {
      if (fighter.stateId === 'knockdown') {
        this.enterLocomotion(fighter, 'wakeup', 10);
        return;
      }
      if (fighter.stateId === 'throw_start') {
        // CollisionResolver resolves grab hit; if still here on > startup, whiff!
        this.enterLocomotion(
          fighter,
          'throw_whiff',
          COMBAT_CONFIG.throw.whiffRecoveryFrames
        );
        return;
      }
      if (
        fighter.stateId === 'block_high' ||
        fighter.stateId === 'block_low'
      ) {
        fighter.postBlockThrowImmunityFrames =
          COMBAT_CONFIG.throw.postBlockThrowImmunityFrames;
      }
      if (
        fighter.stateId === 'hitstun' ||
        fighter.stateId === 'hitstun_low' ||
        fighter.stateId === 'freeze_stun'
      ) {
        ScalingTracker.resetCombo(fighter);
      }
      this.enterLocomotion(fighter, fighter.y < 0 ? 'jump_n' : 'idle');
    } else {
      fighter.stateFrame += 1;
    }
  }

  private static applyPhysics(fighter: FighterRuntime): void {
    fighter.x += fighter.vx;

    if (fighter.y < 0 || fighter.vy < 0) {
      const isJuggled = fighter.stateId === 'hitstun_air';
      const grav = isJuggled
        ? ScalingTracker.getEffectiveGravity(fighter)
        : fighter.blueprint.stats.gravity;

      fighter.y += fighter.vy;
      fighter.vy += grav;

      if (fighter.y >= 0) {
        fighter.y = 0;
        fighter.vy = 0;
      }
    }
  }
}

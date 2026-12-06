import { createEmptyRawInput, type RawPlayerInput } from '../types/InputTypes';
import type { FighterRuntime } from '../fighter/FighterRuntime';
import { SeededRng } from '../math/SeededRng';

export type AiDifficulty = 'EASY' | 'NORMAL' | 'HARD' | 'BIZARRE';

interface AiProfile {
  thinkIntervalFrames: number;
  blockProb: number;
  antiAirProb: number;
  comboProb: number;
  eraActionProb: number;
  aggression: number;
}

const AI_PROFILES: Record<AiDifficulty, AiProfile> = {
  EASY: {
    thinkIntervalFrames: 12,
    blockProb: 0.3,
    antiAirProb: 0.25,
    comboProb: 0.2,
    eraActionProb: 0.2,
    aggression: 0.35,
  },
  NORMAL: {
    thinkIntervalFrames: 6,
    blockProb: 0.58,
    antiAirProb: 0.55,
    comboProb: 0.55,
    eraActionProb: 0.45,
    aggression: 0.55,
  },
  HARD: {
    thinkIntervalFrames: 3,
    blockProb: 0.82,
    antiAirProb: 0.82,
    comboProb: 0.85,
    eraActionProb: 0.72,
    aggression: 0.74,
  },
  BIZARRE: {
    thinkIntervalFrames: 1,
    blockProb: 0.94,
    antiAirProb: 0.95,
    comboProb: 0.96,
    eraActionProb: 0.9,
    aggression: 0.88,
  },
};

export class BotController {
  private readonly profile: AiProfile;
  private queuedInputs: RawPlayerInput[] = [];
  private holdMoveDir: -1 | 0 | 1 = 0; // -1 = back, 0 = neutral, 1 = forward
  private holdFrames = 0;
  private comboStepStage: 0 | 1 | 2 = 0;

  constructor(difficulty: AiDifficulty = 'NORMAL') {
    this.profile = AI_PROFILES[difficulty];
  }

  public reset(): void {
    this.queuedInputs = [];
    this.holdMoveDir = 0;
    this.holdFrames = 0;
    this.comboStepStage = 0;
  }

  private dirInput(
    facing: 1 | -1,
    relForward: -1 | 0 | 1,
    down = false,
    up = false,
    buttons?: Partial<RawPlayerInput['buttons']>
  ): RawPlayerInput {
    const worldDir = relForward * facing;
    return {
      dir: {
        left: worldDir === -1,
        right: worldDir === 1,
        up,
        down,
      },
      buttons: {
        L: Boolean(buttons?.L),
        M: Boolean(buttons?.M),
        H: Boolean(buttons?.H),
        S: Boolean(buttons?.S),
        throwMacro: Boolean(buttons?.throwMacro),
        simpleSpecial: Boolean(buttons?.simpleSpecial),
      },
    };
  }

  private getMoveReach(fighter: FighterRuntime, moveId: 'special_1' | 'special_2'): number {
    const move = fighter.blueprint.moves[moveId];
    if (!move) return 0;
    let maxEnd = 0;
    for (const seg of move.timeline) {
      for (const box of seg.hitboxes) {
        if (box.x + box.w > maxEnd) {
          maxEnd = box.x + box.w;
        }
      }
    }
    return maxEnd + Math.abs(fighter.blueprint.hurtboxStanding.x);
  }

  private queueMotion236(facing: 1 | -1, button: 'L' | 'M' | 'H'): void {
    this.queuedInputs.push(
      this.dirInput(facing, 0, true),
      this.dirInput(facing, 1, true),
      this.dirInput(facing, 1, false, false, { [button]: true })
    );
  }

  private queueMotion214(facing: 1 | -1, button: 'L' | 'M' | 'H'): void {
    this.queuedInputs.push(
      this.dirInput(facing, 0, true),
      this.dirInput(facing, -1, true),
      this.dirInput(facing, -1, false, false, { [button]: true })
    );
  }

  private queueSuper236236(facing: 1 | -1, button: 'M' | 'H'): void {
    this.queuedInputs.push(
      this.dirInput(facing, 0, true),
      this.dirInput(facing, 1, true),
      this.dirInput(facing, 1, false),
      this.dirInput(facing, 0, true),
      this.dirInput(facing, 1, true),
      this.dirInput(facing, 1, false, false, { [button]: true })
    );
  }

  private queueSuper214214(facing: 1 | -1, button: 'M' | 'H'): void {
    this.queuedInputs.push(
      this.dirInput(facing, 0, true),
      this.dirInput(facing, -1, true),
      this.dirInput(facing, -1, false),
      this.dirInput(facing, 0, true),
      this.dirInput(facing, -1, true),
      this.dirInput(facing, -1, false, false, { [button]: true })
    );
  }

  private queueForwardDash(facing: 1 | -1): void {
    this.queuedInputs.push(
      this.dirInput(facing, 1),
      this.dirInput(facing, 0),
      this.dirInput(facing, 1)
    );
  }

  public decideInput(
    bot: FighterRuntime,
    opponent: FighterRuntime,
    rng: SeededRng,
    frameCount: number
  ): RawPlayerInput {
    if (bot.stateId === 'ko') {
      this.reset();
      return createEmptyRawInput();
    }

    // Continue executing queued motion inputs
    if (this.queuedInputs.length > 0) {
      return this.queuedInputs.shift()!;
    }

    const facing = bot.facing;
    const distance = Math.abs(bot.x - opponent.x);

    // 1. Live Hit-Confirm Combo Chain: 5L/2L -> 5M/2M -> Special/Super
    if (bot.activeMove && bot.moveConnected && !bot.moveWasBlocked) {
      if ((bot.stateId === '5L' || bot.stateId === '2L') && this.comboStepStage === 0) {
        if (rng.nextFloat() < this.profile.comboProb) {
          this.comboStepStage = 1;
          const useLowMedium = distance > 74;
          return this.dirInput(facing, 0, useLowMedium, false, { M: true });
        }
      } else if (
        (bot.stateId === '5M' || bot.stateId === '2M') &&
        this.comboStepStage <= 1
      ) {
        if (rng.nextFloat() < this.profile.comboProb) {
          this.comboStepStage = 2;
          if (bot.superGauge >= 3000 && rng.nextFloat() < 0.65) {
            this.queueSuper214214(facing, 'H');
          } else if (bot.superGauge >= 1000 && rng.nextFloat() < 0.45) {
            this.queueSuper236236(facing, 'M');
          } else if (rng.nextFloat() < 0.18) {
            this.queueMotion214(facing, 'H');
          } else {
            this.queueMotion236(facing, 'M');
          }
          return this.queuedInputs.shift()!;
        }
      }
    } else if (!bot.activeMove) {
      this.comboStepStage = 0;
    }

    // 2. Reactive Defense against active opponent attacks
    const oppMove = opponent.activeMove;
    if (oppMove && bot.y === 0) {
      // Dio Shadow Step (2S) evades Space Ripper beam (mirror) or rushes during opponent recovery
      const isBeamProjectile =
        opponent.blueprint.id === 'dio' && oppMove.id === 'special_1';
      if (
        bot.blueprint.id === 'dio' &&
        isBeamProjectile &&
        distance >= 95 &&
        distance <= 230 &&
        bot.stateId === 'idle' &&
        rng.nextFloat() < this.profile.eraActionProb * 0.65
      ) {
        return this.dirInput(facing, 0, true, false, { S: true });
      }

      // Reactive strike/beam defense (High/Low Block or Dio 5S Parry)
      const threatRange =
        oppMove.id === 'special_1'
          ? Math.max(145, this.getMoveReach(opponent, 'special_1') + 10)
          : 145;
      if (distance <= threatRange) {
        if (
          bot.blueprint.id === 'dio' &&
          bot.stateId === 'idle' &&
          distance <= 92 &&
          oppMove.strength !== 'LIGHT' &&
          rng.nextFloat() < this.profile.eraActionProb * 0.35
        ) {
          return this.dirInput(facing, 0, false, false, { S: true });
        }

        const isLowThreat = oppMove.hitHeight === 'LOW';
        const isHighOrOverhead =
          oppMove.hitHeight === 'OVERHEAD' || opponent.y < 0;
        const crouch = isLowThreat ? true : isHighOrOverhead ? false : rng.nextFloat() < 0.35;

        if (bot.stateId === 'block_high' || bot.stateId === 'block_low') {
          return this.dirInput(facing, -1, crouch);
        }

        if (rng.nextFloat() < this.profile.blockProb) {
          this.holdMoveDir = 0;
          this.holdFrames = 0;
          return this.dirInput(facing, -1, crouch);
        }
      }
    }

    // Only initiate new neutral actions when idle/walking/crouching
    const isNeutral =
      bot.y === 0 &&
      (bot.stateId === 'idle' ||
        bot.stateId === 'walk_f' ||
        bot.stateId === 'walk_b' ||
        bot.stateId === 'crouch');

    if (!isNeutral) {
      return createEmptyRawInput();
    }

    // 3. Anti-Air 2H against jumping opponent
    if (
      opponent.y < -18 &&
      distance <= 92 &&
      rng.nextFloat() < this.profile.antiAirProb
    ) {
      return this.dirInput(facing, 0, true, false, { H: true });
    }

    // Continue short movement commit for smooth footsies
    if (this.holdFrames > 0) {
      this.holdFrames -= 1;
      const moveDir = this.holdMoveDir;
      if (this.holdFrames === 0) {
        this.holdMoveDir = 0;
      }
      if (distance > 58 || moveDir !== 1) {
        return this.dirInput(facing, moveDir);
      }
      this.holdFrames = 0;
      this.holdMoveDir = 0;
    }

    // Think cadence gate
    if (frameCount % this.profile.thinkIntervalFrames !== 0) {
      return this.holdMoveDir !== 0
        ? this.dirInput(facing, this.holdMoveDir)
        : createEmptyRawInput();
    }

    // 4. Era Utility: Jonathan charges Hamon safely (after knockdown or outside opponent special_1 range)
    const oppSp1Reach = this.getMoveReach(opponent, 'special_1');
    if (
      bot.blueprint.id === 'jonathan' &&
      bot.styleGauge < 35 &&
      !oppMove &&
      (opponent.stateId === 'knockdown' || distance >= oppSp1Reach + 12) &&
      rng.nextFloat() < this.profile.eraActionProb
    ) {
      return this.dirInput(facing, 0, false, false, { S: true });
    }

    // 5. Super / Whiff Punish on opponent recovery
    const special1MaxRange = this.getMoveReach(bot, 'special_1');
    const special2MaxRange = this.getMoveReach(bot, 'special_2');

    if (
      oppMove &&
      opponent.stateFrame > oppMove.startup + oppMove.active &&
      rng.nextFloat() < this.profile.comboProb
    ) {
      const oppRemaining = Math.max(
        0,
        oppMove.startup - 1 + oppMove.active + oppMove.recovery - opponent.stateFrame
      );
      if (bot.superGauge >= 1000 && distance <= 115 && (!opponent.moveConnected || oppRemaining >= 10)) {
        if (bot.superGauge >= 3000 && rng.nextFloat() < 0.7) {
          this.queueSuper214214(facing, 'H');
        } else {
          this.queueSuper236236(facing, 'M');
        }
        return this.queuedInputs.shift()!;
      }
      if (
        opponent.moveWasBlocked &&
        oppRemaining >= 9 &&
        distance <= 82
      ) {
        return this.dirInput(facing, 0, false, false, { M: true });
      }
      if (
        distance <= special1MaxRange &&
        (!opponent.moveConnected || (opponent.moveWasBlocked && oppRemaining >= 17))
      ) {
        this.queueMotion236(facing, 'M');
        return this.queuedInputs.shift()!;
      }
    }

    // 6. Footsies & Offensive Mixups
    const roll = rng.nextFloat();

    if (distance > 185) {
      if (roll < 0.34 && this.profile.aggression >= 0.5) {
        this.queueForwardDash(facing);
        return this.queuedInputs.shift()!;
      }
      if (
        bot.blueprint.id === 'dio' &&
        distance <= special1MaxRange &&
        roll < 0.25
      ) {
        this.queueMotion236(facing, 'M'); // Space Ripper poke
        return this.queuedInputs.shift()!;
      }
      this.holdMoveDir = 1;
      this.holdFrames = 6;
      return this.dirInput(facing, 1);
    }

    if (distance > 96) {
      if (distance <= special1MaxRange && roll < this.profile.aggression * 0.45) {
        if (distance <= special2MaxRange && rng.nextFloat() < 0.16) {
          this.queueMotion214(facing, 'H');
        } else {
          this.queueMotion236(facing, 'M');
        }
        return this.queuedInputs.shift()!;
      }
      if (roll < 0.82) {
        this.holdMoveDir = 1;
        this.holdFrames = 8;
        return this.dirInput(facing, 1);
      }
      this.holdMoveDir = -1;
      this.holdFrames = 6;
      return this.dirInput(facing, -1);
    }

    // Close/footsie combat range (<= 96px)
    if (roll < this.profile.aggression) {
      const atk = rng.nextFloat();
      if (distance <= 48 && atk < 0.16) {
        return this.dirInput(facing, 0, false, false, { throwMacro: true });
      }
      if (atk < 0.42) {
        return this.dirInput(facing, 0, false, false, { L: true });
      }
      if (atk < 0.62) {
        return this.dirInput(facing, 0, true, false, { L: true });
      }
      if (atk < 0.78) {
        return this.dirInput(facing, 0, false, false, { M: true });
      }
      if (atk < 0.9) {
        // Overhead mixup: 6M for Dio, 6H for Jonathan
        return bot.blueprint.id === 'dio'
          ? this.dirInput(facing, 1, false, false, { M: true })
          : this.dirInput(facing, 1, false, false, { H: true });
      }
      return this.dirInput(facing, 0, false, false, { H: true });
    }

    // Defensive spacing micro-step
    this.holdMoveDir = rng.nextFloat() < 0.6 ? -1 : 0;
    this.holdFrames = 6;
    return this.dirInput(facing, this.holdMoveDir);
  }
}

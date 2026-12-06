import { COMBAT_CONFIG } from '../config/CombatConfig';
import type {
  BufferedInputFrame,
  NumpadDirection,
} from '../types/InputTypes';
import type { MotionCommand } from '../types/BlueprintTypes';

const MOTION_SEQUENCES: Record<Exclude<MotionCommand, 'NONE'>, NumpadDirection[][]> = {
  // 236: Down -> Down-Forward -> Forward (also accept lenient 2 -> 6 if 3 skipped for keyboard comfort)
  '236': [
    [2, 3, 6],
    [2, 6],
  ],
  // 214: Down -> Down-Back -> Back
  '214': [
    [2, 1, 4],
    [2, 4],
  ],
  // 623: Forward -> Down -> Down-Forward (strict [6, 2, 3] to prevent walk-forward 236 theft)
  '623': [[6, 2, 3]],
  // Double quarter-circle forward
  '236236': [
    [2, 3, 6, 2, 3, 6],
    [2, 6, 2, 6],
  ],
  // Double quarter-circle back
  '214214': [
    [2, 1, 4, 2, 1, 4],
    [2, 4, 2, 4],
  ],
  // Dash forward: 6 -> 5 -> 6
  '66': [[6, 5, 6]],
  // Backdash: 4 -> 5 -> 4
  '44': [[4, 5, 4]],
};

function matchesSequenceInOrder(
  dirs: NumpadDirection[],
  pattern: NumpadDirection[]
): boolean {
  let patIdx = pattern.length - 1;
  for (let i = dirs.length - 1; i >= 0 && patIdx >= 0; i--) {
    if (dirs[i] === pattern[patIdx]) {
      patIdx -= 1;
    }
  }
  return patIdx < 0;
}

export class MotionParser {
  public static hasMotion(
    frames: readonly BufferedInputFrame[],
    motion: MotionCommand,
    customWindowFrames?: number
  ): boolean {
    if (motion === 'NONE') return true;

    const isDash = motion === '66' || motion === '44';
    const isDoubleQcf = motion === '236236' || motion === '214214';
    const isDp = motion === '623';
    const windowSize =
      customWindowFrames ??
      (isDash
        ? COMBAT_CONFIG.input.dashDoubleTapWindowFrames
        : isDp
          ? COMBAT_CONFIG.input.dpMotionWindowFrames
          : isDoubleQcf
            ? COMBAT_CONFIG.input.motionWindowFrames + 10
            : COMBAT_CONFIG.input.motionWindowFrames);

    if (frames.length === 0) return false;
    const latestFrame = frames[frames.length - 1].frame;
    const windowDirs = frames
      .filter((f) => latestFrame - f.frame <= windowSize)
      .map((f) => f.numpadDir);

    if (isDash) {
      // Dash requires the final tap to be a fresh transition into 6 or 4 on the latest frame
      const targetDir: NumpadDirection = motion === '66' ? 6 : 4;
      const latest = frames[frames.length - 1];
      const prev = frames[frames.length - 2];
      if (latest.numpadDir !== targetDir || prev?.numpadDir === targetDir) {
        return false;
      }
    }

    const candidates = MOTION_SEQUENCES[motion];
    return candidates.some((pattern) => matchesSequenceInOrder(windowDirs, pattern));
  }
}

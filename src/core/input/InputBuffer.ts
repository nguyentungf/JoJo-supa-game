import { COMBAT_CONFIG } from '../config/CombatConfig';
import {
  type ActionButton,
  type BufferedInputFrame,
  type NumpadDirection,
  type RawDirectionalInput,
  type RawPlayerInput,
  createEmptyRawInput,
} from '../types/InputTypes';
import type { InputHistoryEntry } from '../types/SnapshotTypes';

const BUTTONS: readonly ActionButton[] = ['L', 'M', 'H', 'S'];

export function toNumpadDirection(
  raw: RawDirectionalInput,
  facing: 1 | -1
): NumpadDirection {
  // Standard SOCD cleaning: L+R = Neutral, U+D = Up
  const horizontalWorld = (raw.right ? 1 : 0) - (raw.left ? 1 : 0);
  const vertical = raw.up ? 1 : raw.down ? -1 : 0;

  // Normalize horizontal relative to facing (facing 1 => right is 6, facing -1 => left is 6)
  const forward = horizontalWorld * facing;

  const col = forward === 1 ? 3 : forward === -1 ? 1 : 2;
  const rowOffset = vertical === 1 ? 6 : vertical === -1 ? 0 : 3;
  return (col + rowOffset) as NumpadDirection;
}

export class InputBuffer {
  private frames: BufferedInputFrame[] = [];
  private prevRaw: RawPlayerInput = createEmptyRawInput();
  private history: InputHistoryEntry[] = [];

  public reset(): void {
    this.frames = [];
    this.prevRaw = createEmptyRawInput();
    this.history = [];
  }

  public push(
    frame: number,
    raw: RawPlayerInput,
    facing: 1 | -1
  ): BufferedInputFrame {
    const numpadDir = toNumpadDirection(raw.dir, facing);

    const held: Record<ActionButton, boolean> = {
      L: raw.buttons.L,
      M: raw.buttons.M,
      H: raw.buttons.H,
      S: raw.buttons.S,
    };

    const justPressed: Record<ActionButton, boolean> = {
      L: raw.buttons.L && !this.prevRaw.buttons.L,
      M: raw.buttons.M && !this.prevRaw.buttons.M,
      H: raw.buttons.H && !this.prevRaw.buttons.H,
      S: raw.buttons.S && !this.prevRaw.buttons.S,
    };

    const justReleased: Record<ActionButton, boolean> = {
      L: !raw.buttons.L && this.prevRaw.buttons.L,
      M: !raw.buttons.M && this.prevRaw.buttons.M,
      H: !raw.buttons.H && this.prevRaw.buttons.H,
      S: !raw.buttons.S && this.prevRaw.buttons.S,
    };

    const throwMacroPressed = Boolean(
      raw.buttons.throwMacro && !this.prevRaw.buttons.throwMacro
    );
    const simpleSpecialHeld = Boolean(raw.buttons.simpleSpecial);
    const simpleSpecialPressed = Boolean(
      simpleSpecialHeld && !this.prevRaw.buttons.simpleSpecial
    );

    const entry: BufferedInputFrame = {
      frame,
      numpadDir,
      held,
      justPressed,
      justReleased,
      throwMacroPressed,
      simpleSpecialPressed,
      simpleSpecialHeld,
    };

    this.frames.push(entry);
    if (this.frames.length > COMBAT_CONFIG.input.bufferSizeFrames) {
      this.frames.shift();
    }

    this.recordHistory(frame, numpadDir, held);
    this.prevRaw = {
      dir: { ...raw.dir },
      buttons: { ...raw.buttons },
    };

    return entry;
  }

  private recordHistory(
    frame: number,
    direction: NumpadDirection,
    held: Record<ActionButton, boolean>
  ): void {
    const activeButtons = BUTTONS.filter((b) => held[b]);
    const last = this.history[0];

    const sameButtons =
      last !== undefined &&
      last.direction === direction &&
      last.buttons.length === activeButtons.length &&
      last.buttons.every((b, idx) => b === activeButtons[idx]);

    if (sameButtons && last) {
      last.holdFrames += 1;
      return;
    }

    this.history.unshift({
      frameStamp: frame,
      direction,
      buttons: activeButtons,
      holdFrames: 1,
    });

    if (this.history.length > COMBAT_CONFIG.input.inputHistoryMaxEntries) {
      this.history.length = COMBAT_CONFIG.input.inputHistoryMaxEntries;
    }
  }

  public getLatest(): BufferedInputFrame | undefined {
    return this.frames[this.frames.length - 1];
  }

  public getFrames(): readonly BufferedInputFrame[] {
    return this.frames;
  }

  public getHistory(): InputHistoryEntry[] {
    return this.history.map((item) => ({
      ...item,
      buttons: [...item.buttons],
    }));
  }

  /** Detect simultaneous L+M or chord within throwChordWindowFrames */
  public isThrowPressed(): boolean {
    const latest = this.getLatest();
    if (!latest) return false;
    if (latest.throwMacroPressed) return true;

    const window = COMBAT_CONFIG.input.throwChordWindowFrames;
    const recent = this.frames.slice(-window);
    const lPressed = recent.some((f) => f.justPressed.L);
    const mPressed = recent.some((f) => f.justPressed.M);
    return lPressed && mPressed && (latest.justPressed.L || latest.justPressed.M);
  }
}

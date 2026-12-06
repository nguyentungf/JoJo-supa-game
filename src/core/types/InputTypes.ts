export type ActionButton = 'L' | 'M' | 'H' | 'S';

/** Standard fighting game Numpad direction normalized to facing right (6 = Forward, 4 = Back, 2 = Down, 8 = Up) */
export type NumpadDirection = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/** Raw directional intent in world coordinates before facing normalization */
export interface RawDirectionalInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}

export interface RawPlayerInput {
  dir: RawDirectionalInput;
  buttons: {
    L: boolean;
    M: boolean;
    H: boolean;
    S: boolean;
    /** Optional convenience macro for L+M Throw */
    throwMacro?: boolean;
    /** Optional Simple Special macro */
    simpleSpecial?: boolean;
  };
}

export interface BufferedInputFrame {
  frame: number;
  numpadDir: NumpadDirection;
  held: Record<ActionButton, boolean>;
  justPressed: Record<ActionButton, boolean>;
  justReleased: Record<ActionButton, boolean>;
  throwMacroPressed: boolean;
  simpleSpecialPressed: boolean;
  simpleSpecialHeld?: boolean;
}

export function createEmptyRawInput(): RawPlayerInput {
  return {
    dir: { left: false, right: false, up: false, down: false },
    buttons: { L: false, M: false, H: false, S: false },
  };
}

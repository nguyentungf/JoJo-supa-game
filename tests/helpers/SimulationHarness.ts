import { MatchEngine, type MatchConfigOptions } from '../../src/core/MatchEngine';
import { createEmptyRawInput, type RawPlayerInput } from '../../src/core/types/InputTypes';
import { JONATHAN_BLUEPRINT } from '../../src/data/characters/jonathan';
import { DIO_BLUEPRINT } from '../../src/data/characters/dio';

export function makeInput(
  overrides?: Partial<{
    left: boolean;
    right: boolean;
    up: boolean;
    down: boolean;
    L: boolean;
    M: boolean;
    H: boolean;
    S: boolean;
    throwMacro: boolean;
    simpleSpecial: boolean;
  }>
): RawPlayerInput {
  const base = createEmptyRawInput();
  if (!overrides) return base;
  base.dir.left = Boolean(overrides.left);
  base.dir.right = Boolean(overrides.right);
  base.dir.up = Boolean(overrides.up);
  base.dir.down = Boolean(overrides.down);
  base.buttons.L = Boolean(overrides.L);
  base.buttons.M = Boolean(overrides.M);
  base.buttons.H = Boolean(overrides.H);
  base.buttons.S = Boolean(overrides.S);
  base.buttons.throwMacro = Boolean(overrides.throwMacro);
  base.buttons.simpleSpecial = Boolean(overrides.simpleSpecial);
  return base;
}

export function createTestEngine(
  partial?: Partial<MatchConfigOptions>
): MatchEngine {
  return new MatchEngine({
    mode: 'LOCAL_1V1',
    stageId: 'joestar_mansion',
    seed: 1337,
    p1Blueprint: JONATHAN_BLUEPRINT,
    p2Blueprint: DIO_BLUEPRINT,
    ...partial,
  });
}

export function placeCloseRange(engine: MatchEngine, distance = 55): void {
  const { p1, p2 } = engine.getFighters();
  p1.x = -distance / 2;
  p2.x = distance / 2;
  p1.facing = 1;
  p2.facing = -1;
}

export function stepFrames(
  engine: MatchEngine,
  count: number,
  p1: RawPlayerInput | ((idx: number) => RawPlayerInput) = createEmptyRawInput(),
  p2: RawPlayerInput | ((idx: number) => RawPlayerInput) = createEmptyRawInput()
): void {
  for (let i = 0; i < count; i++) {
    const in1 = typeof p1 === 'function' ? p1(i) : p1;
    const in2 = typeof p2 === 'function' ? p2(i) : p2;
    engine.stepFrame(in1, in2);
  }
}

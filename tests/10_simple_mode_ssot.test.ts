import { describe, expect, it } from 'vitest';
import { DIO_BLUEPRINT } from '../src/data/characters/dio';
import { JONATHAN_BLUEPRINT } from '../src/data/characters/jonathan';
import {
  createTestEngine,
  makeInput,
  placeCloseRange,
  stepFrames,
} from './helpers/SimulationHarness';

describe('10. SIMPLE Mode Shortcuts & Move List SSOT (#16B-DEV)', () => {
  it('executes 5/4 + SP -> special_1, 2/1 + SP -> special_2, 6/3 + SP -> special_3', () => {
    const cases: Array<{
      name: string;
      input: Parameters<typeof makeInput>[0];
      expected: 'special_1' | 'special_2' | 'special_3';
    }> = [
      { name: '5 + SP', input: { simpleSpecial: true }, expected: 'special_1' },
      { name: '4 + SP', input: { left: true, simpleSpecial: true }, expected: 'special_1' },
      { name: '2 + SP', input: { down: true, simpleSpecial: true }, expected: 'special_2' },
      { name: '1 + SP', input: { down: true, left: true, simpleSpecial: true }, expected: 'special_2' },
      { name: '6 + SP', input: { right: true, simpleSpecial: true }, expected: 'special_3' },
      { name: '3 + SP', input: { down: true, right: true, simpleSpecial: true }, expected: 'special_3' },
    ];

    for (const tc of cases) {
      const engine = createTestEngine({
        p1Blueprint: JONATHAN_BLUEPRINT,
        p2Blueprint: DIO_BLUEPRINT,
      });
      placeCloseRange(engine, 160);
      engine.stepFrame(makeInput(tc.input), makeInput());
      expect(engine.getFighters().p1.stateId, tc.name).toBe(tc.expected);
    }
  });

  it('executes SP + M/L -> super_1 (>=1000 gauge) and SP + H -> super_3 (>=3000 gauge) with gauge checks', () => {
    // 1. Insufficient gauge (< 1000) falls back to special_1 instead of super_1
    const lowMeter = createTestEngine();
    lowMeter.getFighters().p1.superGauge = 999;
    lowMeter.stepFrame(makeInput({ simpleSpecial: true, M: true }), makeInput());
    expect(lowMeter.getFighters().p1.stateId).toBe('special_1');
    expect(lowMeter.getFighters().p1.superGauge).toBe(1019); // +20 whiff gain, no super spent

    // 2. SP + M triggers super_1 at >= 1000 gauge
    const lv1M = createTestEngine();
    lv1M.getFighters().p1.superGauge = 1000;
    lv1M.stepFrame(makeInput({ simpleSpecial: true, M: true }), makeInput());
    expect(lv1M.getFighters().p1.stateId).toBe('super_1');
    expect(lv1M.getFighters().p1.superGauge).toBe(0);

    // 3. SP + L also triggers super_1 at >= 1000 gauge
    const lv1L = createTestEngine({ p1Blueprint: DIO_BLUEPRINT });
    lv1L.getFighters().p1.superGauge = 1200;
    lv1L.stepFrame(makeInput({ simpleSpecial: true, L: true }), makeInput());
    expect(lv1L.getFighters().p1.stateId).toBe('super_1');
    expect(lv1L.getFighters().p1.superGauge).toBe(200);

    // 4. Insufficient gauge (< 3000) on SP + H does NOT trigger super_3 or super_1
    const midMeter = createTestEngine();
    midMeter.getFighters().p1.superGauge = 2999;
    midMeter.stepFrame(makeInput({ simpleSpecial: true, H: true }), makeInput());
    expect(midMeter.getFighters().p1.stateId).toBe('special_1');
    expect(midMeter.getFighters().p1.superGauge).toBe(3000); // 2999 + 20 clamped at maxGauge 3000, no super spent

    // 5. SP + H triggers super_3 at >= 3000 gauge
    const lv3 = createTestEngine();
    lv3.getFighters().p1.superGauge = 3000;
    lv3.stepFrame(makeInput({ simpleSpecial: true, H: true }), makeInput());
    expect(lv3.getFighters().p1.stateId).toBe('super_3');
    expect(lv3.getFighters().p1.superGauge).toBe(0);
  });

  it('supports canceling 5H on hit into super_3 via held SP + H or held H + SP', () => {
    const engine = createTestEngine();
    placeCloseRange(engine, 52);
    engine.getFighters().p1.superGauge = 3000;

    // Start 5H (startup 12f) and keep H held when pressing SP on hitstop
    engine.stepFrame(makeInput({ H: true }), makeInput());
    stepFrames(engine, 11, makeInput({ H: true }), makeInput());
    expect(engine.getFighters().p1.moveConnected).toBe(true);

    engine.stepFrame(makeInput({ H: true, simpleSpecial: true }), makeInput());
    expect(engine.getFighters().p1.stateId).toBe('super_3');
  });

  it('defines non-empty simpleShortcut on 100% of Jonathan and Dio moves matching SIMPLE rules', () => {
    for (const bp of [JONATHAN_BLUEPRINT, DIO_BLUEPRINT]) {
      const moves = Object.values(bp.moves).filter((m) => Boolean(m));
      expect(moves.length).toBeGreaterThanOrEqual(16);
      for (const move of moves) {
        expect(move!.simpleShortcut?.trim().length ?? 0, `${bp.id}/${move!.id}`).toBeGreaterThan(0);
      }
      expect(bp.moves.special_1.simpleShortcut).toBe('5 / 4 + SP');
      expect(bp.moves.special_2.simpleShortcut).toBe('2 / 1 + SP');
      expect(bp.moves.special_3.simpleShortcut).toBe('6 / 3 + SP');
      expect(bp.moves.super_1.simpleShortcut).toBe('SP + M / L');
      expect(bp.moves.super_3.simpleShortcut).toBe('SP + H');
    }
  });
});

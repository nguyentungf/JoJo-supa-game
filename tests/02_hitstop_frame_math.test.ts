import { describe, expect, it } from 'vitest';
import { JONATHAN_BLUEPRINT } from '../src/data/characters/jonathan';
import { FighterStateMachine } from '../src/core/fighter/FighterStateMachine';
import {
  createTestEngine,
  makeInput,
  placeCloseRange,
  stepFrames,
} from './helpers/SimulationHarness';

describe('02. Hitstop Freeze & Frame Advantage Math', () => {
  it('freezes match timer and animation frames during Hitstop', () => {
    const engine = createTestEngine();
    placeCloseRange(engine, 52);

    // Jonathan 5M: startup 8, hitstop onHit 6
    engine.stepFrame(makeInput({ M: true }), makeInput());
    stepFrames(engine, 7); // Reach frame 8 -> hits P2

    const { p1 } = engine.getFighters();
    expect(p1.moveConnected).toBe(true);
    expect(p1.hitstopRemaining).toBe(6);

    const frozenFrame = p1.stateFrame;
    const timerBefore = engine.getHudSnapshot().timerSeconds;
    expect(engine.getHudSnapshot().isTimerFrozen).toBe(true);

    // Step 3 frames inside Hitstop -> stateFrame & timer must not advance
    stepFrames(engine, 3);
    expect(engine.getFighters().p1.stateFrame).toBe(frozenFrame);
    expect(engine.getHudSnapshot().timerSeconds).toBe(timerBefore);
  });

  it('matches Combat Bible formula Total = (S-1)+A+R and OnHit/OnBlock Advantage', () => {
    const move5M = JONATHAN_BLUEPRINT.moves['5M']; // S:8, A:4, R:13, Hitstun:18, Blockstun:14
    const total = FighterStateMachine.getTotalMoveFrames(move5M);
    expect(total).toBe(8 - 1 + 4 + 13); // 24f

    const expectedOnHit = move5M.hitstun - (move5M.active - 1 + move5M.recovery); // 18 - (3 + 13) = +2
    const expectedOnBlock = move5M.blockstun - (move5M.active - 1 + move5M.recovery); // 14 - 16 = -2
    expect(expectedOnHit).toBe(2);
    expect(expectedOnBlock).toBe(-2);

    // Simulate frame-by-frame until P1 & P2 recover
    const engine = createTestEngine();
    placeCloseRange(engine, 52);
    engine.stepFrame(makeInput({ M: true }), makeInput());

    let p1IdleFrame = -1;
    let p2IdleFrame = -1;
    for (let f = 1; f <= 60; f++) {
      engine.stepFrame(makeInput(), makeInput());
      const { p1, p2 } = engine.getFighters();
      if (f > 10 && p1.stateId === 'idle' && p1IdleFrame === -1) p1IdleFrame = f;
      if (f > 10 && p2.stateId === 'idle' && p2IdleFrame === -1) p2IdleFrame = f;
    }

    expect(p1IdleFrame).toBeGreaterThan(0);
    expect(p2IdleFrame).toBeGreaterThan(0);
    expect(p2IdleFrame - p1IdleFrame).toBe(expectedOnHit);
  });

  it('applies exact Hitstop tiers (L:4, H:9, Sp:10, Su:14, Counter:+3) & buffers cancels during Hitstop', () => {
    // 1. Light (4f) + Input Buffer during Hitstop -> 5M
    const engL = createTestEngine();
    placeCloseRange(engL, 48);
    engL.stepFrame(makeInput({ L: true }), makeInput());
    stepFrames(engL, 4);
    expect(engL.getFighters().p1.hitstopRemaining).toBe(4);
    // Cancel into 5M while frozen inside Hitstop
    stepFrames(engL, 1);
    expect(engL.getFighters().p1.hitstopRemaining).toBe(3);
    engL.stepFrame(makeInput({ M: true }), makeInput());
    expect(engL.getFighters().p1.stateId).toBe('5M');

    // 2. Heavy (9f) + Counter Hit (+3f => 12f)
    const engH = createTestEngine();
    placeCloseRange(engH, 52);
    engH.stepFrame(makeInput({ H: true }), makeInput());
    stepFrames(engH, 11);
    expect(engH.getFighters().p1.hitstopRemaining).toBe(9);

    const engCounter = createTestEngine();
    placeCloseRange(engCounter, 52);
    // P2 (facing -1) starts slow 6M (left+M, 17f startup), P1 5H (12f startup) counter-hits!
    engCounter.stepFrame(makeInput({ H: true }), makeInput({ left: true, M: true }));
    stepFrames(engCounter, 11);
    expect(engCounter.getFighters().p1.hitstopRemaining).toBe(9 + 3);

    // 3. Special (10f)
    const engSp = createTestEngine();
    placeCloseRange(engSp, 60);
    engSp.stepFrame(makeInput({ simpleSpecial: true }), makeInput());
    stepFrames(engSp, 10);
    expect(engSp.getFighters().p1.hitstopRemaining).toBe(10);

    // 4. Super (14f)
    const engSu = createTestEngine();
    placeCloseRange(engSu, 56);
    engSu.getFighters().p1.superGauge = 1000;
    engSu.stepFrame(makeInput({ down: true }), makeInput());
    engSu.stepFrame(makeInput({ down: true, right: true }), makeInput());
    engSu.stepFrame(makeInput({ right: true }), makeInput());
    engSu.stepFrame(makeInput({ down: true }), makeInput());
    engSu.stepFrame(makeInput({ down: true, right: true }), makeInput());
    engSu.stepFrame(makeInput({ right: true, M: true }), makeInput());
    stepFrames(engSu, 36 + 7); // 36f freeze + 8f startup
    expect(engSu.getFighters().p1.hitstopRemaining).toBe(14);
  });
});

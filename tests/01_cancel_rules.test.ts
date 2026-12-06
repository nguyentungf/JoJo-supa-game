import { describe, expect, it } from 'vitest';
import {
  createTestEngine,
  makeInput,
  placeCloseRange,
  stepFrames,
} from './helpers/SimulationHarness';

describe('01. Cancel Rules, 5L 2-Hit Limit, No-Whiff-Cancel & 2H [JC]', () => {
  it('blocks whiff cancel from 5L into 5M when out of range', () => {
    const engine = createTestEngine();
    placeCloseRange(engine, 300); // Far apart -> 5L whiffs

    engine.stepFrame(makeInput({ L: true }), makeInput());
    expect(engine.getFighters().p1.stateId).toBe('5L');

    // Try canceling during active/recovery frames of whiffed 5L
    stepFrames(engine, 5);
    engine.stepFrame(makeInput({ M: true }), makeInput());
    expect(engine.getFighters().p1.stateId).toBe('5L'); // Must NOT cancel on whiff
  });

  it('allows 5L self-chain max 2 times then chains 5M -> 5H -> 236M on hit', () => {
    const engine = createTestEngine();
    placeCloseRange(engine, 52);

    // 1st 5L (startup 5f)
    engine.stepFrame(makeInput({ L: true }), makeInput());
    stepFrames(engine, 4); // reach active frame 5 -> hits P2
    expect(engine.getFighters().p1.moveConnected).toBe(true);

    // 2nd 5L (self-chain #1 allowed)
    engine.stepFrame(makeInput({ L: true }), makeInput());
    expect(engine.getFighters().p1.stateId).toBe('5L');
    expect(engine.getFighters().p1.selfChainCount).toBe(1);

    // Wait until 2nd 5L connects (hitstop 4f + startup 5f)
    stepFrames(engine, 5);
    expect(engine.getFighters().p1.moveConnected).toBe(true);

    // 3rd 5L MUST be rejected (max 2x self-chain)
    engine.stepFrame(makeInput({ L: true }), makeInput());
    expect(engine.getFighters().p1.stateId).toBe('5L');
    expect(engine.getFighters().p1.selfChainCount).toBe(1);

    // Cancel into 5M -> connects -> 5H -> connects -> 236M Special
    engine.stepFrame(makeInput({ M: true }), makeInput());
    expect(engine.getFighters().p1.stateId).toBe('5M');

    stepFrames(engine, 9);
    expect(engine.getFighters().p1.moveConnected).toBe(true);

    engine.stepFrame(makeInput({ H: true }), makeInput());
    expect(engine.getFighters().p1.stateId).toBe('5H');

    // Wait until 5H connects (startup 12f)
    stepFrames(engine, 12);
    expect(engine.getFighters().p1.moveConnected).toBe(true);

    // Input 236 + M motion during hitstop cancel window
    engine.stepFrame(makeInput({ down: true }), makeInput());
    engine.stepFrame(makeInput({ down: true, right: true }), makeInput());
    engine.stepFrame(makeInput({ right: true, M: true }), makeInput());
    expect(engine.getFighters().p1.stateId).toBe('special_1');
  });

  it('supports 2H [JC] Jump Cancel on Hit but not on Block', () => {
    const engineHit = createTestEngine();
    placeCloseRange(engineHit, 52);

    // 2H hits P2
    engineHit.stepFrame(makeInput({ down: true, H: true }), makeInput());
    stepFrames(engineHit, 9);
    expect(engineHit.getFighters().p1.moveConnected).toBe(true);
    expect(engineHit.getFighters().p1.moveWasBlocked).toBe(false);

    // Jump Cancel [JC] with Up+Forward
    engineHit.stepFrame(makeInput({ up: true, right: true }), makeInput());
    expect(engineHit.getFighters().p1.stateId).toBe('pre_jump');

    // On Block -> Jump Cancel MUST NOT trigger (hold down-back 1 so P2 stays in range and blocks MID 2H)
    const engineBlock = createTestEngine();
    placeCloseRange(engineBlock, 52);
    engineBlock.stepFrame(
      makeInput({ down: true, H: true }),
      makeInput({ down: true, right: true })
    );
    stepFrames(engineBlock, 9, makeInput(), makeInput({ down: true, right: true }));
    expect(engineBlock.getFighters().p1.moveWasBlocked).toBe(true);

    engineBlock.stepFrame(
      makeInput({ up: true, right: true }),
      makeInput({ down: true, right: true })
    );
    expect(engineBlock.getFighters().p1.stateId).toBe('2H');
  });

  it('executes full air combo 2H [JC] -> pre_jump (4f) -> jump_f -> jL -> jM -> jH and blocks Whiff 2H [JC]', () => {
    // 1. Whiff 2H cannot Jump Cancel
    const whiffEng = createTestEngine();
    placeCloseRange(whiffEng, 300);
    whiffEng.stepFrame(makeInput({ down: true, H: true }), makeInput());
    stepFrames(whiffEng, 9);
    whiffEng.stepFrame(makeInput({ up: true, right: true }), makeInput());
    expect(whiffEng.getFighters().p1.stateId).toBe('2H');

    // 2. Full air route on Hit
    const eng = createTestEngine();
    placeCloseRange(eng, 48);
    eng.stepFrame(makeInput({ down: true, H: true }), makeInput());
    stepFrames(eng, 8); // Frame 9 active hits P2
    expect(eng.getFighters().p1.moveConnected).toBe(true);

    // Jump Cancel -> pre_jump (4f) -> jump_f
    eng.stepFrame(makeInput({ up: true, right: true }), makeInput());
    expect(eng.getFighters().p1.stateId).toBe('pre_jump');

    stepFrames(eng, 4);
    expect(eng.getFighters().p1.stateId).toBe('jump_f');

    // Rise 6 frames then jL -> hit -> jM -> hit -> jH -> hit
    stepFrames(eng, 6);
    eng.stepFrame(makeInput({ L: true }), makeInput());
    expect(eng.getFighters().p1.stateId).toBe('jL');
    stepFrames(eng, 5);
    expect(eng.getFighters().p1.moveConnected).toBe(true);

    eng.stepFrame(makeInput({ M: true }), makeInput());
    expect(eng.getFighters().p1.stateId).toBe('jM');
    stepFrames(eng, 7);
    expect(eng.getFighters().p1.moveConnected).toBe(true);

    eng.stepFrame(makeInput({ H: true }), makeInput());
    expect(eng.getFighters().p1.stateId).toBe('jH');
    stepFrames(eng, 10);
    expect(eng.getFighters().p1.moveConnected).toBe(true);
    expect(eng.getFighters().p2.comboHitsReceived).toBe(4);
  });
});

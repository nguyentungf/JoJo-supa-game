import { describe, expect, it } from 'vitest';
import { DIO_BLUEPRINT } from '../src/data/characters/dio';
import { JONATHAN_BLUEPRINT } from '../src/data/characters/jonathan';
import {
  createTestEngine,
  makeInput,
  placeCloseRange,
  stepFrames,
} from './helpers/SimulationHarness';

describe('03. Guard Gauge, Chip K.O. & Throw Immunity / Tech', () => {
  it('drains Guard Gauge on block, triggers 35f guard_crush with no block/regen during crush', () => {
    const engine = createTestEngine({ mode: 'TRAINING' });
    engine.setDummyMode('BLOCK_ALL');
    placeCloseRange(engine, 52);

    const { p2 } = engine.getFighters();
    p2.guardGauge = 15; // One Heavy (-15) breaks guard
    p2.guardRegenDelayFrames = 90;

    engine.stepFrame(makeInput({ H: true }), makeInput());
    stepFrames(engine, 14); // 5H startup 12

    expect(p2.guardGauge).toBe(0);
    expect(p2.stateId).toBe('guard_crush');
    expect(p2.stateDuration).toBe(35);

    // During 35f guard_crush: Guard Gauge does NOT regenerate and P2 cannot block incoming hits
    p2.guardRegenDelayFrames = 0; // Even if delay were 0, guard_crush locks regen
    stepFrames(engine, 10);
    expect(p2.guardGauge).toBe(0);
    expect(p2.stateId).toBe('guard_crush');
  });

  it('enforces real 5f post-block Throw Immunity through MatchEngine without manual state edits', () => {
    const engine = createTestEngine({ mode: 'TRAINING' });
    engine.setDummyMode('BLOCK_ALL');
    placeCloseRange(engine, 130);

    // P1 jump-in jH (blockstun 16f, landing cancels recovery -> heavily plus on block!)
    engine.stepFrame(makeInput({ up: true, right: true }), makeInput());
    stepFrames(engine, 20);
    engine.stepFrame(makeInput({ H: true }), makeInput()); // jH while descending

    // Wait until jH is blocked and P1 lands back in idle while P2 is still in block_high
    for (let f = 0; f < 30; f++) {
      engine.stepFrame(makeInput(), makeInput());
      const { p1, p2 } = engine.getFighters();
      if (p1.y === 0 && p1.stateId === 'idle' && p2.stateId === 'block_high') {
        break;
      }
    }
    expect(engine.getFighters().p1.stateId).toBe('idle');
    expect(engine.getFighters().p2.stateId).toBe('block_high');

    // Start throw_start on the exact frame P2 exits block_high so f5 active lands during 5f immunity!
    while (engine.getFighters().p2.stateFrame < engine.getFighters().p2.stateDuration) {
      engine.stepFrame(makeInput(), makeInput());
    }
    engine.stepFrame(makeInput({ throwMacro: true }), makeInput()); // throw_start f1; P2 exits block_high -> immunity=5
    expect(engine.getFighters().p2.postBlockThrowImmunityFrames).toBe(5);

    // After 4 more frames, P1 throw reaches active f5 while P2 immunity=1 > 0 -> WHIFF!
    stepFrames(engine, 4);
    expect(engine.getFighters().p1.stateId).toBe('throw_start');
    stepFrames(engine, 1);
    expect(engine.getFighters().p1.stateId).toBe('throw_whiff');

    // Recover from whiff -> immunity expired -> throw connects!
    stepFrames(engine, 25);
    placeCloseRange(engine, 44);
    engine.stepFrame(makeInput({ throwMacro: true }), makeInput());
    stepFrames(engine, 14); // 5f startup + >7f tech window
    expect(engine.getFighters().p2.stateId).toBe('knockdown');
  });

  it('checks exact 7f Throw Tech boundary (f7 Pass vs f8 Fail)', () => {
    // f7 (7th frame after grab connects) -> PASS
    const passEng = createTestEngine();
    placeCloseRange(passEng, 44);
    passEng.stepFrame(makeInput({ throwMacro: true }), makeInput());
    stepFrames(passEng, 4); // frame 5 grab connects -> throw_hit stateFrame=0
    expect(passEng.getFighters().p1.stateId).toBe('throw_hit');
    stepFrames(passEng, 6); // stateFrame reaches 6; next frame is 7!
    passEng.stepFrame(makeInput(), makeInput({ throwMacro: true })); // stateFrame=7 <= 7
    expect(passEng.getFighters().p1.stateId).toBe('throw_tech');
    expect(passEng.getFighters().p2.stateId).toBe('throw_tech');

    // f8 (8th frame after grab connects) -> FAIL
    const failEng = createTestEngine();
    placeCloseRange(failEng, 44);
    failEng.stepFrame(makeInput({ throwMacro: true }), makeInput());
    stepFrames(failEng, 4); // grab connects
    stepFrames(failEng, 7); // stateFrame reaches 7 without tech
    failEng.stepFrame(makeInput(), makeInput({ throwMacro: true })); // stateFrame=8 > 7 -> Fails!
    expect(failEng.getFighters().p2.stateId).toBe('knockdown');
    expect(failEng.getFighters().p2.hp).toBe(DIO_BLUEPRINT.maxHp - 85);
  });

  it('prioritizes CHIP_KO over GUARD_CRUSH on Super chip & enforces High/Low/Overhead/Air-Block rules', () => {
    // 1. CHIP_KO takes priority over GUARD_CRUSH when Super drains both HP & Guard to 0
    const chipEng = createTestEngine();
    placeCloseRange(chipEng, 56);
    const { p1, p2 } = chipEng.getFighters();
    p1.superGauge = 1000;
    p2.hp = 10;
    p2.guardGauge = 10;
    p2.guardRegenDelayFrames = 90;

    const crouchBlock = makeInput({ down: true, right: true });
    chipEng.stepFrame(makeInput({ down: true }), crouchBlock);
    chipEng.stepFrame(makeInput({ down: true, right: true }), crouchBlock);
    chipEng.stepFrame(makeInput({ right: true }), crouchBlock);
    chipEng.stepFrame(makeInput({ down: true }), crouchBlock);
    chipEng.stepFrame(makeInput({ down: true, right: true }), crouchBlock);
    chipEng.stepFrame(makeInput({ right: true, M: true }), crouchBlock);

    stepFrames(chipEng, 50, makeInput(), crouchBlock);
    expect(p2.hp).toBe(0);
    expect(p2.stateId).toBe('ko');
    expect(p2.activePopup?.type).toBe('CHIP_KO');

    // 2. Dio 6M (Overhead) hits crouch block, blocked by stand block
    const ovhEng = createTestEngine({
      p1Blueprint: DIO_BLUEPRINT,
      p2Blueprint: JONATHAN_BLUEPRINT,
    });
    placeCloseRange(ovhEng, 50);
    ovhEng.stepFrame(makeInput({ right: true, M: true }), crouchBlock); // 6M vs crouch block
    stepFrames(ovhEng, 17, makeInput(), crouchBlock);
    expect(ovhEng.getFighters().p2.stateId).toBe('hitstun');

    // 3. 2L (Low) hits standing guard, blocked by crouch block
    const lowEng = createTestEngine();
    placeCloseRange(lowEng, 48);
    const standBlock = makeInput({ right: true });
    lowEng.stepFrame(makeInput({ down: true, L: true }), standBlock);
    stepFrames(lowEng, 5, makeInput(), standBlock);
    expect(lowEng.getFighters().p2.stateId).toBe('hitstun_low');

    // 4. 2H (Anti-Air) cannot be air-blocked
    const aaEng = createTestEngine();
    placeCloseRange(aaEng, 46);
    aaEng.stepFrame(makeInput(), makeInput({ up: true })); // P2 jumps
    stepFrames(aaEng, 6, makeInput(), makeInput({ right: true })); // P2 airborne holding back
    aaEng.stepFrame(makeInput({ down: true, H: true }), makeInput({ right: true }));
    stepFrames(aaEng, 9, makeInput(), makeInput({ right: true }));
    expect(aaEng.getFighters().p2.stateId).toBe('hitstun_air');
  });

  it('prevents Special Chip K.O. (leaves 1 HP) while allowing Super Chip K.O.', () => {
    const engine = createTestEngine();
    placeCloseRange(engine, 56);
    const { p1, p2 } = engine.getFighters();
    p2.hp = 5;
    p1.superGauge = 1000;

    const crouchBlock = makeInput({ down: true, right: true });
    engine.stepFrame(makeInput({ simpleSpecial: true }), crouchBlock);
    stepFrames(engine, 14, makeInput(), crouchBlock);
    expect(p2.hp).toBe(1);

    stepFrames(engine, 30, makeInput(), crouchBlock);
    engine.stepFrame(makeInput({ down: true }), crouchBlock);
    engine.stepFrame(makeInput({ down: true, right: true }), crouchBlock);
    engine.stepFrame(makeInput({ right: true }), crouchBlock);
    engine.stepFrame(makeInput({ down: true }), crouchBlock);
    engine.stepFrame(makeInput({ down: true, right: true }), crouchBlock);
    engine.stepFrame(makeInput({ right: true, M: true }), crouchBlock);

    stepFrames(engine, 55, makeInput(), crouchBlock);
    expect(p2.hp).toBe(0);
    expect(p2.stateId).toBe('ko');
  });
});

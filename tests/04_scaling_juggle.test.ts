import { describe, expect, it } from 'vitest';
import { JONATHAN_BLUEPRINT } from '../src/data/characters/jonathan';
import { ScalingTracker } from '../src/core/fighter/ScalingTracker';
import { createFighterRuntime } from '../src/core/fighter/FighterRuntime';
import { CollisionResolver } from '../src/core/combat/CollisionResolver';
import { DIO_BLUEPRINT } from '../src/data/characters/dio';
import {
  createTestEngine,
  makeInput,
  placeCloseRange,
  stepFrames,
} from './helpers/SimulationHarness';

describe('04. Combo Scaling, Hitstun Decay & Anti-Infinite Juggle', () => {
  it('applies L-starter -10% extra penalty from Hit 2 and respects Super floors (35% / 45%)', () => {
    const defender = createFighterRuntime(2, DIO_BLUEPRINT, null, 120, -1);
    const lightMove = JONATHAN_BLUEPRINT.moves['5L'];
    const heavyMove = JONATHAN_BLUEPRINT.moves['5H'];
    const super1 = JONATHAN_BLUEPRINT.moves['super_1'];
    const super3 = JONATHAN_BLUEPRINT.moves['super_3'];

    // Hit 1: 5L starter -> 100%
    const r1 = ScalingTracker.registerHitAndScale(defender, lightMove, 100, false);
    expect(r1.scalingPct).toBe(100);

    // Hit 2: base 90% - 10% starter penalty = 80%
    const r2 = ScalingTracker.registerHitAndScale(defender, heavyMove, 100, false);
    expect(r2.scalingPct).toBe(80);

    // Advance to Hit 9+ -> normal floor 20%
    for (let i = 3; i <= 9; i++) {
      ScalingTracker.registerHitAndScale(defender, heavyMove, 100, false);
    }
    const r10 = ScalingTracker.registerHitAndScale(defender, heavyMove, 100, false);
    expect(r10.scalingPct).toBe(20);

    // Super Lv1 floor = 35%, Super Lv3 floor = 45%
    const s1 = ScalingTracker.registerHitAndScale(defender, super1, 200, false);
    expect(s1.scalingPct).toBe(35);

    const s3 = ScalingTracker.registerHitAndScale(defender, super3, 400, false);
    expect(s3.scalingPct).toBe(45);
  });

  it('applies -2f hitstun decay from Hit 8, +15% gravity after Hit 6, and Flip Out at Juggle 12', () => {
    const defender = createFighterRuntime(2, DIO_BLUEPRINT, null, 120, -1);
    const move = JONATHAN_BLUEPRINT.moves['5M']; // hitstun 18, juggleCost 1

    // Hits 1..5: normal gravity
    for (let i = 1; i <= 5; i++) {
      ScalingTracker.registerHitAndScale(defender, move, 50, true);
    }
    expect(ScalingTracker.getEffectiveGravity(defender)).toBe(
      DIO_BLUEPRINT.stats.gravity
    );

    // Hit 6+: gravity increases +15%
    ScalingTracker.registerHitAndScale(defender, move, 50, true);
    expect(ScalingTracker.getEffectiveGravity(defender)).toBeCloseTo(
      DIO_BLUEPRINT.stats.gravity * 1.15
    );

    // Hit 7: still full hitstun 18
    const hit7 = ScalingTracker.registerHitAndScale(defender, move, 50, true);
    expect(hit7.effectiveHitstun).toBe(18);

    // Hit 8: -2f hitstun decay -> 16f
    const hit8 = ScalingTracker.registerHitAndScale(defender, move, 50, true);
    expect(hit8.effectiveHitstun).toBe(16);

    // Hits 9..11 -> Hit 12 reaches juggleLimit (12) -> Flip Out!
    ScalingTracker.registerHitAndScale(defender, move, 50, true); // 9
    ScalingTracker.registerHitAndScale(defender, move, 50, true); // 10 (-4f = 14)
    ScalingTracker.registerHitAndScale(defender, move, 50, true); // 11
    const hit12 = ScalingTracker.registerHitAndScale(defender, move, 50, true);
    expect(hit12.triggerFlipOut).toBe(true);
  });

  it('triggers invulnerable air_tech Flip Out in live MatchEngine when Juggle reaches 12 & protects wakeup', () => {
    const engine = createTestEngine({ mode: 'TRAINING' });
    placeCloseRange(engine, 48);
    const { p2 } = engine.getFighters();

    // Launch P2 via 2H then repeatedly air-juggle until Juggle limit 12 triggers air_tech
    engine.stepFrame(makeInput({ down: true, H: true }), makeInput());
    stepFrames(engine, 9);
    expect(p2.stateId).toBe('hitstun_air');
    expect(p2.juggleHitsReceived).toBe(2);

    // Simulate repeated 5L juggle hits in real MatchEngine frames keeping P2 airborne
    p2.juggleHitsReceived = 11;
    p2.y = -40;
    p2.vy = 0;
    p2.stateDuration = 40;
    p2.hitstopRemaining = 0;
    engine.getFighters().p1.stateId = 'idle';
    engine.getFighters().p1.activeMove = null;
    engine.getFighters().p1.hitstopRemaining = 0;
    placeCloseRange(engine, 42);

    engine.stepFrame(makeInput({ L: true }), makeInput());
    stepFrames(engine, 5);

    expect(p2.stateId).toBe('air_tech');
    // Invulnerability check: air_tech has 0 hurtboxes so follow-up attacks whiff cleanly
    expect(CollisionResolver.getHurtboxesWorld(p2)).toHaveLength(0);

    // Wakeup also has 0 hurtboxes
    p2.stateId = 'wakeup';
    expect(CollisionResolver.getHurtboxesWorld(p2)).toHaveLength(0);
  });

  it('forbids dio/5S from freezing the same opponent twice within 1 combo', () => {
    const engine = createTestEngine();
    placeCloseRange(engine, 52);
    const { p1, p2 } = engine.getFighters();

    // 1st Parry freezes P1
    engine.stepFrame(makeInput({ M: true }), makeInput({ S: true }));
    stepFrames(engine, 9);
    expect(p1.stateId).toBe('freeze_stun');
    expect(p1.hasUsedFreezeInCombo).toBe(true);

    // Suppose P1 is still in the same combo and attempts another strike into Dio 5S parry
    p1.stateId = 'idle';
    p1.activeMove = null;
    p1.hitstopRemaining = 0;
    p2.stateId = 'idle';
    p2.activeMove = null;
    p2.hitstopRemaining = 0;
    placeCloseRange(engine, 52);

    engine.stepFrame(makeInput({ M: true }), makeInput({ S: true }));
    stepFrames(engine, 9);
    // Must NOT re-freeze P1 while hasUsedFreezeInCombo is true
    expect(p1.stateId).not.toBe('freeze_stun');

    // After combo resets, freeze becomes usable again
    ScalingTracker.resetCombo(p1);
    expect(p1.hasUsedFreezeInCombo).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { DualEraController } from '../src/core/fighter/DualEraController';
import { CollisionResolver } from '../src/core/combat/CollisionResolver';
import { DIO_BLUEPRINT } from '../src/data/characters/dio';
import { JONATHAN_BLUEPRINT } from '../src/data/characters/jonathan';
import {
  DEMO_STAND_BLUEPRINT,
  DEMO_STAND_USER_BLUEPRINT,
} from '../src/data/demoStand';
import {
  createTestEngine,
  makeInput,
  placeCloseRange,
  stepFrames,
} from './helpers/SimulationHarness';

describe('05. Dual-Era Mechanics (Hamon, Freeze Parry, Shadow Step, Dio Lv3) & 600f Headless Run', () => {
  it('charges Jonathan Hamon on 5S and empowers Special +22% and Heavy normals +10% when gauge >= 35', () => {
    const engine = createTestEngine();
    placeCloseRange(engine, 70);

    engine.stepFrame(makeInput({ S: true }), makeInput());
    expect(engine.getFighters().p1.styleGauge).toBe(35);
    stepFrames(engine, 25);

    // 1. Heavy normal (5H: 115 dmg) gets +10% without consuming Hamon
    placeCloseRange(engine, 60);
    const hpBeforeHeavy = engine.getFighters().p2.hp;
    engine.stepFrame(makeInput({ H: true }), makeInput());
    stepFrames(engine, 12);
    expect(hpBeforeHeavy - engine.getFighters().p2.hp).toBe(Math.round(115 * 1.1));
    expect(engine.getFighters().p1.styleGauge).toBe(35);

    // Wait recovery + hitstun reset
    stepFrames(engine, 40);
    placeCloseRange(engine, 70);

    // 2. Empowered Special (Zoom Punch: 110 dmg) consumes Hamon for +22%
    const hpBeforeSpecial = engine.getFighters().p2.hp;
    engine.stepFrame(makeInput({ simpleSpecial: true }), makeInput());
    stepFrames(engine, 14);

    const dmg = hpBeforeSpecial - engine.getFighters().p2.hp;
    expect(dmg).toBe(Math.round(110 * 1.22));
    expect(engine.getFighters().p1.styleGauge).toBe(0);
  });

  it('validates Dio 5S Parry exact boundaries (f4 Fail, f5 Pass, f16 Pass, f17 Fail)', () => {
    // 1. f4 -> NOT in parry window yet (Jonathan 5L hits Dio on f5 if Dio started 5S 1f later)
    const f4Eng = createTestEngine();
    placeCloseRange(f4Eng, 50);
    f4Eng.stepFrame(makeInput({ L: true }), makeInput()); // P1 5L f1
    f4Eng.stepFrame(makeInput(), makeInput({ S: true })); // P2 5S f1 (when P1 hits at f5, P2 is on f4)
    stepFrames(f4Eng, 3);
    expect(f4Eng.getFighters().p2.stateId).toBe('hitstun');

    // 2. f5 -> Parry PASS
    const f5Eng = createTestEngine();
    placeCloseRange(f5Eng, 50);
    f5Eng.stepFrame(makeInput({ L: true }), makeInput({ S: true })); // both start f1 -> hit at f5
    stepFrames(f5Eng, 4);
    expect(f5Eng.getFighters().p1.stateId).toBe('freeze_stun');
    expect(f5Eng.getFighters().p2.styleGauge).toBe(25);

    // 3. f16 -> Parry PASS (Dio starts 5S 11f before P1's 5f L hits)
    const f16Eng = createTestEngine();
    placeCloseRange(f16Eng, 50);
    f16Eng.stepFrame(makeInput(), makeInput({ S: true }));
    stepFrames(f16Eng, 10); // P2 5S at f11
    f16Eng.stepFrame(makeInput({ L: true }), makeInput()); // P1 L f1, P2 f12
    stepFrames(f16Eng, 4); // P1 L f5, P2 5S f16
    expect(f16Eng.getFighters().p1.stateId).toBe('freeze_stun');

    // 4. f17 -> Parry expired -> Dio gets hit
    const f17Eng = createTestEngine();
    placeCloseRange(f17Eng, 50);
    f17Eng.stepFrame(makeInput(), makeInput({ S: true }));
    stepFrames(f17Eng, 11); // P2 5S at f12
    f17Eng.stepFrame(makeInput({ L: true }), makeInput()); // P1 L f1, P2 f13
    stepFrames(f17Eng, 4); // P1 L f5, P2 5S f17
    expect(f17Eng.getFighters().p2.stateId).toBe('hitstun');
  });

  it('grants Dio 2S_action Shadow Step projectile invulnerability on f4..f13', () => {
    const engine = createTestEngine({
      p1Blueprint: DIO_BLUEPRINT,
      p2Blueprint: JONATHAN_BLUEPRINT,
    });
    engine.stepFrame(makeInput({ down: true, S: true }), makeInput());
    expect(engine.getFighters().p1.stateId).toBe('2S_action');

    stepFrames(engine, 2); // f3 -> no invuln yet
    expect(
      CollisionResolver.getActiveFrameBox(engine.getFighters().p1)?.invulnerability
    ).toBeUndefined();

    stepFrames(engine, 1); // f4 -> PROJECTILE invuln active
    expect(
      CollisionResolver.getActiveFrameBox(engine.getFighters().p1)?.invulnerability
    ).toContain('PROJECTILE');

    stepFrames(engine, 9); // f13 -> still invuln
    expect(
      CollisionResolver.getActiveFrameBox(engine.getFighters().p1)?.invulnerability
    ).toContain('PROJECTILE');

    stepFrames(engine, 1); // f14 -> recovery, invuln off
    expect(
      CollisionResolver.getActiveFrameBox(engine.getFighters().p1)?.invulnerability
    ).toBeUndefined();
  });

  it('executes Dio super_3 (60f Freeze + 6f Startup) healing +120 HP clamped <= 950', () => {
    const engine = createTestEngine({
      p1Blueprint: DIO_BLUEPRINT,
      p2Blueprint: JONATHAN_BLUEPRINT,
    });
    placeCloseRange(engine, 54);
    const { p1, p2 } = engine.getFighters();
    p1.superGauge = 3000;
    p1.hp = 880; // 880 + 120 = 1000 -> clamped to 950

    engine.stepFrame(makeInput({ down: true }), makeInput());
    engine.stepFrame(makeInput({ down: true, left: true }), makeInput());
    engine.stepFrame(makeInput({ left: true }), makeInput());
    engine.stepFrame(makeInput({ down: true }), makeInput());
    engine.stepFrame(makeInput({ down: true, left: true }), makeInput());
    engine.stepFrame(makeInput({ left: true, H: true }), makeInput());

    expect(p1.stateId).toBe('super_3');
    stepFrames(engine, 60 + 6); // 60f freeze + 6f startup

    expect(p2.hp).toBe(JONATHAN_BLUEPRINT.maxHp - 410);
    expect(p1.hp).toBe(DIO_BLUEPRINT.maxHp); // Clamped <= 950
  });

  it('triggers Stand Crash (48f) and 4s Lockout until Stand Gauge >= 50', () => {
    const engine = createTestEngine({
      p1Blueprint: DEMO_STAND_USER_BLUEPRINT,
      p1Stand: DEMO_STAND_BLUEPRINT,
    });
    const { p1 } = engine.getFighters();
    p1.isStandOn = true;
    p1.styleGauge = 10;

    const crashed = DualEraController.applyStandDamageDrain(p1, 15);
    expect(crashed).toBe(true);
    expect(p1.isStandOn).toBe(false);
    expect(p1.isStandLocked).toBe(true);
    expect(p1.stateId).toBe('stand_crash');
    expect(p1.stateDuration).toBe(48);

    stepFrames(engine, 240);
    expect(p1.isStandLocked).toBe(true);

    stepFrames(engine, 15);
    expect(p1.styleGauge).toBeGreaterThanOrEqual(50);
    expect(p1.isStandLocked).toBe(false);
  });

  it('runs a deterministic 600-frame (10s) headless match without DOM or drift', () => {
    const runSimulation = () => {
      const eng = createTestEngine({ seed: 9999 });
      for (let f = 0; f < 600; f++) {
        const p1Move = f % 40 < 15 ? makeInput({ right: true }) : makeInput({ L: f % 20 === 0 });
        const p2Move = f % 50 < 10 ? makeInput({ left: true }) : makeInput({ M: f % 30 === 0 });
        eng.stepFrame(p1Move, p2Move);
      }
      return {
        hud: eng.getHudSnapshot(),
        rng: eng.getRngState(),
      };
    };

    const runA = runSimulation();
    const runB = runSimulation();
    expect(runA).toEqual(runB);
    expect(runA.hud.frameCount).toBe(600);
  });
});

import { describe, expect, it } from 'vitest';
import { BotController } from '../src/core/ai/BotController';
import { COMBAT_CONFIG } from '../src/core/config/CombatConfig';
import { SeededRng } from '../src/core/math/SeededRng';
import { MotionParser } from '../src/core/input/MotionParser';
import { MatchEngine } from '../src/core/MatchEngine';
import type { BufferedInputFrame, NumpadDirection } from '../src/core/types/InputTypes';
import { DIO_BLUEPRINT } from '../src/data/characters/dio';
import { JONATHAN_BLUEPRINT } from '../src/data/characters/jonathan';
import {
  createTestEngine,
  makeInput,
  placeCloseRange,
  stepFrames,
} from './helpers/SimulationHarness';

function makeBufferedHistory(dirs: NumpadDirection[], startFrame = 1): BufferedInputFrame[] {
  return dirs.map((dir, i) => ({
    frame: startFrame + i,
    numpadDir: dir,
    held: { L: false, M: false, H: false, S: false },
    justPressed: { L: false, M: false, H: false, S: false },
    justReleased: { L: false, M: false, H: false, S: false },
    throwMacroPressed: false,
    simpleSpecialPressed: false,
  }));
}

function measureSuperOnHitAdvantage(
  p1Bp: typeof JONATHAN_BLUEPRINT,
  p2Bp: typeof DIO_BLUEPRINT,
  isLv3: boolean
): number {
  const eng = createTestEngine({ p1Blueprint: p1Bp, p2Blueprint: p2Bp });
  placeCloseRange(eng, 54);
  const { p1 } = eng.getFighters();
  p1.superGauge = isLv3 ? 3000 : 1000;

  if (isLv3) {
    eng.stepFrame(makeInput({ down: true }), makeInput());
    eng.stepFrame(makeInput({ down: true, left: true }), makeInput());
    eng.stepFrame(makeInput({ left: true }), makeInput());
    eng.stepFrame(makeInput({ down: true }), makeInput());
    eng.stepFrame(makeInput({ down: true, left: true }), makeInput());
    eng.stepFrame(makeInput({ left: true, H: true }), makeInput());
  } else {
    eng.stepFrame(makeInput({ down: true }), makeInput());
    eng.stepFrame(makeInput({ down: true, right: true }), makeInput());
    eng.stepFrame(makeInput({ right: true }), makeInput());
    eng.stepFrame(makeInput({ down: true }), makeInput());
    eng.stepFrame(makeInput({ down: true, right: true }), makeInput());
    eng.stepFrame(makeInput({ right: true, M: true }), makeInput());
  }

  let p1IdleFrame = -1;
  let p2IdleFrame = -1;
  for (let f = 1; f <= 200; f++) {
    eng.stepFrame(makeInput(), makeInput());
    const fts = eng.getFighters();
    if (f > 70 && fts.p1.stateId === 'idle' && p1IdleFrame === -1) {
      p1IdleFrame = f;
    }
    if (f > 70 && fts.p2.stateId === 'idle' && p2IdleFrame === -1) {
      p2IdleFrame = f;
    }
  }
  expect(p1IdleFrame).toBeGreaterThan(0);
  expect(p2IdleFrame).toBeGreaterThan(0);
  return p2IdleFrame - p1IdleFrame;
}

describe('09. Balance Patch #13D (#14-DEV): P0 Frame/Hitbox Fixes, P1 Tuning, Motion & 80-Match AI Sim', () => {
  it('ensures Super Lv1 & Lv3 are positive On Hit (+19f..+23f Oki) and punishable On Block', () => {
    const jLv1Adv = measureSuperOnHitAdvantage(JONATHAN_BLUEPRINT, DIO_BLUEPRINT, false);
    const dLv1Adv = measureSuperOnHitAdvantage(DIO_BLUEPRINT, JONATHAN_BLUEPRINT, false);
    const jLv3Adv = measureSuperOnHitAdvantage(JONATHAN_BLUEPRINT, DIO_BLUEPRINT, true);
    const dLv3Adv = measureSuperOnHitAdvantage(DIO_BLUEPRINT, JONATHAN_BLUEPRINT, true);

    expect(jLv1Adv).toBeGreaterThanOrEqual(19);
    expect(jLv1Adv).toBeLessThanOrEqual(23);
    expect(dLv1Adv).toBeGreaterThanOrEqual(19);
    expect(dLv1Adv).toBeLessThanOrEqual(23);
    expect(jLv3Adv).toBeGreaterThanOrEqual(21);
    expect(jLv3Adv).toBeLessThanOrEqual(24);
    expect(dLv3Adv).toBeGreaterThanOrEqual(21);
    expect(dLv3Adv).toBeLessThanOrEqual(24);

    // On Block stays punishable (-13f..-17f)
    const jS1 = JONATHAN_BLUEPRINT.moves.super_1;
    const dS1 = DIO_BLUEPRINT.moves.super_1;
    const jS3 = JONATHAN_BLUEPRINT.moves.super_3;
    expect(jS1.blockstun - (jS1.active - 1 + jS1.recovery)).toBe(-13);
    expect(dS1.blockstun - (dS1.active - 1 + dS1.recovery)).toBe(-15);
    expect(jS3.blockstun - (jS3.active - 1 + jS3.recovery)).toBe(-17);
  });

  it('hits crouching opponent with Dio special_1 (Space Ripper) and hits y=-170 overhead with 2H Anti-Air', () => {
    // 1. Space Ripper vs crouching Jonathan (CROUCH_HURT top y = -90)
    const ripperEng = createTestEngine({
      p1Blueprint: DIO_BLUEPRINT,
      p2Blueprint: JONATHAN_BLUEPRINT,
    });
    placeCloseRange(ripperEng, 140);
    const hpBefore = ripperEng.getFighters().p2.hp;
    ripperEng.stepFrame(makeInput({ simpleSpecial: true }), makeInput({ down: true }));
    stepFrames(ripperEng, 15, makeInput(), makeInput({ down: true }));
    expect(hpBefore - ripperEng.getFighters().p2.hp).toBe(95);

    // 2. Jonathan & Dio 2H hit airborne opponent with hurtbox reaching y = -170
    for (const bp of [JONATHAN_BLUEPRINT, DIO_BLUEPRINT]) {
      const aaEng = createTestEngine({ p1Blueprint: bp, p2Blueprint: bp });
      placeCloseRange(aaEng, 30);
      const { p2 } = aaEng.getFighters();
      // Place P2 high so P2's AIR_HURT bottom (y + -16 for Jonathan / -16 for Dio) sits near y = -160..-170
      p2.y = -146;
      const p2HpBefore = p2.hp;
      aaEng.stepFrame(makeInput({ down: true, H: true }), makeInput());
      // Hold gravity neutral in test loop via small step? Instead place right above startup
      for (let f = 0; f < bp.moves['2H'].startup; f++) {
        p2.y = -146;
        p2.vy = 0;
        aaEng.stepFrame(makeInput(), makeInput());
      }
      expect(aaEng.getFighters().p2.hp).toBeLessThan(p2HpBefore);
    }
  });

  it('verifies P1/P2 tuning: Jonathan 420 Lv3 / 22f 5S, Dio 60 heal / 42f freeze / PROJECTILE-only 2S', () => {
    expect(COMBAT_CONFIG.era.hamonSpecialDamageBoost).toBe(0.22);
    expect(JONATHAN_BLUEPRINT.moves.super_3.damage).toBe(420);
    expect(JONATHAN_BLUEPRINT.moves.S_action.startup).toBe(10);
    expect(JONATHAN_BLUEPRINT.moves.S_action.recovery).toBe(11);

    // Dio 2S has PROJECTILE only (no STRIKE invuln)
    const eng2s = createTestEngine({ p1Blueprint: DIO_BLUEPRINT, p2Blueprint: JONATHAN_BLUEPRINT });
    placeCloseRange(eng2s, 46);
    eng2s.stepFrame(makeInput({ down: true, S: true }), makeInput({ L: true }));
    stepFrames(eng2s, 5);
    expect(eng2s.getFighters().p1.stateId).toBe('hitstun');

    // Dio special_2 heals +60 HP
    const drainEng = createTestEngine({ p1Blueprint: DIO_BLUEPRINT, p2Blueprint: JONATHAN_BLUEPRINT });
    placeCloseRange(drainEng, 56);
    drainEng.getFighters().p1.hp = 700;
    drainEng.stepFrame(makeInput({ down: true }), makeInput());
    drainEng.stepFrame(makeInput({ down: true, left: true }), makeInput());
    drainEng.stepFrame(makeInput({ left: true, H: true }), makeInput());
    stepFrames(drainEng, 14);
    expect(drainEng.getFighters().p1.hp).toBe(760);

    // Dio 5S Freeze lasts 42f
    const parryEng = createTestEngine({ p1Blueprint: JONATHAN_BLUEPRINT, p2Blueprint: DIO_BLUEPRINT });
    placeCloseRange(parryEng, 50);
    parryEng.stepFrame(makeInput({ L: true }), makeInput({ S: true }));
    stepFrames(parryEng, 4);
    expect(parryEng.getFighters().p1.stateId).toBe('freeze_stun');
    expect(parryEng.getFighters().p1.stateDuration).toBe(42);
  });

  it('prevents 623 from stealing walk-forward 236 while keeping tight 10f [6, 2, 3] DP', () => {
    // MotionParser unit check: 6 -> 2 -> 6 does NOT match 623
    expect(MotionParser.hasMotion(makeBufferedHistory([6, 2, 6]), '623')).toBe(false);
    // Strict [6, 2, 3] within 10f matches 623
    expect(MotionParser.hasMotion(makeBufferedHistory([6, 2, 3]), '623')).toBe(true);
    // Gap > 10f fails 623
    const wideFrames = makeBufferedHistory([6, 5, 5, 5, 5, 5, 5, 5, 5, 5, 2, 3]);
    expect(MotionParser.hasMotion(wideFrames, '623')).toBe(false);

    // Integration: Walk forward (6) -> 2 -> 3 -> 6 + H triggers special_1 (236), NOT special_3 (623)
    const eng236 = createTestEngine();
    eng236.stepFrame(makeInput({ right: true }), makeInput());
    eng236.stepFrame(makeInput({ down: true }), makeInput());
    eng236.stepFrame(makeInput({ down: true, right: true }), makeInput());
    eng236.stepFrame(makeInput({ right: true, H: true }), makeInput());
    expect(eng236.getFighters().p1.stateId).toBe('special_1');

    // Strict 6 -> 2 -> 3 + H triggers special_3 (623)
    const eng623 = createTestEngine();
    eng623.stepFrame(makeInput({ right: true }), makeInput());
    eng623.stepFrame(makeInput({ down: true }), makeInput());
    eng623.stepFrame(makeInput({ down: true, right: true, H: true }), makeInput());
    expect(eng623.getFighters().p1.stateId).toBe('special_3');
  });

  it('allows BotController to trigger 214 special_2 & 214214 super_3 and keeps 80-match symmetric AI win rate in [45%, 55%]', () => {
    let sawSpecial2 = false;
    let sawSuper3 = false;
    let jonathanWins = 0;
    let dioWins = 0;

    const totalMatches = 80;
    for (let i = 0; i < totalMatches; i++) {
      const jonathanIsP1 = i < totalMatches / 2;
      const p1Bp = jonathanIsP1 ? JONATHAN_BLUEPRINT : DIO_BLUEPRINT;
      const p2Bp = jonathanIsP1 ? DIO_BLUEPRINT : JONATHAN_BLUEPRINT;

      const eng = new MatchEngine({
        mode: 'LOCAL_1V1',
        stageId: i % 2 === 0 ? 'joestar_mansion' : 'windknights_lot',
        seed: 1000 + i,
        p1Blueprint: p1Bp,
        p2Blueprint: p2Bp,
      });

      const bot1 = new BotController('BIZARRE');
      const bot2 = new BotController('BIZARRE');
      const rng1 = new SeededRng(5000 + i * 2);
      const rng2 = new SeededRng(5000 + i * 2 + 1);

      for (let f = 0; f < 10000; f++) {
        const { p1, p2 } = eng.getFighters();
        const in1 = bot1.decideInput(p1, p2, rng1, f);
        const in2 = bot2.decideInput(p2, p1, rng2, f);
        eng.stepFrame(in1, in2);

        if (p1.stateId === 'special_2' || p2.stateId === 'special_2') {
          sawSpecial2 = true;
        }
        if (p1.stateId === 'super_3' || p2.stateId === 'super_3') {
          sawSuper3 = true;
        }

        const hud = eng.getHudSnapshot();
        if (hud.matchPhase === 'MATCH_OVER') {
          if (hud.winnerIndex === 1) {
            if (jonathanIsP1) jonathanWins += 1;
            else dioWins += 1;
          } else if (hud.winnerIndex === 2) {
            if (jonathanIsP1) dioWins += 1;
            else jonathanWins += 1;
          }
          break;
        }
      }
    }

    const totalDecided = jonathanWins + dioWins;
    const jonathanWinRate = totalDecided > 0 ? jonathanWins / totalDecided : 0;
    console.log(
      `[80-Match AI Sim] Jonathan ${jonathanWins}W - Dio ${dioWins}W (${(jonathanWinRate * 100).toFixed(1)}% Jonathan)`
    );

    expect(sawSpecial2).toBe(true);
    expect(sawSuper3).toBe(true);
    expect(totalDecided).toBeGreaterThanOrEqual(totalMatches - 4);
    expect(jonathanWinRate).toBeGreaterThanOrEqual(0.45);
    expect(jonathanWinRate).toBeLessThanOrEqual(0.55);
  });
});

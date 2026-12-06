import { describe, expect, it } from 'vitest';
import type { AiDifficulty } from '../src/core/ai/BotController';
import { MatchEngine } from '../src/core/MatchEngine';
import { JONATHAN_BLUEPRINT } from '../src/data/characters/jonathan';
import { DIO_BLUEPRINT } from '../src/data/characters/dio';
import { makeInput, placeCloseRange } from './helpers/SimulationHarness';

describe('08. AI BotController (Deterministic 600f, Defense, Anti-Air, Offense & Palettes)', () => {
  it('runs deterministically for 600 frames across all 4 difficulties (same seed -> identical outcome)', () => {
    const difficulties: AiDifficulty[] = ['EASY', 'NORMAL', 'HARD', 'BIZARRE'];

    for (const difficulty of difficulties) {
      const runOnce = () => {
        const eng = new MatchEngine({
          mode: 'VS_AI',
          stageId: 'windknights_lot',
          seed: 7777,
          aiDifficulty: difficulty,
          p1Blueprint: JONATHAN_BLUEPRINT,
          p2Blueprint: DIO_BLUEPRINT,
          p1Palette: 1,
          p2Palette: 3,
        });

        let botAttacked = false;
        for (let f = 0; f < 600; f++) {
          const p1In =
            f % 45 < 15
              ? makeInput({ right: true })
              : f % 30 === 0
                ? makeInput({ L: true })
                : makeInput();
          eng.stepFrame(p1In, makeInput());
          const scene = eng.getRenderSceneState();
          if (scene.p2.phaseLabel === 'ACTIVE') {
            botAttacked = true;
          }
        }
        return {
          hud: eng.getHudSnapshot(),
          scene: eng.getRenderSceneState(),
          rng: eng.getRngState(),
          botAttacked,
        };
      };

      const runA = runOnce();
      const runB = runOnce();
      expect(runA.hud).toEqual(runB.hud);
      expect(runA.rng).toBe(runB.rng);
      expect(runA.botAttacked).toBe(true);
      expect(runA.scene.p1.palette).toBe(1);
      expect(runA.scene.p2.palette).toBe(3);
    }
  });

  it('reactively blocks incoming High/Low attacks and anti-airs jumping opponents with 2H', () => {
    // 1. BIZARRE bot blocks close-range 2L (Low) or 5M
    let blockedAtLeastOnce = false;
    for (let seed = 1; seed <= 5; seed++) {
      const eng = new MatchEngine({
        mode: 'VS_AI',
        stageId: 'joestar_mansion',
        seed,
        aiDifficulty: 'BIZARRE',
        p1Blueprint: JONATHAN_BLUEPRINT,
        p2Blueprint: DIO_BLUEPRINT,
      });
      placeCloseRange(eng, 54);
      eng.stepFrame(makeInput({ down: true, L: true }), makeInput());
      for (let f = 0; f < 8; f++) {
        eng.stepFrame(makeInput(), makeInput());
        const p2State = eng.getFighters().p2.stateId;
        if (p2State === 'block_low' || p2State === 'block_high' || p2State === 'S_action') {
          blockedAtLeastOnce = true;
        }
      }
      if (blockedAtLeastOnce) break;
    }
    expect(blockedAtLeastOnce).toBe(true);

    // 2. BIZARRE bot triggers 2H Anti-Air when P1 jumps in close
    let triggeredAntiAir = false;
    for (let seed = 1; seed <= 5; seed++) {
      const eng = new MatchEngine({
        mode: 'VS_AI',
        stageId: 'joestar_mansion',
        seed,
        aiDifficulty: 'BIZARRE',
        p1Blueprint: JONATHAN_BLUEPRINT,
        p2Blueprint: DIO_BLUEPRINT,
      });
      placeCloseRange(eng, 68);
      eng.stepFrame(makeInput({ up: true, right: true }), makeInput());
      for (let f = 0; f < 16; f++) {
        eng.stepFrame(makeInput(), makeInput());
        if (eng.getFighters().p2.stateId === '2H') {
          triggeredAntiAir = true;
          break;
        }
      }
      if (triggeredAntiAir) break;
    }
    expect(triggeredAntiAir).toBe(true);
  });

  it('allows Jonathan AI to charge Hamon and Dio AI to deal real damage in VS_AI matches', () => {
    const eng = new MatchEngine({
      mode: 'VS_AI',
      stageId: 'joestar_mansion',
      seed: 101,
      aiDifficulty: 'HARD',
      p1Blueprint: DIO_BLUEPRINT,
      p2Blueprint: JONATHAN_BLUEPRINT,
      p1Palette: 2,
      p2Palette: 1,
    });

    let jonathanChargedHamon = false;
    for (let f = 0; f < 400; f++) {
      eng.stepFrame(makeInput(), makeInput());
      if (eng.getFighters().p2.styleGauge > 0) {
        jonathanChargedHamon = true;
      }
    }

    expect(jonathanChargedHamon).toBe(true);
    expect(eng.getFighters().p1.hp).toBeLessThan(DIO_BLUEPRINT.maxHp);
    expect(eng.getRenderSceneState().p1.palette).toBe(2);
    expect(eng.getRenderSceneState().p2.palette).toBe(1);
  });

  it('MIN-03: runs Bo3 full match with intro & victory states to MATCH_OVER then resets cleanly', () => {
    const eng = new MatchEngine({
      mode: 'VS_AI',
      stageId: 'joestar_mansion',
      seed: 2026,
      aiDifficulty: 'BIZARRE',
      p1Blueprint: JONATHAN_BLUEPRINT,
      p2Blueprint: DIO_BLUEPRINT,
      enableIntro: true,
    });

    // Verify INTRO phase runs 30f with both fighters in 'intro' state
    expect(eng.getHudSnapshot().matchPhase).toBe('INTRO');
    expect(eng.getFighters().p1.stateId).toBe('intro');
    expect(eng.getFighters().p2.stateId).toBe('intro');

    for (let f = 0; f < 29; f++) {
      eng.stepFrame(makeInput(), makeInput());
    }
    expect(eng.getHudSnapshot().matchPhase).toBe('INTRO');
    expect(eng.getFighters().p1.stateFrame).toBe(30);

    eng.stepFrame(makeInput(), makeInput());
    expect(eng.getHudSnapshot().matchPhase).toBe('FIGHTING');
    expect(eng.getFighters().p1.stateId).toBe('idle');

    // Soak Bo3 match until MATCH_OVER (P1 walks forward/attacks intermittently against BIZARRE AI)
    let sawVictoryState = false;
    let reachedMatchOver = false;
    for (let f = 0; f < 6000; f++) {
      const p1In =
        f % 30 < 10
          ? makeInput({ right: true })
          : f % 25 === 0
            ? makeInput({ L: true })
            : makeInput();
      eng.stepFrame(p1In, makeInput());
      const hud = eng.getHudSnapshot();
      const { p1, p2 } = eng.getFighters();
      if (p1.stateId === 'victory' || p2.stateId === 'victory') {
        sawVictoryState = true;
      }
      if (hud.matchPhase === 'MATCH_OVER') {
        reachedMatchOver = true;
        break;
      }
    }

    expect(reachedMatchOver).toBe(true);
    expect(sawVictoryState).toBe(true);
    const endHud = eng.getHudSnapshot();
    expect(endHud.winnerIndex === 1 || endHud.winnerIndex === 2).toBe(true);

    // Reset match cleanly for Rematch
    eng.resetMatch();
    const resetHud = eng.getHudSnapshot();
    expect(resetHud.roundNumber).toBe(1);
    expect(resetHud.matchPhase).toBe('INTRO');
    expect(resetHud.winnerIndex).toBeNull();
    expect(resetHud.p1.roundsWon).toBe(0);
    expect(resetHud.p2.roundsWon).toBe(0);
    expect(resetHud.p1.hp).toBe(JONATHAN_BLUEPRINT.maxHp);
    expect(resetHud.p2.hp).toBe(DIO_BLUEPRINT.maxHp);
    expect(resetHud.p1.superGauge).toBe(0);
    expect(resetHud.p2.superGauge).toBe(0);

    for (let f = 0; f < 120; f++) {
      eng.stepFrame(makeInput(), makeInput());
    }
    expect(eng.getHudSnapshot().matchPhase).toBe('FIGHTING');
  });

  it('guards Part 1 voice cues (zoom_punch, scarlet_overdrive, dio grunts, hurt_light/heavy) via availableSfxKeys', () => {
    // Without those future files in availableSfxKeys -> never emits missing cues
    const emptyEng = new MatchEngine({
      mode: 'LOCAL_1V1',
      stageId: 'joestar_mansion',
      p1Blueprint: JONATHAN_BLUEPRINT,
      p2Blueprint: DIO_BLUEPRINT,
      availableSfxKeys: [],
    });
    placeCloseRange(emptyEng, 60);
    emptyEng.stepFrame(makeInput({ simpleSpecial: true }), makeInput());
    for (let f = 0; f < 15; f++) {
      emptyEng.stepFrame(makeInput(), makeInput());
      expect(
        emptyEng
          .getRenderSceneState()
          .audioCues.some((c) => c.sfxId === 'jonathan/zoom_punch')
      ).toBe(false);
    }

    // With future files present in availableSfxKeys -> triggers cleanly
    const fullEng = new MatchEngine({
      mode: 'LOCAL_1V1',
      stageId: 'joestar_mansion',
      p1Blueprint: JONATHAN_BLUEPRINT,
      p2Blueprint: DIO_BLUEPRINT,
      availableSfxKeys: [
        'jonathan/zoom_punch',
        'jonathan/scarlet_overdrive',
        'jonathan/hurt_light',
        'dio/grunt_light',
        'dio/hurt_heavy',
      ],
    });
    placeCloseRange(fullEng, 60);
    fullEng.stepFrame(makeInput({ simpleSpecial: true }), makeInput());
    let sawZoomVoice = false;
    let sawDioHurtHeavy = false;
    for (let f = 0; f < 15; f++) {
      fullEng.stepFrame(makeInput(), makeInput());
      for (const c of fullEng.getRenderSceneState().audioCues) {
        if (c.sfxId === 'jonathan/zoom_punch') sawZoomVoice = true;
        if (c.sfxId === 'dio/hurt_heavy') sawDioHurtHeavy = true;
      }
    }
    expect(sawZoomVoice).toBe(true);
    expect(sawDioHurtHeavy).toBe(true);
  });
});

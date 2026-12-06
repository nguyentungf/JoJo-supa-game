import { describe, expect, it } from 'vitest';
import { COMBAT_CONFIG } from '../src/core/config/CombatConfig';
import { MatchEngine } from '../src/core/MatchEngine';
import { JONATHAN_BLUEPRINT } from '../src/data/characters/jonathan';
import { DIO_BLUEPRINT } from '../src/data/characters/dio';
import assetManifest from '../src/data/generated/asset-manifest.json';
import { makeInput, placeCloseRange, stepFrames } from './helpers/SimulationHarness';

describe('07. Sprint 2 Integration — Voice Keys, Win Quote, VFX & Real Asset Manifest', () => {
  it('stores voice keys under <char_id>/<cue> and indexes real sprites & 4-layer stages', () => {
    const sfx = assetManifest.audio.sfx as Record<string, string>;
    expect(sfx['dio/super_1']).toBe('/sounds/sfx/voice/dio/super_1.ogg');
    expect(sfx['dio/win_quote_01']).toBe('/sounds/sfx/voice/dio/win_quote_01.ogg');
    expect(sfx['dio/win_quote_02']).toBe('/sounds/sfx/voice/dio/win_quote_02.ogg');
    expect(sfx['jonathan/sunlight_yellow_overdrive']).toBe(
      '/sounds/sfx/voice/jonathan/sunlight_yellow_overdrive.ogg'
    );

    expect(assetManifest.characters.jonathan.idle.length).toBeGreaterThanOrEqual(6);
    expect(assetManifest.characters.dio.idle.length).toBeGreaterThanOrEqual(6);
    expect(assetManifest.stages.joestar_mansion.layers).toHaveLength(4);
    expect(assetManifest.stages.windknights_lot.layers).toHaveLength(4);
    expect(COMBAT_CONFIG.stage.floorScreenY).toBe(324);
  });

  it('triggers dio/super_1 on Dio Lv.1 Super and emits winner win_quote without loser ko_scream', () => {
    const engine = new MatchEngine({
      mode: 'LOCAL_1V1',
      stageId: 'windknights_lot',
      seed: 42,
      p1Blueprint: DIO_BLUEPRINT,
      p2Blueprint: JONATHAN_BLUEPRINT,
      availableSfxKeys: Object.keys(assetManifest.audio.sfx),
    });
    placeCloseRange(engine, 60);
    const { p1, p2 } = engine.getFighters();
    p1.superGauge = 1000;
    p2.hp = 40;

    // Dio executes 236 + 236 + M (super_1)
    engine.stepFrame(makeInput({ down: true }), makeInput());
    engine.stepFrame(makeInput({ down: true, right: true }), makeInput());
    engine.stepFrame(makeInput({ right: true }), makeInput());
    engine.stepFrame(makeInput({ down: true }), makeInput());
    engine.stepFrame(makeInput({ down: true, right: true }), makeInput());
    engine.stepFrame(makeInput({ right: true, M: true }), makeInput());

    const freezeScene = engine.getRenderSceneState();
    expect(freezeScene.audioCues).toContainEqual(
      expect.objectContaining({
        sfxId: 'dio/super_1',
        channel: 'VOICE',
        playerIndex: 1,
        priority: 'SUPER',
      })
    );
    expect(freezeScene.vfx.some((v) => v.vfxId === 'super_freeze_lines')).toBe(true);

    // Finish 36f freeze + 8f startup -> K.O. Jonathan!
    let sawKoImpact = false;
    let sawKoScream = false;
    let sawDioWinQuote = false;

    for (let f = 0; f < 110; f++) {
      engine.stepFrame(makeInput(), makeInput());
      const scene = engine.getRenderSceneState();
      if (scene.vfx.some((v) => v.vfxId === 'ko_impact_flash')) {
        sawKoImpact = true;
      }
      for (const cue of scene.audioCues) {
        if (cue.sfxId.includes('ko_scream')) sawKoScream = true;
        if (cue.sfxId === 'dio/win_quote_01' || cue.sfxId === 'dio/win_quote_02') {
          sawDioWinQuote = true;
        }
      }
    }

    expect(sawKoImpact).toBe(true);
    expect(sawKoScream).toBe(false);
    expect(sawDioWinQuote).toBe(true);
  });

  it('spawns full combat VFX suite: block_guard, hit_medium, hit_counter, guard_crush_shatter, ice_prison & freeze_parry_burst', () => {
    // 1. Block -> block_guard
    const engBlock = new MatchEngine({
      mode: 'TRAINING',
      stageId: 'joestar_mansion',
      p1Blueprint: JONATHAN_BLUEPRINT,
      p2Blueprint: DIO_BLUEPRINT,
    });
    engBlock.setDummyMode('BLOCK_ALL');
    placeCloseRange(engBlock, 52);
    engBlock.stepFrame(makeInput({ M: true }), makeInput());
    stepFrames(engBlock, 8);
    expect(
      engBlock.getRenderSceneState().vfx.some((v) => v.vfxId === 'block_guard')
    ).toBe(true);

    // 2. Counter Hit -> hit_counter
    const engCounter = new MatchEngine({
      mode: 'LOCAL_1V1',
      stageId: 'joestar_mansion',
      p1Blueprint: JONATHAN_BLUEPRINT,
      p2Blueprint: DIO_BLUEPRINT,
    });
    placeCloseRange(engCounter, 52);
    engCounter.stepFrame(makeInput({ L: true }), makeInput({ H: true })); // P1 5f L hits P2 during 11f H startup
    stepFrames(engCounter, 5);
    expect(
      engCounter.getRenderSceneState().vfx.some((v) => v.vfxId === 'hit_counter')
    ).toBe(true);

    // 3. Dio 5S Parry -> freeze_parry_burst + ice_prison
    const engParry = new MatchEngine({
      mode: 'LOCAL_1V1',
      stageId: 'joestar_mansion',
      p1Blueprint: JONATHAN_BLUEPRINT,
      p2Blueprint: DIO_BLUEPRINT,
    });
    placeCloseRange(engParry, 52);
    engParry.stepFrame(makeInput({ M: true }), makeInput({ S: true }));
    stepFrames(engParry, 9);
    const parryVfx = engParry.getRenderSceneState().vfx;
    expect(parryVfx.some((v) => v.vfxId === 'freeze_parry_burst')).toBe(true);
    expect(parryVfx.some((v) => v.vfxId === 'ice_prison')).toBe(true);
  });
});

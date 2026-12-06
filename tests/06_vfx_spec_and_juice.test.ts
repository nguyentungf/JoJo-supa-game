import { describe, expect, it } from 'vitest';
import {
  ALL_VFX_SPEC_IDS,
  CameraJuiceController,
  SCREEN_SHAKE_PRESETS,
  SUPER_FREEZE_TIMELINE,
  VFX_RENDERERS,
  VFX_SPEC_CATALOG,
  VfxManager,
  resolveVfxSpec,
} from '../src/renderer/vfx';
import { COMBAT_CONFIG } from '../src/core/config/CombatConfig';
import { CanvasRenderer } from '../src/renderer/CanvasRenderer';
import { MatchEngine } from '../src/core/MatchEngine';
import { JONATHAN_BLUEPRINT } from '../src/data/characters/jonathan';
import { DIO_BLUEPRINT } from '../src/data/characters/dio';
import assetManifest from '../src/data/generated/asset-manifest.json';
import { makeInput, placeCloseRange } from './helpers/SimulationHarness';

function createMockCanvas2d() {
  let rectCount = 0;
  let allInteger = true;
  let minX = Infinity;
  let maxRight = -Infinity;
  let screenMinX = Infinity;
  let screenMaxRight = -Infinity;
  let screenMinY = Infinity;
  let screenMaxBottom = -Infinity;
  let tx = 0;
  let ty = 0;
  let sx = 1;
  let sy = 1;
  let imageSmoothing = true;
  let globalAlpha = 1;
  let composite = 'source-over';
  let fillStyle = '#000000';
  let shadowBlur = 0;
  const stack: Array<{
    globalAlpha: number;
    composite: string;
    fillStyle: string;
    tx: number;
    ty: number;
    sx: number;
    sy: number;
  }> = [];

  const ctx = {
    get imageSmoothingEnabled() {
      return imageSmoothing;
    },
    set imageSmoothingEnabled(v: boolean) {
      imageSmoothing = v;
    },
    get globalAlpha() {
      return globalAlpha;
    },
    set globalAlpha(v: number) {
      globalAlpha = v;
    },
    get globalCompositeOperation() {
      return composite;
    },
    set globalCompositeOperation(v: string) {
      composite = v;
    },
    get fillStyle() {
      return fillStyle;
    },
    set fillStyle(v: string) {
      fillStyle = v;
    },
    get shadowBlur() {
      return shadowBlur;
    },
    set shadowBlur(v: number) {
      shadowBlur = v;
    },
    save() {
      stack.push({ globalAlpha, composite, fillStyle, tx, ty, sx, sy });
    },
    restore() {
      const prev = stack.pop();
      if (prev) {
        globalAlpha = prev.globalAlpha;
        composite = prev.composite;
        fillStyle = prev.fillStyle;
        tx = prev.tx;
        ty = prev.ty;
        sx = prev.sx;
        sy = prev.sy;
      }
    },
    translate(dx: number, dy = 0) {
      tx += dx * sx;
      ty += dy * sy;
    },
    scale(xScale: number, yScale = 1) {
      sx *= xScale;
      sy *= yScale;
    },
    drawImage() {},
    fillRect(x: number, y: number, w: number, h: number) {
      rectCount += 1;
      if (
        !Number.isInteger(x) ||
        !Number.isInteger(y) ||
        !Number.isInteger(w) ||
        !Number.isInteger(h)
      ) {
        allInteger = false;
      }
      if (x < minX) minX = x;
      if (x + w > maxRight) maxRight = x + w;
      const x1 = tx + x * sx;
      const x2 = tx + (x + w) * sx;
      const y1 = ty + y * sy;
      const y2 = ty + (y + h) * sy;
      const sLeft = Math.min(x1, x2);
      const sRight = Math.max(x1, x2);
      const sTop = Math.min(y1, y2);
      const sBottom = Math.max(y1, y2);
      if (sLeft < screenMinX) screenMinX = sLeft;
      if (sRight > screenMaxRight) screenMaxRight = sRight;
      if (sTop < screenMinY) screenMinY = sTop;
      if (sBottom > screenMaxBottom) screenMaxBottom = sBottom;
    },
  } as unknown as CanvasRenderingContext2D;

  return {
    ctx,
    getStats: () => ({
      rectCount,
      allInteger,
      minX,
      maxRight,
      screenMinX,
      screenMaxRight,
      screenMinY,
      screenMaxBottom,
    }),
    getShadowBlur: () => shadowBlur,
    getImageSmoothing: () => imageSmoothing,
  };
}

describe('VFX Spec v1.0.1 Catalog & Procedural Pipeline', () => {
  it('registers all 26 vfx_ids with v1.0.1 dimensions, pivots, and renderers', () => {
    expect(ALL_VFX_SPEC_IDS).toHaveLength(26);

    for (const id of ALL_VFX_SPEC_IDS) {
      expect(VFX_SPEC_CATALOG[id]).toBeDefined();
      expect(VFX_RENDERERS[id]).toBeTypeOf('function');
    }

    // Spec v1.0.1 calibration spot checks
    expect(VFX_SPEC_CATALOG.ice_prison.width).toBe(128);
    expect(VFX_SPEC_CATALOG.ice_prison.height).toBe(160);
    expect(VFX_SPEC_CATALOG.ice_prison.durationFrames).toBe(55);
    expect(VFX_SPEC_CATALOG.hamon_charge_aura.width).toBe(144);
    expect(VFX_SPEC_CATALOG.hamon_charge_aura.height).toBe(160);
    expect(VFX_SPEC_CATALOG.shadow_afterimage.width).toBe(128);
    expect(VFX_SPEC_CATALOG.shadow_afterimage.height).toBe(160);

    // LEFT_CENTER forward-only pivots
    const leftCenterIds = [
      'space_ripper_beam',
      'sunlight_overdrive_barrage',
      'hamon_slash_arc',
      'claw_slash_purple',
      'scarlet_overdrive_flame',
    ] as const;
    for (const id of leftCenterIds) {
      expect(VFX_SPEC_CATALOG[id].pivot).toBe('LEFT_CENTER');
    }
    expect(VFX_SPEC_CATALOG.space_ripper_beam.width).toBe(640);
    expect(VFX_SPEC_CATALOG.space_ripper_beam.height).toBe(48);

    // Legacy Sprint 0 aliases resolve cleanly
    expect(resolveVfxSpec('hamon_aura').vfxId).toBe('hamon_charge_aura');
    expect(resolveVfxSpec('sunlight_yellow').vfxId).toBe('sunlight_overdrive_barrage');
    expect(resolveVfxSpec('freeze_shatter').vfxId).toBe('freeze_parry_burst');
  });

  it('respects ignoreHitStop and ignoreSuperFreeze time-domain flags', () => {
    const mgr = new VfxManager();
    mgr.spawn({ vfxId: 'hit_heavy' }, { x: 0, y: -60, facing: 1 });
    mgr.spawn({ vfxId: 'hamon_slash_arc' }, { x: 0, y: -60, facing: 1 });
    mgr.spawn({ vfxId: 'super_freeze_lines' }, { x: 0, y: 0, facing: 1 });

    // During Hit-stop: hit_heavy & super_freeze_lines advance; hamon_slash_arc pauses
    mgr.stepVfx(true, false);
    const afterHitstop = mgr.getActiveInstances();
    expect(afterHitstop.find((v) => v.vfxId === 'hit_heavy')?.frameIndex).toBe(1);
    expect(afterHitstop.find((v) => v.vfxId === 'hamon_slash_arc')?.frameIndex).toBe(0);
    expect(afterHitstop.find((v) => v.vfxId === 'super_freeze_lines')?.frameIndex).toBe(1);

    // During Super-Freeze: only ignoreSuperFreeze=true advances (super_freeze_lines)
    mgr.stepVfx(false, true);
    const afterFreeze = mgr.getActiveInstances();
    expect(afterFreeze.find((v) => v.vfxId === 'hit_heavy')?.frameIndex).toBe(1);
    expect(afterFreeze.find((v) => v.vfxId === 'hamon_slash_arc')?.frameIndex).toBe(0);
    expect(afterFreeze.find((v) => v.vfxId === 'super_freeze_lines')?.frameIndex).toBe(2);
  });

  it('renders all 26 procedural renderers pixel-crisp (integer coords, zero blur)', () => {
    for (const id of ALL_VFX_SPEC_IDS) {
      const spec = VFX_SPEC_CATALOG[id];
      const mgr = new VfxManager();
      mgr.spawn(
        { vfxId: id },
        {
          x: 0,
          y: -68,
          facing: 1,
          selfHandX: -40,
          selfHandY: -76,
          targetX: 60,
          targetY: -68,
          afterimagePose: { width: 46, height: 132 },
        }
      );

      for (let f = 0; f < spec.durationFrames; f++) {
        const mock = createMockCanvas2d();
        mgr.renderVfxLayer(spec.layer, mock.ctx, {
          cameraX: 0,
          viewportWidth: 640,
          viewportHeight: 360,
          floorScreenY: 312,
        });

        const stats = mock.getStats();
        expect(mock.getImageSmoothing()).toBe(false);
        expect(mock.getShadowBlur()).toBe(0);
        expect(stats.rectCount).toBeGreaterThan(0);
        expect(stats.allInteger).toBe(true);

        if (id === 'space_ripper_beam') {
          // Verify beam never bleeds backward (< 0) and touches origin x=0
          expect(stats.minX).toBeGreaterThanOrEqual(0);
          expect(stats.minX).toBeLessThanOrEqual(2);
          expect(stats.maxRight).toBeGreaterThanOrEqual(420);
        }

        mgr.stepVfx(false, false);
      }

      expect(mgr.getActiveInstances()).toHaveLength(0);
    }
  });

  it('renders space_ripper_beam cleanly at facing -1 and resolves mirror Dio vs Dio blood_drain_stream', () => {
    const spec = VFX_SPEC_CATALOG.space_ripper_beam;
    const mgr = new VfxManager();
    mgr.spawn({ vfxId: 'space_ripper_beam' }, { x: 0, y: -98, facing: -1 });

    const mock = createMockCanvas2d();
    mgr.renderVfxLayer(spec.layer, mock.ctx, {
      cameraX: 0,
      viewportWidth: 640,
      viewportHeight: 360,
      floorScreenY: 324,
    });
    const stats = mock.getStats();
    // At cameraX=0, x=0 is screen 320; facing -1 beam must extend left (<= 322) and never bleed right
    expect(stats.screenMaxRight).toBeLessThanOrEqual(322);
    expect(stats.screenMinX).toBeLessThanOrEqual(120);

    // Mirror match Dio vs Dio: P2 Dio (x=100, facing=-1) drains P1 Dio (x=-100, facing=1)
    mgr.clear();
    mgr.syncEngineInstances(
      [
        {
          instanceId: 1,
          vfxId: 'blood_drain_stream',
          x: 72,
          y: -72,
          facing: -1,
          frameIndex: 1,
          totalFrames: 18,
          pivot: 'CENTER',
          ignoreHitStop: false,
          ignoreSuperFreeze: false,
          layer: 'FRONT',
          scale: 1,
        },
      ],
      {
        p1: {
          playerIndex: 1,
          characterId: 'dio',
          palette: 1,
          displayName: 'Dio Brando',
          themeColor: '#eab308',
          x: -100,
          y: 0,
          facing: 1,
          stateId: 'hitstun',
          stateFrame: 1,
          totalStateFrames: 20,
          phaseLabel: 'STUN',
          spriteId: 'hitstun',
          spriteFrame: 1,
          isStandOn: false,
          standId: null,
          isGuardCrushed: false,
          isFrozen: false,
          isInHitstop: false,
          flashColor: null,
        },
        p2: {
          playerIndex: 2,
          characterId: 'dio',
          palette: 2,
          displayName: 'Dio Brando',
          themeColor: '#eab308',
          x: 100,
          y: 0,
          facing: -1,
          stateId: 'special_2',
          stateFrame: 12,
          totalStateFrames: 35,
          phaseLabel: 'ACTIVE',
          spriteId: 'special_2',
          spriteFrame: 2,
          isStandOn: false,
          standId: null,
          isGuardCrushed: false,
          isFrozen: false,
          isInHitstop: false,
          flashColor: null,
        },
      }
    );
    const active = mgr.getActiveInstances()[0];
    // Target must be P1 (x=-100), selfHand must be P2 (100 - 28 = 72)
    expect(active.context.selfHandX).toBe(72);
    expect(active.context.targetX).toBe(-100);

    // Dio 2S shadow_afterimage spawned at floor (y=0) normalizes vertically to floorScreenY & 192x192 crouch scale
    mgr.clear();
    mgr.syncEngineInstances(
      [
        {
          instanceId: 2,
          vfxId: 'shadow_afterimage',
          x: 100,
          y: 0,
          facing: -1,
          frameIndex: 1,
          totalFrames: 12,
          pivot: 'CENTER',
          ignoreHitStop: false,
          ignoreSuperFreeze: false,
          layer: 'BEHIND',
          scale: 1,
        },
      ],
      {
        p1: {
          playerIndex: 1,
          characterId: 'jonathan',
          palette: 1,
          displayName: 'Jonathan Joestar',
          themeColor: '#2563eb',
          x: -100,
          y: 0,
          facing: 1,
          stateId: 'idle',
          stateFrame: 1,
          totalStateFrames: 12,
          phaseLabel: 'IDLE',
          spriteId: 'idle',
          spriteFrame: 1,
          isStandOn: false,
          standId: null,
          isGuardCrushed: false,
          isFrozen: false,
          isInHitstop: false,
          flashColor: null,
        },
        p2: {
          playerIndex: 2,
          characterId: 'dio',
          palette: 1,
          displayName: 'Dio Brando',
          themeColor: '#eab308',
          x: 100,
          y: 0,
          facing: -1,
          stateId: '2S_action',
          stateFrame: 4,
          totalStateFrames: 21,
          phaseLabel: 'ACTIVE',
          spriteId: '2S_action',
          spriteFrame: 2,
          isStandOn: false,
          standId: null,
          isGuardCrushed: false,
          isFrozen: false,
          isInHitstop: false,
          flashColor: null,
        },
      }
    );
    const afterimageInst = mgr.getActiveInstances()[0];
    expect(afterimageInst.y).toBe(-68);
    expect(afterimageInst.context.afterimagePose).toMatchObject({
      width: 96,
      height: 108,
      isCrouching: true,
    });
    const afterMock = createMockCanvas2d();
    mgr.renderVfxLayer('BEHIND', afterMock.ctx, {
      cameraX: 0,
      viewportWidth: 640,
      viewportHeight: 360,
      floorScreenY: 324,
    });
    expect(afterMock.getStats().screenMaxBottom).toBeLessThanOrEqual(324);
    expect(afterMock.getStats().screenMinY).toBeGreaterThanOrEqual(200);
  });

  it('computes ScreenShake decay and SuperFreeze Lv1/Lv3 readability timelines', () => {
    const juice = new CameraJuiceController();

    expect(SUPER_FREEZE_TIMELINE.LV1.totalFrames).toBe(
      COMBAT_CONFIG.super.lv1FreezeFrames
    );
    expect(SUPER_FREEZE_TIMELINE.LV3.totalFrames).toBe(
      COMBAT_CONFIG.super.lv3FreezeFrames
    );
    expect(VFX_SPEC_CATALOG.super_freeze_lines.loop).toBe(true);

    // super_freeze_lines loops cleanly at 60 FPS across 60f LV3 Super Freeze
    const freezeMgr = new VfxManager();
    freezeMgr.syncEngineInstances([
      {
        instanceId: 9,
        vfxId: 'super_freeze_lines',
        x: 0,
        y: -68,
        facing: 1,
        frameIndex: 20,
        totalFrames: COMBAT_CONFIG.super.lv3FreezeFrames,
        pivot: 'CENTER',
        ignoreHitStop: true,
        ignoreSuperFreeze: true,
        layer: 'BEHIND',
        scale: 1,
      },
    ]);
    expect(freezeMgr.getActiveInstances()[0].frameIndex).toBe(19 % 18);

    expect(SCREEN_SHAKE_PRESETS['5H']).toMatchObject({ ampX: 4, ampY: 2, durationFrames: 8 });
    expect(SCREEN_SHAKE_PRESETS['2H']).toMatchObject({ ampX: 2, ampY: 5, durationFrames: 10 });
    expect(SCREEN_SHAKE_PRESETS.GUARD_CRUSH).toMatchObject({ ampX: 8, ampY: 6, durationFrames: 14 });
    expect(SCREEN_SHAKE_PRESETS.KO).toMatchObject({ ampX: 10, ampY: 10, durationFrames: 22 });

    // Blocked Special halves shake amplitude
    juice.triggerShake('SPECIAL', { blocked: true });
    const blockedOff = juice.getShakeOffset();
    expect(Math.abs(blockedOff.x)).toBeLessThanOrEqual(3);

    // Guard crush produces 1f white flash
    juice.triggerShake('GUARD_CRUSH');
    expect(juice.getShakeOffset().whiteFlashAlpha).toBeGreaterThan(0);
    juice.step();
    expect(juice.getShakeOffset().whiteFlashAlpha).toBe(0);

    // Super Freeze LV1 (36f): f1-f3 flash, f4-f36 fighter colors 100% readable (f34-f36 release)
    juice.triggerSuperFreeze('LV1', 'jonathan');
    for (let f = 1; f <= 36; f++) {
      const s = juice.getSuperFreezeVisualState();
      expect(s.active).toBe(true);
      expect(s.frame).toBe(f);
      expect(s.totalFrames).toBe(36);
      if (f <= 3) {
        expect(s.invertBackground).toBe(true);
        expect(s.restoreOriginalFighterColors).toBe(false);
      } else {
        expect(s.invertBackground).toBe(false);
        expect(s.restoreOriginalFighterColors).toBe(true);
      }
      juice.step();
    }
    expect(juice.getSuperFreezeVisualState().active).toBe(false);

    // Super Freeze LV3 (60f): f1-f3 palette shift, f4-f60 fighter colors 100% readable (f58-f60 release)
    juice.triggerSuperFreeze('LV3', 'dio');
    for (let f = 1; f <= 60; f++) {
      const s = juice.getSuperFreezeVisualState();
      expect(s.active).toBe(true);
      expect(s.frame).toBe(f);
      expect(s.totalFrames).toBe(60);
      if (f <= 3) {
        expect(s.invertBackground).toBe(true);
        expect(s.paletteShiftTint).toBe('#1A001A');
        expect(s.restoreOriginalFighterColors).toBe(false);
      } else {
        expect(s.invertBackground).toBe(false);
        expect(s.restoreOriginalFighterColors).toBe(true);
      }
      juice.step();
    }
    expect(juice.getSuperFreezeVisualState().active).toBe(false);

    // Dynamic totalFrames override (e.g. 24f) works cleanly
    juice.triggerSuperFreeze('LV1', 'jonathan', 24);
    expect(juice.getSuperFreezeVisualState().totalFrames).toBe(24);
  });

  it('emits super_freeze_boom + superVoiceCueId only if present on disk, syncs frame ducking & CanvasRenderer LV3', () => {
    const sfxKeys = Object.keys(assetManifest.audio.sfx);

    // 1. Jonathan Super Lv.1 (36f freeze, 80f ducking)
    const eng1 = new MatchEngine({
      mode: 'LOCAL_1V1',
      stageId: 'joestar_mansion',
      p1Blueprint: JONATHAN_BLUEPRINT,
      p2Blueprint: DIO_BLUEPRINT,
      availableSfxKeys: sfxKeys,
    });
    placeCloseRange(eng1, 60);
    eng1.getFighters().p1.superGauge = 1000;

    eng1.stepFrame(makeInput({ down: true }), makeInput());
    eng1.stepFrame(makeInput({ down: true, right: true }), makeInput());
    eng1.stepFrame(makeInput({ right: true }), makeInput());
    eng1.stepFrame(makeInput({ down: true }), makeInput());
    eng1.stepFrame(makeInput({ down: true, right: true }), makeInput());
    eng1.stepFrame(makeInput({ right: true, M: true }), makeInput());

    const scene1 = eng1.getRenderSceneState();
    expect(scene1.superFreezeActive).toBe(true);
    expect(scene1.superFreezeTotalFrames).toBe(36);
    expect(scene1.bgmDuckingDb).toBe(-2);
    expect(scene1.audioCues).toContainEqual({
      sfxId: 'super_freeze_boom',
      volume: 0.95,
      channel: 'SYSTEM',
      bgmDuckingDb: -2,
      bgmDuckingFrames: 80,
    });
    expect(scene1.audioCues).toContainEqual({
      sfxId: 'jonathan/sunlight_yellow_overdrive',
      volume: 1.0,
      channel: 'VOICE',
      playerIndex: 1,
      priority: 'SUPER',
    });

    // 1b. Jonathan Super Lv.3 with real manifest keys (luck_pluck_final_overdrive IS on disk -> emits VOICE)
    const eng1Lv3 = new MatchEngine({
      mode: 'LOCAL_1V1',
      stageId: 'joestar_mansion',
      p1Blueprint: JONATHAN_BLUEPRINT,
      p2Blueprint: DIO_BLUEPRINT,
      availableSfxKeys: sfxKeys,
    });
    eng1Lv3.getFighters().p1.superGauge = 3000;
    eng1Lv3.stepFrame(makeInput({ down: true }), makeInput());
    eng1Lv3.stepFrame(makeInput({ down: true, left: true }), makeInput());
    eng1Lv3.stepFrame(makeInput({ left: true }), makeInput());
    eng1Lv3.stepFrame(makeInput({ down: true }), makeInput());
    eng1Lv3.stepFrame(makeInput({ down: true, left: true }), makeInput());
    eng1Lv3.stepFrame(makeInput({ left: true, H: true }), makeInput());
    const sceneLv3 = eng1Lv3.getRenderSceneState();
    expect(sceneLv3.bgmDuckingDb).toBe(-4);
    expect(
      sceneLv3.audioCues.some(
        (c) =>
          c.channel === 'VOICE' &&
          c.sfxId === 'jonathan/luck_pluck_final_overdrive'
      )
    ).toBe(true);

    // 1c. Missing voice cue guard (availableSfxKeys: [] -> must NOT emit fake beep / missing voice cue!)
    const engNoSfx = new MatchEngine({
      mode: 'LOCAL_1V1',
      stageId: 'joestar_mansion',
      p1Blueprint: JONATHAN_BLUEPRINT,
      p2Blueprint: DIO_BLUEPRINT,
      availableSfxKeys: [],
    });
    engNoSfx.getFighters().p1.superGauge = 3000;
    engNoSfx.stepFrame(makeInput({ down: true }), makeInput());
    engNoSfx.stepFrame(makeInput({ down: true, left: true }), makeInput());
    engNoSfx.stepFrame(makeInput({ left: true }), makeInput());
    engNoSfx.stepFrame(makeInput({ down: true }), makeInput());
    engNoSfx.stepFrame(makeInput({ down: true, left: true }), makeInput());
    engNoSfx.stepFrame(makeInput({ left: true, H: true }), makeInput());
    const sceneNoSfx = engNoSfx.getRenderSceneState();
    expect(sceneNoSfx.bgmDuckingDb).toBe(-4);
    expect(sceneNoSfx.audioCues.some((c) => c.channel === 'VOICE')).toBe(false);

    // 2. Dio Super Lv.3 (60f freeze, 138f ducking) + CanvasRenderer stateId === 'super_3'
    const eng2 = new MatchEngine({
      mode: 'LOCAL_1V1',
      stageId: 'joestar_mansion',
      p1Blueprint: DIO_BLUEPRINT,
      p2Blueprint: JONATHAN_BLUEPRINT,
      availableSfxKeys: sfxKeys,
    });
    placeCloseRange(eng2, 60);
    eng2.getFighters().p1.superGauge = 3000;

    eng2.stepFrame(makeInput({ down: true }), makeInput());
    eng2.stepFrame(makeInput({ down: true, left: true }), makeInput());
    eng2.stepFrame(makeInput({ left: true }), makeInput());
    eng2.stepFrame(makeInput({ down: true }), makeInput());
    eng2.stepFrame(makeInput({ down: true, left: true }), makeInput());
    eng2.stepFrame(makeInput({ left: true, H: true }), makeInput());

    const scene2 = eng2.getRenderSceneState();
    expect(scene2.p1.stateId).toBe('super_3');
    expect(scene2.superFreezeActive).toBe(true);
    expect(scene2.superFreezeTotalFrames).toBe(60);
    expect(scene2.audioCues).toContainEqual({
      sfxId: 'super_freeze_boom',
      volume: 0.95,
      channel: 'SYSTEM',
      bgmDuckingDb: -4,
      bgmDuckingFrames: 138,
    });
    expect(scene2.audioCues).toContainEqual({
      sfxId: 'dio/stone_mask_blood_feast',
      volume: 1.0,
      channel: 'VOICE',
      playerIndex: 1,
      priority: 'SUPER',
    });

    // Render frame 1 via CanvasRenderer without errors and verify LV3 palette shift executes
    const mock = createMockCanvas2d();
    const ctx = mock.ctx as unknown as Record<string, unknown>;
    ctx.createLinearGradient = () => ({ addColorStop: () => {} });
    ctx.strokeRect = () => {};
    ctx.beginPath = () => {};
    ctx.moveTo = () => {};
    ctx.lineTo = () => {};
    ctx.closePath = () => {};
    ctx.fill = () => {};
    ctx.stroke = () => {};
    ctx.setLineDash = () => {};
    ctx.measureText = () => ({ width: 40 });
    ctx.fillText = () => {};

    const renderer = new CanvasRenderer();
    renderer.render(mock.ctx, scene2, false, {
      pushbox: false,
      hurtbox: false,
      hitbox: false,
      throwbox: false,
    });
    expect(mock.getStats().rectCount).toBeGreaterThan(0);
  });
});

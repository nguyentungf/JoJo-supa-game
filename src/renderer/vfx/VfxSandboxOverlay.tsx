import { useEffect, useRef, useState } from 'react';
import { COMBAT_CONFIG } from '../../core/config/CombatConfig';
import { CanvasRenderer } from '../CanvasRenderer';
import {
  ALL_VFX_SPEC_IDS,
  CameraJuiceController,
  VFX_SPEC_CATALOG,
  VfxManager,
  type ScreenShakePresetId,
  type SuperCasterId,
  type SuperFreezeTier,
  type VfxSpecId,
} from './index';

const GROUPS: Array<{ title: string; ids: VfxSpecId[] }> = [
  {
    title: 'System & Impact (10)',
    ids: [
      'hit_light',
      'hit_medium',
      'hit_heavy',
      'hit_counter',
      'block_guard',
      'guard_crush_shatter',
      'stand_crash_shatter',
      'dust_dash',
      'dust_land',
      'dust_knockdown',
    ],
  },
  {
    title: 'Jonathan Hamon (6)',
    ids: [
      'hamon_charge_aura',
      'hamon_slash_arc',
      'zoom_punch_steam',
      'scarlet_overdrive_flame',
      'sendo_wave_ring',
      'sunlight_overdrive_barrage',
    ],
  },
  {
    title: 'Dio Vampire (8)',
    ids: [
      'claw_slash_purple',
      'shadow_afterimage',
      'freeze_parry_burst',
      'ice_prison',
      'space_ripper_beam',
      'blood_drain_stream',
      'knife_projectile',
      'knife_glint',
    ],
  },
  {
    title: 'Super & K.O. (2)',
    ids: ['super_freeze_lines', 'ko_impact_flash'],
  },
];

const SHAKE_PRESETS: ScreenShakePresetId[] = [
  '5H',
  '2H',
  'SPECIAL',
  'GUARD_CRUSH',
  'SUPER',
  'KO',
];

export function VfxSandboxOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const vfxManagerRef = useRef(new VfxManager());
  const cameraJuiceRef = useRef(new CameraJuiceController());
  const stageRendererRef = useRef(new CanvasRenderer());

  const [selectedId, setSelectedId] = useState<VfxSpecId>('space_ripper_beam');
  const [facing, setFacing] = useState<1 | -1>(1);
  const [simulateHitstop, setSimulateHitstop] = useState(false);
  const [autoLoop, setAutoLoop] = useState(true);
  const [freezeInfo, setFreezeInfo] = useState('Ready (60 FPS)');

  const selectedIdRef = useRef(selectedId);
  const facingRef = useRef(facing);
  const simulateHitstopRef = useRef(simulateHitstop);
  const autoLoopRef = useRef(autoLoop);
  const lastFreezeInfoRef = useRef('Ready (60 FPS)');

  selectedIdRef.current = selectedId;
  facingRef.current = facing;
  simulateHitstopRef.current = simulateHitstop;
  autoLoopRef.current = autoLoop;

  const selectedSpec = VFX_SPEC_CATALOG[selectedId];

  const spawnSelected = (id: VfxSpecId = selectedId, dir: 1 | -1 = facing) => {
    const spec = VFX_SPEC_CATALOG[id];
    const mgr = vfxManagerRef.current;

    const p1X = -95;
    const p2X = 95;
    const isTarget = spec.attachTo === 'TARGET';
    const isSpark = spec.attachTo === 'HIT_SPARK';
    const isBeam = spec.vfxId === 'space_ripper_beam';
    const isDust = spec.vfxId.startsWith('dust_');

    const spawnX = isBeam
      ? p1X + 12 * dir
      : isTarget
        ? p2X
        : isSpark
          ? 0
          : spec.pivot === 'LEFT_CENTER'
            ? p1X + 18 * dir
            : p1X;

    const spawnY = isBeam
      ? -116
      : isDust
        ? -Math.round(spec.height / 2) + 2
        : -68;

    mgr.spawn(
      { vfxId: id },
      {
        x: spawnX,
        y: spawnY,
        facing: dir,
        selfHandX: p1X + 26 * dir,
        selfHandY: -78,
        targetX: p2X,
        targetY: -70,
        afterimagePose: { width: 46, height: 132 },
      }
    );
  };

  const triggerSuperPreview = (tier: SuperFreezeTier, caster: SuperCasterId) => {
    const freezeFrames =
      tier === 'LV3'
        ? COMBAT_CONFIG.super.lv3FreezeFrames
        : COMBAT_CONFIG.super.lv1FreezeFrames;
    cameraJuiceRef.current.triggerSuperFreeze(tier, caster, freezeFrames);
    vfxManagerRef.current.spawn(
      { vfxId: 'super_freeze_lines', durationFrames: freezeFrames, loop: true },
      { x: 0, y: 0, facing: 1 }
    );
  };

  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    let acc = 0;
    const dt = COMBAT_CONFIG.frameMs;
    let idleTick = 0;

    const tick = (now: number) => {
      acc += Math.min(now - last, 100);
      last = now;

      let stepped = false;
      while (acc >= dt) {
        acc -= dt;
        stepped = true;
        idleTick += 1;

        const juice = cameraJuiceRef.current;
        juice.step();
        const freezeState = juice.getSuperFreezeVisualState();
        vfxManagerRef.current.stepVfx(simulateHitstopRef.current, freezeState.active);

        if (
          autoLoopRef.current &&
          vfxManagerRef.current.getActiveInstances().length === 0 &&
          idleTick % 12 === 0
        ) {
          spawnSelected(selectedIdRef.current, facingRef.current);
        }
      }

      if (stepped) {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (ctx) {
          const vw = COMBAT_CONFIG.stage.viewportWidth;
          const vh = COMBAT_CONFIG.stage.viewportHeight;
          const floorY = COMBAT_CONFIG.stage.floorScreenY;
          const juice = cameraJuiceRef.current;
          const freezeState = juice.getSuperFreezeVisualState();
          const shake = juice.getShakeOffset();

          const nextInfo = freezeState.active
            ? `${freezeState.tier} (${freezeState.caster}) f${freezeState.frame}/${freezeState.totalFrames} | dim=${freezeState.dimAlpha} | fighterOrig=${freezeState.restoreOriginalFighterColors}`
            : shake.x !== 0 || shake.y !== 0
              ? `Shake offset (${shake.x}px, ${shake.y}px)`
              : 'Ready (60 FPS)';
          if (nextInfo !== lastFreezeInfoRef.current) {
            lastFreezeInfoRef.current = nextInfo;
            setFreezeInfo(nextInfo);
          }

          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.translate(shake.x, shake.y);

          stageRendererRef.current.drawStagePlaceholder(ctx, 0, freezeState.active);
          juice.renderBehindFighters(ctx, vw, vh);

          const camera = {
            cameraX: 0,
            viewportWidth: vw,
            viewportHeight: vh,
            floorScreenY: floorY,
          };

          vfxManagerRef.current.renderVfxLayer('BEHIND', ctx, camera);

          // Draw Jonathan & Dio 138px scale stand-ins at x=-95 and x=+95
          const curDir = facingRef.current;
          const fighters = [
            { x: -95, label: 'JONATHAN (138px)', body: '#2563eb', trim: '#facc15', dir: curDir },
            { x: 95, label: 'DIO (138px)', body: '#7e22ce', trim: '#fde047', dir: -1 as const },
          ];
          for (const f of fighters) {
            const sx = Math.round(vw / 2 + f.x);
            const top = floorY - 138;
            ctx.fillStyle =
              !freezeState.restoreOriginalFighterColors && freezeState.characterHighlightColor
                ? freezeState.characterHighlightColor
                : f.body;
            ctx.fillRect(sx - 23, top, 46, 138);
            ctx.strokeStyle = f.trim;
            ctx.lineWidth = 2;
            ctx.strokeRect(sx - 23, top, 46, 138);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 9px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(f.label, sx, top - 6);
          }

          vfxManagerRef.current.renderVfxLayer('FRONT', ctx, camera);
          juice.renderScreenFlash(ctx, vw, vh);
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="w-full max-w-5xl flex flex-col gap-3">
      <div className="relative w-full aspect-video bg-black rounded-xl overflow-hidden border-2 border-amber-500/50 shadow-2xl">
        <canvas
          ref={canvasRef}
          width={COMBAT_CONFIG.stage.viewportWidth}
          height={COMBAT_CONFIG.stage.viewportHeight}
          className="pixel-canvas w-full h-full block"
        />
        <div className="absolute top-2 left-2 bg-zinc-950/85 border border-zinc-700 rounded px-2.5 py-1 text-[11px] font-mono text-amber-300">
          VFX SANDBOX ({ALL_VFX_SPEC_IDS.length}/26 IDs) · {freezeInfo}
        </div>
        <div className="absolute top-2 right-2 bg-zinc-950/85 border border-zinc-700 rounded px-2.5 py-1 text-[11px] font-mono text-zinc-200">
          {selectedSpec.vfxId} · {selectedSpec.width}×{selectedSpec.height} · {selectedSpec.durationFrames}f ·{' '}
          <span className="text-cyan-300">{selectedSpec.pivot}</span> · {selectedSpec.blendMode}
        </div>
      </div>

      <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-3 flex flex-col gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => spawnSelected(selectedId, facing)}
            className="px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold cursor-pointer"
          >
            Trigger Selected ({selectedId})
          </button>
          <button
            type="button"
            onClick={() => setFacing((f) => (f === 1 ? -1 : 1))}
            className="px-2.5 py-1.5 rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 font-mono cursor-pointer"
          >
            Facing: {facing === 1 ? '+1 (Right)' : '-1 (Left Flip)'}
          </button>
          <button
            type="button"
            onClick={() => setSimulateHitstop((v) => !v)}
            className={`px-2.5 py-1.5 rounded border font-mono cursor-pointer ${
              simulateHitstop
                ? 'bg-rose-600/30 border-rose-400 text-rose-200'
                : 'bg-zinc-800 border-zinc-600 text-zinc-300'
            }`}
          >
            Hit-stop Freeze: {simulateHitstop ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => setAutoLoop((v) => !v)}
            className={`px-2.5 py-1.5 rounded border font-mono cursor-pointer ${
              autoLoop
                ? 'bg-emerald-600/30 border-emerald-400 text-emerald-200'
                : 'bg-zinc-800 border-zinc-600 text-zinc-300'
            }`}
          >
            Auto-Replay: {autoLoop ? 'ON' : 'OFF'}
          </button>
          <div className="h-5 w-px bg-zinc-700 mx-1" />
          {SHAKE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => cameraJuiceRef.current.triggerShake(preset)}
              className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 font-mono cursor-pointer"
            >
              Shake {preset}
            </button>
          ))}
          <button
            type="button"
            onClick={() => triggerSuperPreview('LV1', 'jonathan')}
            className="px-2.5 py-1 rounded bg-amber-600/30 hover:bg-amber-600/50 border border-amber-400 text-amber-200 font-mono cursor-pointer"
          >
            Super Lv1 ({COMBAT_CONFIG.super.lv1FreezeFrames}f)
          </button>
          <button
            type="button"
            onClick={() => triggerSuperPreview('LV3', 'dio')}
            className="px-2.5 py-1 rounded bg-purple-600/30 hover:bg-purple-600/50 border border-purple-400 text-purple-200 font-mono cursor-pointer"
          >
            Super Lv3 ({COMBAT_CONFIG.super.lv3FreezeFrames}f)
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {GROUPS.map((g) => (
            <div key={g.title} className="bg-zinc-950/60 border border-zinc-800 rounded-lg p-2">
              <div className="text-[11px] font-bold text-amber-400 mb-1.5">{g.title}</div>
              <div className="flex flex-wrap gap-1">
                {g.ids.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setSelectedId(id);
                      spawnSelected(id, facing);
                    }}
                    className={`px-2 py-0.5 rounded font-mono text-[11px] cursor-pointer ${
                      selectedId === id
                        ? 'bg-amber-500 text-zinc-950 font-bold'
                        : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                    }`}
                  >
                    {id}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

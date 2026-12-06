import type { VfxTrigger } from '../../core/types/BlueprintTypes';
import type {
  ActiveVfxInstance,
  FighterRenderState,
} from '../../core/types/SnapshotTypes';
import { resolveVfxSpec } from './VfxCatalog';
import { VFX_RENDERERS } from './renderers';
import type {
  ActiveRuntimeVfx,
  IVfxManager,
  VfxCameraTransform,
  VfxLayer,
  VfxSpawnRequest,
  VfxTriggerContext,
} from './VfxTypes';

export class VfxManager implements IVfxManager {
  private activeInstances: ActiveRuntimeVfx[] = [];
  private nextInstanceId = 1;
  private readonly frameCache = new Map<string, HTMLCanvasElement>();

  private getOrRenderCachedFrame(
    spec: ReturnType<typeof resolveVfxSpec>,
    inst: ActiveRuntimeVfx,
    frame: number,
    progress: number
  ): HTMLCanvasElement | null {
    if (
      typeof document === 'undefined' ||
      spec.vfxId === 'shadow_afterimage' ||
      spec.vfxId === 'blood_drain_stream'
    ) {
      return null;
    }

    const key = `${spec.vfxId}:${frame}`;
    const existing = this.frameCache.get(key);
    if (existing) return existing;

    const offscreen = document.createElement('canvas');
    offscreen.width = spec.width;
    offscreen.height = spec.height;
    const offCtx = offscreen.getContext('2d');
    if (!offCtx) return null;

    offCtx.imageSmoothingEnabled = false;
    VFX_RENDERERS[spec.vfxId]({
      ctx: offCtx,
      spec,
      instance: inst,
      frame,
      progress,
    });
    this.frameCache.set(key, offscreen);
    return offscreen;
  }

  public spawn(
    trigger: VfxTrigger | VfxSpawnRequest,
    context: VfxTriggerContext
  ): number {
    const spec = resolveVfxSpec(trigger.vfxId);
    const facing = context.facing;
    const offsetX = (trigger.offsetX ?? 0) * facing;
    const offsetY = trigger.offsetY ?? 0;

    const requestedDuration =
      'durationFrames' in trigger ? trigger.durationFrames : undefined;
    const requestedLoop = 'loop' in trigger ? trigger.loop : undefined;

    const id = this.nextInstanceId++;
    this.activeInstances.push({
      instanceId: id,
      vfxId: spec.vfxId,
      sourceVfxId: trigger.vfxId,
      x: Math.round(context.x + offsetX),
      y: Math.round(context.y + offsetY),
      facing,
      frameIndex: 0,
      totalFrames: requestedDuration ?? spec.durationFrames,
      pivot: trigger.pivot ?? context.pivot ?? spec.pivot,
      layer: trigger.layer ?? context.layer ?? spec.layer,
      attachTo: trigger.attachTo ?? spec.attachTo,
      blendMode: spec.blendMode,
      ignoreHitStop:
        trigger.ignoreHitStop ?? context.ignoreHitStop ?? spec.ignoreHitStop,
      ignoreSuperFreeze:
        trigger.ignoreSuperFreeze ??
        context.ignoreSuperFreeze ??
        spec.ignoreSuperFreeze,
      scale: trigger.scale ?? context.scale ?? spec.defaultScale,
      loop: Boolean(requestedLoop),
      context,
    });
    return id;
  }

  /**
   * Bridge MatchEngine's ActiveVfxInstance[] directly to procedural pixel renderers
   * without mutating src/core/.
   */
  public syncEngineInstances(
    instances: readonly ActiveVfxInstance[],
    fighters?: { p1: FighterRenderState; p2: FighterRenderState },
    resolveFighterSprite?: (fighter: FighterRenderState) => HTMLImageElement | null
  ): void {
    this.activeInstances = instances.map((inst) => {
      const spec = resolveVfxSpec(inst.vfxId);
      const safeFrame = Math.max(0, inst.frameIndex - 1);
      const mappedFrame = spec.loop
        ? safeFrame % spec.durationFrames
        : Math.min(
            spec.durationFrames - 1,
            Math.floor(
              (safeFrame / Math.max(1, inst.totalFrames)) * spec.durationFrames
            )
          );

      const context: VfxTriggerContext = {
        x: inst.x,
        y: inst.y,
        facing: inst.facing,
      };
      let resolvedY = inst.y;

      if (spec.vfxId === 'shadow_afterimage' && fighters) {
        const owner =
          Math.abs(fighters.p1.x - inst.x) <= Math.abs(fighters.p2.x - inst.x)
            ? fighters.p1
            : fighters.p2;
        const isCrouching =
          owner.stateId === 'crouch' || owner.stateId.startsWith('2');
        // dio.ts spawns shadow_afterimage at floor level (offsetY: 0), while
        // renderShadowAfterimage uses CENTER pivot (bottomY=148 in 160px canvas -> -68 center).
        if (Math.abs(inst.y - owner.y) <= 10) {
          resolvedY = inst.y - 68;
        }
        context.afterimagePose = {
          width: isCrouching ? 96 : 76,
          height: isCrouching ? 108 : 134,
          isCrouching,
        };
        context.afterimageSprite = resolveFighterSprite?.(owner) ?? null;
      }

      if (spec.vfxId === 'blood_drain_stream' && fighters) {
        const d1 =
          Math.abs(fighters.p1.x - inst.x) +
          (fighters.p1.facing === inst.facing ? 0 : 1000);
        const d2 =
          Math.abs(fighters.p2.x - inst.x) +
          (fighters.p2.facing === inst.facing ? 0 : 1000);
        const attacker = d1 <= d2 ? fighters.p1 : fighters.p2;
        const defender = attacker === fighters.p1 ? fighters.p2 : fighters.p1;
        context.selfHandX = attacker.x + 28 * attacker.facing;
        context.selfHandY = attacker.y - 72;
        context.targetX = defender.x;
        context.targetY = defender.y - 68;
      }

      return {
        instanceId: inst.instanceId,
        vfxId: spec.vfxId,
        sourceVfxId: inst.vfxId,
        x: inst.x,
        y: resolvedY,
        facing: inst.facing,
        frameIndex: mappedFrame,
        totalFrames: spec.durationFrames,
        pivot: inst.pivot ?? spec.pivot,
        layer: inst.layer ?? spec.layer,
        attachTo: spec.attachTo,
        blendMode: spec.blendMode,
        ignoreHitStop: inst.ignoreHitStop ?? spec.ignoreHitStop,
        ignoreSuperFreeze: inst.ignoreSuperFreeze ?? spec.ignoreSuperFreeze,
        scale: inst.scale ?? spec.defaultScale,
        loop: Boolean(spec.loop),
        context,
      };
    });
  }

  public stepVfx(isHitstop: boolean, isSuperFreeze: boolean): void {
    this.activeInstances = this.activeInstances.filter((inst) => {
      if (isSuperFreeze && !inst.ignoreSuperFreeze) return true;
      if (isHitstop && !inst.ignoreHitStop) return true;

      inst.frameIndex += 1;
      return inst.frameIndex < inst.totalFrames;
    });
  }

  public renderVfxLayer(
    layer: VfxLayer,
    ctx: CanvasRenderingContext2D,
    camera: VfxCameraTransform
  ): void {
    const camLeftWorld = camera.cameraX - camera.viewportWidth / 2;

    for (const inst of this.activeInstances) {
      if (inst.layer !== layer) continue;

      const spec = resolveVfxSpec(inst.vfxId);
      const renderer = VFX_RENDERERS[spec.vfxId];
      const frame = inst.loop
        ? ((inst.frameIndex % spec.durationFrames) + spec.durationFrames) %
          spec.durationFrames
        : Math.max(0, Math.min(spec.durationFrames - 1, inst.frameIndex));
      const progress =
        spec.durationFrames <= 1 ? 1 : frame / (spec.durationFrames - 1);

      const isFullscreenOverlay =
        inst.attachTo === 'WORLD' &&
        spec.width === camera.viewportWidth &&
        spec.height === camera.viewportHeight;

      const screenX = isFullscreenOverlay
        ? Math.round(camera.viewportWidth / 2)
        : Math.round(inst.x - camLeftWorld);
      const screenY = isFullscreenOverlay
        ? Math.round(camera.viewportHeight / 2)
        : Math.round(camera.floorScreenY + inst.y);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = inst.blendMode;
      ctx.translate(screenX, screenY);

      if (!isFullscreenOverlay && inst.facing === -1) {
        ctx.scale(-1, 1);
      }
      if (inst.scale !== 1) {
        ctx.scale(inst.scale, inst.scale);
      }

      const pivotOffsetX =
        inst.pivot === 'LEFT_CENTER' ? 0 : -Math.round(spec.width / 2);
      const pivotOffsetY = -Math.round(spec.height / 2);
      ctx.translate(pivotOffsetX, pivotOffsetY);

      const cached = this.getOrRenderCachedFrame(spec, inst, frame, progress);
      if (cached) {
        ctx.drawImage(cached, 0, 0);
      } else {
        renderer({
          ctx,
          spec,
          instance: inst,
          frame,
          progress,
        });
      }

      ctx.restore();
    }
  }

  public getActiveInstances(): readonly ActiveRuntimeVfx[] {
    return this.activeInstances;
  }

  public clear(): void {
    this.activeInstances = [];
  }
}

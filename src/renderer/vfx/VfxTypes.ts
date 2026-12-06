import type {
  VfxCatalogEntry,
  VfxPivotMode,
  VfxTrigger,
} from '../../core/types/BlueprintTypes';
import type {
  ActiveVfxInstance,
  FighterRenderState,
} from '../../core/types/SnapshotTypes';

export type VfxSpecId =
  // System & Impact (10)
  | 'hit_light'
  | 'hit_medium'
  | 'hit_heavy'
  | 'hit_counter'
  | 'block_guard'
  | 'guard_crush_shatter'
  | 'stand_crash_shatter'
  | 'dust_dash'
  | 'dust_land'
  | 'dust_knockdown'
  // Jonathan Hamon (6)
  | 'hamon_charge_aura'
  | 'hamon_slash_arc'
  | 'zoom_punch_steam'
  | 'scarlet_overdrive_flame'
  | 'sendo_wave_ring'
  | 'sunlight_overdrive_barrage'
  // Dio Vampire (8)
  | 'claw_slash_purple'
  | 'shadow_afterimage'
  | 'freeze_parry_burst'
  | 'ice_prison'
  | 'space_ripper_beam'
  | 'blood_drain_stream'
  | 'knife_projectile'
  | 'knife_glint'
  // Super & K.O. (2)
  | 'super_freeze_lines'
  | 'ko_impact_flash';

export type VfxLayer = 'BEHIND' | 'FRONT';
export type VfxAttachMode = 'SELF' | 'TARGET' | 'HIT_SPARK' | 'WORLD';
export type VfxBlendMode = 'source-over' | 'lighter';

export interface VfxCatalogSpec extends VfxCatalogEntry {
  vfxId: VfxSpecId;
  width: number;
  height: number;
  durationFrames: number;
  pivot: VfxPivotMode;
  layer: VfxLayer;
  attachTo: VfxAttachMode;
  blendMode: VfxBlendMode;
  ignoreHitStop: boolean;
  ignoreSuperFreeze: boolean;
  palette: readonly string[];
  defaultScale: number;
  loop?: boolean;
}

export interface VfxAfterimagePose {
  width: number;
  height: number;
  isCrouching?: boolean;
}

export interface VfxTriggerContext {
  x: number;
  y: number;
  facing: 1 | -1;
  selfX?: number;
  selfY?: number;
  selfHandX?: number;
  selfHandY?: number;
  targetX?: number;
  targetY?: number;
  afterimageSprite?: CanvasImageSource | null;
  afterimagePose?: VfxAfterimagePose;
  scale?: number;
  layer?: VfxLayer;
  pivot?: VfxPivotMode;
  ignoreHitStop?: boolean;
  ignoreSuperFreeze?: boolean;
}

export interface ActiveRuntimeVfx {
  instanceId: number;
  vfxId: VfxSpecId;
  sourceVfxId: string;
  x: number;
  y: number;
  facing: 1 | -1;
  frameIndex: number; // 0-indexed logical frame during render
  totalFrames: number;
  pivot: VfxPivotMode;
  layer: VfxLayer;
  attachTo: VfxAttachMode;
  blendMode: VfxBlendMode;
  ignoreHitStop: boolean;
  ignoreSuperFreeze: boolean;
  scale: number;
  loop: boolean;
  context: VfxTriggerContext;
}

export interface VfxCameraTransform {
  cameraX: number;
  viewportWidth: number;
  viewportHeight: number;
  floorScreenY: number;
}

export interface VfxRenderParams {
  ctx: CanvasRenderingContext2D;
  spec: VfxCatalogSpec;
  instance: ActiveRuntimeVfx;
  frame: number; // 0 .. totalFrames - 1
  progress: number; // 0.0 .. 1.0
}

export type ProceduralVfxRenderer = (params: VfxRenderParams) => void;

export interface VfxSpawnRequest {
  vfxId: string;
  frameOffset?: number;
  attachTo?: VfxAttachMode;
  offsetX?: number;
  offsetY?: number;
  layer?: VfxLayer;
  pivot?: VfxPivotMode;
  ignoreHitStop?: boolean;
  ignoreSuperFreeze?: boolean;
  scale?: number;
  durationFrames?: number;
  loop?: boolean;
}

export interface IVfxManager {
  spawn(trigger: VfxTrigger | VfxSpawnRequest, context: VfxTriggerContext): number;
  syncEngineInstances(
    instances: readonly ActiveVfxInstance[],
    fighters?: { p1: FighterRenderState; p2: FighterRenderState },
    resolveFighterSprite?: (fighter: FighterRenderState) => HTMLImageElement | null
  ): void;
  stepVfx(isHitstop: boolean, isSuperFreeze: boolean): void;
  renderVfxLayer(
    layer: VfxLayer,
    ctx: CanvasRenderingContext2D,
    camera: VfxCameraTransform
  ): void;
  getActiveInstances(): readonly ActiveRuntimeVfx[];
  clear(): void;
}

export type ScreenShakePresetId =
  | '5H'
  | '2H'
  | 'SPECIAL'
  | 'GUARD_CRUSH'
  | 'SUPER'
  | 'KO';

export type SuperFreezeTier = 'LV1' | 'LV3';
export type SuperCasterId = 'jonathan' | 'dio';

export interface SuperFreezeVisualState {
  active: boolean;
  tier: SuperFreezeTier | null;
  caster: SuperCasterId | null;
  frame: number;
  totalFrames: number;
  dimAlpha: number;
  invertBackground: boolean;
  paletteShiftTint: string | null;
  characterHighlightColor: string | null;
  restoreOriginalFighterColors: boolean;
}

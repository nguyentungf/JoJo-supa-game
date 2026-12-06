import { COMBAT_CONFIG } from '../core/config/CombatConfig';
import type {
  AttackStrength,
  BoxRect,
  CancelRules,
  FrameBoxData,
  HitHeight,
  HitboxRect,
  MoveCategory,
  MoveData,
  MotionCommand,
  SfxTrigger,
  VfxTrigger,
} from '../core/types/BlueprintTypes';
import type { AttackStateId } from '../core/types/StateIds';

export interface SimpleMoveSpec {
  id: AttackStateId;
  displayName: string;
  category: MoveCategory;
  strength: AttackStrength;
  motion?: MotionCommand;
  button?: 'L' | 'M' | 'H' | 'S' | 'L+M';
  simpleShortcut?: string;
  airborneOnly?: boolean;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  hitstun: number;
  blockstun: number;
  hitHeight: HitHeight;
  hurtbox: BoxRect;
  hitbox: HitboxRect;
  pushbackOnHit?: number;
  pushbackOnBlock?: number;
  knockdown?: { type: 'SOFT' | 'HARD'; durationFrames: number };
  juggleCost?: number;
  launchVelocity?: { vx: number; vy: number };
  superCost?: 0 | 1000 | 3000;
  superFreezeFrames?: number;
  hasCutIn?: boolean;
  superVoiceCueId?: string;
  chipDamageRatio?: number;
  cancelRules: CancelRules;
  eraModifier?: MoveData['eraModifier'];
  activeVfx?: VfxTrigger[];
  startupSfx?: SfxTrigger[];
  customTimeline?: FrameBoxData[];
}

export function buildMove(spec: SimpleMoveSpec): MoveData {
  const hitstopStrength =
    spec.category === 'SUPER_LV1'
      ? 'SUPER_LV1'
      : spec.category === 'SUPER_LV3'
        ? 'SUPER_LV3'
        : spec.strength === 'SUPER'
          ? 'SUPER_LV1'
          : spec.strength;

  const hitstopCfg = COMBAT_CONFIG.hitstop[hitstopStrength];
  const guardDrain = COMBAT_CONFIG.guard.drainByStrength[spec.strength];

  const defaultChip =
    spec.category === 'SUPER_LV1' || spec.category === 'SUPER_LV3'
      ? 0.22
      : spec.category === 'SPECIAL'
        ? 0.18
        : 0;

  const total = spec.startup - 1 + spec.active + spec.recovery;
  const activeStart = spec.startup;
  const activeEnd = spec.startup + spec.active - 1;

  const defaultTimeline: FrameBoxData[] = [];
  if (spec.startup > 1) {
    defaultTimeline.push({
      startFrame: 1,
      endFrame: spec.startup - 1,
      spriteFrame: 1,
      hurtboxes: [spec.hurtbox],
      hitboxes: [],
      sfxTriggers: spec.startupSfx,
    });
  }
  defaultTimeline.push({
    startFrame: activeStart,
    endFrame: activeEnd,
    spriteFrame: 2,
    hurtboxes: [spec.hurtbox],
    hitboxes: [spec.hitbox],
    vfxTriggers: spec.activeVfx,
  });
  defaultTimeline.push({
    startFrame: activeEnd + 1,
    endFrame: total,
    spriteFrame: 3,
    hurtboxes: [spec.hurtbox],
    hitboxes: [],
  });

  const superGain =
    spec.superCost && spec.superCost > 0
      ? { onWhiff: 0, onHit: 0, onBlock: 0 }
      : {
          onWhiff: spec.strength === 'LIGHT' ? 10 : 20,
          onHit: spec.strength === 'HEAVY' ? 90 : spec.strength === 'SPECIAL' ? 120 : 60,
          onBlock: spec.strength === 'HEAVY' ? 45 : 30,
        };

  return {
    id: spec.id,
    displayName: spec.displayName,
    category: spec.category,
    strength: spec.strength,
    motion: spec.motion,
    button: spec.button,
    simpleShortcut: spec.simpleShortcut,
    airborneOnly: spec.airborneOnly,
    startup: spec.startup,
    active: spec.active,
    recovery: spec.recovery,
    hitstop: {
      onHit: hitstopCfg.onHit,
      onBlock: hitstopCfg.onBlock,
      counterHitBonus: COMBAT_CONFIG.hitstop.counterHitBonusFrames,
    },
    damage: spec.damage,
    chipDamageRatio: spec.chipDamageRatio ?? defaultChip,
    canChipKo: spec.category === 'SUPER_LV1' || spec.category === 'SUPER_LV3',
    guardGaugeDrain: guardDrain,
    hitstun: spec.hitstun,
    blockstun: spec.blockstun,
    hitHeight: spec.hitHeight,
    knockdown: spec.knockdown,
    juggleCost: spec.juggleCost ?? 1,
    launchVelocity: spec.launchVelocity,
    pushbackOnHit: spec.pushbackOnHit ?? 2.4,
    pushbackOnBlock: spec.pushbackOnBlock ?? 2.0,
    superCost: spec.superCost ?? 0,
    superGain,
    superFreezeFrames: spec.superFreezeFrames,
    hasCutIn: spec.hasCutIn,
    superVoiceCueId: spec.superVoiceCueId,
    eraModifier: spec.eraModifier,
    cancelRules: spec.cancelRules,
    timeline: spec.customTimeline ?? defaultTimeline,
  };
}

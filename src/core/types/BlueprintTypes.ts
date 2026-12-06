import type { AttackStateId, EraMode, StateId } from './StateIds';

export type MoveCategory =
  | 'NORMAL'
  | 'COMMAND_NORMAL'
  | 'THROW'
  | 'SPECIAL'
  | 'SUPER_LV1'
  | 'SUPER_LV3'
  | 'ERA_ACTION';

export type AttackStrength = 'LIGHT' | 'MEDIUM' | 'HEAVY' | 'SPECIAL' | 'SUPER';

export type HitHeight = 'HIGH' | 'MID' | 'LOW' | 'OVERHEAD' | 'UNBLOCKABLE';

export type InvulnFlag = 'ALL' | 'STRIKE' | 'THROW' | 'PROJECTILE' | 'AIR';

export type MotionCommand =
  | '236'
  | '214'
  | '623'
  | '236236'
  | '214214'
  | '66'
  | '44'
  | 'NONE';

export type VfxPivotMode = 'CENTER' | 'LEFT_CENTER';

export interface VfxCatalogEntry {
  vfxId: string;
  pivot: VfxPivotMode;
  ignoreHitStop: boolean;
  ignoreSuperFreeze: boolean;
  defaultScale?: number;
}

export interface BoxRect {
  x: number; // Offset relative to bottom-center (+ is in front of facing direction)
  y: number; // Offset relative to floor (negative is up)
  w: number;
  h: number;
}

export interface HitboxRect extends BoxRect {
  id: string;
  priority?: number;
}

export interface VfxTrigger {
  frameOffset: number;
  vfxId: string;
  attachTo: 'SELF' | 'TARGET' | 'HIT_SPARK' | 'WORLD';
  offsetX: number;
  offsetY: number;
  layer: 'BEHIND' | 'FRONT';
  pivot?: VfxPivotMode;
  ignoreHitStop?: boolean;
  ignoreSuperFreeze?: boolean;
  scale?: number;
}

export interface SfxTrigger {
  frameOffset: number;
  sfxId: string;
  volume: number; // 0.0 -> 1.0 (Audio Spec v1.1)
  channel: 'COMBAT' | 'VOICE' | 'SYSTEM';
  bgmDuckingDb?: number; // -2 for super_1, -4 for super_3
  bgmDuckingFrames?: number;
}

export interface FrameBoxData {
  startFrame: number; // 1-indexed inclusive
  endFrame: number;   // 1-indexed inclusive
  spriteId?: string;
  spriteFrame: number; // 1 -> "01.png", 2 -> "02.png"
  hurtboxes: BoxRect[];
  hitboxes: HitboxRect[];
  pushbox?: BoxRect;
  invulnerability?: InvulnFlag[];
  parryWindow?: {
    types: ('STRIKE' | 'PROJECTILE')[];
    freezeDurationFrames: number;
  };
  velocity?: {
    vx?: number;
    vy?: number;
    mode: 'SET' | 'ADD';
  };
  vfxTriggers?: VfxTrigger[];
  sfxTriggers?: SfxTrigger[];
}

export interface CancelRules {
  chainTargets: AttackStateId[];
  selfChainMax?: number;
  specialCancelable: boolean;
  superCancelable: boolean;
  jumpCancelOnHit: boolean;
  standRushCancelable: boolean;
  allowWhiffCancel: false;
}

export interface MoveData {
  id: StateId;
  displayName: string;
  category: MoveCategory;
  strength: AttackStrength;
  motion?: MotionCommand;
  button?: 'L' | 'M' | 'H' | 'S' | 'L+M';
  simpleShortcut?: string;
  airborneOnly?: boolean;
  standRequirement?: 'ANY' | 'STAND_OFF' | 'STAND_ON';

  // Formula: total = (startup - 1) + active + recovery
  startup: number;
  active: number;
  recovery: number;

  hitstop: {
    onHit: number;
    onBlock: number;
    counterHitBonus: number;
  };

  damage: number;
  chipDamageRatio: number;
  canChipKo: boolean;
  guardGaugeDrain: number;
  hitstun: number;
  blockstun: number;
  hitHeight: HitHeight;

  knockdown?: {
    type: 'SOFT' | 'HARD';
    durationFrames: number;
  };
  juggleCost: number;
  launchVelocity?: { vx: number; vy: number };
  pushbackOnHit: number;
  pushbackOnBlock: number;

  superCost: 0 | 1000 | 3000;
  superGain: { onWhiff: number; onHit: number; onBlock: number };
  superFreezeFrames?: number;
  hasCutIn?: boolean;
  superVoiceCueId?: string;

  eraModifier?: {
    chargeResourceAmount?: number;
    consumeHamonIfAvailable?: boolean;
    hamonBoostDmgRatio?: number;
    bloodGainOnHit?: number;
    selfHealOnHit?: number;
    standGaugeCost?: number;
    isStandToggleAction?: boolean;
  };

  cancelRules: CancelRules;
  timeline: FrameBoxData[];
}

export interface StandBlueprint {
  id: string;
  name: string;
  spriteFolderId: string;
  maxGauge: number;
  regenPerSecondWhenOff: number;
  crashDurationFrames: number;
  lockoutSeconds: number;
  unlockGaugeThreshold: number;
  standMoves: Partial<Record<AttackStateId, MoveData>>;
}

export interface SkillBlueprint {
  id: string;
  slotType: 'special_1' | 'special_2' | 'special_3' | 'super_1' | 'super_3';
  sourceArchetype: string;
  moveData: MoveData;
  fallbackBodyPose?: 'special_1' | 'special_2' | 'super_1';
}

export type CharacterMovesMap =
  Partial<Record<AttackStateId, MoveData>> &
  Pick<
    Record<AttackStateId, MoveData>,
    | '5L'
    | '5M'
    | '5H'
    | '2L'
    | '2M'
    | '2H'
    | 'jL'
    | 'jM'
    | 'jH'
    | 'S_action'
    | 'special_1'
    | 'special_2'
    | 'special_3'
    | 'super_1'
    | 'super_3'
  >;

export interface CharacterBlueprint {
  id: string;
  name: string;
  title: string;
  themeColor: string;
  eraMode: EraMode;
  maxHp: number;
  stats: {
    walkSpeedF: number;
    walkSpeedB: number;
    dashSpeedF: number;
    dashSpeedB: number;
    dashDurationF: number;
    dashDurationB: number;
    preJumpFrames: number;
    jumpVelocityY: number;
    jumpForwardVx: number;
    jumpBackVx: number;
    gravity: number;
  };
  pushboxDefault: BoxRect;
  hurtboxStanding: BoxRect;
  hurtboxCrouching: BoxRect;
  hurtboxAir: BoxRect;
  eraConfig: {
    resourceName: 'HAMON' | 'BLOOD' | 'STAND';
    maxValue: number;
    defaultStandId?: string;
  };
  moves: CharacterMovesMap;
  defaultSkills: {
    special_1: string;
    special_2: string;
    special_3: string;
    super_1: string;
    super_3: string;
  };
}

export interface FighterLoadout {
  bodyCharacterId: string;
  eraModeOverride?: EraMode;
  standId?: string;
  equippedSkills: {
    special_1: string;
    special_2: string;
    special_3: string;
    super_1: string;
    super_3: string;
  };
}

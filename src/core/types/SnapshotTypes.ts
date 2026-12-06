import type { EraMode, StateId } from './StateIds';
import type { BoxRect, VfxPivotMode } from './BlueprintTypes';
import type { NumpadDirection, ActionButton } from './InputTypes';

export type HudPopupType =
  | 'FIRST_ATTACK'
  | 'COUNTER_HIT'
  | 'GUARD_CRUSH'
  | 'STAND_CRASH'
  | 'PARRY'
  | 'THROW_TECH'
  | 'CHIP_KO';

export interface FighterHudSnapshot {
  playerIndex: 1 | 2;
  characterId: string;
  displayName: string;
  standId: string | null;
  eraMode: EraMode;

  hp: number;
  maxHp: number;
  delayedHp: number;
  guardGauge: number;
  isGuardCrushed: boolean;

  styleGauge: number;
  styleGaugeMax: number;
  styleGaugeName: 'HAMON' | 'BLOOD' | 'STAND';
  isStandOn: boolean;
  isStandLocked: boolean;
  standLockTimerSec: number;

  superGauge: number;
  roundsWon: number;

  comboCount: number;
  comboDamage: number;
  comboScalingPct: number;
  activePopup: { type: HudPopupType; ttlFrames: number } | null;
}

export interface MatchHudSnapshot {
  frameCount: number;
  roundNumber: number;
  matchPhase: 'INTRO' | 'FIGHTING' | 'KO_FREEZE' | 'ROUND_OVER' | 'MATCH_OVER';
  winnerIndex: 1 | 2 | 'DRAW' | null;
  timerSeconds: number;
  isTimerFrozen: boolean;
  cutInEvent: {
    playerIndex: 1 | 2;
    characterId: string;
    moveId: string;
    moveName: string;
    remainingFrames: number;
  } | null;
  p1: FighterHudSnapshot;
  p2: FighterHudSnapshot;
}

export interface InputHistoryEntry {
  frameStamp: number;
  direction: NumpadDirection;
  buttons: ActionButton[];
  holdFrames: number;
}

export type FrameBarCellType =
  | 'STARTUP'
  | 'ACTIVE'
  | 'RECOVERY'
  | 'STUN'
  | 'FREEZE'
  | 'IDLE';

export interface LiveFrameDataSnapshot {
  stateId: StateId;
  moveDisplayName: string;
  currentFrameInState: number;
  totalMoveFrames: number;
  startup: number;
  active: number;
  recovery: number;
  advantageFrames: number | null;
  timelineCells: FrameBarCellType[]; // Supports 60..80+ frames per UI Spec v1.0
}

export interface DebugRenderBoxes {
  originX: number;
  originY: number;
  pushbox: BoxRect;
  hurtboxes: BoxRect[];
  hitboxes: BoxRect[];
  throwboxes: BoxRect[];
  isInvuln: boolean;
  isParryActive: boolean;
}

export interface TrainingSnapshot {
  inputHistoryP1: InputHistoryEntry[];
  inputHistoryP2: InputHistoryEntry[];
  frameDataP1: LiveFrameDataSnapshot;
  frameDataP2: LiveFrameDataSnapshot;
  debugBoxes: {
    p1: DebugRenderBoxes;
    p2: DebugRenderBoxes;
    projectiles: BoxRect[];
  };
}

export interface ActiveVfxInstance {
  instanceId: number;
  vfxId: string;
  x: number;
  y: number;
  facing: 1 | -1;
  frameIndex: number;
  totalFrames: number;
  pivot: VfxPivotMode;
  ignoreHitStop: boolean;
  ignoreSuperFreeze: boolean;
  layer: 'BEHIND' | 'FRONT';
  scale: number;
}

export type AudioPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'SUPER';

export interface AudioCueEvent {
  sfxId: string;
  volume: number;
  channel: 'COMBAT' | 'VOICE' | 'SYSTEM';
  playerIndex?: 1 | 2;
  priority?: AudioPriority;
  interruptVoice?: boolean;
  onlyIfVoiceIdle?: boolean;
  cooldownMs?: number;
  pitchVariance?: number;
  bgmDuckingDb?: number;
  bgmDuckingFrames?: number;
}

export interface FighterRenderState {
  playerIndex: 1 | 2;
  characterId: string;
  palette: 1 | 2 | 3;
  displayName: string;
  themeColor: string;
  x: number;
  y: number;
  facing: 1 | -1;
  stateId: StateId;
  stateFrame: number;
  totalStateFrames: number;
  phaseLabel: 'IDLE' | 'STARTUP' | 'ACTIVE' | 'RECOVERY' | 'STUN' | 'BLOCK';
  spriteId: string;
  spriteFrame: number;
  isStandOn: boolean;
  standId: string | null;
  isGuardCrushed: boolean;
  isFrozen: boolean;
  isInHitstop: boolean;
  flashColor: string | null;
}

export interface RenderSceneState {
  frameCount: number;
  cameraX: number;
  stageId: string;
  screenShakeFrames: number;
  screenShakeMagnitude: number;
  superFreezeActive: boolean;
  superFreezeTotalFrames: number;
  bgmDuckingDb: number;
  p1: FighterRenderState;
  p2: FighterRenderState;
  vfx: ActiveVfxInstance[];
  audioCues: AudioCueEvent[];
  debugBoxes: TrainingSnapshot['debugBoxes'];
}

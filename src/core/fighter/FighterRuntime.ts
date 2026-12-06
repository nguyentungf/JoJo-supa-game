import { COMBAT_CONFIG } from '../config/CombatConfig';
import type { CharacterBlueprint, MoveData, StandBlueprint } from '../types/BlueprintTypes';
import type { AttackStateId, StateId } from '../types/StateIds';
import type { HudPopupType } from '../types/SnapshotTypes';

export interface FighterRuntime {
  playerIndex: 1 | 2;
  palette: 1 | 2 | 3;
  blueprint: CharacterBlueprint;
  standBlueprint: StandBlueprint | null;

  // Position & Physics (Logical 640x360 camera, y=0 floor, y<0 air)
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;

  // Vitals & Gauges
  hp: number;
  maxHp: number;
  delayedHp: number;
  delayedHpHoldTimer: number;
  guardGauge: number;
  guardRegenDelayFrames: number;
  superGauge: number;
  roundsWon: number;

  // Era / Style Resource (Hamon / Blood / Stand)
  styleGauge: number;
  isStandOn: boolean;
  isStandLocked: boolean;
  standLockFramesRemaining: number;
  hamonEmpoweredActive: boolean;

  // State Machine
  stateId: StateId;
  stateFrame: number;
  stateDuration: number; // Used for stun / dash / knockdown / pre_jump
  activeMove: MoveData | null;
  jumpDirection: -1 | 0 | 1;

  // Hit / Cancel Tracking
  hitstopRemaining: number;
  moveConnected: boolean;
  moveWasBlocked: boolean;
  framesSinceHitstopEnd: number;
  selfChainCount: number;
  lastChainMoveId: AttackStateId | null;
  currentMoveDidDamage: boolean;
  wasCounterHitState: boolean;

  // Defense & Throw Immunity
  postBlockThrowImmunityFrames: number;
  pendingThrowDamage: number;
  freezeStunFrames: number;
  hasUsedFreezeInCombo: boolean;

  // Combo & Juggle Tracking (when this fighter is the DEFENDER being comboed)
  comboHitsReceived: number;
  comboDamageReceived: number;
  comboLastScalingPct: number;
  comboStarterCategory: 'LIGHT' | 'THROW' | 'OTHER' | null;
  juggleHitsReceived: number;

  // HUD Popups
  activePopup: { type: HudPopupType; ttlFrames: number } | null;
  flashFrames: number;
  flashColor: string | null;
}

export function createFighterRuntime(
  playerIndex: 1 | 2,
  blueprint: CharacterBlueprint,
  standBlueprint: StandBlueprint | null,
  startX: number,
  facing: 1 | -1,
  carryOverSuperGauge = 0,
  roundsWon = 0,
  palette: 1 | 2 | 3 = 1
): FighterRuntime {
  const initialStyle =
    blueprint.eraMode === 'STAND_TOGGLE' ? COMBAT_CONFIG.era.standMax : 0;

  return {
    playerIndex,
    palette,
    blueprint,
    standBlueprint,
    x: startX,
    y: 0,
    vx: 0,
    vy: 0,
    facing,
    hp: blueprint.maxHp,
    maxHp: blueprint.maxHp,
    delayedHp: blueprint.maxHp,
    delayedHpHoldTimer: 0,
    guardGauge: COMBAT_CONFIG.guard.maxGauge,
    guardRegenDelayFrames: 0,
    superGauge: carryOverSuperGauge,
    roundsWon,
    styleGauge: initialStyle,
    isStandOn: false,
    isStandLocked: false,
    standLockFramesRemaining: 0,
    hamonEmpoweredActive: false,
    stateId: 'idle',
    stateFrame: 1,
    stateDuration: 0,
    activeMove: null,
    jumpDirection: 0,
    hitstopRemaining: 0,
    moveConnected: false,
    moveWasBlocked: false,
    framesSinceHitstopEnd: 999,
    selfChainCount: 0,
    lastChainMoveId: null,
    currentMoveDidDamage: false,
    wasCounterHitState: false,
    postBlockThrowImmunityFrames: 0,
    pendingThrowDamage: 0,
    freezeStunFrames: 0,
    hasUsedFreezeInCombo: false,
    comboHitsReceived: 0,
    comboDamageReceived: 0,
    comboLastScalingPct: 100,
    comboStarterCategory: null,
    juggleHitsReceived: 0,
    activePopup: null,
    flashFrames: 0,
    flashColor: null,
  };
}

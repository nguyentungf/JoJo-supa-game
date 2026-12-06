import { COMBAT_CONFIG } from './config/CombatConfig';
import type { CharacterBlueprint, StandBlueprint } from './types/BlueprintTypes';
import type { RawPlayerInput } from './types/InputTypes';
import type {
  ActiveVfxInstance,
  AudioCueEvent,
  FrameBarCellType,
  LiveFrameDataSnapshot,
  MatchHudSnapshot,
  RenderSceneState,
  TrainingSnapshot,
} from './types/SnapshotTypes';
import { SeededRng } from './math/SeededRng';
import { InputBuffer } from './input/InputBuffer';
import {
  createFighterRuntime,
  type FighterRuntime,
} from './fighter/FighterRuntime';
import {
  FighterStateMachine,
  type MoveStartEvent,
} from './fighter/FighterStateMachine';
import { DualEraController } from './fighter/DualEraController';
import { CollisionResolver } from './combat/CollisionResolver';
import { DamageCalculator } from './combat/DamageCalculator';
import { BotController, type AiDifficulty } from './ai/BotController';

export type DummyBehaviorMode =
  | 'NONE'
  | 'STAND'
  | 'CROUCH'
  | 'BLOCK_ALL'
  | 'BLOCK_CROUCH';

export interface MatchConfigOptions {
  mode: 'LOCAL_1V1' | 'VS_AI' | 'TRAINING';
  stageId: string;
  seed?: number;
  p1Blueprint: CharacterBlueprint;
  p2Blueprint: CharacterBlueprint;
  p1Palette?: 1 | 2 | 3;
  p2Palette?: 1 | 2 | 3;
  aiDifficulty?: AiDifficulty;
  p1Stand?: StandBlueprint | null;
  p2Stand?: StandBlueprint | null;
  availableSfxKeys?: readonly string[];
  enableIntro?: boolean;
}

const VFX_DEFAULT_DURATIONS: Record<string, number> = {
  hit_light: 6,
  hit_medium: 8,
  hit_heavy: 12,
  hit_counter: 14,
  block_guard: 8,
  guard_crush_shatter: 16,
  stand_crash_shatter: 18,
  dust_dash: 10,
  dust_land: 8,
  dust_knockdown: 12,
  hamon_charge_aura: 16,
  hamon_slash_arc: 10,
  zoom_punch_steam: 12,
  scarlet_overdrive_flame: 16,
  sendo_wave_ring: 14,
  sunlight_overdrive_barrage: 24,
  claw_slash_purple: 10,
  shadow_afterimage: 12,
  freeze_parry_burst: 14,
  ice_prison: COMBAT_CONFIG.era.freezeParryFrames,
  space_ripper_beam: 16,
  blood_drain_stream: 18,
  knife_glint: 8,
  super_freeze_lines: 36,
  ko_impact_flash: 18,
};

export class MatchEngine {
  private readonly mode: 'LOCAL_1V1' | 'VS_AI' | 'TRAINING';
  private readonly stageId: string;
  private readonly rng: SeededRng;
  private readonly availableSfxSet: Set<string>;
  private readonly botController: BotController | null;

  private p1!: FighterRuntime;
  private p2!: FighterRuntime;
  private p1Input = new InputBuffer();
  private p2Input = new InputBuffer();

  private frameCount = 0;
  private roundNumber = 1;
  private roundTimerFrames =
    COMBAT_CONFIG.match.roundTimeSeconds * COMBAT_CONFIG.fps;
  private matchPhase: MatchHudSnapshot['matchPhase'] = 'FIGHTING';
  private phaseFramesRemaining = 0;
  private winnerIndex: 1 | 2 | 'DRAW' | null = null;
  private firstAttackAwarded = false;

  private superFreezeRemaining = 0;
  private superFreezeTotalFrames = 0;
  private bgmDuckingRemaining = 0;
  private bgmDuckingDb = 0;
  private cutInEvent: MatchHudSnapshot['cutInEvent'] = null;
  private screenShakeFrames = 0;
  private screenShakeMagnitude = 0;

  private dummyMode: DummyBehaviorMode = 'NONE';
  private lastAdvantageP1: number | null = null;
  private lastAdvantageP2: number | null = null;

  private timelineCellsP1: FrameBarCellType[] = [];
  private timelineCellsP2: FrameBarCellType[] = [];
  private activeVfx: ActiveVfxInstance[] = [];
  private nextVfxId = 1;
  private pendingAudioCues: AudioCueEvent[] = [];

  constructor(private readonly options: MatchConfigOptions) {
    this.mode = options.mode;
    this.stageId = options.stageId;
    this.rng = new SeededRng(options.seed ?? 0x20261204);
    this.availableSfxSet = new Set(options.availableSfxKeys ?? []);
    this.botController =
      options.mode === 'VS_AI'
        ? new BotController(options.aiDifficulty ?? 'NORMAL')
        : null;
    this.resetMatch();
  }

  public resetMatch(): void {
    this.frameCount = 0;
    this.roundNumber = 1;
    this.winnerIndex = null;
    this.botController?.reset();
    this.p1 = createFighterRuntime(
      1,
      this.options.p1Blueprint,
      this.options.p1Stand ?? null,
      -120,
      1,
      0,
      0,
      this.options.p1Palette ?? 1
    );
    this.p2 = createFighterRuntime(
      2,
      this.options.p2Blueprint,
      this.options.p2Stand ?? null,
      120,
      -1,
      0,
      0,
      this.options.p2Palette ?? 1
    );
    this.resetRoundState();
  }

  public resetTrainingPositions(): void {
    const p1Super = this.p1.superGauge;
    const p2Super = this.p2.superGauge;
    this.p1 = createFighterRuntime(
      1,
      this.options.p1Blueprint,
      this.options.p1Stand ?? null,
      -120,
      1,
      p1Super,
      0,
      this.options.p1Palette ?? 1
    );
    this.p2 = createFighterRuntime(
      2,
      this.options.p2Blueprint,
      this.options.p2Stand ?? null,
      120,
      -1,
      p2Super,
      0,
      this.options.p2Palette ?? 1
    );
    this.p1Input.reset();
    this.p2Input.reset();
    this.timelineCellsP1 = [];
    this.timelineCellsP2 = [];
    this.activeVfx = [];
    this.superFreezeRemaining = 0;
    this.superFreezeTotalFrames = 0;
    this.bgmDuckingRemaining = 0;
    this.bgmDuckingDb = 0;
    this.cutInEvent = null;
    this.firstAttackAwarded = false;
    this.lastAdvantageP1 = null;
    this.lastAdvantageP2 = null;
    this.matchPhase = 'FIGHTING';
  }

  private resetRoundState(): void {
    const p1Super = this.p1?.superGauge ?? 0;
    const p2Super = this.p2?.superGauge ?? 0;
    const p1Wins = this.p1?.roundsWon ?? 0;
    const p2Wins = this.p2?.roundsWon ?? 0;

    this.p1 = createFighterRuntime(
      1,
      this.options.p1Blueprint,
      this.options.p1Stand ?? null,
      -120,
      1,
      p1Super,
      p1Wins,
      this.options.p1Palette ?? 1
    );
    this.p2 = createFighterRuntime(
      2,
      this.options.p2Blueprint,
      this.options.p2Stand ?? null,
      120,
      -1,
      p2Super,
      p2Wins,
      this.options.p2Palette ?? 1
    );
    this.botController?.reset();
    this.p1Input.reset();
    this.p2Input.reset();
    this.roundTimerFrames =
      COMBAT_CONFIG.match.roundTimeSeconds * COMBAT_CONFIG.fps;
    if (
      this.options.enableIntro &&
      this.mode !== 'TRAINING' &&
      this.roundNumber === 1
    ) {
      this.matchPhase = 'INTRO';
      this.phaseFramesRemaining = COMBAT_CONFIG.match.introFrames;
      this.p1.stateId = 'intro';
      this.p1.stateFrame = 1;
      this.p1.stateDuration = COMBAT_CONFIG.match.introFrames;
      this.p2.stateId = 'intro';
      this.p2.stateFrame = 1;
      this.p2.stateDuration = COMBAT_CONFIG.match.introFrames;
    } else {
      this.matchPhase = 'FIGHTING';
      this.phaseFramesRemaining = 0;
    }
    this.firstAttackAwarded = false;
    this.superFreezeRemaining = 0;
    this.superFreezeTotalFrames = 0;
    this.bgmDuckingRemaining = 0;
    this.bgmDuckingDb = 0;
    this.cutInEvent = null;
    this.activeVfx = [];
    this.timelineCellsP1 = [];
    this.timelineCellsP2 = [];
  }

  public setDummyMode(mode: DummyBehaviorMode): void {
    this.dummyMode = mode;
  }

  public getDummyMode(): DummyBehaviorMode {
    return this.dummyMode;
  }

  public getFighters(): { p1: FighterRuntime; p2: FighterRuntime } {
    return { p1: this.p1, p2: this.p2 };
  }

  public getRngState(): number {
    return this.rng.getState();
  }

  public stepFrame(rawP1: RawPlayerInput, rawP2: RawPlayerInput): void {
    this.frameCount += 1;
    this.pendingAudioCues = [];

    if (this.bgmDuckingRemaining > 0) {
      this.bgmDuckingRemaining -= 1;
      if (this.bgmDuckingRemaining === 0) {
        this.bgmDuckingDb = 0;
      }
    }

    // Training auto-heal when idle
    if (this.mode === 'TRAINING') {
      if (this.p2.comboHitsReceived === 0 && this.p2.stateId === 'idle') {
        this.p2.hp = this.p2.maxHp;
      }
      if (this.p1.stateId === 'idle' && this.p1.hp < this.p1.maxHp) {
        this.p1.hp = this.p1.maxHp;
      }
    }

    // Apply dummy crouch override in training mode or AI Bot input in VS_AI
    const effectiveP2Input: RawPlayerInput =
      this.mode === 'TRAINING' && this.dummyMode === 'CROUCH'
        ? {
            dir: { left: false, right: false, up: false, down: true },
            buttons: { L: false, M: false, H: false, S: false },
          }
        : this.mode === 'VS_AI' &&
            this.botController &&
            this.matchPhase === 'FIGHTING'
          ? this.botController.decideInput(
              this.p2,
              this.p1,
              this.rng,
              this.frameCount
            )
          : rawP2;

    const buf1 = this.p1Input.push(this.frameCount, rawP1, this.p1.facing);
    const buf2 = this.p2Input.push(this.frameCount, effectiveP2Input, this.p2.facing);

    // Handle INTRO / KO / Round Over transitions in Local 1v1 & VS_AI
    if (this.mode !== 'TRAINING' && this.matchPhase === 'INTRO') {
      if (this.phaseFramesRemaining > 1) {
        this.phaseFramesRemaining -= 1;
        this.p1.stateFrame += 1;
        this.p2.stateFrame += 1;
      } else {
        this.phaseFramesRemaining = 0;
        this.matchPhase = 'FIGHTING';
        FighterStateMachine.enterLocomotion(this.p1, 'idle');
        FighterStateMachine.enterLocomotion(this.p2, 'idle');
      }
      this.tickVisualCounters();
      return;
    }

    if (this.mode !== 'TRAINING' && this.matchPhase !== 'FIGHTING') {
      this.stepMatchEndPhase();
      this.tickVisualCounters();
      return;
    }

    // Super Freeze freezes fighters & timer
    if (this.superFreezeRemaining > 0) {
      this.superFreezeRemaining -= 1;
      if (this.cutInEvent) {
        this.cutInEvent.remainingFrames = Math.max(
          0,
          this.cutInEvent.remainingFrames - 1
        );
        if (this.cutInEvent.remainingFrames === 0) {
          this.cutInEvent = null;
        }
      }
      this.tickVfx(false, true);
      this.recordTimelineCells();
      return;
    }

    const bothHitstopFreezing =
      this.p1.hitstopRemaining > 0 || this.p2.hitstopRemaining > 0;

    // Match Timer ticks in LOCAL_1V1 / VS_AI when not in Hitstop or SuperFreeze
    if (this.mode !== 'TRAINING' && !bothHitstopFreezing) {
      if (this.roundTimerFrames > 0) {
        this.roundTimerFrames -= 1;
      }
      if (this.roundTimerFrames <= 0) {
        this.resolveTimeOver();
        return;
      }
    }

    // Tick Era & Guard Regen & Delayed HP
    this.tickPerFrameGauges(this.p1);
    this.tickPerFrameGauges(this.p2);

    const prevState1 = this.p1.stateId;
    const prevState2 = this.p2.stateId;
    const prevY1 = this.p1.y;
    const prevY2 = this.p2.y;

    // Update State Machines
    const ev1 = FighterStateMachine.updateFighter(this.p1, this.p2, this.p1Input);
    const ev2 = FighterStateMachine.updateFighter(this.p2, this.p1, this.p2Input);

    this.handleMoveStartEvent(this.p1, ev1);
    this.handleMoveStartEvent(this.p2, ev2);

    this.emitLocomotionFeedback(this.p1, prevState1, prevY1);
    this.emitLocomotionFeedback(this.p2, prevState2, prevY2);

    // Emit frame triggers (VFX / SFX) when not frozen in hitstop
    if (this.p1.hitstopRemaining === 0) this.emitFrameTriggers(this.p1);
    if (this.p2.hitstopRemaining === 0) this.emitFrameTriggers(this.p2);

    // Resolve Pushbox & Stage Bounds
    CollisionResolver.resolvePushboxesAndBounds(this.p1, this.p2);

    // Resolve Throws (5f startup, 7f tech window, 5f post-block immunity)
    this.resolveThrows();

    // Resolve Hitbox vs Hurtbox collisions
    const blockModeP2 =
      this.mode === 'TRAINING' && this.dummyMode === 'BLOCK_ALL'
        ? 'ALL'
        : this.mode === 'TRAINING' && this.dummyMode === 'BLOCK_CROUCH'
          ? 'CROUCH'
          : 'NONE';

    this.resolveStrikes(this.p1, this.p2, buf2, blockModeP2);
    this.resolveStrikes(this.p2, this.p1, buf1, 'NONE');

    // Check KO in Local 1v1 & VS_AI (No loser ko_scream; play ko_impact_flash + system KO stings)
    if (
      this.mode !== 'TRAINING' &&
      (this.p1.hp <= 0 || this.p2.hp <= 0)
    ) {
      this.matchPhase = 'KO_FREEZE';
      this.phaseFramesRemaining = COMBAT_CONFIG.match.koFreezeFrames;
      const defeated = this.p1.hp <= 0 ? this.p1 : this.p2;
      this.spawnVfx(
        'ko_impact_flash',
        defeated.x,
        defeated.y - 68,
        defeated.facing,
        'FRONT',
        'CENTER',
        true,
        true
      );
      this.pendingAudioCues.push(
        {
          sfxId: '',
          volume: 0,
          channel: 'VOICE',
          playerIndex: defeated.playerIndex,
          interruptVoice: true,
        },
        {
          sfxId: 'retired_sting',
          volume: 0.9,
          channel: 'SYSTEM',
        },
        {
          sfxId: 'ko_echo',
          volume: 0.85,
          channel: 'SYSTEM',
        }
      );
    }

    this.tickVfx(bothHitstopFreezing, false);
    this.tickVisualCounters();
    this.recordTimelineCells();
  }

  private emitLocomotionFeedback(
    fighter: FighterRuntime,
    prevState: string,
    prevY: number
  ): void {
    if (
      (fighter.stateId === 'dash_f' || fighter.stateId === 'dash_b') &&
      prevState !== fighter.stateId
    ) {
      this.spawnVfx(
        'dust_dash',
        fighter.x,
        0,
        fighter.facing,
        'BEHIND',
        'CENTER',
        false,
        false
      );
      this.pendingAudioCues.push({
        sfxId: 'dash_step',
        volume: 0.7,
        channel: 'COMBAT',
        cooldownMs: 80,
      });
    }

    if (prevY < 0 && fighter.y === 0) {
      const isHardLanding = fighter.stateId === 'knockdown';
      this.spawnVfx(
        isHardLanding ? 'dust_knockdown' : 'dust_land',
        fighter.x,
        0,
        fighter.facing,
        'BEHIND',
        'CENTER',
        false,
        false
      );
      if (isHardLanding) {
        this.pendingAudioCues.push({
          sfxId: 'body_slam',
          volume: 0.85,
          channel: 'COMBAT',
          cooldownMs: 80,
        });
      }
    } else if (fighter.stateId === 'knockdown' && prevState !== 'knockdown') {
      this.spawnVfx(
        'dust_knockdown',
        fighter.x,
        0,
        fighter.facing,
        'BEHIND',
        'CENTER',
        false,
        false
      );
    }
  }

  private handleMoveStartEvent(
    fighter: FighterRuntime,
    ev: MoveStartEvent | null
  ): void {
    if (!ev) return;
    if (ev.superFreezeFrames > 0) {
      this.superFreezeRemaining = ev.superFreezeFrames;
      this.superFreezeTotalFrames = ev.superFreezeFrames;
      const isLv3 = ev.move.category === 'SUPER_LV3';
      const bgmDuckingFrames = isLv3
        ? ev.superFreezeFrames === COMBAT_CONFIG.super.lv3FreezeFrames
          ? COMBAT_CONFIG.super.bgmDucking.lv3DurationFrames
          : ev.superFreezeFrames +
            ev.move.startup +
            ev.move.active +
            ev.move.recovery
        : ev.superFreezeFrames === COMBAT_CONFIG.super.lv1FreezeFrames
          ? COMBAT_CONFIG.super.bgmDucking.lv1DurationFrames
          : ev.superFreezeFrames + ev.move.startup + ev.move.active;

      this.spawnVfx(
        'super_freeze_lines',
        fighter.x,
        fighter.y - 68,
        fighter.facing,
        'BEHIND',
        'CENTER',
        true,
        true,
        1,
        ev.superFreezeFrames
      );

      const duckDb = isLv3
        ? COMBAT_CONFIG.super.bgmDucking.lv3Db
        : COMBAT_CONFIG.super.bgmDucking.lv1Db;
      this.bgmDuckingDb = duckDb;
      this.bgmDuckingRemaining = bgmDuckingFrames;

      this.pendingAudioCues.push({
        sfxId: 'super_freeze_boom',
        volume: 0.95,
        channel: 'SYSTEM',
        bgmDuckingDb: duckDb,
        bgmDuckingFrames,
      });

      if (
        ev.move.superVoiceCueId &&
        this.availableSfxSet.has(ev.move.superVoiceCueId)
      ) {
        this.pendingAudioCues.push({
          sfxId: ev.move.superVoiceCueId,
          volume: 1.0,
          channel: 'VOICE',
          playerIndex: fighter.playerIndex,
          priority: 'SUPER',
        });
      }

      if (ev.hasCutIn) {
        this.cutInEvent = {
          playerIndex: fighter.playerIndex,
          characterId: fighter.blueprint.id,
          moveId: ev.move.id,
          moveName: ev.move.displayName,
          remainingFrames: ev.superFreezeFrames,
        };
      }
      return;
    }

    if (ev.move.category !== 'ERA_ACTION') {
      const whooshId =
        ev.move.strength === 'LIGHT'
          ? 'whoosh_light'
          : ev.move.strength === 'MEDIUM'
            ? 'whoosh_medium'
            : 'whoosh_heavy';
      this.pendingAudioCues.push({
        sfxId: whooshId,
        volume: 0.65,
        channel: 'COMBAT',
        cooldownMs: 55,
        pitchVariance: 0.06,
      });

      const battleCryKey = `${fighter.blueprint.id}/battle_cry`;
      if (
        this.availableSfxSet.has(battleCryKey) &&
        this.rng.nextFloat() < 0.25
      ) {
        this.pendingAudioCues.push({
          sfxId: battleCryKey,
          volume: 0.85,
          channel: 'VOICE',
          playerIndex: fighter.playerIndex,
          priority: 'LOW',
          onlyIfVoiceIdle: true,
        });
      }
    }
  }

  private resolveThrows(): void {
    // Resolve pending post-grab 7f Throw Tech window first
    this.resolvePendingThrowWindow(this.p1, this.p2, this.p2Input);
    this.resolvePendingThrowWindow(this.p2, this.p1, this.p1Input);

    const t1Boxes = CollisionResolver.getThrowboxWorld(this.p1);
    const t2Boxes = CollisionResolver.getThrowboxWorld(this.p2);

    const p1TryingThrow = t1Boxes.length > 0;
    const p2TryingThrow = t2Boxes.length > 0;

    // Mutual throw tech
    if (p1TryingThrow && p2TryingThrow) {
      const h2 = CollisionResolver.getHurtboxesWorld(this.p2);
      if (h2.some((hb) => CollisionResolver.intersects(t1Boxes[0], hb))) {
        this.triggerThrowTech();
        return;
      }
    }

    if (p1TryingThrow) {
      this.trySingleThrow(this.p1, this.p2, t1Boxes[0], this.p2Input);
    }
    if (p2TryingThrow) {
      this.trySingleThrow(this.p2, this.p1, t2Boxes[0], this.p1Input);
    }
  }

  private trySingleThrow(
    attacker: FighterRuntime,
    defender: FighterRuntime,
    throwBox: { x: number; y: number; w: number; h: number },
    defenderInputBuf: InputBuffer
  ): void {
    if (defender.y < 0 || defender.postBlockThrowImmunityFrames > 0) return;
    if (
      defender.stateId === 'hitstun' ||
      defender.stateId === 'hitstun_low' ||
      defender.stateId === 'block_high' ||
      defender.stateId === 'block_low' ||
      defender.stateId === 'knockdown' ||
      defender.stateId === 'wakeup' ||
      defender.stateId === 'ko'
    ) {
      return;
    }

    const hurtboxes = CollisionResolver.getHurtboxesWorld(defender);
    if (!hurtboxes.some((hb) => CollisionResolver.intersects(throwBox, hb))) {
      return;
    }

    // Check 7f Throw Tech window on defender
    const recentFrames = defenderInputBuf
      .getFrames()
      .slice(-COMBAT_CONFIG.throw.techWindowFrames);
    const defenderTeching = recentFrames.some(
      (f) => f.throwMacroPressed || (f.justPressed.L && f.justPressed.M)
    );
    if (defenderTeching) {
      this.triggerThrowTech();
      return;
    }

    // Land Throw (opens 7f post-grab tech window; damage & knockdown lock in on f8)
    attacker.stateId = 'throw_hit';
    attacker.stateFrame = 0;
    attacker.stateDuration = 20;
    attacker.vx = 0;

    defender.stateId = 'hitstun';
    defender.stateFrame = 0;
    defender.stateDuration = 20;
    defender.activeMove = null;
    defender.vx = 0;
    defender.pendingThrowDamage = 85;

    this.pendingAudioCues.push({
      sfxId: 'throw_grab',
      volume: 0.9,
      channel: 'COMBAT',
    });
  }

  private resolvePendingThrowWindow(
    attacker: FighterRuntime,
    defender: FighterRuntime,
    defenderInputBuf: InputBuffer
  ): void {
    if (defender.pendingThrowDamage <= 0) return;
    if (attacker.stateId !== 'throw_hit') {
      defender.pendingThrowDamage = 0;
      return;
    }

    if (attacker.stateFrame <= COMBAT_CONFIG.throw.techWindowFrames) {
      const latest = defenderInputBuf.getLatest();
      const pressedTech =
        Boolean(latest?.throwMacroPressed) ||
        Boolean(latest?.justPressed.L && latest?.justPressed.M);
      if (pressedTech) {
        defender.pendingThrowDamage = 0;
        this.triggerThrowTech();
      }
      return;
    }

    // Tech window expired (frame 8+): confirm throw damage & knockdown
    const throwDmg = defender.pendingThrowDamage;
    defender.pendingThrowDamage = 0;
    defender.comboStarterCategory = 'THROW';
    defender.comboHitsReceived = 1;
    defender.comboDamageReceived = throwDmg;
    defender.comboLastScalingPct = 100;
    defender.hp = Math.max(0, defender.hp - throwDmg);
    defender.delayedHpHoldTimer = COMBAT_CONFIG.match.delayedHpHoldFrames;
    defender.stateId = defender.hp <= 0 ? 'ko' : 'knockdown';
    defender.stateFrame = 0;
    defender.stateDuration = 34;
    defender.activeMove = null;
    defender.vx = attacker.facing * 4.2;
  }

  private triggerThrowTech(): void {
    this.p1.stateId = 'throw_tech';
    this.p1.stateFrame = 1;
    this.p1.stateDuration = 16;
    this.p1.vx = -this.p1.facing * COMBAT_CONFIG.throw.techPushbackVx;
    this.p1.activePopup = {
      type: 'THROW_TECH',
      ttlFrames: COMBAT_CONFIG.match.popupTtlFrames,
    };

    this.p2.stateId = 'throw_tech';
    this.p2.stateFrame = 1;
    this.p2.stateDuration = 16;
    this.p2.vx = -this.p2.facing * COMBAT_CONFIG.throw.techPushbackVx;
    this.p2.activePopup = {
      type: 'THROW_TECH',
      ttlFrames: COMBAT_CONFIG.match.popupTtlFrames,
    };

    this.pendingAudioCues.push({
      sfxId: 'throw_tech',
      volume: 0.85,
      channel: 'COMBAT',
    });
  }

  private resolveStrikes(
    attacker: FighterRuntime,
    defender: FighterRuntime,
    defenderInput: ReturnType<InputBuffer['getLatest']>,
    forceBlockMode: 'NONE' | 'ALL' | 'CROUCH'
  ): void {
    const move = attacker.activeMove;
    if (!move || attacker.moveConnected) return;

    const hitboxes = CollisionResolver.getHitboxesWorld(attacker);
    if (hitboxes.length === 0) return;

    const hurtboxes = CollisionResolver.getHurtboxesWorld(defender);
    if (hurtboxes.length === 0) return;

    const hasOverlap = hitboxes.some((hb) =>
      hurtboxes.some((hurt) => CollisionResolver.intersects(hb.box, hurt))
    );
    if (!hasOverlap) return;

    const outcome = DamageCalculator.resolveStrike(
      attacker,
      defender,
      move,
      defenderInput,
      forceBlockMode,
      !this.firstAttackAwarded
    );

    if (outcome.type === 'NONE') return;

    if (outcome.type === 'HIT' && !this.firstAttackAwarded) {
      this.firstAttackAwarded = true;
    }

    // Update signed Frame Advantage for Training HUD
    const remainingActive = Math.max(
      0,
      move.startup + move.active - 1 - attacker.stateFrame
    );
    const attackerRemain = remainingActive + move.recovery;
    const defenderStun =
      outcome.type === 'BLOCK' ? move.blockstun : defender.stateDuration;
    const adv = defenderStun - attackerRemain;

    if (attacker.playerIndex === 1) this.lastAdvantageP1 = adv;
    else this.lastAdvantageP2 = adv;

    if (outcome.type === 'HIT' || outcome.type === 'STAND_CRASH') {
      this.screenShakeFrames =
        move.strength === 'HEAVY' || move.strength === 'SUPER' ? 8 : 4;
      this.screenShakeMagnitude = move.strength === 'SUPER' ? 5 : 2.5;

      const hitSparkId = outcome.isCounterHit
        ? 'hit_counter'
        : move.strength === 'LIGHT'
          ? 'hit_light'
          : move.strength === 'MEDIUM'
            ? 'hit_medium'
            : 'hit_heavy';

      this.spawnVfx(
        hitSparkId,
        (attacker.x + defender.x) / 2,
        defender.y - 68,
        attacker.facing,
        'FRONT',
        'CENTER',
        true,
        false
      );

      if (outcome.type === 'STAND_CRASH') {
        this.spawnVfx(
          'stand_crash_shatter',
          defender.x,
          defender.y - 68,
          defender.facing,
          'FRONT',
          'CENTER',
          true,
          false
        );
      }

      this.pendingAudioCues.push({
        sfxId: outcome.type === 'STAND_CRASH' ? 'stand_crash' : hitSparkId,
        volume: 0.9,
        channel: 'COMBAT',
        cooldownMs: 55,
        pitchVariance: 0.05,
      });

      // Choke defender's active voice on hitstun / knockdown; play hurt_light / hurt_heavy if available
      const isHeavyHurt =
        move.strength === 'HEAVY' ||
        move.strength === 'SPECIAL' ||
        move.strength === 'SUPER';
      const defCharId = defender.blueprint.id;
      const hurtCandidates = isHeavyHurt
        ? [`${defCharId}/hurt_heavy`, 'hurt_heavy', `${defCharId}/grunt_heavy`]
        : [`${defCharId}/hurt_light`, 'hurt_light'];
      const hurtCueId = hurtCandidates.find((key) =>
        this.availableSfxSet.has(key)
      );

      if (defender.hp > 0 && hurtCueId) {
        this.pendingAudioCues.push({
          sfxId: hurtCueId,
          volume: 0.85,
          channel: 'VOICE',
          playerIndex: defender.playerIndex,
          priority: 'NORMAL',
          interruptVoice: true,
          cooldownMs: 70,
          pitchVariance: 0.05,
        });
      } else {
        this.pendingAudioCues.push({
          sfxId: '',
          volume: 0,
          channel: 'VOICE',
          playerIndex: defender.playerIndex,
          interruptVoice: true,
        });
      }
    } else if (outcome.type === 'BLOCK' || outcome.type === 'GUARD_CRUSH') {
      const isCrush = outcome.type === 'GUARD_CRUSH';
      this.spawnVfx(
        isCrush ? 'guard_crush_shatter' : 'block_guard',
        isCrush ? defender.x : (attacker.x + defender.x) / 2,
        defender.y - 68,
        attacker.facing,
        'FRONT',
        'CENTER',
        true,
        false
      );
      this.pendingAudioCues.push({
        sfxId: isCrush ? 'guard_crush' : 'block_guard',
        volume: 0.85,
        channel: 'COMBAT',
        cooldownMs: 55,
        pitchVariance: 0.04,
      });
      if (isCrush) {
        this.pendingAudioCues.push({
          sfxId: '',
          volume: 0,
          channel: 'VOICE',
          playerIndex: defender.playerIndex,
          interruptVoice: true,
        });
      }
    } else if (outcome.type === 'PARRY') {
      this.spawnVfx(
        'freeze_parry_burst',
        defender.x + 18 * defender.facing,
        defender.y - 72,
        defender.facing,
        'FRONT',
        'CENTER',
        true,
        false
      );
      this.spawnVfx(
        'ice_prison',
        attacker.x,
        attacker.y - 68,
        attacker.facing,
        'FRONT',
        'CENTER',
        true,
        false,
        1,
        COMBAT_CONFIG.era.freezeParryFrames
      );
      this.pendingAudioCues.push(
        {
          sfxId: 'freeze_snap',
          volume: 0.95,
          channel: 'COMBAT',
        },
        {
          sfxId: '',
          volume: 0,
          channel: 'VOICE',
          playerIndex: attacker.playerIndex,
          interruptVoice: true,
        }
      );
    }
  }

  private emitFrameTriggers(fighter: FighterRuntime): void {
    const seg = CollisionResolver.getActiveFrameBox(fighter);
    if (!seg) return;
    const offsetInSeg = fighter.stateFrame - seg.startFrame;

    for (const vfx of seg.vfxTriggers ?? []) {
      if (vfx.frameOffset === offsetInSeg) {
        this.spawnVfx(
          vfx.vfxId,
          fighter.x + vfx.offsetX * fighter.facing,
          fighter.y + vfx.offsetY,
          fighter.facing,
          vfx.layer,
          vfx.pivot ?? 'CENTER',
          vfx.ignoreHitStop ?? false,
          vfx.ignoreSuperFreeze ?? false,
          vfx.scale ?? 1
        );
      }
    }

    for (const sfx of seg.sfxTriggers ?? []) {
      if (sfx.frameOffset === offsetInSeg) {
        if (sfx.channel === 'VOICE' && !this.availableSfxSet.has(sfx.sfxId)) {
          continue;
        }
        this.pendingAudioCues.push({
          sfxId: sfx.sfxId,
          volume: sfx.volume,
          channel: sfx.channel,
          playerIndex: fighter.playerIndex,
          priority: sfx.channel === 'VOICE' ? 'HIGH' : 'NORMAL',
          bgmDuckingDb: sfx.bgmDuckingDb,
          bgmDuckingFrames: sfx.bgmDuckingFrames,
        });
      }
    }
  }

  private spawnVfx(
    vfxId: string,
    x: number,
    y: number,
    facing: 1 | -1,
    layer: 'BEHIND' | 'FRONT',
    pivot: 'CENTER' | 'LEFT_CENTER',
    ignoreHitStop: boolean,
    ignoreSuperFreeze: boolean,
    scale = 1,
    durationOverride?: number
  ): void {
    this.activeVfx.push({
      instanceId: this.nextVfxId++,
      vfxId,
      x,
      y,
      facing,
      frameIndex: 1,
      totalFrames: durationOverride ?? VFX_DEFAULT_DURATIONS[vfxId] ?? 10,
      pivot,
      ignoreHitStop,
      ignoreSuperFreeze,
      layer,
      scale,
    });
  }

  private tickVfx(inHitstop: boolean, inSuperFreeze: boolean): void {
    this.activeVfx = this.activeVfx.filter((v) => {
      if (inSuperFreeze && !v.ignoreSuperFreeze) return true;
      if (inHitstop && !v.ignoreHitStop) return true;
      v.frameIndex += 1;
      return v.frameIndex <= v.totalFrames;
    });
  }

  private tickPerFrameGauges(fighter: FighterRuntime): void {
    DualEraController.tickPerFrame(fighter);

    if (
      fighter.postBlockThrowImmunityFrames > 0 &&
      fighter.hitstopRemaining === 0 &&
      fighter.stateId !== 'block_high' &&
      fighter.stateId !== 'block_low'
    ) {
      fighter.postBlockThrowImmunityFrames -= 1;
    }

    // Guard Gauge regen after 1.5s
    if (fighter.guardRegenDelayFrames > 0) {
      fighter.guardRegenDelayFrames -= 1;
    } else if (
      fighter.guardGauge < COMBAT_CONFIG.guard.maxGauge &&
      fighter.stateId !== 'guard_crush'
    ) {
      const regen = COMBAT_CONFIG.guard.regenPerSecond / COMBAT_CONFIG.fps;
      fighter.guardGauge = Math.min(
        COMBAT_CONFIG.guard.maxGauge,
        fighter.guardGauge + regen
      );
    }

    // Delayed HP trailing bar
    if (fighter.delayedHp > fighter.hp) {
      if (fighter.delayedHpHoldTimer > 0) {
        fighter.delayedHpHoldTimer -= 1;
      } else {
        fighter.delayedHp = Math.max(
          fighter.hp,
          fighter.delayedHp - COMBAT_CONFIG.match.delayedHpDrainPerFrame
        );
      }
    } else {
      fighter.delayedHp = fighter.hp;
    }
  }

  private tickVisualCounters(): void {
    if (this.screenShakeFrames > 0) this.screenShakeFrames -= 1;
    for (const f of [this.p1, this.p2]) {
      if (f.flashFrames > 0) {
        f.flashFrames -= 1;
        if (f.flashFrames === 0) f.flashColor = null;
      }
      if (f.activePopup) {
        f.activePopup.ttlFrames -= 1;
        if (f.activePopup.ttlFrames <= 0) f.activePopup = null;
      }
    }
  }

  private stepMatchEndPhase(): void {
    for (const f of [this.p1, this.p2]) {
      if (f.stateId === 'victory' || f.stateId === 'ko') {
        f.stateFrame += 1;
      }
    }

    if (this.phaseFramesRemaining > 0) {
      this.phaseFramesRemaining -= 1;
      return;
    }

    if (this.matchPhase === 'KO_FREEZE') {
      let roundWinner: FighterRuntime | null = null;
      if (this.p1.hp > this.p2.hp) {
        this.p1.roundsWon += 1;
        roundWinner = this.p1;
      } else if (this.p2.hp > this.p1.hp) {
        this.p2.roundsWon += 1;
        roundWinner = this.p2;
      }

      if (roundWinner) {
        roundWinner.stateId = 'victory';
        roundWinner.stateFrame = 1;
        roundWinner.stateDuration = COMBAT_CONFIG.match.roundOverFrames;
        roundWinner.activeMove = null;
        roundWinner.vx = 0;
        roundWinner.vy = 0;

        const prefix = `${roundWinner.blueprint.id}/win_quote`;
        const quotes = Array.from(this.availableSfxSet)
          .filter((key) => key.startsWith(prefix))
          .sort();
        if (quotes.length > 0) {
          const picked = quotes[this.rng.nextInt(0, quotes.length - 1)];
          this.pendingAudioCues.push({
            sfxId: picked,
            volume: 1.0,
            channel: 'VOICE',
            playerIndex: roundWinner.playerIndex,
            priority: 'HIGH',
          });
        }
      }

      if (
        this.p1.roundsWon >= COMBAT_CONFIG.match.roundsToWin ||
        this.p2.roundsWon >= COMBAT_CONFIG.match.roundsToWin
      ) {
        this.matchPhase = 'MATCH_OVER';
        this.winnerIndex =
          this.p1.roundsWon >= COMBAT_CONFIG.match.roundsToWin ? 1 : 2;
      } else {
        this.matchPhase = 'ROUND_OVER';
        this.phaseFramesRemaining = COMBAT_CONFIG.match.roundOverFrames;
      }
    } else if (this.matchPhase === 'ROUND_OVER') {
      this.roundNumber += 1;
      this.resetRoundState();
    }
  }

  private resolveTimeOver(): void {
    this.matchPhase = 'KO_FREEZE';
    this.phaseFramesRemaining = COMBAT_CONFIG.match.koFreezeFrames;
  }

  private classifyCell(fighter: FighterRuntime): FrameBarCellType {
    if (this.superFreezeRemaining > 0 || fighter.hitstopRemaining > 0) {
      return 'FREEZE';
    }
    const move = fighter.activeMove;
    if (move) {
      if (fighter.stateFrame < move.startup) return 'STARTUP';
      if (fighter.stateFrame < move.startup + move.active) return 'ACTIVE';
      return 'RECOVERY';
    }
    if (
      fighter.stateId === 'hitstun' ||
      fighter.stateId === 'hitstun_low' ||
      fighter.stateId === 'hitstun_air' ||
      fighter.stateId === 'block_high' ||
      fighter.stateId === 'block_low' ||
      fighter.stateId === 'guard_crush' ||
      fighter.stateId === 'stand_crash' ||
      fighter.stateId === 'freeze_stun' ||
      fighter.stateId === 'knockdown'
    ) {
      return 'STUN';
    }
    return 'IDLE';
  }

  private recordTimelineCells(): void {
    const maxCells = COMBAT_CONFIG.training.timelineMaxCells;
    this.timelineCellsP1.push(this.classifyCell(this.p1));
    if (this.timelineCellsP1.length > maxCells) this.timelineCellsP1.shift();

    this.timelineCellsP2.push(this.classifyCell(this.p2));
    if (this.timelineCellsP2.length > maxCells) this.timelineCellsP2.shift();
  }

  public getHudSnapshot(): MatchHudSnapshot {
    const toHud = (f: FighterRuntime) => ({
      playerIndex: f.playerIndex,
      characterId: f.blueprint.id,
      displayName: f.blueprint.name,
      standId: f.standBlueprint?.id ?? null,
      eraMode: f.blueprint.eraMode,
      hp: f.hp,
      maxHp: f.maxHp,
      delayedHp: Math.round(f.delayedHp),
      guardGauge: Math.round(f.guardGauge),
      isGuardCrushed: f.stateId === 'guard_crush',
      styleGauge: Math.round(f.styleGauge),
      styleGaugeMax: f.blueprint.eraConfig.maxValue,
      styleGaugeName: f.blueprint.eraConfig.resourceName,
      isStandOn: f.isStandOn,
      isStandLocked: f.isStandLocked,
      standLockTimerSec: Number(
        (f.standLockFramesRemaining / COMBAT_CONFIG.fps).toFixed(1)
      ),
      superGauge: f.superGauge,
      roundsWon: f.roundsWon,
      comboCount: f.playerIndex === 1 ? this.p2.comboHitsReceived : this.p1.comboHitsReceived,
      comboDamage:
        f.playerIndex === 1 ? this.p2.comboDamageReceived : this.p1.comboDamageReceived,
      comboScalingPct:
        f.playerIndex === 1 ? this.p2.comboLastScalingPct : this.p1.comboLastScalingPct,
      activePopup: f.activePopup ? { ...f.activePopup } : null,
    });

    return {
      frameCount: this.frameCount,
      roundNumber: this.roundNumber,
      matchPhase: this.matchPhase,
      winnerIndex: this.winnerIndex,
      timerSeconds: Math.ceil(this.roundTimerFrames / COMBAT_CONFIG.fps),
      isTimerFrozen:
        this.superFreezeRemaining > 0 ||
        this.p1.hitstopRemaining > 0 ||
        this.p2.hitstopRemaining > 0,
      cutInEvent: this.cutInEvent ? { ...this.cutInEvent } : null,
      p1: toHud(this.p1),
      p2: toHud(this.p2),
    };
  }

  public getTrainingSnapshot(): TrainingSnapshot {
    const toLiveFrame = (
      f: FighterRuntime,
      adv: number | null,
      cells: FrameBarCellType[]
    ): LiveFrameDataSnapshot => {
      const m = f.activeMove;
      return {
        stateId: f.stateId,
        moveDisplayName: m ? m.displayName : f.stateId,
        currentFrameInState: f.stateFrame,
        totalMoveFrames: m
          ? FighterStateMachine.getTotalMoveFrames(m)
          : f.stateDuration,
        startup: m?.startup ?? 0,
        active: m?.active ?? 0,
        recovery: m?.recovery ?? 0,
        advantageFrames: adv,
        timelineCells: [...cells],
      };
    };

    return {
      inputHistoryP1: this.p1Input.getHistory(),
      inputHistoryP2: this.p2Input.getHistory(),
      frameDataP1: toLiveFrame(this.p1, this.lastAdvantageP1, this.timelineCellsP1),
      frameDataP2: toLiveFrame(this.p2, this.lastAdvantageP2, this.timelineCellsP2),
      debugBoxes: this.buildDebugBoxes(),
    };
  }

  private buildDebugBoxes(): TrainingSnapshot['debugBoxes'] {
    const forFighter = (f: FighterRuntime) => {
      const seg = CollisionResolver.getActiveFrameBox(f);
      return {
        originX: f.x,
        originY: f.y,
        pushbox: CollisionResolver.getPushboxWorld(f),
        hurtboxes: CollisionResolver.getHurtboxesWorld(f),
        hitboxes: CollisionResolver.getHitboxesWorld(f).map((h) => h.box),
        throwboxes: CollisionResolver.getThrowboxWorld(f),
        isInvuln: (seg?.invulnerability?.length ?? 0) > 0,
        isParryActive: Boolean(seg?.parryWindow),
      };
    };

    return {
      p1: forFighter(this.p1),
      p2: forFighter(this.p2),
      projectiles: [],
    };
  }

  public getRenderSceneState(): RenderSceneState {
    const midX = (this.p1.x + this.p2.x) / 2;
    const maxCamX =
      COMBAT_CONFIG.stage.worldHalfWidth - COMBAT_CONFIG.stage.viewportWidth / 2;
    const cameraX = Math.max(-maxCamX, Math.min(maxCamX, midX));

    const toRender = (f: FighterRuntime) => {
      const seg = CollisionResolver.getActiveFrameBox(f);
      const cell = this.classifyCell(f);
      const phaseLabel: RenderSceneState['p1']['phaseLabel'] =
        cell === 'STARTUP'
          ? 'STARTUP'
          : cell === 'ACTIVE'
            ? 'ACTIVE'
            : cell === 'RECOVERY'
              ? 'RECOVERY'
              : f.stateId === 'block_high' || f.stateId === 'block_low'
                ? 'BLOCK'
                : cell === 'STUN'
                  ? 'STUN'
                  : 'IDLE';

      return {
        playerIndex: f.playerIndex,
        characterId: f.blueprint.id,
        palette: f.palette,
        displayName: f.blueprint.name,
        themeColor: f.blueprint.themeColor,
        x: f.x,
        y: f.y,
        facing: f.facing,
        stateId: f.stateId,
        stateFrame: f.stateFrame,
        totalStateFrames: f.stateDuration,
        phaseLabel,
        spriteId: seg?.spriteId ?? f.stateId,
        spriteFrame: seg?.spriteFrame ?? 1,
        isStandOn: f.isStandOn,
        standId: f.standBlueprint?.id ?? null,
        isGuardCrushed: f.stateId === 'guard_crush',
        isFrozen: f.stateId === 'freeze_stun',
        isInHitstop: f.hitstopRemaining > 0,
        flashColor: f.flashColor,
      };
    };

    return {
      frameCount: this.frameCount,
      cameraX,
      stageId: this.stageId,
      screenShakeFrames: this.screenShakeFrames,
      screenShakeMagnitude: this.screenShakeMagnitude,
      superFreezeActive: this.superFreezeRemaining > 0,
      superFreezeTotalFrames:
        this.superFreezeRemaining > 0 ? this.superFreezeTotalFrames : 0,
      bgmDuckingDb: this.bgmDuckingDb,
      p1: toRender(this.p1),
      p2: toRender(this.p2),
      vfx: this.activeVfx.map((v) => ({ ...v })),
      audioCues: [...this.pendingAudioCues],
      debugBoxes: this.buildDebugBoxes(),
    };
  }
}

/**
 * SSOT Combat Configuration — Combat Bible V1.0 & Contract V1.1
 * Zero DOM dependencies. Every combat constant lives here.
 */
export const COMBAT_CONFIG = {
  fps: 60,
  frameMs: 1000 / 60,

  stage: {
    viewportWidth: 640,
    viewportHeight: 360,
    worldHalfWidth: 640, // Total 1280px (-640 .. +640)
    floorScreenY: 324,   // Aligned to 03_floor.png ground plane inside 640x360
    maxFighterDistance: 540,
    wallPushMargin: 24,
  },

  input: {
    bufferSizeFrames: 45,
    motionWindowFrames: 16,
    dpMotionWindowFrames: 10,
    dashDoubleTapWindowFrames: 12,
    throwChordWindowFrames: 2,
    inputHistoryMaxEntries: 20,
  },

  throw: {
    startupFrames: 5,
    techWindowFrames: 7,
    postBlockThrowImmunityFrames: 5,
    whiffRecoveryFrames: 22,
    techPushbackVx: 4.5,
  },

  hitstop: {
    LIGHT: { onHit: 4, onBlock: 3 },
    MEDIUM: { onHit: 6, onBlock: 5 },
    HEAVY: { onHit: 9, onBlock: 7 },
    SPECIAL: { onHit: 10, onBlock: 8 },
    SUPER_LV1: { onHit: 14, onBlock: 10 },
    SUPER_LV3: { onHit: 14, onBlock: 10 },
    counterHitBonusFrames: 3,
    cancelWindowAfterHitstopFrames: 2,
  },

  cancel: {
    lightSelfChainMax: 2,
    allowWhiffCancel: false as const,
  },

  guard: {
    maxGauge: 100,
    regenPerSecond: 10,
    regenDelayFrames: 90, // 1.5s
    crushDurationFrames: 35,
    drainByStrength: {
      LIGHT: 4,
      MEDIUM: 8,
      HEAVY: 15,
      SPECIAL: 18,
      SUPER: 25,
    },
  },

  scaling: {
    comboMultipliers: [1.0, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2] as const,
    minFloorNormal: 0.2,
    minFloorSuperLv1: 0.35,
    minFloorSuperLv3: 0.45,
    lightOrThrowStarterExtraPenalty: 0.1,
    hitstunDecayStartHit: 8,
    hitstunDecayEveryNHits: 2,
    hitstunDecayFrames: 2,
    minHitstunFrames: 6,
    juggleLimit: 12,
    gravityBoostStartHit: 6,
    gravityBoostMultiplier: 1.15,
    airTechDurationFrames: 18,
    airTechVy: -4.8,
    airTechVx: -2.6,
  },

  super: {
    maxGauge: 3000,
    barSize: 1000,
    lv1Cost: 1000,
    lv3Cost: 3000,
    lv1FreezeFrames: 36,
    lv3FreezeFrames: 60,
    bgmDucking: {
      lv1Db: -2,
      lv1DurationFrames: 80,
      lv3Db: -4,
      lv3DurationFrames: 138,
    },
  },

  era: {
    hamonMax: 100,
    hamonChargePerUse: 35,
    hamonSpecialDamageBoost: 0.22,
    hamonHeavyBoostMinGauge: 35,
    hamonMediumDamageBoost: 0.1,
    hamonHeavyDamageBoost: 0.1,
    hamonChipBoost: 0.05,
    bloodMax: 100,
    freezeParryFrames: 42,
    standMax: 100,
    standRegenPerSecondOff: 12,
    standCrashDurationFrames: 48,
    standLockoutFrames: 240, // 4s
    standUnlockThreshold: 50,
  },

  match: {
    roundTimeSeconds: 99,
    roundsToWin: 2,
    introFrames: 30,
    koFreezeFrames: 45,
    roundOverFrames: 60,
    delayedHpHoldFrames: 18,
    delayedHpDrainPerFrame: 4.5,
    popupTtlFrames: 50,
  },

  training: {
    timelineMinCells: 60,
    timelineMaxCells: 96,
  },
} as const;

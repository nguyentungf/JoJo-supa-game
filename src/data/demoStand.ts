import type { CharacterBlueprint, StandBlueprint } from '../core/types/BlueprintTypes';
import { buildMove } from './moveFactory';
import { JONATHAN_BLUEPRINT } from './characters/jonathan';

/**
 * Stand Blueprint mẫu dùng cho kiểm thử cơ chế STAND_TOGGLE / Stand Crash / Lockout
 * (và làm nền cho Phase 2 Customize / Part 3).
 */
export const DEMO_STAND_BLUEPRINT: StandBlueprint = {
  id: 'star_platinum',
  name: 'Star Platinum (Prototype)',
  spriteFolderId: 'stand_star_platinum',
  maxGauge: 100,
  regenPerSecondWhenOff: 12,
  crashDurationFrames: 48,
  lockoutSeconds: 4,
  unlockGaugeThreshold: 50,
  standMoves: {
    '5H': buildMove({
      id: '5H',
      displayName: 'Stand Heavy Ora',
      category: 'NORMAL',
      strength: 'HEAVY',
      button: 'H',
      startup: 10,
      active: 5,
      recovery: 16,
      damage: 125,
      hitstun: 24,
      blockstun: 18,
      hitHeight: 'MID',
      hurtbox: JONATHAN_BLUEPRINT.hurtboxStanding,
      hitbox: { id: 'stand_5H', x: 24, y: -102, w: 86, h: 42 },
      eraModifier: { standGaugeCost: 15 },
      cancelRules: {
        chainTargets: [],
        specialCancelable: true,
        superCancelable: true,
        jumpCancelOnHit: false,
        standRushCancelable: false,
        allowWhiffCancel: false,
      },
    }),
  },
};

export const DEMO_STAND_USER_BLUEPRINT: CharacterBlueprint = {
  ...JONATHAN_BLUEPRINT,
  id: 'stand_prototype',
  name: 'Stand Prototype',
  title: 'Dual-Era Stand Tester',
  themeColor: '#a855f7',
  eraMode: 'STAND_TOGGLE',
  eraConfig: {
    resourceName: 'STAND',
    maxValue: 100,
    defaultStandId: 'star_platinum',
  },
  moves: {
    ...JONATHAN_BLUEPRINT.moves,
    '5L': buildMove({
      id: '5L',
      displayName: 'Prototype Jab',
      category: 'NORMAL',
      strength: 'LIGHT',
      button: 'L',
      startup: 5,
      active: 3,
      recovery: 8,
      damage: 40,
      hitstun: 14,
      blockstun: 10,
      hitHeight: 'MID',
      hurtbox: JONATHAN_BLUEPRINT.hurtboxStanding,
      hitbox: { id: 'p5L', x: 18, y: -96, w: 48, h: 24 },
      cancelRules: {
        chainTargets: ['5L', '5M', '5H'],
        selfChainMax: 2,
        specialCancelable: true,
        superCancelable: true,
        jumpCancelOnHit: false,
        standRushCancelable: true,
        allowWhiffCancel: false,
      },
    }),
    S_action: buildMove({
      id: 'S_action',
      displayName: 'Stand Summon / Dismiss',
      category: 'ERA_ACTION',
      strength: 'LIGHT',
      button: 'S',
      startup: 4,
      active: 2,
      recovery: 6,
      damage: 0,
      hitstun: 0,
      blockstun: 0,
      hitHeight: 'MID',
      hurtbox: JONATHAN_BLUEPRINT.hurtboxStanding,
      hitbox: { id: 'none', x: 0, y: 0, w: 0, h: 0 },
      eraModifier: { isStandToggleAction: true },
      cancelRules: {
        chainTargets: [],
        specialCancelable: false,
        superCancelable: false,
        jumpCancelOnHit: false,
        standRushCancelable: false,
        allowWhiffCancel: false,
      },
    }),
  },
};

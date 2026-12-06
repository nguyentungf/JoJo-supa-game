export type EraMode = 'PRE_STAND' | 'STAND_TOGGLE';

export type LocomotionStateId =
  | 'idle'
  | 'walk_f'
  | 'walk_b'
  | 'crouch'
  | 'pre_jump'
  | 'jump_n'
  | 'jump_f'
  | 'jump_b'
  | 'dash_f'
  | 'dash_b';

export type DefenseAndReactionStateId =
  | 'block_high'
  | 'block_low'
  | 'hitstun'
  | 'hitstun_low'
  | 'hitstun_air'
  | 'knockdown'
  | 'wakeup'
  | 'guard_crush'
  | 'stand_crash'
  | 'freeze_stun'
  | 'air_tech'
  | 'ko';

export type ThrowAndSystemStateId =
  | 'throw_start'
  | 'throw_whiff'
  | 'throw_hit'
  | 'throw_tech'
  | 'intro'
  | 'victory';

export type AttackStateId =
  | '5L'
  | '5M'
  | '5H'
  | '2L'
  | '2M'
  | '2H'
  | '6M'
  | '6H'
  | 'jL'
  | 'jM'
  | 'jH'
  | 'S_action'
  | '2S_action'
  | 'special_1'
  | 'special_2'
  | 'special_3'
  | 'super_1'
  | 'super_3';

export type StateId =
  | LocomotionStateId
  | DefenseAndReactionStateId
  | ThrowAndSystemStateId
  | AttackStateId;

/** Required moves every CharacterBlueprint must implement; 6M, 6H, 2S_action are optional per Contract V1.1 */
export const REQUIRED_CORE_MOVE_IDS: readonly AttackStateId[] = [
  '5L',
  '5M',
  '5H',
  '2L',
  '2M',
  '2H',
  'jL',
  'jM',
  'jH',
  'S_action',
  'special_1',
  'special_2',
  'special_3',
  'super_1',
  'super_3',
] as const;

export const OPTIONAL_MOVE_IDS: readonly AttackStateId[] = ['6M', '6H', '2S_action'] as const;

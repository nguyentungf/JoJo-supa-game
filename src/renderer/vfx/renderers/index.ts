import type { ProceduralVfxRenderer, VfxSpecId } from '../VfxTypes';
import {
  renderBlockGuard,
  renderDustDash,
  renderDustKnockdown,
  renderDustLand,
  renderGuardCrushShatter,
  renderHitCounter,
  renderHitHeavy,
  renderHitLight,
  renderHitMedium,
  renderKoImpactFlash,
  renderStandCrashShatter,
  renderSuperFreezeLines,
} from './SystemImpactRenderers';
import {
  renderHamonChargeAura,
  renderHamonSlashArc,
  renderScarletOverdriveFlame,
  renderSendoWaveRing,
  renderSunlightOverdriveBarrage,
  renderZoomPunchSteam,
} from './JonathanVfxRenderers';
import {
  renderBloodDrainStream,
  renderClawSlashPurple,
  renderFreezeParryBurst,
  renderIcePrison,
  renderKnifeGlint,
  renderKnifeProjectile,
  renderShadowAfterimage,
  renderSpaceRipperBeam,
} from './DioVfxRenderers';

export const VFX_RENDERERS: Record<VfxSpecId, ProceduralVfxRenderer> = {
  // System & Impact (10)
  hit_light: renderHitLight,
  hit_medium: renderHitMedium,
  hit_heavy: renderHitHeavy,
  hit_counter: renderHitCounter,
  block_guard: renderBlockGuard,
  guard_crush_shatter: renderGuardCrushShatter,
  stand_crash_shatter: renderStandCrashShatter,
  dust_dash: renderDustDash,
  dust_land: renderDustLand,
  dust_knockdown: renderDustKnockdown,
  // Jonathan Hamon (6)
  hamon_charge_aura: renderHamonChargeAura,
  hamon_slash_arc: renderHamonSlashArc,
  zoom_punch_steam: renderZoomPunchSteam,
  scarlet_overdrive_flame: renderScarletOverdriveFlame,
  sendo_wave_ring: renderSendoWaveRing,
  sunlight_overdrive_barrage: renderSunlightOverdriveBarrage,
  // Dio Vampire (8)
  claw_slash_purple: renderClawSlashPurple,
  shadow_afterimage: renderShadowAfterimage,
  freeze_parry_burst: renderFreezeParryBurst,
  ice_prison: renderIcePrison,
  space_ripper_beam: renderSpaceRipperBeam,
  blood_drain_stream: renderBloodDrainStream,
  knife_projectile: renderKnifeProjectile,
  knife_glint: renderKnifeGlint,
  // Super & K.O. (2)
  super_freeze_lines: renderSuperFreezeLines,
  ko_impact_flash: renderKoImpactFlash,
};

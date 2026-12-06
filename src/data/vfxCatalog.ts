import type { VfxCatalogEntry } from '../core/types/BlueprintTypes';
import { VFX_SPEC_CATALOG } from '../renderer/vfx/VfxCatalog';

export const VFX_CATALOG: Record<string, VfxCatalogEntry> = {
  ...VFX_SPEC_CATALOG,
  // Legacy Sprint 1 aliases kept for backwards-compatible blueprints
  hamon_aura: VFX_SPEC_CATALOG.hamon_charge_aura,
  sunlight_yellow: VFX_SPEC_CATALOG.sunlight_overdrive_barrage,
  freeze_shatter: VFX_SPEC_CATALOG.freeze_parry_burst,
};

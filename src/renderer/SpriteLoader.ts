import assetManifest from '../data/generated/asset-manifest.json';

type CacheEntry = HTMLImageElement | 'LOADING' | 'ERROR';

const LOOPING_STATES = new Set([
  'idle',
  'walk_f',
  'walk_b',
  'crouch',
  'block_high',
  'block_low',
]);

export class SpriteLoader {
  private readonly cache = new Map<string, CacheEntry>();
  private preloaded = false;

  public preloadAll(): void {
    if (this.preloaded || typeof Image === 'undefined') return;
    this.preloaded = true;

    const chars = assetManifest.characters as Record<
      string,
      Record<string, string[]>
    >;
    for (const states of Object.values(chars)) {
      for (const urls of Object.values(states)) {
        for (const url of urls) {
          this.requestImage(url);
        }
      }
    }

    const stages = assetManifest.stages as Record<
      string,
      { layers: string[]; thumbPath: string | null }
    >;
    for (const stage of Object.values(stages)) {
      for (const url of stage.layers) {
        this.requestImage(url);
      }
    }

    const portraits = assetManifest.ui.portraits as Record<string, string>;
    for (const url of Object.values(portraits)) {
      this.requestImage(url);
    }
  }

  private requestImage(url: string): HTMLImageElement | null {
    if (typeof Image === 'undefined' || typeof HTMLImageElement === 'undefined') {
      return null;
    }
    const existing = this.cache.get(url);
    if (existing && existing !== 'LOADING' && existing !== 'ERROR') {
      return existing.complete && existing.naturalWidth > 0 ? existing : null;
    }
    if (existing === 'LOADING' || existing === 'ERROR') {
      return null;
    }

    this.cache.set(url, 'LOADING');
    const img = new Image();
    img.onload = () => {
      this.cache.set(url, img);
    };
    img.onerror = () => {
      this.cache.set(url, 'ERROR');
    };
    img.src = url;
    return null;
  }

  public getCharacterFrame(
    characterId: string,
    stateId: string,
    stateFrame: number,
    totalStateFrames: number
  ): HTMLImageElement | null {
    const chars = assetManifest.characters as Record<
      string,
      Record<string, string[]>
    >;
    const frames = chars[characterId]?.[stateId];
    if (!frames || frames.length === 0) {
      return null;
    }

    let index = 0;
    const f1 = Math.max(1, stateFrame);
    if (LOOPING_STATES.has(stateId)) {
      index = Math.floor((f1 - 1) / 6) % frames.length;
    } else if (totalStateFrames > 1) {
      const progress = (f1 - 1) / (totalStateFrames - 1);
      index = Math.min(
        frames.length - 1,
        Math.max(0, Math.floor(progress * frames.length))
      );
    } else {
      index = Math.min(frames.length - 1, f1 - 1);
    }

    return this.requestImage(frames[index]);
  }

  public getStageLayers(stageId: string): (HTMLImageElement | null)[] {
    const stages = assetManifest.stages as Record<
      string,
      { layers: string[]; thumbPath: string | null }
    >;
    const stage = stages[stageId];
    if (!stage || stage.layers.length === 0) {
      return [];
    }
    return stage.layers.map((url) => this.requestImage(url));
  }

  public hasRealStage(stageId: string): boolean {
    const layers = this.getStageLayers(stageId);
    return layers.length > 0 && layers.some((img) => img !== null);
  }
}

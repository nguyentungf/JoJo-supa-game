import { COMBAT_CONFIG } from '../core/config/CombatConfig';
import type { FighterRenderState, RenderSceneState } from '../core/types/SnapshotTypes';
import { PlaceholderRenderer } from './PlaceholderRenderer';
import { DebugBoxOverlay, type DebugBoxVisibility } from './DebugBoxOverlay';
import { SpriteLoader } from './SpriteLoader';
import { CameraJuiceController, VfxManager, type ScreenShakePresetId } from './vfx';

const STAGE_PARALLAX_FACTORS = [0.0, 0.25, 0.6, 1.0] as const;

const PALETTE_FILTERS: Record<1 | 2 | 3, string> = {
  1: 'none',
  2: 'hue-rotate(75deg) saturate(1.4)',
  3: 'hue-rotate(215deg) saturate(1.35)',
};

export class CanvasRenderer {
  private readonly vw = COMBAT_CONFIG.stage.viewportWidth;
  private readonly vh = COMBAT_CONFIG.stage.viewportHeight;
  private readonly floorY = COMBAT_CONFIG.stage.floorScreenY;

  private readonly spriteLoader = new SpriteLoader();
  private readonly paletteSpriteCache = new Map<string, HTMLCanvasElement>();
  private readonly vfxManager = new VfxManager();
  private readonly cameraJuice = new CameraJuiceController();
  private prevSuperFreezeActive = false;
  private prevScreenShakeFrames = 0;
  private lastFrameCount = -1;

  public preloadAssets(): void {
    this.spriteLoader.preloadAll();
  }

  private resolveShakePreset(scene: RenderSceneState): ScreenShakePresetId {
    if (scene.p1.stateId === 'ko' || scene.p2.stateId === 'ko') return 'KO';
    if (scene.p1.isGuardCrushed || scene.p2.isGuardCrushed) return 'GUARD_CRUSH';
    if (
      scene.p1.stateId === 'super_1' ||
      scene.p1.stateId === 'super_3' ||
      scene.p2.stateId === 'super_1' ||
      scene.p2.stateId === 'super_3'
    ) {
      return 'SUPER';
    }
    if (scene.p1.stateId === '2H' || scene.p2.stateId === '2H') return '2H';
    if (scene.screenShakeMagnitude >= 4) return 'SPECIAL';
    return '5H';
  }

  public render(
    ctx: CanvasRenderingContext2D,
    scene: RenderSceneState,
    showDebugBoxes: boolean,
    boxVisibility: DebugBoxVisibility
  ): void {
    ctx.imageSmoothingEnabled = false;
    ctx.save();

    if (scene.frameCount === 0) {
      this.cameraJuice.clear();
      this.prevSuperFreezeActive = false;
      this.prevScreenShakeFrames = 0;
    }

    const isNewFrame = scene.frameCount !== this.lastFrameCount;
    this.lastFrameCount = scene.frameCount;

    // Sync Super Freeze Juice transitions without mutating src/core/
    let justTriggeredJuice = false;
    if (scene.superFreezeActive && !this.prevSuperFreezeActive) {
      const caster =
        scene.p1.stateId.includes('super') && scene.p1.characterId === 'dio'
          ? 'dio'
          : scene.p2.stateId.includes('super') && scene.p2.characterId === 'dio'
            ? 'dio'
            : 'jonathan';
      const tier =
        scene.p1.stateId === 'super_3' || scene.p2.stateId === 'super_3'
          ? 'LV3'
          : 'LV1';
      const totalFrames =
        scene.superFreezeTotalFrames > 0
          ? scene.superFreezeTotalFrames
          : tier === 'LV3'
            ? COMBAT_CONFIG.super.lv3FreezeFrames
            : COMBAT_CONFIG.super.lv1FreezeFrames;
      this.cameraJuice.triggerSuperFreeze(tier, caster, totalFrames);
      justTriggeredJuice = true;
    } else if (!scene.superFreezeActive && this.prevSuperFreezeActive) {
      this.cameraJuice.clear();
    }
    this.prevSuperFreezeActive = scene.superFreezeActive;

    // Sync Screen Shake preset transitions
    if (scene.screenShakeFrames > 0 && this.prevScreenShakeFrames === 0) {
      this.cameraJuice.triggerShake(this.resolveShakePreset(scene));
      justTriggeredJuice = true;
    }
    this.prevScreenShakeFrames = scene.screenShakeFrames;

    if (isNewFrame && !justTriggeredJuice) {
      this.cameraJuice.step();
    }

    // Screen Shake (integer-snapped from CameraJuice)
    const shake = this.cameraJuice.getShakeOffset();
    if (shake.x !== 0 || shake.y !== 0) {
      ctx.translate(shake.x, shake.y);
    }

    const camLeftWorld = scene.cameraX - this.vw / 2;

    // 1. Background (Real 4-Layer Parallax or Placeholder fallback)
    this.drawStage(ctx, scene.stageId, scene.cameraX, scene.superFreezeActive);

    // 1b. Super Freeze Dimming & JoJo Palette Flash BEHIND fighters
    this.cameraJuice.renderBehindFighters(ctx, this.vw, this.vh);

    // Sync engine ActiveVfxInstance[] to procedural pixel VFX renderers
    this.vfxManager.syncEngineInstances(
      scene.vfx,
      {
        p1: scene.p1,
        p2: scene.p2,
      },
      (fighter) =>
        this.spriteLoader.getCharacterFrame(
          fighter.characterId,
          fighter.stateId,
          fighter.stateFrame,
          fighter.totalStateFrames
        )
    );

    const cameraTransform = {
      cameraX: scene.cameraX,
      viewportWidth: this.vw,
      viewportHeight: this.vh,
      floorScreenY: this.floorY,
    };

    // 2. Behind VFX
    this.vfxManager.renderVfxLayer('BEHIND', ctx, cameraTransform);

    // 3. Fighters (Real PNG sprite at bottom-center pivot, or Placeholder fallback)
    for (const fighter of [scene.p1, scene.p2]) {
      const screenX = fighter.x - camLeftWorld;
      const screenY = this.floorY + fighter.y;
      const realImg = this.spriteLoader.getCharacterFrame(
        fighter.characterId,
        fighter.stateId,
        fighter.stateFrame,
        fighter.totalStateFrames
      );
      if (realImg) {
        this.drawRealFighterSprite(ctx, fighter, realImg, screenX, screenY);
      } else {
        PlaceholderRenderer.drawFighter(ctx, fighter, screenX, screenY);
      }
    }

    // 4. Front VFX
    this.vfxManager.renderVfxLayer('FRONT', ctx, cameraTransform);

    // 5. Training Hitbox / Hurtbox / Pushbox Overlay
    if (showDebugBoxes) {
      DebugBoxOverlay.renderPlayerBoxes(
        ctx,
        scene.debugBoxes.p1,
        camLeftWorld,
        this.floorY,
        boxVisibility
      );
      DebugBoxOverlay.renderPlayerBoxes(
        ctx,
        scene.debugBoxes.p2,
        camLeftWorld,
        this.floorY,
        boxVisibility
      );
    }

    ctx.restore();

    // 6. Screen Flash (Guard Crush / Impact White Flash over full viewport)
    this.cameraJuice.renderScreenFlash(ctx, this.vw, this.vh);
  }

  private getPaletteSprite(
    img: HTMLImageElement,
    palette: 1 | 2 | 3
  ): CanvasImageSource {
    if (palette === 1 || typeof document === 'undefined') {
      return img;
    }
    const key = `${img.src}::p${palette}`;
    const cached = this.paletteSpriteCache.get(key);
    if (cached) return cached;

    const offscreen = document.createElement('canvas');
    offscreen.width = img.width;
    offscreen.height = img.height;
    const offCtx = offscreen.getContext('2d');
    if (!offCtx) return img;

    offCtx.imageSmoothingEnabled = false;
    offCtx.filter = PALETTE_FILTERS[palette];
    offCtx.drawImage(img, 0, 0);
    offCtx.filter = 'none';
    this.paletteSpriteCache.set(key, offscreen);
    return offscreen;
  }

  private drawRealFighterSprite(
    ctx: CanvasRenderingContext2D,
    fighter: FighterRenderState,
    img: HTMLImageElement,
    screenX: number,
    screenY: number
  ): void {
    // Ground shadow
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(
      Math.round(screenX),
      this.floorY + 2,
      24,
      6,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    const source = this.getPaletteSprite(img, fighter.palette);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(screenX), Math.round(screenY));
    if (fighter.facing === -1) {
      ctx.scale(-1, 1);
    }
    if (fighter.isFrozen) {
      ctx.globalAlpha = 0.8;
    }
    ctx.drawImage(source, Math.round(-img.width / 2), -img.height);
    ctx.restore();
  }

  private drawStage(
    ctx: CanvasRenderingContext2D,
    stageId: string,
    cameraX: number,
    superFreeze: boolean
  ): void {
    const layers = this.spriteLoader.getStageLayers(stageId);
    const hasAll = layers.length > 0 && layers.every((img) => img !== null);
    if (!hasAll) {
      this.drawStagePlaceholder(ctx, cameraX, superFreeze);
      return;
    }

    ctx.imageSmoothingEnabled = false;
    layers.forEach((img, idx) => {
      if (!img) return;
      const factor = STAGE_PARALLAX_FACTORS[idx] ?? 1.0;
      const drawX = Math.round((this.vw - img.width) / 2 - cameraX * factor);
      ctx.drawImage(img, drawX, 0);
    });
  }

  public drawStagePlaceholder(
    ctx: CanvasRenderingContext2D,
    cameraX: number,
    superFreeze: boolean
  ): void {
    // Sky / Mansion Wall
    const grad = ctx.createLinearGradient(0, 0, 0, this.floorY);
    grad.addColorStop(0, superFreeze ? '#09090b' : '#1e1b4b');
    grad.addColorStop(1, superFreeze ? '#18181b' : '#312e81');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.vw, this.vh);

    // Parallax Pillars
    ctx.fillStyle = superFreeze ? 'rgba(255,255,255,0.04)' : 'rgba(15, 23, 42, 0.55)';
    const parallaxOffset = -(cameraX * 0.4) % 160;
    for (let x = parallaxOffset - 160; x < this.vw + 160; x += 160) {
      ctx.fillRect(Math.round(x), 30, 32, this.floorY - 30);
    }

    // Floor plane
    ctx.fillStyle = '#27272a';
    ctx.fillRect(0, this.floorY, this.vw, this.vh - this.floorY);

    // World Floor Grid markers every 80px for spacing readability
    const camLeftWorld = cameraX - this.vw / 2;
    const firstGrid = Math.floor(camLeftWorld / 80) * 80;
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
    ctx.lineWidth = 1;
    for (let wx = firstGrid; wx <= camLeftWorld + this.vw; wx += 80) {
      const sx = Math.round(wx - camLeftWorld);
      ctx.beginPath();
      ctx.moveTo(sx, this.floorY);
      ctx.lineTo(sx - 18, this.vh);
      ctx.stroke();
    }

    // Horizon Line
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, this.floorY);
    ctx.lineTo(this.vw, this.floorY);
    ctx.stroke();
  }
}

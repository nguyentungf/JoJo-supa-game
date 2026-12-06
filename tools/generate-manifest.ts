import fs from 'node:fs';
import path from 'node:path';

export interface AssetManifest {
  generatedAt: string;
  characters: Record<string, Record<string, string[]>>;
  effects: Record<string, string[]>;
  stages: Record<
    string,
    {
      layers: string[];
      thumbPath: string | null;
    }
  >;
  ui: {
    portraits: Record<string, string>;
    icons: Record<string, string>;
    manga: Record<string, string>;
    stages: Record<string, string>;
  };
  audio: {
    bgm: Record<string, string>;
    sfx: Record<string, string>;
  };
  warnings: string[];
}

const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, 'assets');
const SOUNDS_DIR = path.join(ROOT, 'sounds');
const OUT_FILE = path.join(ROOT, 'src', 'data', 'generated', 'asset-manifest.json');

function safeReaddir(dir: string): fs.Dirent[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true });
}

function toWebPath(absPath: string): string {
  return '/' + path.relative(ROOT, absPath).replace(/\\/g, '/');
}

function scanNumberedPngs(
  dir: string,
  label: string,
  warnings: string[]
): string[] {
  const entries = safeReaddir(dir)
    .filter((d) => d.isFile() && d.name.toLowerCase().endsWith('.png'))
    .map((d) => d.name)
    .sort();

  const valid: string[] = [];
  entries.forEach((file, idx) => {
    const match = /^(\d{2})\.png$/.exec(file);
    if (!match) {
      warnings.push(`[Naming] ${label}/${file} must follow 2-digit format 01.png`);
      return;
    }
    const num = Number(match[1]);
    if (num !== idx + 1) {
      warnings.push(
        `[Sequence] ${label}/${file} expected ${String(idx + 1).padStart(2, '0')}.png`
      );
    }
    valid.push(toWebPath(path.join(dir, file)));
  });
  return valid;
}

export function generateManifest(): AssetManifest {
  const warnings: string[] = [];
  const manifest: AssetManifest = {
    generatedAt: new Date().toISOString(),
    characters: {},
    effects: {},
    stages: {},
    ui: {
      portraits: {},
      icons: {},
      manga: {},
      stages: {},
    },
    audio: {
      bgm: {},
      sfx: {},
    },
    warnings,
  };

  // 1. Characters & Stands
  for (const charEntry of safeReaddir(path.join(ASSETS_DIR, 'character'))) {
    if (!charEntry.isDirectory()) continue;
    const charId = charEntry.name;
    const statesMap: Record<string, string[]> = {};
    for (const stateEntry of safeReaddir(path.join(ASSETS_DIR, 'character', charId))) {
      if (!stateEntry.isDirectory()) continue;
      const stateId = stateEntry.name;
      const frames = scanNumberedPngs(
        path.join(ASSETS_DIR, 'character', charId, stateId),
        `assets/character/${charId}/${stateId}`,
        warnings
      );
      if (frames.length > 0) {
        statesMap[stateId] = frames;
      }
    }
    manifest.characters[charId] = statesMap;
  }

  // 2. Effects
  for (const fxEntry of safeReaddir(path.join(ASSETS_DIR, 'effect'))) {
    if (!fxEntry.isDirectory()) continue;
    const fxId = fxEntry.name;
    const frames = scanNumberedPngs(
      path.join(ASSETS_DIR, 'effect', fxId),
      `assets/effect/${fxId}`,
      warnings
    );
    if (frames.length > 0) {
      manifest.effects[fxId] = frames;
    }
  }

  // 3. UI
  const uiDirs = ['portraits', 'icons', 'manga', 'stages'] as const;
  for (const sub of uiDirs) {
    const dir = path.join(ASSETS_DIR, 'ui', sub);
    for (const file of safeReaddir(dir)) {
      if (!file.isFile()) continue;
      const key = path.parse(file.name).name;
      manifest.ui[sub][key] = toWebPath(path.join(dir, file.name));
    }
  }

  // 4. Env Stages (with Stage Select thumb fallback per UI Spec v1.0)
  for (const stageEntry of safeReaddir(path.join(ASSETS_DIR, 'env'))) {
    if (!stageEntry.isDirectory()) continue;
    const stageId = stageEntry.name;
    const stageDir = path.join(ASSETS_DIR, 'env', stageId);
    const layers = safeReaddir(stageDir)
      .filter((d) => d.isFile() && d.name.toLowerCase().endsWith('.png'))
      .map((d) => d.name)
      .sort()
      .map((name) => toWebPath(path.join(stageDir, name)));

    const explicitThumb = manifest.ui.stages[`${stageId}_thumb`] ?? null;
    const fallbackThumb = layers.length > 0 ? layers[layers.length - 1] : null;
    manifest.stages[stageId] = {
      layers,
      thumbPath: explicitThumb ?? fallbackThumb,
    };
  }

  // 5. Audio BGM
  for (const bgm of safeReaddir(path.join(SOUNDS_DIR, 'background'))) {
    if (!bgm.isFile()) continue;
    const key = path.parse(bgm.name).name;
    manifest.audio.bgm[key] = toWebPath(path.join(SOUNDS_DIR, 'background', bgm.name));
  }

  // 6. Audio SFX (recursive; voice/<char_id>/<cue> keeps "<char_id>/<cue>" key)
  const sfxRoot = path.join(SOUNDS_DIR, 'sfx');
  const voiceRoot = path.join(sfxRoot, 'voice');
  function walkSfx(dir: string): void {
    for (const entry of safeReaddir(dir)) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkSfx(full);
      } else if (entry.isFile()) {
        const relFromVoice = path.relative(voiceRoot, full).replace(/\\/g, '/');
        const isVoiceFile =
          !relFromVoice.startsWith('..') && !path.isAbsolute(relFromVoice);
        const parsed = path.parse(entry.name);
        if (isVoiceFile) {
          const parts = relFromVoice.split('/');
          const key =
            parts.length >= 2
              ? `${parts[0]}/${path.parse(parts[parts.length - 1]).name}`
              : parsed.name;
          manifest.audio.sfx[key] = toWebPath(full);
        } else {
          manifest.audio.sfx[parsed.name] = toWebPath(full);
        }
      }
    }
  }
  walkSfx(sfxRoot);

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(manifest, null, 2) + '\n', 'utf-8');
  return manifest;
}

const result = generateManifest();
console.log(
  `[generate-manifest] Wrote ${path.relative(ROOT, OUT_FILE)} | chars=${Object.keys(result.characters).length} fx=${Object.keys(result.effects).length} stages=${Object.keys(result.stages).length} warnings=${result.warnings.length}`
);
if (result.warnings.length > 0) {
  for (const w of result.warnings) console.warn('  ' + w);
}

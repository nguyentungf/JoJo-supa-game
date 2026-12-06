import fs from 'node:fs';
import path from 'node:path';
import { REQUIRED_CORE_MOVE_IDS } from '../src/core/types/StateIds';
import type { CharacterBlueprint, MoveData } from '../src/core/types/BlueprintTypes';
import { JONATHAN_BLUEPRINT } from '../src/data/characters/jonathan';
import { DIO_BLUEPRINT } from '../src/data/characters/dio';
import { VFX_CATALOG } from '../src/data/vfxCatalog';

const errors: string[] = [];

function loadManifestSfxKeys(): Set<string> | null {
  const manifestPath = path.join(
    process.cwd(),
    'src',
    'data',
    'generated',
    'asset-manifest.json'
  );
  if (!fs.existsSync(manifestPath)) {
    errors.push(
      `[Manifest] Missing asset-manifest.json at ${path.relative(process.cwd(), manifestPath)}. Run "npm run manifest" first.`
    );
    return null;
  }

  try {
    const raw = fs.readFileSync(manifestPath, 'utf-8');
    const parsed = JSON.parse(raw) as { audio?: { sfx?: Record<string, string> } };
    const sfxMap = parsed?.audio?.sfx;
    if (!sfxMap || typeof sfxMap !== 'object' || Array.isArray(sfxMap)) {
      errors.push('[Manifest] asset-manifest.json is missing valid "audio.sfx" map.');
      return null;
    }
    return new Set(Object.keys(sfxMap));
  } catch (err) {
    errors.push(
      `[Manifest] Failed to parse asset-manifest.json: ${err instanceof Error ? err.message : String(err)}`
    );
    return null;
  }
}

function validateMove(
  charId: string,
  move: MoveData,
  manifestSfxKeys: Set<string> | null
): void {
  const expectedTotal = move.startup - 1 + move.active + move.recovery;
  if (expectedTotal <= 0) {
    errors.push(`[${charId}/${move.id}] Invalid frame math total=${expectedTotal}`);
    return;
  }

  if (move.cancelRules.allowWhiffCancel !== false) {
    errors.push(`[${charId}/${move.id}] allowWhiffCancel MUST be false`);
  }

  if (!move.simpleShortcut || move.simpleShortcut.trim().length === 0) {
    errors.push(`[${charId}/${move.id}] Missing simpleShortcut for SIMPLE mode Move List`);
  }

  if (move.superVoiceCueId !== undefined && manifestSfxKeys && !manifestSfxKeys.has(move.superVoiceCueId)) {
    errors.push(
      `[${charId}/${move.id}] Missing audio key in asset-manifest (superVoiceCueId): "${move.superVoiceCueId}"`
    );
  }

  if (move.timeline.length === 0) {
    errors.push(`[${charId}/${move.id}] Timeline cannot be empty`);
    return;
  }

  let cursor = 1;
  for (const seg of move.timeline) {
    if (seg.startFrame !== cursor) {
      errors.push(
        `[${charId}/${move.id}] Timeline gap/overlap: expected startFrame=${cursor}, got ${seg.startFrame}`
      );
    }
    if (seg.endFrame < seg.startFrame) {
      errors.push(
        `[${charId}/${move.id}] Invalid segment ${seg.startFrame}..${seg.endFrame}`
      );
    }
    for (const vfx of seg.vfxTriggers ?? []) {
      if (!VFX_CATALOG[vfx.vfxId]) {
        errors.push(`[${charId}/${move.id}] Unknown VFX id "${vfx.vfxId}"`);
      }
    }
    for (const sfx of seg.sfxTriggers ?? []) {
      if (manifestSfxKeys && !manifestSfxKeys.has(sfx.sfxId)) {
        errors.push(
          `[${charId}/${move.id}] Missing audio key in asset-manifest (sfxTriggers): "${sfx.sfxId}"`
        );
      }
    }
    cursor = seg.endFrame + 1;
  }

  const lastEnd = move.timeline[move.timeline.length - 1].endFrame;
  if (lastEnd !== expectedTotal) {
    errors.push(
      `[${charId}/${move.id}] Frame math mismatch: (S-1)+A+R=${expectedTotal} != timelineEnd=${lastEnd}`
    );
  }
}

function validateCharacter(
  bp: CharacterBlueprint,
  manifestSfxKeys: Set<string> | null
): void {
  for (const reqId of REQUIRED_CORE_MOVE_IDS) {
    if (!bp.moves[reqId]) {
      errors.push(`[${bp.id}] Missing required move "${reqId}"`);
    }
  }

  for (const [moveKey, move] of Object.entries(bp.moves)) {
    if (!move) continue;
    if (move.id !== moveKey) {
      errors.push(`[${bp.id}] Move key "${moveKey}" != move.id "${move.id}"`);
    }
    validateMove(bp.id, move, manifestSfxKeys);
  }
}

function validateZeroDomInCore(): void {
  const coreDir = path.join(process.cwd(), 'src', 'core');
  const forbidden =
    /\b(window\s*\.|document\s*\.|HTMLElement|HTMLCanvasElement|AudioContext|localStorage|requestAnimationFrame)\b/;

  function walk(dir: string): void {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.name.endsWith('.ts')) {
        const text = fs.readFileSync(full, 'utf-8');
        const match = forbidden.exec(text);
        if (match) {
          errors.push(
            `[Zero-DOM Violation] ${path.relative(process.cwd(), full)} contains "${match[1]}"`
          );
        }
      }
    }
  }
  walk(coreDir);
}

function reportPart1ArtReadiness(): void {
  const baseStates = [
    // Locomotion (10)
    'idle', 'walk_f', 'walk_b', 'crouch', 'pre_jump', 'jump_n', 'jump_f', 'jump_b', 'dash_f', 'dash_b',
    // Defense & Reaction (9)
    'block_high', 'block_low', 'hitstun', 'hitstun_low', 'hitstun_air', 'knockdown', 'wakeup', 'guard_crush', 'ko',
    // Throw & System (6)
    'throw_start', 'throw_whiff', 'throw_hit', 'throw_tech', 'intro', 'victory',
    // Core Attacks (15)
    '5L', '5M', '5H', '2L', '2M', '2H', 'jL', 'jM', 'jH', 'S_action',
    'special_1', 'special_2', 'special_3', 'super_1', 'super_3',
  ];

  const charTargets: Record<'jonathan' | 'dio', string[]> = {
    jonathan: [...baseStates, '6H'], // 41 states
    dio: [...baseStates, '6M', '2S_action'], // 42 states
  };

  const countReady = (charId: 'jonathan' | 'dio') => {
    const states = charTargets[charId];
    const missing: string[] = [];
    let ready = 0;
    for (const st of states) {
      const dir = path.join(process.cwd(), 'assets', 'character', charId, st);
      const hasPng =
        fs.existsSync(dir) &&
        fs.readdirSync(dir).some((f) => f.toLowerCase().endsWith('.png'));
      if (hasPng) ready += 1;
      else missing.push(st);
    }
    return { ready, total: states.length, missing };
  };

  const j = countReady('jonathan');
  const d = countReady('dio');
  console.log(
    `Part 1 Art Readiness: ${j.ready}/${j.total} states Jonathan, ${d.ready}/${d.total} states Dio`
  );
  if (j.missing.length > 0) {
    console.log(`  [Jonathan missing ${j.missing.length}]: ${j.missing.join(', ')}`);
  }
  if (d.missing.length > 0) {
    console.log(`  [Dio missing ${d.missing.length}]: ${d.missing.join(', ')}`);
  }
}

const manifestSfxKeys = loadManifestSfxKeys();
validateCharacter(JONATHAN_BLUEPRINT, manifestSfxKeys);
validateCharacter(DIO_BLUEPRINT, manifestSfxKeys);
validateZeroDomInCore();

// Contract V1.1 spot checks
if (VFX_CATALOG.space_ripper_beam?.pivot !== 'LEFT_CENTER') {
  errors.push('[Contract V1.1] space_ripper_beam pivot must be LEFT_CENTER');
}
if (JONATHAN_BLUEPRINT.moves['2H'].startup !== 9 || JONATHAN_BLUEPRINT.moves['2H'].recovery !== 23) {
  errors.push('[Contract V1.1] jonathan/2H frame data mismatch');
}
if (DIO_BLUEPRINT.moves['6M']?.startup !== 17 || DIO_BLUEPRINT.moves['6M']?.active !== 4) {
  errors.push('[Contract V1.1] dio/6M frame data mismatch');
}

if (errors.length > 0) {
  console.error('[validate-data] FAILED:');
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
} else {
  console.log(
    '[validate-data] PASSED: All Frame Math, Audio Keys, Contract V1.1, and Zero-DOM checks succeeded.'
  );
  reportPart1ArtReadiness();
}

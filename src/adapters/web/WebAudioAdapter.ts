import type { IAudioAdapter } from '../interfaces';
import type { AudioCueEvent, AudioPriority } from '../../core/types/SnapshotTypes';
import assetManifest from '../../data/generated/asset-manifest.json';

const PRIORITY_RANK: Record<AudioPriority, number> = {
  LOW: 1,
  NORMAL: 2,
  HIGH: 3,
  SUPER: 4,
};

interface ActiveVoiceEntry {
  source: AudioBufferSourceNode;
  gain: GainNode;
  priority: number;
}

/**
 * WebAudio adapter supporting real decoded audio from asset-manifest.json,
 * BGM loop + GainNode ducking (-2dB / -4dB), Same-Character 8ms Voice Choke,
 * battle_cry idle check, cooldownMs anti-spam, pitchVariance, and synth fallback.
 */
export class WebAudioAdapter implements IAudioAdapter {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 1;

  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private readonly decodedBuffers = new Map<string, AudioBuffer>();
  private readonly pendingLoads = new Map<string, Promise<AudioBuffer | null>>();
  private preloadPromise: Promise<void> | null = null;

  private activeBgmId: string | null = null;
  private activeBgmSource: AudioBufferSourceNode | null = null;
  private activeBgmLoop = true;
  private bgmDuckGainValue = 1.0;
  private currentDuckDb = 0;

  private readonly activeVoiceByPlayer = new Map<1 | 2, ActiveVoiceEntry>();
  private readonly lastPlayedAtMs = new Map<string, number>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || !('AudioContext' in window)) {
      return null;
    }
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.bgmGain.gain.value = 0.55 * this.bgmDuckGainValue;
      this.sfxGain.gain.value = 0.9;

      this.bgmGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public async preloadAll(): Promise<void> {
    if (this.preloadPromise) return this.preloadPromise;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const bgmEntries = Object.entries(assetManifest.audio.bgm) as [string, string][];
    const sfxEntries = Object.entries(assetManifest.audio.sfx) as [string, string][];

    this.preloadPromise = Promise.all([
      ...bgmEntries.map(([id, url]) => this.loadBuffer(`bgm:${id}`, url)),
      ...sfxEntries.map(([id, url]) => this.loadBuffer(`sfx:${id}`, url)),
    ]).then(() => undefined);

    return this.preloadPromise;
  }

  private async loadBuffer(cacheKey: string, url: string): Promise<AudioBuffer | null> {
    const existing = this.decodedBuffers.get(cacheKey);
    if (existing) return existing;

    const inFlight = this.pendingLoads.get(cacheKey);
    if (inFlight) return inFlight;

    const ctx = this.ensureContext();
    if (!ctx || typeof fetch === 'undefined') return null;

    const task = fetch(url)
      .then((res) => {
        if (!res.ok) return null;
        return res.arrayBuffer();
      })
      .then((buf) => (buf ? ctx.decodeAudioData(buf) : null))
      .then((decoded) => {
        if (decoded) {
          this.decodedBuffers.set(cacheKey, decoded);
        }
        return decoded;
      })
      .catch(() => null)
      .finally(() => {
        this.pendingLoads.delete(cacheKey);
      });

    this.pendingLoads.set(cacheKey, task);
    return task;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : this.volume, this.ctx.currentTime);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
  }

  public getCurrentBgmGain(): number {
    return this.bgmDuckGainValue;
  }

  public playBgm(bgmId: string, loop = true): void {
    if (this.activeBgmId === bgmId && this.activeBgmSource) return;
    this.stopBgm();

    const bgmMap = assetManifest.audio.bgm as Record<string, string>;
    const url = bgmMap[bgmId];
    if (!url) return;

    this.activeBgmId = bgmId;
    this.activeBgmLoop = loop;

    const cached = this.decodedBuffers.get(`bgm:${bgmId}`);
    if (cached) {
      this.startBgmBuffer(bgmId, cached, loop);
      return;
    }

    void this.loadBuffer(`bgm:${bgmId}`, url).then((decoded) => {
      if (decoded && this.activeBgmId === bgmId) {
        this.startBgmBuffer(bgmId, decoded, this.activeBgmLoop);
      }
    });
  }

  private startBgmBuffer(bgmId: string, buffer: AudioBuffer, loop: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.bgmGain || this.activeBgmId !== bgmId) return;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = loop;
    src.connect(this.bgmGain);
    src.onended = () => {
      if (this.activeBgmSource === src) {
        this.activeBgmSource = null;
      }
    };
    src.start(0);
    this.activeBgmSource = src;
  }

  public stopBgm(): void {
    this.activeBgmId = null;
    this.syncBgmDucking(0);
    if (this.activeBgmSource) {
      try {
        this.activeBgmSource.stop();
      } catch {
        // Ignore already-stopped source
      }
      this.activeBgmSource.disconnect();
      this.activeBgmSource = null;
    }
  }

  public playCues(cues: readonly AudioCueEvent[]): void {
    if (this.muted) return;
    for (const cue of cues) {
      if (cue.interruptVoice && cue.playerIndex) {
        this.chokePlayerVoice(cue.playerIndex, 0);
      }
      if (cue.sfxId) {
        this.playCueInternal(cue);
      }
    }
  }

  /** Frame-synchronized BGM ducking controlled by MatchEngine (pauses cleanly when paused) */
  public syncBgmDucking(db: number): void {
    if (db === this.currentDuckDb) return;
    this.currentDuckDb = db;
    const targetDuck = db === 0 ? 1.0 : Math.pow(10, db / 20);
    this.bgmDuckGainValue = targetDuck;

    if (this.bgmGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, now);
      this.bgmGain.gain.linearRampToValueAtTime(
        0.55 * targetDuck,
        now + (db === 0 ? 0.12 : 0.02)
      );
    }
  }

  public playUiCue(sfxId: string): void {
    if (this.muted) return;
    this.playCueInternal({
      sfxId,
      volume: 0.65,
      channel: 'SYSTEM',
    });
  }

  private playCueInternal(cue: AudioCueEvent): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const cooldown = cue.cooldownMs ?? 0;
    if (cooldown > 0) {
      const last = this.lastPlayedAtMs.get(cue.sfxId) ?? -Infinity;
      if (nowMs - last < cooldown) return;
    }
    this.lastPlayedAtMs.set(cue.sfxId, nowMs);

    // Channel Idle Check (e.g. dio/battle_cry never interrupts active move voice)
    if (
      cue.channel === 'VOICE' &&
      cue.playerIndex &&
      cue.onlyIfVoiceIdle &&
      this.activeVoiceByPlayer.has(cue.playerIndex)
    ) {
      return;
    }

    const priorityRank = PRIORITY_RANK[cue.priority ?? 'NORMAL'];
    if (cue.channel === 'VOICE' && cue.playerIndex) {
      const existing = this.activeVoiceByPlayer.get(cue.playerIndex);
      if (existing) {
        if (priorityRank < existing.priority) {
          return;
        }
        this.chokePlayerVoice(cue.playerIndex, priorityRank);
      }
    }

    const sfxMap = assetManifest.audio.sfx as Record<string, string>;
    const url = sfxMap[cue.sfxId];
    const cached = this.decodedBuffers.get(`sfx:${cue.sfxId}`);

    if (cached) {
      this.playDecodedSfx(cue, cached, priorityRank);
      return;
    }

    if (url) {
      void this.loadBuffer(`sfx:${cue.sfxId}`, url).then((decoded) => {
        if (decoded) {
          this.playDecodedSfx(cue, decoded, priorityRank);
        }
      });
      return;
    }

    // Synth fallback only when no real audio file exists for this key
    this.playSynthFallback(cue.sfxId, cue.volume);
  }

  private chokePlayerVoice(playerIndex: 1 | 2, incomingPriority: number): void {
    const existing = this.activeVoiceByPlayer.get(playerIndex);
    if (!existing || !this.ctx) return;
    if (incomingPriority > 0 && incomingPriority < existing.priority) return;

    const now = this.ctx.currentTime;
    try {
      existing.gain.gain.cancelScheduledValues(now);
      existing.gain.gain.setValueAtTime(existing.gain.gain.value, now);
      existing.gain.gain.linearRampToValueAtTime(0.0001, now + 0.008);
      existing.source.stop(now + 0.009);
    } catch {
      // Ignore already-stopped source
    }
    this.activeVoiceByPlayer.delete(playerIndex);
  }

  private playDecodedSfx(
    cue: AudioCueEvent,
    buffer: AudioBuffer,
    priorityRank: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    if (cue.pitchVariance && cue.pitchVariance > 0) {
      const offset = (Math.random() * 2 - 1) * cue.pitchVariance;
      src.playbackRate.value = Math.max(0.5, 1 + offset);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0, Math.min(1, cue.volume)), ctx.currentTime);

    src.connect(gain);
    gain.connect(this.sfxGain);

    if (cue.channel === 'VOICE' && cue.playerIndex) {
      const pIdx = cue.playerIndex;
      const voiceEntry: ActiveVoiceEntry = {
        source: src,
        gain,
        priority: priorityRank,
      };
      this.activeVoiceByPlayer.set(pIdx, voiceEntry);
      src.onended = () => {
        if (this.activeVoiceByPlayer.get(pIdx)?.source === src) {
          this.activeVoiceByPlayer.delete(pIdx);
        }
      };
    }

    src.start(0);
  }

  private playSynthFallback(sfxId: string, volume: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;

    const isHeavy =
      sfxId.includes('heavy') || sfxId.includes('super') || sfxId.includes('crush');
    const isUi = sfxId.startsWith('ui_');

    osc.type = isUi ? 'sine' : isHeavy ? 'sawtooth' : 'triangle';
    const baseFreq = isUi ? 540 : isHeavy ? 130 : 280;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(
      isUi ? 760 : 65,
      now + (isHeavy ? 0.14 : 0.07)
    );

    gain.gain.setValueAtTime(Math.max(0.01, volume * 0.16), now);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + (isHeavy ? 0.16 : 0.08)
    );

    osc.connect(gain);
    gain.connect(this.sfxGain ?? ctx.destination);
    osc.start(now);
    osc.stop(now + (isHeavy ? 0.17 : 0.09));
  }
}

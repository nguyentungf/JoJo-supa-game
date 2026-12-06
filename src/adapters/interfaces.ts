import type { RawPlayerInput } from '../core/types/InputTypes';
import type { AudioCueEvent } from '../core/types/SnapshotTypes';

export interface IInputAdapter {
  attach(): void;
  detach(): void;
  pollPlayer1(): RawPlayerInput;
  pollPlayer2(): RawPlayerInput;
}

export interface IAudioAdapter {
  preloadAll(): Promise<void>;
  playBgm(bgmId: string, loop?: boolean): void;
  stopBgm(): void;
  syncBgmDucking(db: number): void;
  playCues(cues: readonly AudioCueEvent[]): void;
  playUiCue(sfxId: string): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
}

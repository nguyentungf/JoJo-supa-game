/**
 * Deterministic Mulberry32 PRNG — Zero DOM dependency.
 * State is stored in MatchState for full replayability and rollback safety.
 */
export class SeededRng {
  private state: number;

  constructor(seed: number = 0x5f3759df) {
    this.state = seed >>> 0;
  }

  public getState(): number {
    return this.state >>> 0;
  }

  public setState(nextState: number): void {
    this.state = nextState >>> 0;
  }

  /** Returns float in [0, 1) */
  public nextFloat(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns integer in [min, max] inclusive */
  public nextInt(min: number, max: number): number {
    return Math.floor(this.nextFloat() * (max - min + 1)) + min;
  }
}

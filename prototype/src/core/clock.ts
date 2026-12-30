// The deadline. Time comes in as timestamps; the clock never reads a real one.

/** One slow frame can cost the player at most this much. */
export const MAX_FRAME_MS = 250;

export class Clock {
  private last = 0;
  private budget = MAX_FRAME_MS;

  /** Elapsed game time since the previous call, with stalls cut short. */
  step(at: number): number {
    const passed = Math.min(Math.max(0, at - this.last), this.budget);
    this.last = Math.max(this.last, at);
    this.budget -= passed;
    return passed;
  }

  /** Call once a frame, after step. */
  endFrame(): void {
    this.budget = MAX_FRAME_MS;
  }

  start(at: number): void {
    this.last = at;
    this.budget = MAX_FRAME_MS;
  }
}

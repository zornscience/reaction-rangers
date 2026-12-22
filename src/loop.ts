// Fixed-step clock. Turns irregular frame times into whole 1/60 s steps.
// A long gap (hidden tab, app switch, debugger pause) is clamped, so the
// simulation never runs a burst of catch-up steps.

export const DT = 1 / 60;

export const MAX_FRAME_SECONDS = 0.05;
export const MAX_STEPS_PER_FRAME = 3;

export class FixedStepClock {
  private last: number | null = null;
  private acc = 0;

  /** Forget the previous frame time. The next frame produces no steps. */
  reset(): void {
    this.last = null;
    this.acc = 0;
  }

  /** Returns how many steps to run for a frame at `nowMs`. */
  advance(nowMs: number): number {
    if (this.last === null) {
      this.last = nowMs;
      return 0;
    }
    const elapsed = Math.max(0, (nowMs - this.last) / 1000);
    this.last = nowMs;
    this.acc += Math.min(elapsed, MAX_FRAME_SECONDS);
    let steps = 0;
    while (this.acc >= DT && steps < MAX_STEPS_PER_FRAME) {
      this.acc -= DT;
      steps += 1;
    }
    // Discard any whole-step backlog, keeping the fraction for the next frame.
    if (this.acc >= DT) this.acc %= DT;
    return steps;
  }

  /** Fraction of a step left over, for drawing between two states. */
  get alpha(): number {
    return Math.min(1, this.acc / DT);
  }
}

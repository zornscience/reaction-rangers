// Judges a build while it is being made, for the worlds where pieces are counted.
// A right build is accepted by itself. One piece too many starts a countdown to
// reach the clearing pad. Atom City (sim.ts) has the same rule inside its own
// simulation. Runs in fixed 1/60 s steps and knows nothing about the page.

import { DT } from './loop.ts';
import { PAD_W, PAD_X, PLAYER, REACT_SECONDS } from './sim.ts';

/**
 * Seconds a right build has to stand before it counts. Somebody who only keeps
 * pressing goes one too far in this time, so a count has to be meant.
 */
export const SETTLE = 0.6;

/** Too much of one part: a bay, a pier, a tunnel or a stump, by its number. */
export interface Overload {
  part: number;
  /** The middle of the pad. */
  x: number;
  left: number;
  total: number;
}

/** What the pieces add up to now. */
export type Verdict = 'open' | 'right' | { over: number };

/** Game seconds from one countdown tick to the next. They come faster as the time runs out. */
export const tickGap = (o: Pick<Overload, 'left' | 'total'>): number => 0.16 + 0.54 * Math.max(0, o.left / o.total);
/** The first tick waits until the warning has been heard. */
export const FIRST_TICK = 0.7;

export type JudgeEvent =
  /** One too many: the countdown begins. */
  | { kind: 'over'; part: number }
  /** He reached the pad, and the part is empty again. */
  | { kind: 'cleared'; part: number }
  /** The countdown ran out. */
  | { kind: 'late'; part: number }
  /** The build is right. */
  | { kind: 'built' };

export class Judge {
  overload: Overload | null = null;
  /** Play stands still: the build is right, or the countdown ran out. */
  halt: 'built' | 'late' | null = null;
  /** How long the build has been right, from 0 to 1. */
  get sure(): number {
    return Math.min(1, this.stood / SETTLE);
  }

  private stood = 0;
  private overloads = 0;

  /** A new target, or play goes on after a lost heart. */
  reset(): void {
    this.overload = null;
    this.halt = null;
    this.stood = 0;
  }

  /** Something was just added. `me` is the middle of Mr. Zorn. */
  added(verdict: Verdict, me: number, w: number, speed: number): JudgeEvent | null {
    this.stood = 0;
    if (typeof verdict === 'string') return null;
    // The pad lights up on the far side: time to run there, and some to react.
    const x = me < w / 2 ? w - PAD_X : PAD_X;
    const total = (Math.abs(x - me) / PLAYER.speed + REACT_SECONDS[this.overloads === 0 ? 0 : 1]) / speed;
    this.overloads += 1;
    this.overload = { part: verdict.over, x, left: total, total };
    return { kind: 'over', part: verdict.over };
  }

  /** One step of play. */
  step(verdict: Verdict, me: number): JudgeEvent | null {
    const o = this.overload;
    if (o) {
      o.left -= DT;
      if (Math.abs(me - o.x) < PAD_W / 2) {
        this.reset();
        return { kind: 'cleared', part: o.part };
      }
      if (o.left > 0) return null;
      this.halt = 'late';
      return { kind: 'late', part: o.part };
    }
    this.stood = verdict === 'right' ? this.stood + DT : 0;
    if (this.stood < SETTLE) return null;
    this.halt = 'built';
    return { kind: 'built' };
  }

  resize(scale: number): void {
    if (this.overload) this.overload.x *= scale;
  }
}

/** Counted parts: one above its number is an overload, and all of them equal is right. */
export function countVerdict(have: readonly number[], need: readonly number[]): Verdict {
  const over = have.findIndex((n, i) => n > need[i]!);
  return over >= 0 ? { over } : have.every((n, i) => n === need[i]) ? 'right' : 'open';
}

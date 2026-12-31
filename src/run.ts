// One attempt at a stage: which target is up, hearts, streak, score and the
// split times against the player's own best run.

import type { Stage, Target } from './chem.ts';

export const HEARTS = 3;

/** The scoring every mode shares. A mode decides what a right answer is. */
export class Attempt<S, T> {
  stage: S;
  /** False where a build is judged as it is made, with no Check button. */
  checked = false;
  /** One round of Quick Play: no bonus for the end of a stage and no best time to race. */
  solo = false;
  targets: T[];
  index = 0;
  hearts = HEARTS;
  streak = 0;
  bestStreak = 0;
  score = 0;
  xp = 0;
  /** Misses on the target that is up now. */
  misses = 0;
  /** Targets finished with no miss. */
  firstTry = 0;
  /** Numbers asked for before a build, and how many were called right. */
  asked = 0;
  called = 0;
  /** Running total of ticks at the end of each target. */
  splits: number[] = [];

  constructor(stage: S, targets: T[]) {
    this.stage = stage;
    this.targets = targets;
  }

  get target(): T {
    return this.targets[this.index]!;
  }

  get last(): boolean {
    return this.index === this.targets.length - 1;
  }

  get over(): boolean {
    return this.hearts <= 0;
  }

  /** Three stars for every target with no miss, two for one short of that. */
  get stars(): 1 | 2 | 3 {
    const short = this.targets.length - this.firstTry;
    return short <= 0 ? 3 : short === 1 ? 2 : 1;
  }

  /** A wrong answer: it costs a heart and ends the streak. */
  miss(): void {
    this.slip();
    this.hearts -= 1;
  }

  /** A mistake that costs no heart by itself. It still ends the streak and the clean build. */
  slip(): void {
    this.streak = 0;
    this.misses += 1;
  }

  /** A number called before the build. A wrong one costs the clean build and no heart. */
  call(right: boolean, xp: number): void {
    this.asked += 1;
    if (!right) return this.slip();
    this.called += 1;
    this.xp += xp;
  }

  /** A right answer. `ticks` is the play time so far in this attempt. */
  hit(ticks: number): { points: number; xp: number } {
    const clean = this.misses === 0;
    if (clean) this.firstTry += 1;
    this.streak += 1;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.splits.push(ticks);
    const points = 100 + (clean ? 50 : 0) + 10 * Math.min(this.streak, 5);
    let xp = 20 + (clean ? 10 : 0) + 2 * Math.min(this.streak, 5);
    if (this.last && !this.solo) xp += 40;
    this.score += points;
    this.xp += xp;
    return { points, xp };
  }

  next(): void {
    this.index += 1;
    this.misses = 0;
  }
}

export class Run extends Attempt<Stage, Target> {
}

// One attempt at a stage: which target is up, hearts, streak, score and the
// split times against the player's own best run.

import { check, type CheckResult, type Counts, type Stage, type Target } from './chem.ts';

export const HEARTS = 3;

export class Run {
  stage: Stage;
  targets: Target[];
  index = 0;
  hearts = HEARTS;
  streak = 0;
  bestStreak = 0;
  score = 0;
  xp = 0;
  /** Misses on the target that is up now. */
  misses = 0;
  /** Targets built on the first check. */
  firstTry = 0;
  /** Running total of ticks at the end of each target. */
  splits: number[] = [];

  constructor(stage: Stage, targets: Target[]) {
    this.stage = stage;
    this.targets = targets;
  }

  get target(): Target {
    return this.targets[this.index]!;
  }

  get last(): boolean {
    return this.index === this.targets.length - 1;
  }

  get over(): boolean {
    return this.hearts <= 0;
  }

  /** Check the atom. `ticks` is the play time so far in this attempt. */
  check(have: Counts, ticks: number): CheckResult & { points: number; xp: number } {
    const result = check(this.target, have);
    if (!result.ok) {
      this.hearts -= 1;
      this.streak = 0;
      this.misses += 1;
      return { ...result, points: 0, xp: 0 };
    }
    const clean = this.misses === 0;
    if (clean) this.firstTry += 1;
    this.streak += 1;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.splits.push(ticks);
    const points = 100 + (clean ? 50 : 0) + 10 * Math.min(this.streak, 5);
    let xp = 20 + (clean ? 10 : 0) + 2 * Math.min(this.streak, 5);
    if (this.last) xp += 40;
    this.score += points;
    this.xp += xp;
    return { ...result, points, xp };
  }

  next(): void {
    this.index += 1;
    this.misses = 0;
  }
}

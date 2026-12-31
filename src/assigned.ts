// A practice link: the skills a teacher picked, in a short code, and the rounds
// they turn into. It holds skills and nothing about who made it or who opens it.

import { ALL_STAGES, weighted } from './battle.ts';
import type { Save } from './progress.ts';
import type { AnyStageId } from './registry.ts';
import { BUILDS, QUICK, mix, type Round } from './rounds.ts';
import { seeded } from './sim.ts';

const VERSION = 't';
const DIGITS = 7; // 36 skills, one bit each, fit in seven base-36 digits

/** Two characters that catch any single wrong character and any two swapped ones: 1291 is prime and larger than every possible difference. */
const check = (text: string): string => ([...text].reduce((n, c, i) => n + (i + 1) * parseInt(c, 36), 0) % 1291).toString(36).padStart(2, '0');

/** The same skills in menu order, each once. */
const inOrder = (stages: readonly AnyStageId[]): AnyStageId[] => ALL_STAGES.filter((s) => stages.includes(s));

/** A version letter, one bit for each skill and two check characters. The order of stages is frozen, as in the save codes. */
export function assignedCode(stages: readonly AnyStageId[]): string {
  const bits = inOrder(stages).reduce((n, s) => n + 2 ** ALL_STAGES.indexOf(s), 0);
  const text = VERSION + bits.toString(36).padStart(DIGITS, '0');
  return text + check(text);
}

/** Reads a code, or a link with one in it. Null if a character is wrong. */
export function readAssigned(typed: string): AnyStageId[] | null {
  const code = (/[?&]set=([0-9a-z]+)/i.exec(typed)?.[1] ?? typed.trim()).toLowerCase();
  if (!/^t[0-9a-z]{9}$/.test(code) || check(code.slice(0, -2)) !== code.slice(-2)) return null;
  const bits = parseInt(code.slice(1, -2), 36);
  if (bits < 1 || bits >= 2 ** ALL_STAGES.length) return null;
  return ALL_STAGES.filter((_, i) => Math.floor(bits / 2 ** i) % 2 === 1);
}

/**
 * Eight rounds on the picked skills, played before or not. The skills dealt least come
 * first, so eight or fewer all come up in one run, and a longer list goes on in the
 * next run. A build gives way to a question when only other skills are still due.
 */
export function assignedPlan(stages: readonly AnyStageId[], misses: Save['misses'], seed: number, dealt: ReadonlyMap<AnyStageId, number> = new Map()): Round[] {
  const rng = seeded(seed);
  const count = new Map(stages.map((s) => [s, dealt.get(s) ?? 0]));
  let last: AnyStageId | undefined;
  return QUICK.map((want, i) => {
    const least = Math.min(...count.values());
    const due = stages.filter((s) => count.get(s) === least);
    const fresh = due.filter((s) => s !== last);
    const from = fresh.length ? fresh : due;
    const builds = want === 'build' ? from.filter((s) => BUILDS.has(s)) : [];
    const stage = weighted(builds.length ? builds : from, misses, rng);
    count.set(stage, count.get(stage)! + 1);
    last = stage;
    return { stage, kind: builds.length ? 'build' : 'ask', seed: mix(seed, i) };
  });
}

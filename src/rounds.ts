// Quick Play, the Daily Reaction and challenges: which rounds come up, how they
// are marked, and the code that lets a friend play the same ones. A round is one
// small build from a stage, or one question about it. No drawing and no page.

import { ALL_STAGES, stagesOf, weighted } from './battle.ts';
import type { Lang } from './chem.ts';
import { shuffle } from './ionic.ts';
import type { Save } from './progress.ts';
import { question } from './quick.ts';
import { WORLDS, type AnyStageId, type WorldId } from './registry.ts';
import { seeded } from './sim.ts';

type Rng = () => number;

export interface Round {
  stage: AnyStageId;
  kind: 'build' | 'ask';
  /** Decides the target or the question, so the same round is the same for everybody. */
  seed: number;
  /** Back after a miss. It is practice and does not count in the score. */
  again?: boolean;
}

/** What one-round screens need from whoever strings the rounds together. */
export interface Solo {
  at: number;
  of: number;
  /** Rounds right so far, for the lamps. */
  right: number;
  /** Right answers in a row before this round. */
  streak: number;
  rng: Rng;
  /** Questions already asked in this run. */
  used: Set<string>;
  /** What happens after a miss, in one line. */
  afterMiss: string;
  done(result: { ok: boolean; clean: boolean }): void;
  stop(): void;
}

/** Right at once, right after a mistake, or not right. */
export type Mark = 'g' | 'y' | 'r';

export const QUICK_ROUNDS = 8;
export const DAILY_ROUNDS = 5;
export const QUICK: readonly Round['kind'][] = ['build', 'ask', 'ask', 'build', 'ask', 'ask', 'build', 'ask'];
const DAILY: readonly Round['kind'][] = ['ask', 'build', 'ask', 'build', 'ask'];

/** Mix two whole numbers into a new seed. */
export function mix(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}

/** The stages that make a round of a few seconds. The rest are asked as questions. */
export const BUILDS: ReadonlySet<AnyStageId> = new Set<AnyStageId>([
  'neutral', 'isotopes', 'ions', 'valence', 'trends', 'equal', 'ratio', 'poly', 'metals', 'joinSplit', 'replace', 'lewis', 'polarity', 'covalentNames',
  'loseGain', 'oxNumbers', 'redoxOrNot', 'molarMass', 'solubility', 'phScale', 'heatFlow', 'fastSlow', 'shiftSides',
]);

/** The played stages of these worlds, and the next one of each. */
function reach(save: Save, worlds: readonly WorldId[]): AnyStageId[] {
  return worlds.flatMap((w) => {
    const all = stagesOf(w);
    const played = all.filter((s) => save.played[s] !== undefined);
    const next = all.filter((s) => save.played[s] === undefined).slice(0, played.length ? 1 : 2);
    return [...played, ...next];
  });
}

/** Where a run draws from: the topics picked, or everything played. Before any play, the world on the menu. */
export function poolFor(save: Save, topics: readonly WorldId[]): AnyStageId[] {
  if (topics.length) return reach(save, topics);
  const played = ALL_STAGES.filter((s) => save.played[s] !== undefined);
  return played.length > 1 ? played : reach(save, [save.world]);
}

function fillRounds(kinds: readonly Round['kind'][], pool: readonly AnyStageId[], misses: Save['misses'], seed: number, rng: Rng): Round[] {
  const out: Round[] = [];
  const builds = pool.filter((s) => BUILDS.has(s));
  kinds.forEach((want, i) => {
    const kind = want === 'build' && builds.length ? 'build' : 'ask';
    const from = kind === 'build' ? builds : pool;
    const fresh = from.filter((s) => s !== out[i - 1]?.stage);
    out.push({ stage: weighted(fresh.length ? fresh : from, misses, rng), kind, seed: mix(seed, i) });
  });
  return out;
}

export function quickPlan(save: Save, topics: readonly WorldId[], seed: number): Round[] {
  return fillRounds(QUICK, poolFor(save, topics), save.misses, seed, seeded(seed));
}

/** One short round for each kind of question that was missed, and at least three. */
export function fixPlan(stages: readonly AnyStageId[], seed: number): Round[] {
  const list = [...new Set(stages)].slice(0, 5);
  return Array.from({ length: Math.max(3, list.length) }, (_, i) => ({ stage: list[i % list.length]!, kind: 'ask', seed: mix(seed, i) }));
}

/** Practice for one skill: questions around one build. */
export function skillPlan(stage: AnyStageId, seed: number): Round[] {
  const kinds: Round['kind'][] = ['ask', BUILDS.has(stage) ? 'build' : 'ask', 'ask', 'ask'];
  return kinds.map((kind, i) => ({ stage, kind, seed: mix(seed, i) }));
}

/** Where every course starts. Three of the five daily rounds come from here. */
const BASICS: readonly WorldId[] = ['atom', 'heights', 'harbor'];

/** The same five rounds for everybody on one day, from five different worlds. */
export function dailyPlan(day: number): Round[] {
  const seed = mix(day, 77);
  const rng = seeded(seed);
  const later = shuffle(WORLDS.filter((w) => !BASICS.includes(w)), rng).slice(0, 2);
  const worlds = [...shuffle([...BASICS], rng), ...later];
  return DAILY.map((kind, i) => {
    const all = stagesOf(worlds[i]!);
    const pool = kind === 'build' ? all.filter((s) => BUILDS.has(s)) : all;
    return { stage: pool[Math.floor(rng() * pool.length)]!, kind, seed: mix(seed, i) };
  });
}

/** The round that follows a miss: the same stage, asked as a question. */
export const retry = (r: Round): Round => ({ stage: r.stage, kind: 'ask', seed: mix(r.seed, 1), again: true });

/** The questions asked so far and the ones the rest of a run will ask, by id. */
export function stillToCome(rest: readonly Round[], lang: Lang, used: ReadonlySet<string>): Set<string> {
  const ids = new Set(used);
  for (const r of rest) if (r.kind === 'ask' && !r.again) ids.add(question(r.stage, lang, seeded(r.seed), ids).id);
  return ids;
}

// The result to share --------------------------------------------------------------

const SQUARE: Record<Mark, string> = { g: '🟩', y: '🟨', r: '🟥' };
export const squares = (marks: string): string => [...marks].map((m) => SQUARE[m as Mark] ?? '').join('');

/** Says how it went and gives nothing away. */
export function shareText(title: string, date: string, marks: string): string {
  return `${title}, ${date}: ${squares(marks)}`;
}

// Challenges --------------------------------------------------------------------------

export interface Challenge {
  seed: number;
  rounds: Round[];
  /** Rounds right the first time, and the longest run of them. */
  right: number;
  run: number;
}

const VERSION = 'q';
const SEEDS = 36 ** 5;
const check = (text: string): string => ([...text].reduce((n, c, i) => (n + (i + 1) * (parseInt(c, 36) + 1)) % 1291, 7) % 36).toString(36);

export const challengeSeed = (rng: Rng): number => Math.floor(rng() * SEEDS);

/** A version letter, the seed, the score, two characters for each round and a check character. It holds nothing about who played. */
export function challengeCode({ seed, rounds, right, run }: Challenge): string {
  const text = VERSION + seed.toString(36).padStart(5, '0') + right.toString(36) + run.toString(36)
    + rounds.map((r) => (ALL_STAGES.indexOf(r.stage) * 2 + (r.kind === 'build' ? 1 : 0)).toString(36).padStart(2, '0')).join('');
  return text + check(text);
}

/** Reads a code, or a link with one in it. Null if a character is wrong. */
export function readChallenge(typed: string): Challenge | null {
  const code = (/[?&]c=([0-9a-z]+)/i.exec(typed)?.[1] ?? typed.trim()).toLowerCase();
  if (!/^q[0-9a-z]{10,40}$/.test(code)) return null;
  const text = code.slice(0, -1);
  if (check(text) !== code.slice(-1)) return null;
  const seed = parseInt(text.slice(1, 6), 36);
  const [right, run] = [parseInt(text[6]!, 36), parseInt(text[7]!, 36)];
  const list = text.slice(8);
  const n = list.length / 2;
  if (!Number.isInteger(n) || n < 1 || n > 12 || right > n || run > n) return null;
  const rounds: Round[] = [];
  for (let i = 0; i < n; i++) {
    const at = parseInt(list.slice(i * 2, i * 2 + 2), 36);
    const stage = ALL_STAGES[Math.floor(at / 2)];
    if (!stage || (at % 2 === 1 && !BUILDS.has(stage))) return null;
    rounds.push({ stage, kind: at % 2 ? 'build' : 'ask', seed: mix(seed, i) });
  }
  return { seed, rounds, right, run };
}

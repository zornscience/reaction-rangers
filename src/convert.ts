// Conversions by dimensional analysis, for any topic: an amount, the factors it
// is multiplied by, the units that cancel, and the check. Mole Mines uses it for
// grams, moles and particles. Nothing here knows about moles, drawing or language.

import { shuffle } from './ionic.ts';

/** A unit is any word, such as "g" or "mol NH3". "mol/L" is a unit on top and one below. A plain number has the unit "". */
export interface Quantity {
  n: number;
  unit: string;
}

/** One conversion factor, written as a fraction. */
export interface Factor {
  top: Quantity;
  bottom: Quantity;
  /** Set when the two amounts are not equal, so the factor is wrong even if its units cancel: the name of the mistake. */
  slip?: string;
}

export interface Conversion {
  start: Quantity;
  /** The unit asked for. */
  want: string;
  /** The factors on offer, right and wrong. */
  factors: readonly Factor[];
  /** The ones that solve it, in order, by their place in `factors`. */
  path: readonly number[];
}

export const factor = (a: number, unitA: string, b: number, unitB: string, slip?: string): Factor =>
  ({ top: { n: a, unit: unitA }, bottom: { n: b, unit: unitB }, ...(slip ? { slip } : {}) });

export const flip = (f: Factor): Factor => ({ ...f, top: f.bottom, bottom: f.top });

/** Drop the dust that decimals leave behind. */
export const tidy = (n: number): number => Number(n.toPrecision(10));

export const valueOf = (start: Quantity, factors: readonly Factor[]): number =>
  tidy(factors.reduce((v, f) => (v * f.top.n) / f.bottom.n, start.n));

// Units ----------------------------------------------------------------------

export interface Units {
  top: string[];
  bottom: string[];
}

const split = (unit: string): Units => {
  const [top = '', bottom = ''] = unit.split('/');
  return { top: top ? [top] : [], bottom: bottom ? [bottom] : [] };
};

/** Cancel every unit that is both on top and below. */
function cancel({ top, bottom }: Units): Units {
  const [up, down] = [[...top], [...bottom]];
  for (const u of top) {
    const at = down.indexOf(u);
    if (at < 0) continue;
    down.splice(at, 1);
    up.splice(up.indexOf(u), 1);
  }
  return { top: up, bottom: down };
}

function times(a: Units, f: Factor): Units {
  const [t, b] = [split(f.top.unit), split(f.bottom.unit)];
  return cancel({ top: [...a.top, ...t.top, ...b.bottom], bottom: [...a.bottom, ...t.bottom, ...b.top] });
}

/** What is left after the units cancel. */
export const unitsLeft = (start: Quantity, factors: readonly Factor[]): Units => factors.reduce(times, split(start.unit));

const same = (a: Units, b: Units): boolean => [...a.top].sort().join() === [...b.top].sort().join() && [...a.bottom].sort().join() === [...b.bottom].sort().join();

/** Which amounts have a unit that cancels: the start first, then the top and bottom of each factor. */
export function struck(start: Quantity, factors: readonly Factor[]): boolean[] {
  const spots = [{ unit: start.unit, up: true }, ...factors.flatMap((f) => [{ unit: f.top.unit, up: true }, { unit: f.bottom.unit, up: false }])];
  const out = spots.map(() => false);
  spots.forEach((s, i) => {
    if (out[i] || !s.unit) return;
    const j = spots.findIndex((o, k) => k > i && !out[k] && o.unit === s.unit && o.up !== s.up);
    if (j > 0) out[i] = out[j] = true;
  });
  return out;
}

// The check ------------------------------------------------------------------

export type ChainMistake =
  | 'empty' // nothing chosen
  | 'slip' // a factor whose two amounts are not equal
  | 'flipped' // the right factor, upside down
  | 'noCancel' // the factor has nothing to do with the unit at hand
  | 'unfinished'; // everything cancels, but it is not yet the unit asked for

export interface ChainResult {
  ok: boolean;
  mistake?: ChainMistake;
  /** The factor the mistake is in. */
  at?: number;
  /** The units at the point of the mistake, or at the end. */
  left: Units;
}

/** The setup is right when the units left are the ones asked for, in whatever order the factors come. */
export function checkChain(c: Conversion, picks: readonly Factor[]): ChainResult {
  const left = unitsLeft(c.start, picks);
  if (picks.length === 0) return { ok: false, mistake: 'empty', left };
  const slip = picks.findIndex((f) => f.slip);
  if (slip >= 0) return { ok: false, mistake: 'slip', at: slip, left: unitsLeft(c.start, picks.slice(0, slip)) };
  if (same(left, split(c.want))) return { ok: true, left };
  let now = split(c.start.unit);
  for (const [at, f] of picks.entries()) {
    const [t, b] = [split(f.top.unit), split(f.bottom.unit)];
    const cancels = [...b.top, ...t.bottom].some((u) => now.top.includes(u)) || [...t.top, ...b.bottom].some((u) => now.bottom.includes(u));
    if (!cancels) return { ok: false, mistake: t.top.some((u) => now.top.includes(u)) ? 'flipped' : 'noCancel', at, left: now };
    now = times(now, f);
  }
  return { ok: false, mistake: 'unfinished', left };
}

/** Can these picks still become a right setup of at most `steps` factors? */
export function canFinish(c: Conversion, picks: readonly number[], steps: number): boolean {
  if (checkChain(c, picks.map((i) => c.factors[i]!)).ok) return true;
  return picks.length < steps && c.factors.some((_, i) => canFinish(c, [...picks, i], steps));
}

// The value ------------------------------------------------------------------

export type ValueMistake =
  | 'flipped' // multiplied where the setup divides, or the other way round
  | 'stopped' // the value after the first step
  | 'tens' // off by a power of ten
  | 'double'; // off by a factor of two

export interface ValueChoice {
  n: number;
  mistake?: ValueMistake;
}

/** The right value and three wrong ones, each from a mistake a student could make. */
export function valueChoices(c: Conversion, rng: () => number): ValueChoice[] {
  const steps = c.path.map((i) => c.factors[i]!);
  const right = valueOf(c.start, steps);
  const out: ValueChoice[] = [{ n: right }];
  const add = (n: number, mistake: ValueMistake): void => {
    if (out.length < 4 && out.every((o) => numberText(o.n) !== numberText(n))) out.push({ n: tidy(n), mistake });
  };
  for (const i of steps.keys()) add(valueOf(c.start, steps.map((f, k) => (k === i ? flip(f) : f))), 'flipped');
  if (steps.length > 1) add(valueOf(c.start, steps.slice(0, 1)), 'stopped');
  const tens = shuffle([right * 10, right / 10], rng);
  for (const n of tens) add(n, 'tens');
  add(right * 2, 'double');
  add(right / 2, 'double');
  return shuffle(out, rng);
}

// Writing --------------------------------------------------------------------

/** 4 digits at most, and powers of ten for very large and very small numbers. */
function parts(n: number): { m: string; e: number } {
  const [m, e] = n.toExponential(3).split('e') as [string, string];
  const size = Number(e);
  return size >= 5 || size <= -4 ? { m: String(Number(m)), e: size } : { m: String(Number(n.toPrecision(4))), e: 0 };
}

const minus = (e: number): string => String(e).replace('-', '−');

export function numberHtml(n: number): string {
  const { m, e } = parts(n);
  return e ? `${m} × 10<sup>${minus(e)}</sup>` : m;
}

/** The same number without markup, to compare and for screen readers. */
export function numberText(n: number): string {
  const { m, e } = parts(n);
  return e ? `${m} × 10^${minus(e)}` : m;
}

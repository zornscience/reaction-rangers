// The chemistry. No drawing and no display text beyond names, so every rule
// here can be tested on its own.

export type Particle = 'p' | 'n' | 'e';
export type Lang = 'en' | 'es';
export type Counts = Record<Particle, number>;

export interface Element {
  z: number;
  symbol: string;
  name: Record<Lang, string>;
  /** Average atomic mass, rounded to a whole number. Used only to recognise the "used the average" mistake. */
  avg: number;
  /** Column of the eight-column table (groups 1, 2 and 13 to 18), from 0, and its period. */
  col: number;
  row: number;
  /** Name of its anion, for the elements the game turns into one. */
  anion?: Record<Lang, string>;
}

const el = (
  z: number, symbol: string, en: string, es: string, avg: number, row: number, col: number, anion?: [string, string],
): Element => ({
  z, symbol, name: { en, es }, avg, row, col, ...(anion ? { anion: { en: anion[0], es: anion[1] } } : {}),
});

export const ELEMENTS: readonly Element[] = [
  el(1, 'H', 'hydrogen', 'hidrógeno', 1, 1, 0),
  el(2, 'He', 'helium', 'helio', 4, 1, 7),
  el(3, 'Li', 'lithium', 'litio', 7, 2, 0),
  el(4, 'Be', 'beryllium', 'berilio', 9, 2, 1),
  el(5, 'B', 'boron', 'boro', 11, 2, 2),
  el(6, 'C', 'carbon', 'carbono', 12, 2, 3),
  el(7, 'N', 'nitrogen', 'nitrógeno', 14, 2, 4, ['nitride', 'nitruro']),
  el(8, 'O', 'oxygen', 'oxígeno', 16, 2, 5, ['oxide', 'óxido']),
  el(9, 'F', 'fluorine', 'flúor', 19, 2, 6, ['fluoride', 'fluoruro']),
  el(10, 'Ne', 'neon', 'neón', 20, 2, 7),
  el(11, 'Na', 'sodium', 'sodio', 23, 3, 0),
  el(12, 'Mg', 'magnesium', 'magnesio', 24, 3, 1),
  el(13, 'Al', 'aluminum', 'aluminio', 27, 3, 2),
  el(14, 'Si', 'silicon', 'silicio', 28, 3, 3),
  el(15, 'P', 'phosphorus', 'fósforo', 31, 3, 4, ['phosphide', 'fosfuro']),
  el(16, 'S', 'sulfur', 'azufre', 32, 3, 5, ['sulfide', 'sulfuro']),
  el(17, 'Cl', 'chlorine', 'cloro', 35, 3, 6, ['chloride', 'cloruro']),
  el(18, 'Ar', 'argon', 'argón', 40, 3, 7),
  el(19, 'K', 'potassium', 'potasio', 39, 4, 0),
  el(20, 'Ca', 'calcium', 'calcio', 40, 4, 1),
];

/** The element with this many protons, if it is one of the first twenty. */
export const elementFor = (z: number): Element | undefined => ELEMENTS[z - 1];

export interface Target {
  z: number;
  /** Mass number. */
  a: number;
  /** 0 for a neutral atom. */
  charge: number;
}

/** The counts that build a target. */
export function solve(t: Target): Counts {
  return { p: t.z, n: t.a - t.z, e: t.z - t.charge };
}

/** "2+", "1−", or "" for a neutral atom. Number first, then the sign. */
export function chargeText(charge: number): string {
  return charge === 0 ? '' : `${Math.abs(charge)}${charge > 0 ? '+' : '−'}`;
}

/** The charge as it is written on a symbol, where a 1 is left out: Na+, Mg2+. */
export function chargeOnSymbol(charge: number): string {
  return Math.abs(charge) === 1 ? (charge > 0 ? '+' : '−') : chargeText(charge);
}

/** Radioactive forms among the targets (all the others are stable). */
const RADIOACTIVE = new Set(['1-3', '6-14']);
export const isRadioactive = (t: Target): boolean => RADIOACTIVE.has(`${t.z}-${t.a}`);

export const formId = (t: Target): string => `${t.z}-${t.a}-${t.charge}`;

/**
 * What went wrong, as the mistake a student most likely made. The order
 * matters: protons first, because they decide the element.
 */
export type Mistake =
  | 'protonsForCharge' // changed the protons to make the charge
  | 'protons'
  | 'neutronsMass' // used the mass number as the neutrons
  | 'neutronsAverage' // used the average atomic mass, not this isotope's mass number
  | 'neutrons'
  | 'leftNeutral' // an ion with as many electrons as protons
  | 'signReversed' // added electrons for a cation, or removed them for an anion
  | 'electrons';

export interface CheckResult {
  ok: boolean;
  wrong: Particle[];
  mistake?: Mistake;
}

export function check(t: Target, have: Counts): CheckResult {
  const need = solve(t);
  const wrong = (['p', 'n', 'e'] as const).filter((k) => have[k] !== need[k]);
  return wrong.length === 0 ? { ok: true, wrong } : { ok: false, wrong, mistake: diagnose(t, have, need) };
}

function diagnose(t: Target, have: Counts, need: Counts): Mistake {
  if (have.p !== need.p) {
    return t.charge !== 0 && have.e === t.z && have.p - have.e === t.charge ? 'protonsForCharge' : 'protons';
  }
  if (have.n !== need.n) {
    if (have.n === t.a) return 'neutronsMass';
    const avg = elementFor(t.z)!.avg;
    return avg !== t.a && have.n === avg - t.z ? 'neutronsAverage' : 'neutrons';
  }
  if (t.charge !== 0 && have.e === t.z) return 'leftNeutral';
  if (t.charge !== 0 && have.e === t.z + t.charge) return 'signReversed';
  return 'electrons';
}

/** Electrons in each energy level for the atom picture: 2, 8, 8, then the rest. */
export function levels(electrons: number): number[] {
  const out: number[] = [];
  let left = electrons;
  for (const cap of [2, 8, 8]) {
    if (left <= 0) return out;
    out.push(Math.min(cap, left));
    left -= cap;
  }
  if (left > 0) out.push(left);
  return out;
}

export type StageId = 'neutral' | 'isotopes' | 'ions' | 'symbols';

export interface Stage {
  id: StageId;
  /** One target is picked from each pool, in order, so every run is about the same length. */
  pools: readonly (readonly Target[])[];
  /** Seconds between drops, and how fast they fall in pixels per second. */
  every: number;
  fall: number;
  /** Seconds between sparks. 0 for none. */
  spark: number;
  /** Start from the finished neutral atom, with the nucleus locked. */
  startNeutral?: boolean;
}

const T = (z: number, a: number, charge = 0): Target => ({ z, a, charge });

export const STAGES: readonly Stage[] = [
  {
    id: 'neutral',
    every: 0.85, fall: 62, spark: 0,
    pools: [[T(1, 1), T(2, 4)], [T(3, 7), T(4, 9)], [T(5, 11), T(6, 12)], [T(7, 14)], [T(8, 16)]],
  },
  {
    id: 'isotopes',
    every: 0.78, fall: 68, spark: 7,
    pools: [
      [T(1, 2), T(1, 3), T(2, 3)],
      [T(3, 6), T(5, 10)],
      [T(6, 13), T(6, 14)],
      [T(7, 15), T(8, 18), T(8, 17)],
      [T(10, 22), T(12, 26), T(12, 25)],
    ],
  },
  {
    id: 'ions',
    every: 0.75, fall: 72, spark: 2.6, startNeutral: true,
    pools: [
      [T(11, 23, 1), T(3, 7, 1), T(19, 39, 1)],
      [T(9, 19, -1), T(17, 35, -1)],
      [T(12, 24, 2), T(20, 40, 2)],
      [T(8, 16, -2), T(16, 32, -2)],
      [T(13, 27, 3), T(7, 14, -3), T(15, 31, -3)],
    ],
  },
  {
    id: 'symbols',
    every: 0.7, fall: 76, spark: 5.5,
    pools: [
      [T(3, 7, 1), T(4, 9, 2)],
      [T(9, 19, -1), T(8, 16, -2)],
      [T(11, 23, 1), T(12, 24, 2)],
      [T(13, 27, 3), T(16, 32, -2), T(17, 37, -1)],
      [T(18, 40), T(19, 39, 1), T(20, 40, 2)],
    ],
  },
];

export function pickTargets(stage: Stage, rng: () => number): Target[] {
  return stage.pools.map((pool) => pool[Math.floor(rng() * pool.length)]!);
}

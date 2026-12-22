// Bond Forest's chemistry: molecules with one central atom, their Lewis
// structures, shapes and polarity, and the names of binary molecular compounds.
// Follows ZornScience lessons 4.1 to 4.5. No drawing and no sentences here.

import { shuffle } from './ionic.ts';

// Atoms and molecules ----------------------------------------------------------

/** Valence electrons and Pauling electronegativity. */
export const ATOMS: Record<string, { valence: number; en: number }> = {
  H: { valence: 1, en: 2.2 }, B: { valence: 3, en: 2.04 }, C: { valence: 4, en: 2.55 }, N: { valence: 5, en: 3.04 }, O: { valence: 6, en: 3.44 }, F: { valence: 7, en: 3.98 },
  Si: { valence: 4, en: 1.9 }, P: { valence: 5, en: 2.19 }, S: { valence: 6, en: 2.58 }, Cl: { valence: 7, en: 3.16 }, Br: { valence: 7, en: 2.96 }, I: { valence: 7, en: 2.66 },
};

export interface Molecule {
  /** The formula, such as "CH2O". */
  id: string;
  /** The central atom, or the first of two. */
  center: string;
  /** The other atoms, left to right as they are drawn. */
  outer: readonly string[];
  /** Shared pairs in each bond, in the order of `outer`. */
  bonds: readonly number[];
  /** Lone pairs on the center, and on each outer atom. */
  lone: number;
  outerLone: readonly number[];
}

/** "O 2 H1 H1": the center, its lone pairs, then each outer atom with its bond. Outer atoms other than H fill up to 8. */
function mol(id: string, spec: string): Molecule {
  const [center, lone, ...rest] = spec.split(' ') as [string, string, ...string[]];
  const outer = rest.map((r) => r.slice(0, -1));
  const bonds = rest.map((r) => Number(r.slice(-1)));
  return { id, center, outer, bonds, lone: Number(lone), outerLone: outer.map((s, i) => (s === 'H' ? 0 : 4 - bonds[i]!)) };
}

export const MOLECULES: readonly Molecule[] = [
  mol('H2', 'H 0 H1'), mol('HF', 'H 0 F1'), mol('HCl', 'H 0 Cl1'), mol('HBr', 'H 0 Br1'), mol('HI', 'H 0 I1'),
  mol('F2', 'F 3 F1'), mol('Cl2', 'Cl 3 Cl1'), mol('Br2', 'Br 3 Br1'), mol('O2', 'O 2 O2'), mol('N2', 'N 1 N3'),
  mol('H2O', 'O 2 H1 H1'), mol('H2S', 'S 2 H1 H1'), mol('OF2', 'O 2 F1 F1'), mol('SCl2', 'S 2 Cl1 Cl1'),
  mol('CO2', 'C 0 O2 O2'), mol('CS2', 'C 0 S2 S2'), mol('HCN', 'C 0 H1 N3'), mol('SO2', 'S 1 O2 O1'), mol('O3', 'O 1 O2 O1'),
  mol('NH3', 'N 1 H1 H1 H1'), mol('PH3', 'P 1 H1 H1 H1'), mol('NF3', 'N 1 F1 F1 F1'), mol('PCl3', 'P 1 Cl1 Cl1 Cl1'), mol('PF3', 'P 1 F1 F1 F1'),
  mol('BF3', 'B 0 F1 F1 F1'), mol('BCl3', 'B 0 Cl1 Cl1 Cl1'), mol('CH2O', 'C 0 H1 O2 H1'), mol('COCl2', 'C 0 Cl1 O2 Cl1'),
  mol('CH4', 'C 0 H1 H1 H1 H1'), mol('SiH4', 'Si 0 H1 H1 H1 H1'), mol('CF4', 'C 0 F1 F1 F1 F1'), mol('CCl4', 'C 0 Cl1 Cl1 Cl1 Cl1'), mol('SiCl4', 'Si 0 Cl1 Cl1 Cl1 Cl1'),
  mol('CH3F', 'C 0 H1 F1 H1 H1'), mol('CH3Cl', 'C 0 H1 Cl1 H1 H1'), mol('CH2Cl2', 'C 0 H1 Cl1 Cl1 H1'), mol('CHCl3', 'C 0 Cl1 H1 Cl1 Cl1'),
];
const byId = new Map(MOLECULES.map((m) => [m.id, m]));

export const atomsOf = (m: Molecule): string[] => [m.center, ...m.outer];
export const valence = (m: Molecule): number => atomsOf(m).reduce((s, a) => s + ATOMS[a]!.valence, 0);
const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

// Shape ------------------------------------------------------------------------

export const SHAPES = ['linear', 'planar', 'bent', 'tetrahedral', 'pyramidal'] as const;
export type Shape = (typeof SHAPES)[number];

/** The VSEPR chart: bond groups and lone pairs on the central atom. A multiple bond is one group. */
export function shapeFor(groups: number, lone: number): Shape | null {
  const chart: Record<string, Shape> = { '2,0': 'linear', '3,0': 'planar', '2,1': 'bent', '4,0': 'tetrahedral', '3,1': 'pyramidal', '2,2': 'bent' };
  return chart[`${groups},${lone}`] ?? null;
}
export const shapeOf = (m: Molecule): Shape => shapeFor(m.outer.length, m.lone) ?? 'linear';

/** Lone pairs push the angle below 120 or 109.5. How far below differs from molecule to molecule, so the game does not ask. */
export const ANGLES = ['180', '120', 'under120', '109', 'under109'] as const;
export type Angle = (typeof ANGLES)[number];
export function angleOf(m: Molecule): Angle {
  const all = m.outer.length + m.lone;
  return all === 2 ? '180' : all === 3 ? (m.lone ? 'under120' : '120') : m.lone ? 'under109' : '109';
}

// Polarity ---------------------------------------------------------------------

/** Below this difference a bond counts as nonpolar. */
export const POLAR_FROM = 0.5;
/** How the electronegativities of a bond compare: the difference, and where the electrons are pulled. */
export function pull(m: Molecule, bond: number): { diff: number; to: 'none' | 'outer' | 'center' } {
  const [c, o] = [ATOMS[m.center]!.en, ATOMS[m.outer[bond]!]!.en];
  const diff = Math.round(Math.abs(c - o) * 100) / 100;
  return { diff, to: diff < POLAR_FROM ? 'none' : o > c ? 'outer' : 'center' };
}

export const REASONS = ['noPulls', 'cancel', 'oneBond', 'lonePairs', 'different'] as const;
export type Reason = (typeof REASONS)[number];
export function polarity(m: Molecule): { polar: boolean; reason: Reason } {
  if (m.bonds.every((_, i) => pull(m, i).to === 'none')) return { polar: false, reason: 'noPulls' };
  if (m.outer.length === 1) return { polar: true, reason: 'oneBond' };
  if (m.lone > 0) return { polar: true, reason: 'lonePairs' };
  return new Set(m.outer).size > 1 ? { polar: true, reason: 'different' } : { polar: false, reason: 'cancel' };
}

// Names ------------------------------------------------------------------------

export interface Compound {
  id: string;
  a: string;
  n: number;
  b: string;
  m: number;
}
const cmp = (id: string): Compound => {
  const [, a, n, b, m] = /^([A-Z][a-z]?)(\d*)([A-Z][a-z]?)(\d*)$/.exec(id)!;
  return { id, a: a!, n: Number(n || 1), b: b!, m: Number(m || 1) };
};
const list = (ids: string): Compound[] => ids.split(' ').map(cmp);

// The stages -------------------------------------------------------------------

export type ForestStageId = 'lewis' | 'shapes' | 'polarity' | 'covalentNames';
export type ForestTarget =
  | { id: string; kind: 'lewis' | 'shapes' | 'polarity'; mol: Molecule }
  | { id: string; kind: 'covalentNames'; cmp: Compound; to: 'name' | 'formula' };

export interface ForestStage {
  id: ForestStageId;
  /** Seconds until the sun is down, from the first piece placed. */
  dusk: number;
  /** Seconds between burrs, or 0 for none. */
  burr: number;
  /** One target is drawn from each. The first and last keep their places. */
  pools: readonly (readonly string[])[];
}

const ids = (text: string): string[] => text.split(' ');
export const FOREST_STAGES: readonly ForestStage[] = [
  {
    id: 'lewis', dusk: 70, burr: 0,
    pools: [ids('H2 HF HCl HBr HI'), ids('H2O H2S NH3 PH3 CH4 SiH4'), ids('F2 Cl2 Br2 OF2 CH3F CH3Cl'), ids('O2 N2 CH2O'), ids('CO2 CS2 HCN')],
  },
  {
    id: 'shapes', dusk: 45, burr: 7,
    pools: [ids('CH4 SiH4 CF4 CCl4 SiCl4'), ids('CO2 CS2 HCN'), ids('NH3 PH3 NF3 PCl3 PF3'), ids('BF3 BCl3 CH2O COCl2 CH3F CHCl3'), ids('H2O H2S OF2 SCl2 SO2 O3')],
  },
  {
    // Molecules where the 0.5 rule and the measured polarity disagree (H2S, PH3, HI, HCN, O3) are left out.
    id: 'polarity', dusk: 55, burr: 6.5,
    pools: [ids('HF HCl HBr Cl2 N2 O2'), ids('CO2 CS2 BF3 BCl3'), ids('H2O NH3 OF2 SCl2 NF3 PCl3 SO2'), ids('CH4 SiH4 CCl4 CF4 SiCl4'), ids('CH3F CH3Cl CH2Cl2 CHCl3 CH2O COCl2')],
  },
  {
    id: 'covalentNames', dusk: 45, burr: 6,
    pools: [ids('CO CO2 SO2 SO3 NO NO2 CS2'), ids('CCl4 CF4 PCl3 BF3 NF3 PBr3 SCl2 OF2 SiCl4'), ids('N2O Cl2O N2O3 S2Cl2 P4S3 ICl'), ids('SF4 SF6 PCl5 PF5 IF5 IF7'), ids('N2O4 N2O5 P4O10 P4O6 Cl2O7')],
  },
];

export const COMPOUNDS: readonly Compound[] = list(FOREST_STAGES[3]!.pools.flat().join(' '));

export function target(stage: ForestStageId, id: string, to: 'name' | 'formula' = 'name'): ForestTarget {
  if (stage === 'covalentNames') return { id, kind: stage, cmp: COMPOUNDS.find((c) => c.id === id)!, to };
  return { id, kind: stage, mol: byId.get(id)! };
}
/** Everything a stage can ask. Names go both ways. */
export const stageTargets = (st: ForestStage): ForestTarget[] => st.pools.flat().flatMap((id) => (st.id === 'covalentNames' ? [target(st.id, id), target(st.id, id, 'formula')] : [target(st.id, id)]));

/** Five targets, easiest first and hardest last. The middle three change places. */
export function pickTargets(stage: ForestStage, rng: () => number): ForestTarget[] {
  const [first, ...rest] = stage.pools.map((p) => p[Math.floor(rng() * p.length)]!);
  const last = rest.pop()!;
  // Two of the middle names are turned round: the name is given, and the formula is built.
  const middle = shuffle(rest.map((id, i) => target(stage.id, id, i === 0 ? 'name' : 'formula')), rng);
  return [target(stage.id, first!), ...middle, target(stage.id, last)];
}

/** Every formula that can be collected, once each. */
export const ALL_GROWN: readonly { id: string }[] = [...new Set(FOREST_STAGES.flatMap((s) => s.pools.flat()))].map((id) => ({ id }));

// What Mr. Zorn can change ----------------------------------------------------------

/** One stump: what it changes, its first value and its range. A dial goes round, anything else counts up and down. */
export interface Slot {
  part: 'atom' | 'bond' | 'center' | 'groups' | 'lone' | 'shape' | 'pull' | 'whole' | 'first' | 'second';
  /** Which outer atom or bond. */
  i: number;
  min: number;
  max: number;
  dial: boolean;
}

const slot = (part: Slot['part'], i: number, max: number, dial = false, min = 0): Slot => ({ part, i, min, max, dial });

export function slotsFor(t: ForestTarget): Slot[] {
  if (t.kind === 'covalentNames') {
    const min = t.to === 'formula' ? 1 : 0;
    return [slot('first', 0, 10, false, min), slot('second', 0, 10, false, min)];
  }
  const n = t.mol.outer.length;
  if (t.kind === 'shapes') return [slot('groups', 0, 6), slot('lone', 0, 4), slot('shape', 0, SHAPES.length, true)];
  if (t.kind === 'polarity') return [...t.mol.outer.map((_, i) => slot('pull', i, 2, true)), slot('whole', 0, 2, true)];
  // Left to right as drawn, so the stumps run in the order of the picture.
  const arm = (i: number): Slot[] => [slot('atom', i, 4), slot('bond', i, 3)];
  const center = slot('center', 0, 4);
  if (n === 1) return [center, slot('bond', 0, 3), slot('atom', 0, 4)];
  const left = Math.ceil(n / 2);
  return [...t.mol.outer.flatMap((_, i) => (i < left ? arm(i) : [])), center, ...t.mol.outer.flatMap((_, i) => (i < left ? [] : arm(i).reverse()))];
}

/** The values that are right, in the order of the slots. */
export function answerFor(t: ForestTarget): number[] {
  return slotsFor(t).map(({ part, i }) => {
    if (t.kind === 'covalentNames') return part === 'second' ? t.cmp.m : t.to === 'name' && t.cmp.n === 1 ? 0 : t.cmp.n;
    const { mol: m } = t;
    switch (part) {
      case 'atom': return m.outerLone[i]!;
      case 'bond': return m.bonds[i]!;
      case 'groups': return m.outer.length;
      case 'shape': return SHAPES.indexOf(shapeOf(m)) + 1;
      case 'pull': return ['none', 'outer', 'center'].indexOf(pull(m, i).to);
      case 'whole': return polarity(m).polar ? 2 : 1;
      default: return m.lone;
    }
  });
}

/** The pairs of a Lewis structure as built so far. */
export interface Built {
  lone: number;
  outerLone: number[];
  bonds: number[];
}
export function built(m: Molecule, vals: readonly number[]): Built {
  const out: Built = { lone: 0, outerLone: m.outer.map(() => 0), bonds: m.outer.map(() => 0) };
  slotsFor({ id: m.id, kind: 'lewis', mol: m }).forEach(({ part, i }, k) => {
    if (part === 'center') out.lone = vals[k]!;
    else if (part === 'bond') out.bonds[i] = vals[k]!;
    else out.outerLone[i] = vals[k]!;
  });
  return out;
}
export const electronsUsed = (b: Built): number => 2 * (b.lone + sum(b.outerLone) + sum(b.bonds));

// The check --------------------------------------------------------------------

export type ForestMistake =
  // Lewis structures
  | 'noBond' | 'hydrogen' | 'tooMany' | 'tooFew' | 'centerShort' | 'atomShort' | 'atomOver' | 'lopsided'
  // Shapes
  | 'noShape' | 'ignoredLone' | 'outerLone' | 'loneCount' | 'multiple' | 'loneShape' | 'loneAsBond' | 'groupCount' | 'electronShape' | 'shape'
  // Polarity
  | 'smallDifference' | 'missedPull' | 'backwards' | 'noVerdict' | 'noPulls' | 'cancel' | 'oneBond' | 'lonePairs' | 'different'
  // Names
  | 'monoFirst' | 'noSecond' | 'missedFirst' | 'reduced' | 'swapped' | 'count';

export interface ForestResult {
  ok: boolean;
  mistake?: ForestMistake;
  /** The atom or bond that shows the mistake: 0 is the center, 1 the first outer atom or its bond. */
  at?: number;
}
const wrong = (mistake: ForestMistake, at?: number): ForestResult => (at === undefined ? { ok: false, mistake } : { ok: false, mistake, at });

export function checkForest(t: ForestTarget, vals: readonly number[]): ForestResult {
  switch (t.kind) {
    case 'lewis': return checkLewis(t.mol, built(t.mol, vals));
    case 'shapes': return checkShape(t.mol, vals);
    case 'polarity': return checkPolarity(t.mol, vals);
    case 'covalentNames': return checkName(t.cmp, t.to, vals);
  }
}

/** Electrons around each atom: its lone pairs and every pair it shares. */
export const around = (b: Built): number[] => [2 * (b.lone + sum(b.bonds)), ...b.bonds.map((n, i) => 2 * (n + b.outerLone[i]!))];

function checkLewis(m: Molecule, b: Built): ForestResult {
  const open = b.bonds.indexOf(0);
  if (open >= 0) return wrong('noBond', open + 1);
  const has = around(b);
  const atoms = atomsOf(m);
  const h = atoms.findIndex((a, i) => a === 'H' && has[i]! > 2);
  if (h >= 0) return wrong('hydrogen', h);
  const used = electronsUsed(b);
  if (used !== valence(m)) return wrong(used > valence(m) ? 'tooMany' : 'tooFew');
  const over = atoms.findIndex((a, i) => a !== 'H' && has[i]! > 8);
  if (over >= 0) return wrong('atomOver', over);
  const short = atoms.findIndex((a, i) => a !== 'H' && has[i]! < 8);
  if (short >= 0) return wrong(short === 0 && m.outer.length > 1 ? 'centerShort' : 'atomShort', short);
  // O≡C–O also has 16 electrons and full octets, but one pair should come from each side.
  return b.bonds.every((n, i) => n === m.bonds[i]) ? { ok: true } : wrong('lopsided');
}

function checkShape(m: Molecule, [groups, lone, dial]: readonly number[]): ForestResult {
  const shape = SHAPES[dial! - 1];
  if (!shape) return wrong('noShape');
  if (lone! < m.lone) return wrong('ignoredLone');
  if (lone! > m.lone) return wrong(sum(m.outerLone) > 0 ? 'outerLone' : 'loneCount');
  const n = m.outer.length;
  if (groups !== n) return wrong(groups === sum(m.bonds) ? 'multiple' : groups === n + m.lone ? 'loneAsBond' : 'groupCount');
  if (shape === shapeOf(m)) return { ok: true };
  if (m.lone > 0 && shape === shapeFor(n, 0)) return wrong('loneShape');
  return wrong(m.lone > 0 && shape === shapeFor(n + m.lone, 0) ? 'electronShape' : 'shape');
}

function checkPolarity(m: Molecule, vals: readonly number[]): ForestResult {
  const right = m.outer.map((_, i) => ['none', 'outer', 'center'].indexOf(pull(m, i).to));
  const find = (bad: (v: number, r: number) => boolean): number => right.findIndex((r, i) => bad(vals[i]!, r)) + 1;
  const small = find((v, r) => r === 0 && v !== 0);
  if (small) return wrong('smallDifference', small);
  const missed = find((v, r) => r !== 0 && v === 0);
  if (missed) return wrong('missedPull', missed);
  const back = find((v, r) => v !== r);
  if (back) return wrong('backwards', back);
  const verdict = vals[right.length]!;
  if (verdict === 0) return wrong('noVerdict');
  const { polar, reason } = polarity(m);
  return polar === (verdict === 2) ? { ok: true } : wrong(reason);
}

function checkName(c: Compound, to: 'name' | 'formula', [a, b]: readonly number[]): ForestResult {
  const first = to === 'name' && c.n === 1 ? 0 : c.n;
  if (a === first && b === c.m) return { ok: true };
  if (to === 'name' && b === 0) return wrong('noSecond');
  const x = Math.max(1, a!);
  if (x < c.n && x * c.m === b! * c.n) return wrong('reduced');
  if (to === 'name' && c.n === 1 && a === 1) return wrong('monoFirst');
  if (to === 'name' && c.n > 1 && a === 0) return wrong('missedFirst');
  return wrong(c.n !== c.m && x === c.m && b === c.n ? 'swapped' : 'count');
}

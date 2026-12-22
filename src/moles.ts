// The chemistry of Mole Mines: atomic masses, molar mass, the mole map, mole
// ratios and the stages. The conversions themselves are in convert.ts. No
// drawing and no sentences.

import type { Lang } from './chem.ts';
import { WHOLE_MASSES } from './config.ts';
import { factor, tidy, type Conversion } from './convert.ts';
import { ALL_EQUATIONS, contents, type Equation } from './equations.ts';
import { shuffle } from './ionic.ts';

// Molar mass ------------------------------------------------------------------

export const AVOGADRO = 6.02e23;

/** Atomic masses to two decimal places, as in lesson 6.1. The game rounds them while WHOLE_MASSES is true. */
export const ATOMIC_MASS: Readonly<Record<string, number>> = {
  H: 1.01, He: 4.00, C: 12.01, N: 14.01, O: 16.00, F: 19.00, Na: 22.99, Mg: 24.31, Al: 26.98, S: 32.06, Cl: 35.45, K: 39.10, Ca: 40.08, Fe: 55.85, Cu: 63.55, Zn: 65.38,
};

export const atomMass = (symbol: string): number => (WHOLE_MASSES ? Math.round(ATOMIC_MASS[symbol]!) : ATOMIC_MASS[symbol]!);

const add = (formula: string, mass: (s: string) => number): number => tidy([...contents(formula)].reduce((sum, [s, n]) => sum + mass(s) * n, 0));
/** The molar mass used in the game. */
export const molarMass = (formula: string): number => add(formula, atomMass);
/** The molar mass used in class, to two decimal places. */
export const classMass = (formula: string): number => add(formula, (s) => ATOMIC_MASS[s]!);

// Substances ------------------------------------------------------------------

/** What one particle of a substance is called: elements, covalent compounds, ionic compounds. */
export type ParticleKind = 'atoms' | 'molecules' | 'units';

export interface Substance {
  formula: string;
  kind: ParticleKind;
  name: Record<Lang, string>;
}

const list = (kind: ParticleKind, rows: Record<string, [string, string]>): [string, Substance][] =>
  Object.entries(rows).map(([formula, [en, es]]) => [formula, { formula, kind, name: { en, es } }]);

export const SUBSTANCES: ReadonlyMap<string, Substance> = new Map([
  ...list('atoms', { He: ['helium', 'helio'], C: ['carbon', 'carbono'], Al: ['aluminum', 'aluminio'], Fe: ['iron', 'hierro'] }),
  ...list('molecules', {
    H2O: ['water', 'agua'], CO2: ['carbon dioxide', 'dióxido de carbono'], NH3: ['ammonia', 'amoniaco'], CH4: ['methane', 'metano'], O2: ['oxygen gas', 'oxígeno gaseoso'],
    SO2: ['sulfur dioxide', 'dióxido de azufre'], H2O2: ['hydrogen peroxide', 'peróxido de hidrógeno'], C2H6: ['ethane', 'etano'], H2SO4: ['sulfuric acid', 'ácido sulfúrico'],
  }),
  ...list('units', {
    NaCl: ['sodium chloride', 'cloruro de sodio'], NaOH: ['sodium hydroxide', 'hidróxido de sodio'], MgO: ['magnesium oxide', 'óxido de magnesio'],
    CaCO3: ['calcium carbonate', 'carbonato de calcio'], NaNO3: ['sodium nitrate', 'nitrato de sodio'], CuO: ['copper(II) oxide', 'óxido de cobre(II)'],
    CuSO4: ['copper(II) sulfate', 'sulfato de cobre(II)'], MgSO4: ['magnesium sulfate', 'sulfato de magnesio'], CaSO4: ['calcium sulfate', 'sulfato de calcio'],
    Fe2O3: ['iron(III) oxide', 'óxido de hierro(III)'], Al2O3: ['aluminum oxide', 'óxido de aluminio'], Na2CO3: ['sodium carbonate', 'carbonato de sodio'],
    K2CO3: ['potassium carbonate', 'carbonato de potasio'], CaF2: ['calcium fluoride', 'fluoruro de calcio'],
    'Mg(OH)2': ['magnesium hydroxide', 'hidróxido de magnesio'], 'Ca(OH)2': ['calcium hydroxide', 'hidróxido de calcio'], 'Cu(OH)2': ['copper(II) hydroxide', 'hidróxido de cobre(II)'],
    'Fe(OH)2': ['iron(II) hydroxide', 'hidróxido de hierro(II)'], 'Fe(OH)3': ['iron(III) hydroxide', 'hidróxido de hierro(III)'], 'Al(OH)3': ['aluminum hydroxide', 'hidróxido de aluminio'],
    'Ca(NO3)2': ['calcium nitrate', 'nitrato de calcio'], 'Mg(NO3)2': ['magnesium nitrate', 'nitrato de magnesio'], 'Cu(NO3)2': ['copper(II) nitrate', 'nitrato de cobre(II)'],
    'Zn(NO3)2': ['zinc nitrate', 'nitrato de zinc'],
  }),
]);

// Tasks -----------------------------------------------------------------------

interface Base {
  id: string;
  /** What is added to the collection: a formula or an equation. */
  find: string;
}
/** Load the atoms of one formula. */
export interface CountTask extends Base {
  kind: 'mass';
  formula: string;
}
/** Convert an amount of one substance. */
export interface MoleTask extends Base {
  kind: 'mole';
  formula: string;
  conversion: Conversion;
}
/** Go from one substance to another with a balanced equation. */
export interface RatioTask extends Base {
  kind: 'ratio';
  eq: Equation;
  given: string;
  want: string;
  conversion: Conversion;
}
export type MineTask = CountTask | MoleTask | RatioTask;

const massTask = (formula: string): CountTask => ({ kind: 'mass', id: formula, find: formula, formula });

/** "2:H2O:g>mol" is 2 mol of water, given in grams. "p" stands for particles. */
function moleTask(id: string): MoleTask {
  const [moles, formula, way] = id.split(':') as [string, string, string];
  const { kind } = SUBSTANCES.get(formula)!;
  const mass = molarMass(formula);
  const amount: Record<string, { n: number; unit: string }> = {
    g: { n: tidy(Number(moles) * mass), unit: 'g' }, mol: { n: Number(moles), unit: 'mol' }, p: { n: tidy(Number(moles) * AVOGADRO), unit: kind },
  };
  const factors = [factor(1, 'mol', mass, 'g'), factor(mass, 'g', 1, 'mol'), factor(AVOGADRO, kind, 1, 'mol'), factor(1, 'mol', AVOGADRO, kind)];
  const path = { 'g>mol': [0], 'mol>g': [1], 'mol>p': [2], 'p>mol': [3], 'g>p': [0, 2], 'p>g': [3, 1] }[way]!;
  const [from, to] = way.split('>') as [string, string];
  return { kind: 'mole', id, find: formula, formula, conversion: { start: amount[from]!, want: amount[to]!.unit, factors, path } };
}

/** The first subscript in a formula, which is easy to mistake for a coefficient. */
const subscript = (f: string): number => Number(/\d/.exec(f)?.[0] ?? 1);

/** "N2+3H2>2NH3:6:H2:NH3" asks for the moles of NH3 from 6 mol of H2. */
function ratioTask(id: string): RatioTask {
  const [equation, moles, given, want] = id.split(':') as [string, string, string, string];
  const eq = ALL_EQUATIONS.find((e) => e.id === equation)!;
  const k = (f: string): number => eq.answer[eq.formulas.indexOf(f)]!;
  const [top, bottom] = [k(want), k(given)];
  const [st, sb] = [subscript(want), subscript(given)];
  const trap = st * bottom === sb * top ? factor(1, `mol ${want}`, 1, `mol ${given}`, 'coefficients') : factor(st, `mol ${want}`, sb, `mol ${given}`, 'subscripts');
  const factors = [factor(top, `mol ${want}`, bottom, `mol ${given}`), factor(bottom, `mol ${given}`, top, `mol ${want}`), factor(top, `g ${want}`, bottom, `g ${given}`, 'grams'), trap];
  return { kind: 'ratio', id, find: equation, eq, given, want, conversion: { start: { n: Number(moles), unit: `mol ${given}` }, want: `mol ${want}`, factors, path: [0] } };
}

/** The same task with its factors in another order, so a tunnel's place never gives it away. */
function mix(t: MineTask, rng: () => number): MineTask {
  if (t.kind === 'mass') return t;
  const { factors, path } = t.conversion;
  const order = shuffle([...factors.keys()], rng);
  return { ...t, conversion: { ...t.conversion, factors: order.map((i) => factors[i]!), path: path.map((i) => order.indexOf(i)) } };
}

// The atoms in the cart ----------------------------------------------------------

/** The elements of a formula, in the order they are written. */
export const elementsOf = (formula: string): string[] => [...contents(formula).keys()];
export const atomsOf = (formula: string): number[] => [...contents(formula).values()];

const noOutside = (f: string): string => f.replace(/\)\d+/g, ')1');
const lastOnly = (f: string): string => f.replace(/\((\w+?)([A-Z][a-z]?)(\d*)\)(\d+)/g, (_, a: string, b: string, n: string, k: string) => `${a}${b}${Number(n || 1) * Number(k)}`);
/** Every subscript ignored. */
const bare = (f: string): number[] => elementsOf(f).map((s) => (f.replace(/\d|[()]/g, '').match(/[A-Z][a-z]?/g) ?? []).filter((x) => x === s).length);

export type MassMistake =
  | 'empty'
  | 'subscripts' // one of each, whatever the formula says
  | 'parentheses' // the number outside the parentheses was left out, or used for the last element only
  | 'short'
  | 'over';

export interface MassResult {
  ok: boolean;
  mistake?: MassMistake;
  /** The elements with the wrong number of atoms, by place. */
  off: number[];
}

const equal = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((n, i) => n === b[i]);

export function checkAtoms(formula: string, have: readonly number[]): MassResult {
  const need = atomsOf(formula);
  const off = need.flatMap((n, i) => (n === have[i] ? [] : [i]));
  if (off.length === 0) return { ok: true, off };
  const mistake: MassMistake = have.every((n) => n === 0) ? 'empty'
    : formula.includes('(') && (equal(have, atomsOf(noOutside(formula))) || equal(have, atomsOf(lastOnly(formula)))) ? 'parentheses'
    : equal(have, bare(formula)) ? 'subscripts'
    : have[off[0]!]! < need[off[0]!]! ? 'short' : 'over';
  return { ok: false, mistake, off };
}

export interface MassChoice {
  n: number;
  mistake?: 'subscripts' | 'parentheses' | 'sum';
}

/** The molar mass and three wrong values. */
export function massChoices(formula: string, rng: () => number): MassChoice[] {
  const elements = elementsOf(formula);
  const total = (counts: readonly number[]): number => tidy(counts.reduce((s, n, i) => s + n * atomMass(elements[i]!), 0));
  const right = molarMass(formula);
  const out: MassChoice[] = [{ n: right }];
  const push = (n: number, mistake: MassChoice['mistake']): void => {
    if (out.length < 4 && n > 0 && out.every((o) => o.n !== n)) out.push({ n: tidy(n), mistake: mistake! });
  };
  if (formula.includes('(')) {
    push(total(atomsOf(noOutside(formula))), 'parentheses');
    push(total(atomsOf(lastOnly(formula))), 'parentheses');
  }
  push(total(bare(formula)), 'subscripts');
  for (const n of shuffle([right + 10, right - 10, right + 2], rng)) push(n, 'sum');
  return shuffle(out, rng);
}

// The stages -------------------------------------------------------------------

export type MineStageId = 'molarMass' | 'gramsMoles' | 'particles' | 'moleRatio';

export interface MineStage {
  id: MineStageId;
  /** Seconds between falling rocks, or 0 for none. */
  rock: number;
  /** Units cross themselves out as factors are chosen. In the later stages that starts after a miss. */
  guided: boolean;
  /** The most factors in one setup. */
  steps: number;
  /** One task is drawn from each. The first and last keep their places. */
  pools: readonly (readonly MineTask[])[];
}

const pool = <T>(make: (id: string) => T, ids: string): T[] => ids.trim().split(/\s+/).map(make);

export const MINE_STAGES: readonly MineStage[] = [
  {
    id: 'molarMass', rock: 0, guided: true, steps: 0,
    pools: [
      pool(massTask, 'H2O CO2 NH3 CH4 SO2'),
      pool(massTask, 'CaCO3 NaNO3 CuSO4 MgSO4 H2O2 C2H6 CaSO4'),
      pool(massTask, 'Fe2O3 Al2O3 Na2CO3 K2CO3 H2SO4 CaF2'),
      pool(massTask, 'Mg(OH)2 Ca(OH)2 Fe(OH)2 Cu(OH)2'),
      pool(massTask, 'Ca(NO3)2 Mg(NO3)2 Cu(NO3)2 Zn(NO3)2 Al(OH)3 Fe(OH)3'),
    ],
  },
  {
    id: 'gramsMoles', rock: 0, guided: true, steps: 1,
    pools: [
      pool(moleTask, '2:H2O:g>mol 2:CO2:g>mol 2:NaOH:g>mol 2:CaCO3:g>mol 3:C:g>mol 2:Fe:g>mol'),
      pool(moleTask, '3:H2O:mol>g 2:CO2:mol>g 2:NH3:mol>g 3:NaOH:mol>g 5:CaCO3:mol>g 2:Al:mol>g 5:He:mol>g'),
      pool(moleTask, '10:H2O:g>mol 5:CO2:g>mol 10:NH3:g>mol 3:CaCO3:g>mol 4:CH4:g>mol 2:Fe2O3:g>mol 3:O2:g>mol'),
      pool(moleTask, '0.5:CO2:mol>g 0.5:H2O:mol>g 0.5:CaCO3:mol>g 0.5:O2:mol>g 0.5:CuO:mol>g 0.5:NaOH:mol>g'),
      // Less than one molar mass, so less than one mole.
      pool(moleTask, '0.5:H2O:g>mol 0.5:CO2:g>mol 0.5:CaCO3:g>mol 0.5:O2:g>mol 0.5:Fe:g>mol 0.5:CH4:g>mol 0.5:MgO:g>mol'),
    ],
  },
  {
    id: 'particles', rock: 7, guided: false, steps: 2,
    pools: [
      pool(moleTask, '2:H2O:mol>p 3:CO2:mol>p 10:He:mol>p 5:Fe:mol>p 2:NaCl:mol>p 0.5:O2:mol>p'),
      pool(moleTask, '2:CO2:p>mol 0.5:Fe:p>mol 3:H2O:p>mol 10:C:p>mol 5:NaCl:p>mol 0.5:NH3:p>mol'),
      pool(moleTask, '2:H2O:g>p 2:CO2:g>p 2:NaOH:g>p 3:C:g>p 10:H2O:g>p 2:Fe:g>p 2:CaCO3:g>p'),
      pool(moleTask, '2:CaCO3:p>g 2:H2O:p>g 2:Fe:p>g 3:CO2:p>g 10:CH4:p>g 2:NaOH:p>g'),
      pool(moleTask, '0.5:H2O:g>p 0.5:CaCO3:g>p 0.5:CO2:g>p 0.5:H2O:p>g 0.5:Fe:p>g 0.5:CO2:p>g 0.5:MgO:p>g'),
    ],
  },
  {
    id: 'moleRatio', rock: 6, guided: false, steps: 1,
    pools: [
      pool(ratioTask, '2H2+O2>2H2O:2:O2:H2O 2Mg+O2>2MgO:3:O2:MgO 2Na+Cl2>2NaCl:3:Cl2:NaCl CH4+2O2>CO2+2H2O:2:CH4:H2O N2+3H2>2NH3:2:N2:NH3'),
      pool(ratioTask, '2H2+O2>2H2O:4:H2:O2 2Mg+O2>2MgO:6:Mg:O2 2H2O2>2H2O+O2:4:H2O2:O2 Zn+2HCl>ZnCl2+H2:4:HCl:H2 CH4+2O2>CO2+2H2O:6:O2:CO2 4Al+3O2>2Al2O3:4:Al:Al2O3'),
      pool(ratioTask, 'N2+3H2>2NH3:2:N2:H2 C3H8+5O2>3CO2+4H2O:2:C3H8:CO2 N2+3H2>2NH3:6:H2:N2 C3H8+5O2>3CO2+4H2O:9:CO2:C3H8 3Mg+N2>Mg3N2:6:Mg:N2'),
      pool(ratioTask, 'C3H8+5O2>3CO2+4H2O:2:C3H8:O2 C3H8+5O2>3CO2+4H2O:3:C3H8:H2O C3H8+5O2>3CO2+4H2O:10:O2:C3H8 C3H8+5O2>3CO2+4H2O:8:H2O:C3H8'),
      pool(ratioTask, 'N2+3H2>2NH3:6:H2:NH3 2KClO3>2KCl+3O2:4:KClO3:O2 4Al+3O2>2Al2O3:6:O2:Al2O3 4Al+3O2>2Al2O3:8:Al:O2 2Al+3Cl2>2AlCl3:6:Cl2:AlCl3'),
    ],
  },
];

/** Five tasks, easiest first and hardest last, with the tunnels in a new order. */
export function pickTasks(stage: MineStage, rng: () => number): MineTask[] {
  const [first, ...rest] = stage.pools.map((p) => p[Math.floor(rng() * p.length)]!);
  const last = rest.pop()!;
  return [first!, ...shuffle(rest, rng), last].map((t) => mix(t, rng));
}

export const ALL_TASKS: readonly MineTask[] = MINE_STAGES.flatMap((s) => s.pools.flat());
const finds = (ratio: boolean): string[] => [...new Set(ALL_TASKS.filter((t) => (t.kind === 'ratio') === ratio).map((t) => t.find))];
/** What can be collected: every substance weighed and every recipe used. */
export const ORES: readonly string[] = finds(false).sort((a, b) => molarMass(a) - molarMass(b));
export const RECIPES: readonly string[] = finds(true);
export const ALL_FINDS: readonly { id: string }[] = [...ORES, ...RECIPES].map((id) => ({ id }));

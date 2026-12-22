// The chemistry of Reaction Ridge: formulas, equations, atom counts, the five
// reaction types and the check. No drawing and no sentences, so every rule here
// can be tested alone.

import { shuffle } from './ionic.ts';

/** The most planks a pier holds. No equation here needs more than 6. */
export const STACK_MAX = 6;

export type ReactionType = 'synthesis' | 'decomposition' | 'single' | 'double' | 'combustion';
export const TYPES: readonly ReactionType[] = ['synthesis', 'decomposition', 'single', 'double', 'combustion'];

export interface Equation {
  /** The balanced equation as typed below, such as "2H2+O2>2H2O". */
  id: string;
  formulas: readonly string[];
  /** How many of the formulas are reactants. They come first. */
  left: number;
  /** The lowest whole-number coefficients. */
  answer: readonly number[];
  /** What to count: elements, and polyatomic ions that are unchanged on both sides. */
  units: readonly string[];
}

const POLY = ['NO3', 'SO4', 'PO4', 'CO3', 'OH'] as const;
const isPoly = (unit: string): boolean => (POLY as readonly string[]).includes(unit);

/** How many of each unit are in one formula. The ions in `whole` are counted as one unit. */
export function contents(formula: string, whole: readonly string[] = []): Map<string, number> {
  const out = new Map<string, number>();
  const add = (unit: string, n: number): void => void out.set(unit, (out.get(unit) ?? 0) + n);
  // A group in parentheses, a polyatomic ion written without them, or one element.
  for (const [, group, times, ion, symbol, n] of formula.matchAll(/\((\w+)\)(\d+)|(NO3|SO4|PO4|CO3|OH)(?![a-z\d])|([A-Z][a-z]?)(\d*)/g)) {
    const poly = group ?? ion;
    const many = Number(times ?? 1);
    if (poly && whole.includes(poly)) add(poly, many);
    else if (poly) for (const [, s, k] of poly.matchAll(/([A-Z][a-z]?)(\d*)/g)) add(s!, Number(k || 1) * many);
    else add(symbol!, Number(n || 1));
  }
  return out;
}

/** Read an equation typed as in the pools below. */
export const read = (id: string): Equation => {
  const sides = id.split('>').map((side) => side.split('+').map((term) => /^(\d*)(.+)$/.exec(term)!));
  const terms = sides.flat();
  const formulas = terms.map((t) => t[2]!);
  const left = sides[0]!.length;
  const whole = POLY.filter((p) => [formulas.slice(0, left), formulas.slice(left)].every((side) => side.some((f) => contents(f, [p]).has(p))));
  const units = [...new Set(formulas.flatMap((f) => [...contents(f, whole).keys()]))];
  // As in the lesson, H and O come last.
  const late = (u: string): number => (u === 'O' ? 2 : u === 'H' ? 1 : 0);
  units.sort((a, b) => late(a) - late(b));
  return { id, formulas, left, answer: terms.map((t) => Number(t[1] || 1)), units };
};

/** One of a unit in one formula of the equation: its count there, before the coefficient. */
export function each(eq: Equation, unit: string): number[] {
  return eq.formulas.map((f) => contents(f, eq.units.filter(isPoly)).get(unit) ?? 0);
}

export interface Row {
  unit: string;
  left: number;
  right: number;
}

/** The atom table: every unit counted on both sides. */
export function tally(eq: Equation, have: readonly number[]): Row[] {
  return eq.units.map((unit) => {
    const n = each(eq, unit).map((k, i) => k * have[i]!);
    const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);
    return { unit, left: sum(n.slice(0, eq.left)), right: sum(n.slice(eq.left)) };
  });
}

// The five types, by the lesson's decision chart: combustion is asked first. ---------

export function classify(eq: Equation): ReactionType {
  const [ins, outs] = [eq.formulas.slice(0, eq.left), eq.formulas.slice(eq.left)];
  if (ins.includes('O2') && outs.includes('CO2') && outs.includes('H2O')) return 'combustion';
  if (outs.length === 1) return 'synthesis';
  if (ins.length === 1) return 'decomposition';
  return ins.some((f) => contents(f).size === 1) ? 'single' : 'double';
}

// Writing ---------------------------------------------------------------------

/** A formula as HTML with real subscripts. */
export const formulaHtml = (f: string): string => f.replace(/\d+/g, '<sub>$&</sub>');

/** A coefficient of 1 is not written. */
export const termHtml = (f: string, n: number): string => `${n > 1 ? n : ''}${formulaHtml(f)}`;

export function equationHtml(eq: Equation, have: readonly number[] = eq.answer): string {
  const side = (from: number, to: number): string => eq.formulas.slice(from, to).map((f, i) => `<span class="nowrap">${termHtml(f, have[from + i]!)}</span>`).join(' + ');
  return `<span class="formula">${side(0, eq.left)} → ${side(eq.left, eq.formulas.length)}</span>`;
}

// The stages -------------------------------------------------------------------

export type RidgeStageId = 'joinSplit' | 'replace' | 'burn' | 'units';

export interface RidgeStage {
  id: RidgeStageId;
  /** Seconds the cart takes to reach the gap, from the first plank. */
  cart: number;
  /** Seconds between rocks, or 0 for none. */
  rock: number;
  /** The atom table counts by itself. In the later stages the student counts. */
  counted: boolean;
  /** One equation is drawn from each. The first and last keep their places. */
  pools: readonly (readonly Equation[])[];
}

const pool = (ids: string): Equation[] => ids.trim().split(/\s+/).map(read);

export const RIDGE_STAGES: readonly RidgeStage[] = [
  {
    id: 'joinSplit', cart: 60, rock: 0, counted: true,
    pools: [
      pool('2H2+O2>2H2O 2Na+Cl2>2NaCl 2K+Cl2>2KCl 2Mg+O2>2MgO 2Li+Br2>2LiBr H2+Cl2>2HCl'),
      pool('2H2O>2H2+O2 2H2O2>2H2O+O2 2HgO>2Hg+O2 2NaCl>2Na+Cl2'),
      // Some are balanced as they stand, so a 1 everywhere has to be checked too.
      pool('CaCO3>CaO+CO2 Mg+Cl2>MgCl2 4Li+O2>2Li2O 2Cu+O2>2CuO 2Ca+O2>2CaO 2Ag2O>4Ag+O2'),
      pool('N2+3H2>2NH3 2NH3>N2+3H2 2Al+3Cl2>2AlCl3 2Al+3Br2>2AlBr3 2Fe+3Cl2>2FeCl3 3Mg+N2>Mg3N2'),
      pool('4Al+3O2>2Al2O3 4Fe+3O2>2Fe2O3 2Al2O3>4Al+3O2 2KClO3>2KCl+3O2 6Li+N2>2Li3N'),
    ],
  },
  {
    id: 'replace', cart: 75, rock: 7, counted: true,
    pools: [
      pool('Zn+2HCl>ZnCl2+H2 Mg+2HCl>MgCl2+H2 Fe+2HCl>FeCl2+H2'),
      pool('Cl2+2NaBr>2NaCl+Br2 Cl2+2KI>2KCl+I2 Br2+2NaI>2NaBr+I2 Br2+2KI>2KBr+I2 Cl2+2KBr>2KCl+Br2'),
      pool('CaCl2+2NaF>CaF2+2NaCl MgCl2+2NaF>MgF2+2NaCl ZnCl2+Na2S>ZnS+2NaCl CuCl2+Na2S>CuS+2NaCl FeS+2HCl>FeCl2+H2S CaO+2HCl>CaCl2+H2O MgO+2HCl>MgCl2+H2O Zn+CuCl2>ZnCl2+Cu'),
      // An active metal with water gives the hydroxide and hydrogen gas.
      pool('2K+2H2O>2KOH+H2 2Na+2H2O>2NaOH+H2 2Li+2H2O>2LiOH+H2'),
      pool('2Al+3CuCl2>2AlCl3+3Cu 2Al+6HCl>2AlCl3+3H2 2Al+Fe2O3>Al2O3+2Fe 2Al+3ZnCl2>2AlCl3+3Zn Fe2O3+6HCl>2FeCl3+3H2O Al2O3+6HCl>2AlCl3+3H2O'),
    ],
  },
  {
    id: 'burn', cart: 90, rock: 6, counted: false,
    pools: [
      pool('CH4+2O2>CO2+2H2O C2H4+3O2>2CO2+2H2O'),
      // Oxygen in or out, but not combustion.
      pool('2Mg+O2>2MgO 2H2+O2>2H2O 2Ca+O2>2CaO 4Al+3O2>2Al2O3 4Fe+3O2>2Fe2O3'),
      pool('C3H8+5O2>3CO2+4H2O C3H4+4O2>3CO2+2H2O'),
      pool('2H2O2>2H2O+O2 2H2O>2H2+O2 2KClO3>2KCl+3O2 2HgO>2Hg+O2'),
      pool('C4H8+6O2>4CO2+4H2O 2C2H2+5O2>4CO2+2H2O'),
    ],
  },
  {
    id: 'units', cart: 100, rock: 5.5, counted: false,
    pools: [
      pool('BaCl2+Na2SO4>BaSO4+2NaCl BaCl2+K2SO4>BaSO4+2KCl CaCl2+K2CO3>CaCO3+2KCl CaCl2+Na2CO3>CaCO3+2NaCl'),
      pool('2AgNO3+MgCl2>2AgCl+Mg(NO3)2 2AgNO3+CaCl2>2AgCl+Ca(NO3)2 Pb(NO3)2+2KI>PbI2+2KNO3 Pb(NO3)2+2NaBr>PbBr2+2NaNO3 MgCl2+2NaOH>Mg(OH)2+2NaCl CuCl2+2NaOH>Cu(OH)2+2NaCl AgNO3+NaCl>AgCl+NaNO3'),
      pool('Cu+2AgNO3>Cu(NO3)2+2Ag Zn+2AgNO3>Zn(NO3)2+2Ag Mg+2AgNO3>Mg(NO3)2+2Ag Zn+H2SO4>ZnSO4+H2 Fe+CuSO4>FeSO4+Cu'),
      // Hydroxide changes here, so its H and O are counted as atoms.
      pool('2Al(OH)3>Al2O3+3H2O 2Fe(OH)3>Fe2O3+3H2O H2SO4+2NaOH>Na2SO4+2H2O H2SO4+2KOH>K2SO4+2H2O Ca(OH)2+2HCl>CaCl2+2H2O Mg(OH)2+2HCl>MgCl2+2H2O H3PO4+3NaOH>Na3PO4+3H2O'),
      pool('Al2(SO4)3+3BaCl2>2AlCl3+3BaSO4 Fe2(SO4)3+3BaCl2>2FeCl3+3BaSO4 2Al+3CuSO4>Al2(SO4)3+3Cu 2Al+3H2SO4>Al2(SO4)3+3H2 3CaCl2+2Na3PO4>Ca3(PO4)2+6NaCl 3MgCl2+2K3PO4>Mg3(PO4)2+6KCl'),
    ],
  },
];

export const stageEquations = (stage: RidgeStage): Equation[] => stage.pools.flat();

/** Five equations, easiest first and hardest last. The middle three change places, so a place never gives away a type. */
export function pickEquations(stage: RidgeStage, rng: () => number): Equation[] {
  const [first, ...rest] = stage.pools.map((p) => p[Math.floor(rng() * p.length)]!);
  const last = rest.pop()!;
  return [first!, ...shuffle(rest, rng), last];
}

/** Every equation the world can ask for, once each. */
export const ALL_EQUATIONS: readonly Equation[] = [...new Map(RIDGE_STAGES.flatMap(stageEquations).map((e) => [e.id, e])).values()];

// The check ---------------------------------------------------------------------

export type BridgeMistake =
  | 'notReduced' // the atoms match, but every coefficient can be divided
  | 'untouched' // a 1 everywhere, in an equation that needs more
  | 'subscripts' // it would match if the subscripts were not there
  | 'almost' // one unit is off
  | 'unbalanced';

export interface BridgeResult {
  ok: boolean;
  mistake?: BridgeMistake;
  /** The rows that do not match. */
  off: readonly string[];
  /** What every coefficient can be divided by, when the ratio is not the lowest. */
  by?: number;
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

export function checkBridge(eq: Equation, have: readonly number[]): BridgeResult {
  const off = tally(eq, have).filter((r) => r.left !== r.right).map((r) => r.unit);
  if (off.length === 0) {
    const by = have.reduce(gcd);
    return by === 1 ? { ok: true, off } : { ok: false, mistake: 'notReduced', off, by };
  }
  if (have.every((n) => n === 1)) return { ok: false, mistake: 'untouched', off };
  const plain = eq.units.every((u) => {
    const sum = (from: number, to: number): number => each(eq, u).slice(from, to).reduce((s, k, i) => s + (k ? have[from + i]! : 0), 0);
    return sum(0, eq.left) === sum(eq.left, eq.formulas.length);
  });
  return { ok: false, mistake: plain ? 'subscripts' : off.length === 1 ? 'almost' : 'unbalanced', off };
}

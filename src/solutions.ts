// The chemistry of Solution Bay: molarity and dilution questions for Mole Miner,
// solubility curves and pH cards for Reaction Sorter, and the four stages. The
// conversions are in convert.ts and the trays in sorter.ts. No drawing and no
// sentences.

import type { Lang } from './chem.ts';
import { factor, tidy, type Conversion, type Factor } from './convert.ts';
import { shuffle } from './ionic.ts';
import { molarMass } from './moles.ts';
import { drawCards, type SortCard, type SorterStageBase, type Tray } from './sorter.ts';

type Names = Record<Lang, string>;
const names = (rows: Record<string, [string, string]>): ReadonlyMap<string, Names> => new Map(Object.entries(rows).map(([k, [en, es]]) => [k, { en, es }]));

/** Every solute in the bay. */
export const SOLUTES = names({
  NaCl: ['sodium chloride', 'cloruro de sodio'], KCl: ['potassium chloride', 'cloruro de potasio'], CaCl2: ['calcium chloride', 'cloruro de calcio'], NH4Cl: ['ammonium chloride', 'cloruro de amonio'],
  KNO3: ['potassium nitrate', 'nitrato de potasio'], NaNO3: ['sodium nitrate', 'nitrato de sodio'], CuSO4: ['copper(II) sulfate', 'sulfato de cobre(II)'], C6H12O6: ['glucose', 'glucosa'],
  HCl: ['hydrochloric acid', 'ácido clorhídrico'], HBr: ['hydrobromic acid', 'ácido bromhídrico'], HI: ['hydroiodic acid', 'ácido yodhídrico'], HNO3: ['nitric acid', 'ácido nítrico'],
  HClO4: ['perchloric acid', 'ácido perclórico'], H2SO4: ['sulfuric acid', 'ácido sulfúrico'], HF: ['hydrofluoric acid', 'ácido fluorhídrico'], CH3COOH: ['acetic acid', 'ácido acético'],
  H2CO3: ['carbonic acid', 'ácido carbónico'], H3PO4: ['phosphoric acid', 'ácido fosfórico'],
  LiOH: ['lithium hydroxide', 'hidróxido de litio'], NaOH: ['sodium hydroxide', 'hidróxido de sodio'], KOH: ['potassium hydroxide', 'hidróxido de potasio'],
  'Ca(OH)2': ['calcium hydroxide', 'hidróxido de calcio'], 'Ba(OH)2': ['barium hydroxide', 'hidróxido de bario'], NH3: ['ammonia', 'amoniaco'],
});

/** Things with a pH, to the nearest value a class table gives. */
export const EVERYDAY: ReadonlyMap<string, Names & { ph: number }> = new Map(([
  ['lemon', 2, 'lemon juice', 'jugo de limón'], ['vinegar', 3, 'vinegar', 'vinagre'], ['tomato', 4, 'tomato juice', 'jugo de tomate'], ['coffee', 5, 'black coffee', 'café negro'],
  ['water', 7, 'pure water', 'agua pura'], ['saltwater', 7, 'NaCl in water', 'NaCl en agua'], ['sugar', 7, 'sugar water', 'agua con azúcar'],
  ['sea', 8, 'seawater', 'agua de mar'], ['bakingSoda', 8.5, 'baking soda in water', 'bicarbonato en agua'], ['soap', 10, 'soapy water', 'agua con jabón'], ['cleaner', 11, 'ammonia cleaner', 'limpiador con amoniaco'], ['bleach', 12.5, 'bleach', 'blanqueador'],
] as const).map(([id, ph, en, es]) => [id, { ph, en, es }]));

// Molarity and dilution -------------------------------------------------------------

export type SolutionKind =
  | 'conc' // moles and liters to molarity
  | 'moles' // molarity and liters to moles
  | 'liters' // moles and molarity to liters
  | 'milli' // moles and milliliters to molarity
  | 'grams' // grams and liters to molarity
  | 'to' // diluted to a total volume: the new molarity
  | 'water' // water added: the new molarity
  | 'stock' // how much stock to use
  | 'total'; // the final volume

/** What is wrong with a factor. The words are in bayStrings.ts. */
export type Slip = 'upside' | 'volume' | 'milli' | 'thousand' | 'startMoles' | 'dilUpside' | 'addTotal' | 'onlyWater' | 'waterShare' | 'difference';

export interface SolutionTask {
  id: string;
  kind: SolutionKind;
  solute: string;
  /** What is added to the collection. */
  find: string;
  /** The numbers in the question, in the order the id gives them. */
  n: readonly number[];
  conversion: Conversion;
}

const slip = (a: number, ua: string, b: number, ub: string, why: Slip): Factor => factor(a, ua, b, ub, why);

/** The factors of each kind of question. The right ones come first. */
const BUILD: Record<SolutionKind, (n: number[], solute: string) => Conversion> = {
  conc: ([mol, L]) => ({
    start: { n: mol!, unit: 'mol' }, want: 'mol/L', path: [0],
    factors: [factor(1, '', L!, 'L'), slip(L!, 'L', 1, '', 'upside'), slip(L!, 'mol', 1, 'L', 'volume'), slip(1, '', L!, 'mL', 'milli')],
  }),
  moles: ([M, L]) => ({
    start: { n: L!, unit: 'L' }, want: 'mol', path: [0],
    factors: [factor(M!, 'mol', 1, 'L'), factor(1, 'L', M!, 'mol'), slip(L!, 'mol', 1, 'L', 'volume'), slip(M!, 'mol', 1, 'mL', 'milli')],
  }),
  liters: ([mol, M]) => ({
    start: { n: mol!, unit: 'mol' }, want: 'L', path: [0],
    factors: [factor(1, 'L', M!, 'mol'), factor(M!, 'mol', 1, 'L'), slip(1, 'L', mol!, 'mol', 'startMoles'), slip(1, 'mL', M!, 'mol', 'milli')],
  }),
  milli: ([mol, mL]) => {
    const L = tidy(mL! / 1000);
    return {
      start: { n: mol!, unit: 'mol' }, want: 'mol/L', path: [0],
      factors: [factor(1, '', L, 'L'), slip(L, 'L', 1, '', 'upside'), slip(1, '', mL!, 'mL', 'milli'), slip(1, '', mL!, 'L', 'thousand')],
    };
  },
  grams: ([mol, L], solute) => {
    const mass = molarMass(solute);
    return {
      start: { n: tidy(mol! * mass), unit: 'g' }, want: 'mol/L', path: [0, 1],
      factors: [factor(1, 'mol', mass, 'g'), factor(1, '', L!, 'L'), factor(mass, 'g', 1, 'mol'), slip(L!, 'L', 1, '', 'upside')],
    };
  },
  to: ([V1, M1, V2]) => ({
    start: { n: M1!, unit: 'M' }, want: 'M', path: [0],
    factors: [factor(V1!, 'mL', V2!, 'mL'), slip(V2!, 'mL', V1!, 'mL', 'dilUpside'), slip(V1!, 'mL', V1! + V2!, 'mL', 'addTotal'), slip(V2! - V1!, 'mL', V2!, 'mL', 'waterShare')],
  }),
  water: ([V1, M1, W]) => ({
    start: { n: M1!, unit: 'M' }, want: 'M', path: [0],
    factors: [factor(V1!, 'mL', V1! + W!, 'mL'), slip(V1! + W!, 'mL', V1!, 'mL', 'dilUpside'), slip(V1!, 'mL', W!, 'mL', 'onlyWater'), slip(W!, 'mL', V1! + W!, 'mL', 'waterShare')],
  }),
  stock: ([V2, M2, M1]) => ({
    start: { n: V2!, unit: 'mL' }, want: 'mL', path: [0],
    factors: [factor(M2!, 'M', M1!, 'M'), slip(M1!, 'M', M2!, 'M', 'dilUpside'), slip(M2!, 'M', tidy(M1! - M2!), 'M', 'difference'), slip(tidy(M1! - M2!), 'M', M1!, 'M', 'waterShare')],
  }),
  total: ([V1, M1, M2]) => ({
    start: { n: V1!, unit: 'mL' }, want: 'mL', path: [0],
    factors: [factor(M1!, 'M', M2!, 'M'), slip(M2!, 'M', M1!, 'M', 'dilUpside'), slip(M1!, 'M', tidy(M1! - M2!), 'M', 'difference'), slip(tidy(M1! - M2!), 'M', M2!, 'M', 'waterShare')],
  }),
};

/** "conc:2:4:NaCl" is 2 mol of NaCl in 4 L of solution. */
export function solutionTask(id: string): SolutionTask {
  const [kind, ...rest] = id.split(':') as [SolutionKind, ...string[]];
  const solute = rest.pop()!;
  const n = rest.map(Number);
  return { id, kind, solute, find: solute, n, conversion: BUILD[kind](n, solute) };
}

/** The same task with its factors in another order, so a tunnel's place never gives it away. */
function mix(t: SolutionTask, rng: () => number): SolutionTask {
  const { factors, path } = t.conversion;
  const order = shuffle([...factors.keys()], rng);
  return { ...t, conversion: { ...t.conversion, factors: order.map((i) => factors[i]!), path: path.map((i) => order.indexOf(i)) } };
}

// Solubility curves -------------------------------------------------------------------

/**
 * Grams that dissolve in 100 g of water, as [°C, g]. The values lesson 7.2 gives
 * are used as they are. The others are from the usual handbook table.
 */
export const CURVES: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  KNO3: [[0, 13], [10, 21], [20, 32], [30, 46], [40, 64], [50, 85], [60, 106], [70, 138]],
  NaNO3: [[0, 73], [10, 80], [20, 88], [30, 95], [40, 103], [50, 114], [60, 123], [80, 148]],
  NH4Cl: [[0, 29], [10, 33], [20, 37], [30, 41], [40, 46], [50, 50], [60, 55], [70, 60], [80, 66], [90, 71], [100, 77]],
  KCl: [[0, 28], [10, 31], [20, 34], [30, 37], [40, 40], [60, 46], [80, 51], [100, 56]],
  NaCl: [[0, 35.7], [20, 36], [60, 37], [100, 39.8]],
  NH3: [[0, 88], [10, 70], [20, 55], [30, 44], [40, 34], [50, 27], [60, 20], [80, 11], [100, 7]],
};
export type SoluteId = keyof typeof CURVES;

/** The most that dissolves, read between the points of the curve. */
export function solubility(solute: string, t: number): number {
  const points = CURVES[solute]!;
  const i = Math.max(1, points.findIndex(([x]) => x >= t));
  const [[x0, y0], [x1, y1]] = [points[i - 1]!, points[i]!];
  return tidy(y0 + ((y1 - y0) * (t - x0)) / (x1 - x0));
}

export interface CurveCard extends SortCard {
  kind: 'curve';
  solute: string;
  t: number;
  g: number;
  gate: 'unsaturated' | 'saturated' | 'supersaturated';
}

function curveCard(solute: string, spot: string): CurveCard {
  const [t, g] = spot.split(':').map(Number) as [number, number];
  const most = solubility(solute, t);
  return { kind: 'curve', id: `${solute}@${spot}`, solute, t, g, gate: g === most ? 'saturated' : g < most ? 'unsaturated' : 'supersaturated' };
}

// Acids, bases and pH --------------------------------------------------------------------

export const STRONG_ACIDS = ['HCl', 'HBr', 'HI', 'HNO3', 'H2SO4', 'HClO4'] as const;
export const WEAK_ACIDS = ['HF', 'CH3COOH', 'H2CO3', 'H3PO4'] as const;
export const STRONG_BASES = ['LiOH', 'NaOH', 'KOH', 'Ca(OH)2', 'Ba(OH)2'] as const;
export const WEAK_BASES = ['NH3'] as const;
const has = (list: readonly string[], f: string): boolean => list.includes(f);
export const isAcid = (f: string): boolean => has(STRONG_ACIDS, f) || has(WEAK_ACIDS, f);
export const isStrong = (f: string): boolean => has(STRONG_ACIDS, f) || has(STRONG_BASES, f);

/** Something with its pH: acidic, neutral or basic? */
export interface ScaleCard extends SortCard { kind: 'scale'; item: string; ph: number }
/** A formula: acid or base, or strong or weak? */
export interface SpeciesCard extends SortCard { kind: 'species'; formula: string }
/** A pH against another one. `power` writes it as a concentration of H3O+. */
export interface CompareCard extends SortCard { kind: 'compare'; ph: number; than: number; power: boolean }
/** A strong acid or base of 10^-exp M. What is its pH? */
export interface NumberCard extends SortCard { kind: 'ph'; formula: string; exp: number; power: boolean }
export type PhCard = ScaleCard | SpeciesCard | CompareCard | NumberCard;
export type BayCard = CurveCard | PhCard;

const scale = (item: string): ScaleCard => {
  const { ph } = EVERYDAY.get(item)!;
  return { kind: 'scale', id: `pH ${item}`, item, ph, gate: ph < 7 ? 'acidic' : ph > 7 ? 'basic' : 'neutral' };
};
const acidBase = (formula: string): SpeciesCard => ({ kind: 'species', id: `type ${formula}`, formula, gate: isAcid(formula) ? 'acid' : 'base' });
const strength = (formula: string): SpeciesCard => ({ kind: 'species', id: `strength ${formula}`, formula, gate: isStrong(formula) ? 'strong' : 'weak' });
const compare = (than: number, ph: number, power = false): CompareCard => ({ kind: 'compare', id: `${power ? '10^-' : 'pH '}${ph} to ${than}`, ph, than, power, gate: ph < than ? 'more' : 'less' });
export const numberCard = (formula: string, exp: number, power = false): NumberCard =>
  ({ kind: 'ph', id: `${formula} ${power ? '10^-' : 'e'}${exp}`, formula, exp, power, gate: String(isAcid(formula) ? exp : 14 - exp) });

export type PhMistake =
  | 'pOH' // stopped at the exponent for a base
  | 'subtracted' // took an acid's pH from 14
  | 'zeros' // counted the zeros after the point instead of the places
  | 'side' // an acid over 7 or a base under 7
  | 'other';

export function diagnosePh(c: NumberCard, gate: string): PhMistake {
  const [got, acid] = [Number(gate), isAcid(c.formula)];
  if (got === (acid ? 14 - c.exp : c.exp)) return acid ? 'subtracted' : 'pOH';
  if (acid ? got > 7 : got < 7) return 'side';
  return !c.power && got === (acid ? c.exp - 1 : 15 - c.exp) ? 'zeros' : 'other';
}

/** Four pH values: the right ones, the ones that mistakes lead to, and others if there is room. */
function phGates(cards: readonly NumberCard[], rng: () => number): string[] {
  const out = new Set(cards.map((c) => Number(c.gate)));
  const traps = cards.flatMap((c) => [14 - Number(c.gate), Number(c.gate) + (isAcid(c.formula) ? -1 : 1)]);
  for (const n of [...shuffle(traps, rng), ...shuffle([1, 2, 3, 4, 10, 11, 12, 13], rng)]) if (out.size < 4 && n > 0 && n < 14) out.add(n);
  return [...out].sort((a, b) => a - b).map(String);
}

// Trays ------------------------------------------------------------------------------------

export interface BayTray extends Tray<BayCard> {
  /** Which question is asked. */
  ask: 'curve' | 'scale' | 'type' | 'strength' | 'compare' | 'ph';
  /** Curve trays: the solute, and whether the graph also shows the others. */
  solute?: string;
  all?: boolean;
  /** Compare trays: the pH the others are held against. */
  than?: number;
}

interface TrayPool {
  ask: BayTray['ask'];
  cards: readonly BayCard[];
  size: number;
  solute?: string;
  all?: boolean;
  than?: number;
}

const GATES: Record<Exclude<BayTray['ask'], 'ph'>, readonly string[]> = {
  curve: ['unsaturated', 'saturated', 'supersaturated'], scale: ['acidic', 'neutral', 'basic'], type: ['acid', 'base'], strength: ['strong', 'weak'], compare: ['more', 'less'],
};

/** What a card adds to the collection. A comparison adds nothing. */
const findOf = (c: BayCard): string[] => (c.kind === 'curve' ? [c.solute] : c.kind === 'scale' ? [c.item] : c.kind === 'compare' ? [] : [c.formula]);

function makeTray(p: TrayPool, rng: () => number, used: Set<string>): BayTray {
  const cards = drawCards(p.cards, p.size, rng, used);
  const gates = p.ask === 'ph' ? phGates(cards as NumberCard[], rng) : GATES[p.ask];
  return { ask: p.ask, cards, gates, finds: [...new Set(cards.flatMap(findOf))], ...(p.solute ? { solute: p.solute, all: !!p.all } : {}), ...(p.than ? { than: p.than } : {}) };
}

// The stages ----------------------------------------------------------------------------------

export type MineBayId = 'molarity' | 'dilution';
export type SortBayId = 'solubility' | 'phScale';
export type BayStageId = MineBayId | SortBayId;

export interface MineBayStage {
  id: MineBayId;
  rock: number;
  guided: boolean;
  /** One task is drawn from each. The first and last keep their places. */
  pools: readonly (readonly SolutionTask[])[];
}
export interface SortBayStage extends SorterStageBase {
  id: SortBayId;
  /** Five trays in order. One pool is chosen for each. */
  pools: readonly (readonly TrayPool[])[];
}

const tasks = (ids: string): SolutionTask[] => ids.trim().split(/\s+/).map(solutionTask);

export const MINE_BAY_STAGES: readonly MineBayStage[] = [
  {
    id: 'molarity', rock: 0, guided: true,
    pools: [
      tasks('conc:2:4:NaCl conc:6:2:KCl conc:6:3:NaOH conc:8:2:HCl conc:1:2:CuSO4 conc:1:4:C6H12O6 conc:10:5:KNO3'),
      tasks('moles:2:3:NaCl moles:0.5:4:KCl moles:3:2:HCl moles:2:5:NaOH moles:0.1:5:CuSO4 moles:4:0.5:HNO3 moles:0.5:6:CaCl2'),
      tasks('liters:6:2:NaCl liters:4:2:KOH liters:1:0.5:C6H12O6 liters:3:6:HCl liters:10:5:HNO3 liters:2:4:NaOH'),
      tasks('milli:1:500:NaCl milli:2:500:KCl milli:0.5:250:NaOH milli:1:250:HCl milli:0.2:100:CuSO4 milli:3:500:KNO3 milli:0.1:200:C6H12O6'),
      tasks('grams:1:2:NaOH grams:2:4:NaOH grams:1:2:NaCl grams:2:5:CaCl2 grams:1:2:CuSO4 grams:1:4:KOH grams:2:4:C6H12O6'),
    ],
  },
  {
    id: 'dilution', rock: 7, guided: false,
    pools: [
      tasks('to:100:6:300:HCl to:50:4:200:NaCl to:100:5:500:KCl to:200:3:600:CuSO4 to:50:8:400:NaOH to:100:2:400:KNO3 to:25:8:100:HNO3'),
      tasks('water:100:6:200:HCl water:50:6:100:NaCl water:100:4:300:NaOH water:50:10:200:HNO3 water:20:5:80:KCl water:200:3:400:CuSO4'),
      tasks('total:50:8:2:HCl total:100:6:2:NaOH total:20:10:2:HNO3 total:100:4:1:NaCl total:10:12:1:HCl total:25:8:2:KOH'),
      tasks('stock:300:2:6:HCl stock:500:1:5:NaOH stock:400:1:4:KCl stock:200:3:12:HCl stock:600:2:12:HNO3 stock:250:2:10:KOH stock:100:1:10:NaCl'),
      tasks('to:10:1:100:CuSO4 to:10:5:100:HCl to:10:0.1:100:NaOH to:50:2:500:KNO3 to:100:0.5:1000:NaCl to:10:3:100:HNO3'),
    ],
  },
];

const curve = (solute: string, spots: string, size: number, all = false): TrayPool =>
  ({ ask: 'curve', solute, all, size, cards: spots.trim().split(/\s+/).map((s) => curveCard(solute, s)) });
/** No card is within 10 g of its curve unless it is on it, so a careful reading is enough. */
const KNO3 = '0:13 20:32 30:46 50:85 60:106 70:138 30:100 50:120 20:60 0:40 10:50 60:70 50:45 70:90 40:30 60:25';
const NH4CL = '50:50 70:60 0:29 30:80 50:75 70:90 10:55 50:20 70:30 90:45 30:15';
const KCL = '40:40 0:28 20:34 20:60 40:75 60:90 0:50 60:20 80:30 100:25 40:15';
const NACL = '20:36 100:39.8 20:60 50:80 80:100 0:70 20:10 60:20 90:15 40:25';
const NANO3 = '10:80 20:88 0:73 10:120 30:130 20:110 0:100 40:60 60:90 70:50 80:70 50:40';
const NH3 = '0:88 100:7 50:60 80:40 30:75 90:30 10:20 20:15 0:45 5:50';

const powers = (list: readonly string[], power: boolean): NumberCard[] => list.flatMap((f) => [1, 2, 3, 4, 5].map((e) => numberCard(f, e, power)));
const ACIDS = ['HCl', 'HBr', 'HI', 'HNO3', 'HClO4'];
const BASES = ['LiOH', 'NaOH', 'KOH'];
const against = (than: number, list: readonly number[]): TrayPool =>
  ({ ask: 'compare', than, size: 3, cards: list.flatMap((n) => [compare(than, n), ...(n < 7 ? [compare(than, n, true)] : [])]) });

export const SORT_BAY_STAGES: readonly SortBayStage[] = [
  {
    id: 'solubility', spark: 0,
    pools: [
      [curve('KNO3', KNO3, 3)],
      [curve('KCl', KCL, 3), curve('NaCl', NACL, 3)],
      [curve('NH4Cl', NH4CL, 3), curve('NaNO3', NANO3, 3)],
      [curve('KCl', KCL, 3, true), curve('NaNO3', NANO3, 3, true), curve('NH4Cl', NH4CL, 3, true)],
      [curve('NH3', NH3, 3, true)],
    ],
  },
  {
    id: 'phScale', spark: 8,
    pools: [
      [{ ask: 'scale', size: 3, cards: [...EVERYDAY.keys()].map(scale) }],
      [
        { ask: 'type', size: 3, cards: [...STRONG_ACIDS, ...WEAK_ACIDS, ...STRONG_BASES, ...WEAK_BASES].map(acidBase) },
        { ask: 'strength', size: 3, cards: [...STRONG_ACIDS, ...WEAK_ACIDS, ...STRONG_BASES, ...WEAK_BASES].map(strength) },
      ],
      [against(4, [1, 2, 3, 5, 6, 9, 12]), against(5, [1, 2, 4, 6, 8, 10, 13]), against(9, [3, 6, 8, 10, 11, 12, 13])],
      [{ ask: 'ph', size: 3, cards: [...powers(ACIDS, false), ...powers(ACIDS, true)] }],
      [{ ask: 'ph', size: 3, cards: [...powers(BASES, false), ...powers(BASES, true), ...powers(['HCl', 'HNO3'], false)] }],
    ],
  },
];

export const BAY_STAGES: readonly (MineBayStage | SortBayStage)[] = [...MINE_BAY_STAGES, ...SORT_BAY_STAGES];

/** Five tasks, easiest first and hardest last, with the tunnels in a new order. */
export function pickSolutions(stage: MineBayStage, rng: () => number): SolutionTask[] {
  const [first, ...rest] = stage.pools.map((p) => p[Math.floor(rng() * p.length)]!);
  const last = rest.pop()!;
  return [first!, ...shuffle(rest, rng), last].map((t) => mix(t, rng));
}

/** Five trays, in order. No card comes twice, and no solute comes twice while its tray has another choice. */
export function pickBayTrays(stage: SortBayStage, rng: () => number): BayTray[] {
  const used = new Set<string>();
  const seen = new Set<string>();
  return stage.pools.map((pools) => {
    const fresh = pools.filter((p) => !p.solute || !seen.has(p.solute));
    const from = fresh.length ? fresh : pools;
    const p = from[Math.floor(rng() * from.length)]!;
    if (p.solute) seen.add(p.solute);
    return makeTray(p, rng, used);
  });
}

export const ALL_SOLUTION_TASKS: readonly SolutionTask[] = MINE_BAY_STAGES.flatMap((s) => s.pools.flat());
export const ALL_BAY_CARDS: readonly BayCard[] = [...new Map(SORT_BAY_STAGES.flatMap((s) => s.pools.flat().flatMap((p) => p.cards)).map((c) => [c.id, c])).values()];
/** What can be collected: solutes, and everyday things with a pH. */
export const BAY_SOLUTES: readonly string[] = [...SOLUTES.keys()];
export const BAY_THINGS: readonly string[] = [...EVERYDAY.keys()];
export const ALL_BAY_FINDS: readonly { id: string }[] = [...BAY_SOLUTES, ...BAY_THINGS].map((id) => ({ id }));

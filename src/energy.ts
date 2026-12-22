// The chemistry of Energy Volcano: heat in or out, energy diagrams, what makes a
// reaction faster, and which way an equilibrium shifts. No drawing and no
// sentences, so every rule here can be tested alone. Students compare and count,
// but never calculate. The level is that of lessons 8.1, 8.5 and 9.1.

import type { Species } from './redox.ts';
import { drawCards, type SortCard, type SorterStageBase, type Tray } from './sorter.ts';

// Reactions ---------------------------------------------------------------------

export type State = 's' | 'l' | 'g' | 'aq';
export interface Term extends Species {
  state: State;
}
export type Side = 'left' | 'right';
export interface Reaction {
  id: string;
  left: readonly Term[];
  right: readonly Term[];
  /** The side with the heat. Left is endothermic. Undefined where the game does not use it. */
  heat?: Side;
  /** The heat in kJ for the equation as written. */
  kJ?: number;
}

/** "2SO2(g)" or "Fe^3+(aq)". The id leaves out the coefficient and the state. */
export function term(text: string): Term {
  const m = /^(\d*)([A-Z][A-Za-z\d]*)(?:\^(\d*)([+-]))?\((s|l|g|aq)\)$/.exec(text);
  if (!m) throw new Error(`Not a term: ${text}`);
  const [, coef, formula, n, sign, state] = m;
  return {
    id: formula! + (sign ? `^${n}${sign}` : ''), coef: Number(coef || 1), formula: formula!,
    charge: sign ? Number(n || 1) * (sign === '-' ? -1 : 1) : 0, state: state as State,
  };
}
const reaction = (id: string, left: string, right: string, heat?: Side, kJ?: number): Reaction =>
  ({ id, left: left.split(' ').map(term), right: right.split(' ').map(term), heat, kJ });

/** Moles of gas on one side. Solids, liquids and dissolved substances do not count. */
export const gasMoles = (side: readonly Term[]): number => side.reduce((n, t) => n + (t.state === 'g' ? t.coef : 0), 0);

const flip = (side: Side): Side => (side === 'left' ? 'right' : 'left');

// Cards -------------------------------------------------------------------------

export type HeatGate = 'exo' | 'endo';

/** A few words. The text is in volcanoStrings.ts under `key`, and `why` picks the explanation. */
export interface WordCard extends SortCard {
  kind: 'word';
  key: string;
  why: string;
}

/** The sign of an enthalpy change. */
export interface SignCard extends SortCard {
  kind: 'sign';
  gate: HeatGate;
  kJ: number;
}

/** A reaction with its heat written in, or the same reaction to be run backward. */
export interface HeatCard extends SortCard {
  kind: 'heat';
  gate: HeatGate;
  eq: Reaction;
  backward: boolean;
}

/** Energy to break the old bonds against energy released by the new ones, in kJ. */
export interface BondCard extends SortCard {
  kind: 'bonds';
  gate: HeatGate;
  broken: number;
  formed: number;
}

/** Levels of an energy diagram in kJ. */
export interface Hill {
  reactants: number;
  peak: number;
  products: number;
}
export type Level = keyof Hill | 'zero';

/** A small energy diagram, alone or with an arrow between two levels. */
export interface HillCard extends SortCard {
  kind: 'hill';
  hill: Hill;
  arrow: { from: Level; to: Level } | null;
}

/** One collision: its energy, the activation energy, and whether the right ends meet. */
export interface HitCard extends SortCard {
  kind: 'hit';
  gate: 'reacts' | 'bounces';
  energy: number;
  ea: number;
  aimed: boolean;
}

export type Stress =
  | { kind: 'add' | 'remove'; what: Term; side: Side }
  | { kind: 'squeeze' | 'expand' | 'warm' | 'cool' | 'catalyst' | 'argon' };

/** An equilibrium and a change made to it. */
export interface ShiftCard extends SortCard {
  kind: 'shift';
  gate: Side | 'none';
  eq: Reaction;
  stress: Stress;
}

/** The reaction quotient next to K. */
export interface QuotientCard extends SortCard {
  kind: 'quotient';
  gate: Side | 'none';
  q: number;
  k: number;
}

export type EnergyCard = WordCard | SignCard | HeatCard | BondCard | HillCard | HitCard | ShiftCard | QuotientCard;
export type EnergyTray = Tray<EnergyCard>;

const list = <T>(text: string, make: (id: string) => T): T[] => text.trim().split(/\s+/).map(make);

/** "gate/why: key key key" on each line. */
const words = (text: string): WordCard[] => text.trim().split('\n').flatMap((line) => {
  const [head, keys] = line.trim().split(': ') as [string, string];
  const [gate, why] = head.split('/') as [string, string];
  return list(keys, (key): WordCard => ({ kind: 'word', id: key, key, gate, why }));
});

const signs = (all: readonly number[]): SignCard[] => all.map((kJ) => ({ kind: 'sign', id: `dH:${kJ}`, kJ, gate: kJ < 0 ? 'exo' : 'endo' }));

/** Real values from tables, for the equation as written, rounded to whole kJ. */
const HEATS: readonly Reaction[] = [
  reaction('methane', 'CH4(g) 2O2(g)', 'CO2(g) 2H2O(l)', 'right', 890),
  reaction('water', '2H2(g) O2(g)', '2H2O(g)', 'right', 484),
  reaction('carbon', 'C(s) O2(g)', 'CO2(g)', 'right', 394),
  reaction('rust', '4Fe(s) 3O2(g)', '2Fe2O3(s)', 'right', 1648),
  reaction('ammonia', 'N2(g) 3H2(g)', '2NH3(g)', 'right', 92),
  reaction('nitric', 'N2(g) O2(g)', '2NO(g)', 'left', 181),
  reaction('lime', 'CaCO3(s)', 'CaO(s) CO2(g)', 'left', 178),
  reaction('mercury', '2HgO(s)', '2Hg(l) O2(g)', 'left', 182),
  reaction('watergas', 'C(s) H2O(g)', 'CO(g) H2(g)', 'left', 131),
  reaction('dioxide', 'N2O4(g)', '2NO2(g)', 'left', 57),
];
const heatCard = (eq: Reaction, backward: boolean): HeatCard =>
  ({ kind: 'heat', id: `${backward ? 'back' : 'heat'}:${eq.id}`, eq, backward, gate: (eq.heat === 'right') !== backward ? 'exo' : 'endo' });

/** From average bond energies: H-H 436, Cl-Cl 243, H-Cl 431, Br-Br 193, H-Br 366, F-F 155, H-F 567, O=O 495, O-H 463, N≡N 941, N-H 391, N=O 607. */
const BONDS: readonly (readonly [number, number])[] = [
  [679, 862], [629, 732], [591, 1134], [1367, 1852], [2249, 2346],
  [862, 679], [732, 629], [1134, 591], [1852, 1367], [1436, 1214],
];
const bondCard = ([broken, formed]: readonly [number, number]): BondCard =>
  ({ kind: 'bonds', id: `bonds:${broken}-${formed}`, broken, formed, gate: formed > broken ? 'exo' : 'endo' });

/** "50-110-20": reactants, peak and products. */
const hill = (id: string): Hill => {
  const [reactants, peak, products] = id.split('-').map(Number) as [number, number, number];
  return { reactants, peak, products };
};
const curve = (id: string): HillCard => {
  const h = hill(id);
  return { kind: 'hill', id: `hill:${id}`, hill: h, arrow: null, gate: h.products < h.reactants ? 'exo' : 'endo' };
};

const ARROWS = {
  ea: { from: 'reactants', to: 'peak' },
  dh: { from: 'reactants', to: 'products' },
  back: { from: 'products', to: 'peak' },
  zero: { from: 'zero', to: 'peak' },
} as const;
/** "ea:50-110-20". The activation energy of the reverse reaction and the height over zero are neither. */
const arrow = (id: string): HillCard => {
  const [name, levels] = id.split(':') as [keyof typeof ARROWS, string];
  return { kind: 'hill', id: `arrow:${id}`, hill: hill(levels), arrow: ARROWS[name], gate: name === 'ea' || name === 'dh' ? name : 'neither' };
};

/** "70/60" hits with 70 kJ against an activation energy of 60 kJ. An x at the end: the wrong ends meet. */
const hit = (id: string): HitCard => {
  const [, energy, ea, miss] = /^(\d+)\/(\d+)(x?)$/.exec(id)!;
  const aimed = !miss;
  return { kind: 'hit', id: `hit:${id}`, energy: Number(energy), ea: Number(ea), aimed, gate: aimed && Number(energy) >= Number(ea) ? 'reacts' : 'bounces' };
};

const EQUILIBRIA: Record<string, Reaction> = Object.fromEntries([
  reaction('nh3', 'N2(g) 3H2(g)', '2NH3(g)', 'right'),
  reaction('so3', '2SO2(g) O2(g)', '2SO3(g)', 'right'),
  reaction('no2', 'N2O4(g)', '2NO2(g)', 'left'),
  reaction('fescn', 'Fe^3+(aq) SCN^-(aq)', 'FeSCN^2+(aq)'),
  reaction('hi', 'H2(g) I2(g)', '2HI(g)'),
  reaction('shift', 'CO(g) H2O(g)', 'CO2(g) H2(g)', 'right'),
  reaction('methanol', 'CO(g) 2H2(g)', 'CH3OH(g)', 'right'),
  reaction('pcl5', 'PCl5(g)', 'PCl3(g) Cl2(g)', 'left'),
  reaction('caco3', 'CaCO3(s)', 'CaO(s) CO2(g)', 'left'),
  reaction('no', 'N2(g) O2(g)', '2NO(g)', 'left'),
].map((r) => [r.id, r]));

/** Le Châtelier's principle: the way the system goes to undo part of the change. */
export function shiftOf(eq: Reaction, stress: Stress): Side | 'none' {
  switch (stress.kind) {
    case 'add': return flip(stress.side);
    case 'remove': return stress.side;
    case 'warm':
    case 'cool':
      if (!eq.heat) throw new Error(`${eq.id} has no heat side`);
      return stress.kind === 'warm' ? flip(eq.heat) : eq.heat;
    case 'squeeze':
    case 'expand': {
      const [l, r] = [gasMoles(eq.left), gasMoles(eq.right)];
      if (l === r) return 'none';
      const fewer: Side = l < r ? 'left' : 'right';
      return stress.kind === 'squeeze' ? fewer : flip(fewer);
    }
    default: return 'none'; // a catalyst, or an inert gas at constant volume
  }
}

/** "nh3/warm", "nh3/+H2" or "nh3/-NH3". */
const shift = (id: string): ShiftCard => {
  const [name, change] = id.split('/') as [string, string];
  const eq = EQUILIBRIA[name]!;
  let stress: Stress;
  if (/^[+-]/.test(change)) {
    const side: Side = eq.left.some((t) => t.id === change.slice(1)) ? 'left' : 'right';
    const what = eq[side].find((t) => t.id === change.slice(1));
    if (!what) throw new Error(`${change} is not in ${name}`);
    stress = { kind: change[0] === '+' ? 'add' : 'remove', what, side };
  } else stress = { kind: change as 'warm' };
  return { kind: 'shift', id: `eq:${id}`, eq, stress, gate: shiftOf(eq, stress) };
};

const quotient = (id: string): QuotientCard => {
  const [q, k] = id.split('/').map(Number) as [number, number];
  return { kind: 'quotient', id: `q:${id}`, q, k, gate: q < k ? 'right' : q > k ? 'left' : 'none' };
};

// The stages -----------------------------------------------------------------------

export type EnergyStageId = 'heatFlow' | 'energyHill' | 'fastSlow' | 'shiftSides';

export interface EnergyPool {
  gates: readonly string[];
  size: number;
  cards: readonly EnergyCard[];
}
export interface EnergyStage extends SorterStageBase {
  id: EnergyStageId;
  pools: readonly EnergyPool[];
}

const HEAT = ['exo', 'endo'];
const RATE = ['slower', 'faster'];
const SHIFT = ['left', 'none', 'right'];
const pool = (gates: readonly string[], size: number, ...cards: readonly (readonly EnergyCard[])[]): EnergyPool => ({ gates, size, cards: cards.flat() });

export const ENERGY_STAGES: readonly EnergyStage[] = [
  {
    id: 'heatFlow', spark: 0,
    pools: [
      pool(HEAT, 3, words(`
        exo/out: campfire candle handWarmer stove fireworks
        endo/in: coldPack bakingVinegar
        endo/light: leaf`)),
      pool(HEAT, 3, signs([-890, -92, -484, 181, 57, 131]), words(`
        exo/lower: productsLower
        exo/out: heatReleased
        endo/higher: productsHigher
        endo/in: heatAbsorbed`)),
      pool(HEAT, 3, HEATS.map((eq) => heatCard(eq, false))),
      pool(HEAT, 3, BONDS.map(bondCard)),
      pool(HEAT, 4, HEATS.map((eq) => heatCard(eq, true)), signs([-1648, -394, 178, 182])),
    ],
  },
  {
    id: 'energyHill', spark: 8,
    pools: [
      pool(HEAT, 3, list('60-110-20 80-120-30 50-90-10 90-110-40 20-110-70 30-90-60 10-100-50 40-120-90', curve)),
      pool(['ea', 'dh'], 3, list('ea:60-110-20 ea:20-110-70 ea:80-120-30 ea:30-120-70 dh:60-110-20 dh:20-110-70 dh:80-120-30 dh:30-120-70', arrow)),
      pool(['ea', 'dh', 'neither'], 3, list('ea:50-120-10 ea:10-110-60 ea:70-120-20 dh:50-120-10 dh:10-110-60 dh:70-120-20 back:50-120-10 back:10-110-60 back:70-120-20 zero:50-120-10 zero:60-110-20', arrow)),
      pool(['lower', 'same', 'higher'], 3, words(`
        lower/catHill: catEa catPeak
        same/catEnds: catDeltaH catProducts catReactants
        higher/catRate: catSpeed catHits`)),
      pool(['lower', 'same', 'higher'], 4, words(`
        lower/catHill: catReverseEa catComplex
        lower/catTime: catTime
        same/catEnds: catHeat catGap
        same/catKept: catLeft
        higher/catRate: catBubbles catProductRate`)),
    ],
  },
  {
    id: 'fastSlow', spark: 7,
    pools: [
      pool(RATE, 3, words(`
        faster/hot: heatUp
        faster/crowded: strongAcid
        faster/surface: grind
        faster/catalyst: addCatalyst
        slower/cold: iceBath
        slower/spread: dilute
        slower/lump: oneLump`)),
      pool(RATE, 3, words(`
        faster/surface: kindling steelWool chew
        faster/crowded: blowCoals
        faster/catalyst: enzyme
        faster/hot: hotGlow
        slower/cold: fridge coldGlow
        slower/spread: thinAir
        slower/lump: bigLog`)),
      pool(['bounces', 'reacts'], 3, list('70/60 90/50 65/40 80/75 40/60 30/50 55/80 90/50x 70/40x 95/60x', hit)),
      pool(RATE, 4, words(`
        faster/hot: from20to60
        faster/crowded: from1to3M
        faster/gasIn: from10to5L
        faster/catalyst: ea80to40
        faster/surface: cut8
        slower/cold: from25to4
        slower/spread: from2to05M
        slower/gasOut: from5to20L
        slower/lump: powderToLump`)),
      pool(RATE, 4, words(`
        faster/gasIn: pistonDown
        faster/hot: hitHarder
        faster/crowded: moreParticles
        faster/hillLow: lowHill
        slower/gasOut: pistonUp
        slower/cold: hitSofter
        slower/spread: fewerHits
        slower/hillHigh: highHill
        slower/noCatalyst: filterCatalyst`)),
    ],
  },
  {
    id: 'shiftSides', spark: 6,
    pools: [
      pool(['left', 'right'], 3, list('nh3/+N2 nh3/+H2 nh3/-NH3 so3/+O2 fescn/+Fe^3+ fescn/-FeSCN^2+ nh3/+NH3 nh3/-H2 so3/+SO3 so3/-SO2 fescn/+FeSCN^2+ fescn/-SCN^-', shift)),
      pool(['left', 'right'], 3, list('nh3/warm so3/warm shift/warm methanol/warm no2/cool caco3/cool no/cool nh3/cool so3/cool no2/warm pcl5/warm caco3/warm no/warm', shift)),
      pool(SHIFT, 3, list('nh3/squeeze so3/squeeze methanol/squeeze no2/expand pcl5/expand nh3/expand so3/expand no2/squeeze pcl5/squeeze caco3/squeeze hi/squeeze hi/expand shift/squeeze no/squeeze', shift)),
      pool(SHIFT, 3, list('nh3/catalyst so3/catalyst no2/argon hi/argon hi/+H2 methanol/+CO pcl5/-Cl2 hi/-H2 methanol/-CO pcl5/+PCl3', shift)),
      pool(SHIFT, 4, list('20/280 5/50 2/9 300/40 60/6 80/8 50/50 7/7', quotient), list('methanol/cool pcl5/cool shift/+CO2 no2/+NO2 no2/-NO2 shift/-H2 shift/catalyst nh3/argon no/expand', shift)),
    ],
  },
];

/** The five trays of a run. No card comes up twice. */
export function pickEnergy(stage: EnergyStage, rng: () => number): EnergyTray[] {
  const used = new Set<string>();
  return stage.pools.map(({ gates, size, cards }) => {
    const drawn = drawCards(cards, size, rng, used);
    return { gates, cards: drawn, finds: drawn.map((c) => c.id) };
  });
}

/** Everything that can be collected, once each. */
export const ALL_ENERGY: readonly EnergyCard[] = [...new Map(ENERGY_STAGES.flatMap((s) => s.pools.flatMap((p) => p.cards)).map((c) => [c.id, c])).values()];

// The chemistry of Ion Harbor: ions, real ionic compounds, formulas and the
// check. No drawing and no sentences, so every rule here can be tested alone.

import type { Lang } from './chem.ts';

export interface Ion {
  id: string;
  /** Symbols and the small numbers after them: SO4 is [['S', 1], ['O', 4]]. */
  parts: readonly (readonly [string, number])[];
  charge: number;
  name: Record<Lang, string>;
  /** Group of the periodic table, for ions whose charge follows from it. */
  group?: number;
  /** The metal forms more than one charge, so its name carries a Roman numeral. */
  numeral?: boolean;
  /** Not a real ion: the target ion with a wrong charge, floated past as a trap. */
  fake?: boolean;
}

type Extra = Partial<Pick<Ion, 'group' | 'numeral'>>;
const ion = (id: string, parts: string, charge: number, en: string, es: string, extra: Extra = {}): Ion => ({
  id, charge, name: { en, es }, ...extra,
  parts: [...parts.matchAll(/([A-Z][a-z]?)(\d*)/g)].map((m) => [m[1]!, Number(m[2] || 1)] as const),
});

const ROMAN = ['', 'I', 'II', 'III', 'IV'];
const metal = (symbol: string, charge: number, en: string, es: string): Ion =>
  ion(`${symbol}${charge}`, symbol, charge, `${en}(${ROMAN[charge]})`, `${es}(${ROMAN[charge]})`, { numeral: true });

const LIST: readonly Ion[] = [
  ion('Li', 'Li', 1, 'lithium', 'litio', { group: 1 }),
  ion('Na', 'Na', 1, 'sodium', 'sodio', { group: 1 }),
  ion('K', 'K', 1, 'potassium', 'potasio', { group: 1 }),
  ion('Mg', 'Mg', 2, 'magnesium', 'magnesio', { group: 2 }),
  ion('Ca', 'Ca', 2, 'calcium', 'calcio', { group: 2 }),
  ion('Ba', 'Ba', 2, 'barium', 'bario', { group: 2 }),
  ion('Al', 'Al', 3, 'aluminum', 'aluminio', { group: 13 }),
  ion('Ag', 'Ag', 1, 'silver', 'plata'),
  ion('Zn', 'Zn', 2, 'zinc', 'zinc'),
  metal('Fe', 2, 'iron', 'hierro'), metal('Fe', 3, 'iron', 'hierro'),
  metal('Cu', 1, 'copper', 'cobre'), metal('Cu', 2, 'copper', 'cobre'),
  metal('Pb', 2, 'lead', 'plomo'), metal('Pb', 4, 'lead', 'plomo'),
  metal('Sn', 2, 'tin', 'estaño'), metal('Sn', 4, 'tin', 'estaño'),
  ion('NH4', 'NH4', 1, 'ammonium', 'amonio'),
  ion('F', 'F', -1, 'fluoride', 'fluoruro', { group: 17 }),
  ion('Cl', 'Cl', -1, 'chloride', 'cloruro', { group: 17 }),
  ion('Br', 'Br', -1, 'bromide', 'bromuro', { group: 17 }),
  ion('I', 'I', -1, 'iodide', 'yoduro', { group: 17 }),
  ion('O', 'O', -2, 'oxide', 'óxido', { group: 16 }),
  ion('S', 'S', -2, 'sulfide', 'sulfuro', { group: 16 }),
  ion('N', 'N', -3, 'nitride', 'nitruro', { group: 15 }),
  ion('P', 'P', -3, 'phosphide', 'fosfuro', { group: 15 }),
  ion('OH', 'OH', -1, 'hydroxide', 'hidróxido'),
  ion('NO3', 'NO3', -1, 'nitrate', 'nitrato'),
  ion('NO2', 'NO2', -1, 'nitrite', 'nitrito'),
  ion('C2H3O2', 'C2H3O2', -1, 'acetate', 'acetato'),
  ion('CO3', 'CO3', -2, 'carbonate', 'carbonato'),
  ion('SO4', 'SO4', -2, 'sulfate', 'sulfato'),
  ion('SO3', 'SO3', -2, 'sulfite', 'sulfito'),
  ion('PO4', 'PO4', -3, 'phosphate', 'fosfato'),
];
export const IONS: ReadonlyMap<string, Ion> = new Map(LIST.map((i) => [i.id, i]));
export const POLYATOMIC: readonly Ion[] = LIST.filter((i) => isPoly(i));
export const TWO_CHARGES: readonly Ion[] = LIST.filter((i) => i.numeral);

export function isPoly(i: Ion): boolean {
  return i.parts.length > 1;
}

export interface Compound {
  id: string;
  cation: Ion;
  anion: Ion;
}

export interface Ratio {
  cation: number;
  anion: number;
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** The lowest whole-number ratio in which the charges cancel. */
export function ratio(c: Compound): Ratio {
  const [p, n] = [c.cation.charge, -c.anion.charge];
  const g = gcd(p, n);
  return { cation: n / g, anion: p / g };
}

/** "sodium chloride", "iron(III) oxide"; "cloruro de sodio", "óxido de hierro(III)". */
export function compoundName(c: Compound, lang: Lang): string {
  return lang === 'es' ? `${c.anion.name.es} de ${c.cation.name.es}` : `${c.cation.name.en} ${c.anion.name.en}`;
}

// Formulas ------------------------------------------------------------------

const sub = (n: number): string => (n > 1 ? `<sub>${n}</sub>` : '');
const atoms = (i: Ion): string => i.parts.map(([s, n]) => s + sub(n)).join('');
/** One ion with its subscript, in parentheses only when a polyatomic ion is taken more than once. */
const unit = (i: Ion, n: number): string => (isPoly(i) && n > 1 ? `(${atoms(i)})${sub(n)}` : atoms(i) + sub(n));

/** The formula for any count of each ion, as HTML with real subscripts. */
export const formula = (cation: Ion, a: number, anion: Ion, b: number): string => unit(cation, a) + unit(anion, b);

export function formulaOf(c: Compound): string {
  const r = ratio(c);
  return formula(c.cation, r.cation, c.anion, r.anion);
}

/** The charge as it is written on an ion, where a 1 is left out. */
const chargeSup = (charge: number): string => `${Math.abs(charge) === 1 ? '' : Math.abs(charge)}${charge > 0 ? '+' : '−'}`;

/** An ion with its charge, as HTML. */
export const ionHtml = (i: Ion): string => `<span class="ion">${atoms(i)}<sup>${chargeSup(i.charge)}</sup></span>`;

// The formula label the student picks in stages 3 and 4 ------------------------

export type LabelMistake = 'parentheses' | 'swapped' | 'numeral' | 'notReduced' | 'inside' | 'counts';
export interface Label {
  html: string;
  /** Missing on the right one. */
  mistake?: LabelMistake;
  /** The polyatomic ion whose inside was changed. */
  ion?: Ion;
}

/** Four labels: the right formula and three mistakes that fit this compound. */
export function labels(c: Compound, rng: () => number): Label[] {
  const { cation, anion } = c;
  const { cation: a, anion: b } = ratio(c);
  const right = formulaOf(c);
  const bare = (i: Ion, n: number): string => atoms(i) + sub(n);
  const wrong: Label[] = [];
  const add = (mistake: LabelMistake, html: string, ion?: Ion): void => {
    if (html !== right && !wrong.some((w) => w.html === html)) wrong.push({ html, mistake, ...(ion ? { ion } : {}) });
  };
  if ((isPoly(cation) && a > 1) || (isPoly(anion) && b > 1)) add('parentheses', bare(cation, a) + bare(anion, b));
  if (cation.numeral && cation.charge > 1 && cation.charge !== a) add('numeral', formula(cation, cation.charge, anion, b === cation.charge ? 1 : b));
  if (a !== b) add('swapped', formula(cation, b, anion, a));
  if (a === 1 && b === 1 && cation.charge > 1) add('notReduced', formula(cation, cation.charge, anion, cation.charge));
  for (const i of [anion, cation]) {
    // The small number inside a polyatomic ion dropped, as if it could change.
    if (!isPoly(i) || i.parts.every(([, n]) => n === 1)) continue;
    const cut: Ion = { ...i, parts: i.parts.map(([s]) => [s, 1] as const) };
    add('inside', i === anion ? formula(cation, a, cut, b) : formula(cut, a, anion, b), i);
  }
  for (const [x, y] of [[1, 1], [1, 2], [2, 1], [1, 3], [3, 1]] as const) if (x !== a || y !== b) add('counts', formula(cation, x, anion, y));
  const out: Label[] = [{ html: right }, ...wrong.slice(0, 3)];
  return shuffle(out, rng);
}

export function shuffle<T>(list: readonly T[], rng: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

// Look-alikes that float past with the right ions ------------------------------

const wrongCharge = (i: Ion, charge: number): Ion => ({ ...i, id: `${i.id}?${charge}`, charge, fake: true });
const RELATED: Record<string, readonly string[]> = {
  Fe2: ['Fe3'], Fe3: ['Fe2'], Cu1: ['Cu2'], Cu2: ['Cu1'], Pb2: ['Pb4'], Pb4: ['Pb2'], Sn2: ['Sn4'], Sn4: ['Sn2'],
  NO3: ['NO2', 'N'], NO2: ['NO3', 'N'], SO4: ['SO3', 'S'], SO3: ['SO4', 'S'], PO4: ['P'], OH: ['O'],
};

/** Ions a student could mistake for this one: a close relative, or the same ion with a wrong charge. */
export function lookalikes(i: Ion): Ion[] {
  const related = (RELATED[i.id] ?? []).map((id) => IONS.get(id)!);
  if (related.length > 0) return related;
  const sign = Math.sign(i.charge);
  const size = Math.abs(i.charge);
  const off = wrongCharge(i, sign * (size === 1 ? 2 : size - 1));
  // Only single atoms are shown with the sign turned round.
  return isPoly(i) || i.group === undefined ? [off] : [off, wrongCharge(i, -i.charge)];
}

// Stages --------------------------------------------------------------------

export type HarborStageId = 'equal' | 'ratio' | 'poly' | 'metals';

export interface HarborStage {
  id: HarborStageId;
  pools: readonly (readonly Compound[])[];
  /** Pixels per second of the drifting ions. */
  drift: number;
  /** Seconds between the Gremlin's sparks. 0 for none. */
  spark: number;
  /** The student picks the written formula after loading the ions. */
  label: boolean;
}

const pool = (text: string): Compound[] => text.trim().split(/\s+/).map((pair) => {
  const [c, a] = pair.split(':') as [string, string];
  const [cation, anion] = [IONS.get(c), IONS.get(a)];
  if (!cation || !anion) throw new Error(`Unknown ion in ${pair}`);
  return { id: pair, cation, anion };
});

export const HARBOR_STAGES: readonly HarborStage[] = [
  {
    id: 'equal', drift: 36, spark: 0, label: false,
    pools: [
      pool('Na:Cl K:Br Li:F Na:F'),
      pool('K:Cl Li:Cl Na:Br K:I Na:I Li:Br K:F Li:I'),
      pool('Mg:O Ca:O Ba:O'),
      pool('Ca:S Mg:S Ba:S'),
      pool('Al:N Al:P'),
    ],
  },
  {
    id: 'ratio', drift: 41, spark: 7, label: false,
    pools: [
      pool('Mg:Cl Ca:Cl Mg:Br Ca:Br Mg:F Ca:F Ba:Cl Mg:I Ca:I'),
      pool('Na:O Li:O K:O Na:S Li:S K:S'),
      // Equal charges again, so crossing the charges without reducing gets caught.
      pool('Mg:O Ca:S Ba:O Al:N Ca:O Mg:S'),
      pool('Al:Cl Al:F Al:Br Al:I Li:N K:P Na:P'),
      pool('Al:O Al:S Mg:N Ca:N Mg:P Ca:P'),
    ],
  },
  {
    id: 'poly', drift: 44, spark: 6, label: true,
    pools: [
      pool('Na:OH K:OH Li:OH Na:NO3 K:NO3 K:NO2 Na:NO2 NH4:Cl NH4:NO3 Ca:CO3 Mg:SO4 Ca:SO4 Ba:SO4 Na:C2H3O2 Al:PO4'),
      pool('Na:SO4 K:SO4 Li:SO4 Na:CO3 K:CO3 Li:CO3 Na:SO3 K:SO3 Na:PO4 K:PO4'),
      pool('Ca:OH Mg:OH Ba:OH Mg:NO3 Ca:NO3 Ba:NO3 Ca:NO2 Ca:C2H3O2 Mg:C2H3O2'),
      pool('NH4:S NH4:SO4 NH4:CO3 NH4:SO3 NH4:PO4'),
      pool('Al:SO4 Ca:PO4 Mg:PO4 Ba:PO4 Al:OH Al:NO3'),
    ],
  },
  {
    id: 'metals', drift: 47, spark: 5.5, label: true,
    pools: [
      pool('Fe2:Cl Cu2:Cl Fe2:Br Cu2:Br Pb2:Cl Pb2:I Sn2:Cl Sn2:F Fe3:Cl Fe3:Br Fe3:F'),
      pool('Cu2:O Fe2:O Pb2:O Sn2:O Fe2:S Cu2:S Pb2:S Sn2:S'),
      pool('Cu1:O Cu1:S Pb4:O Sn4:O Sn4:S'),
      pool('Ag:Cl Ag:Br Ag:S Ag:NO3 Zn:O Zn:S Zn:Cl Zn:NO3'),
      pool('Fe3:O Cu2:SO4 Fe3:OH Fe2:OH Cu2:NO3 Cu2:OH Fe3:NO3 Pb2:NO3 Fe2:SO4 Fe3:SO4 Fe2:PO4'),
    ],
  },
];

export const pickCompounds = (stage: HarborStage, rng: () => number): Compound[] =>
  stage.pools.map((p) => p[Math.floor(rng() * p.length)]!);

export const stageCompounds = (stage: HarborStage): Compound[] =>
  [...new Map(stage.pools.flat().map((c) => [c.id, c])).values()];

/** Every compound the world can ask for, once each. */
export const ALL_COMPOUNDS: readonly Compound[] = [
  ...new Map(HARBOR_STAGES.flatMap((s) => s.pools.flat()).map((c) => [c.id, c])).values(),
];

// The check -------------------------------------------------------------------

export interface Bay {
  ion: Ion;
  n: number;
}
export interface Cargo {
  cation: Bay | null;
  anion: Bay | null;
}
export type Side = keyof Cargo;

export type CargoMistake =
  | 'empty' // nothing in one of the bays
  | 'signReversed' // the right element with + and − turned round
  | 'charge' // the right element with the wrong size of charge
  | 'numeral' // iron(II) for iron(III)
  | 'similarName' // nitrite for nitrate, or sulfide for sulfate
  | 'wrongIon'
  | 'notReduced' // the charges cancel, but not in the lowest ratio
  | 'numeralAsCount' // the Roman numeral used as the number of metal ions
  | 'oneEach' // one of each without looking at the charges
  | 'swapped' // the right numbers on the wrong ions
  | 'unbalanced';

export interface CargoResult {
  ok: boolean;
  mistake?: CargoMistake;
  /** The bay the mistake is in, when it is only one. */
  side?: Side;
}

const same = (a: Ion, b: Ion): boolean => a.parts.length === b.parts.length && a.parts.every(([s, n], k) => s === b.parts[k]![0] && n === b.parts[k]![1]);

export function checkCargo(c: Compound, have: Cargo): CargoResult {
  // A reversed sign puts the ion in the other bay, so look for that before calling a bay empty.
  for (const [side, other] of [['cation', 'anion'], ['anion', 'cation']] as const) {
    const stray = have[other];
    if (stray && stray.ion.fake && same(stray.ion, c[side])) return { ok: false, mistake: 'signReversed', side };
  }
  for (const side of ['cation', 'anion'] as const) {
    const bay = have[side];
    if (!bay || bay.n === 0) return { ok: false, mistake: 'empty', side };
  }
  for (const side of ['cation', 'anion'] as const) {
    const [got, want] = [have[side]!.ion, c[side]];
    if (got.id === want.id) continue;
    const mistake = same(got, want) ? (want.numeral ? 'numeral' : 'charge')
      : RELATED[want.id]?.includes(got.id) ? 'similarName' : 'wrongIon';
    return { ok: false, mistake, side };
  }
  const need = ratio(c);
  const [a, b] = [have.cation!.n, have.anion!.n];
  if (a === need.cation && b === need.anion) return { ok: true };
  const mistake = a * need.anion === b * need.cation ? 'notReduced'
    : c.cation.numeral && a > 1 && a === c.cation.charge ? 'numeralAsCount'
    : a === 1 && b === 1 ? 'oneEach'
    : a === need.anion && b === need.cation ? 'swapped'
    : 'unbalanced';
  return { ok: false, mistake };
}

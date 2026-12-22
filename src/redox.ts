// The chemistry of Spark Station: species and their charges, oxidation numbers,
// what is oxidized or reduced, and the cards of each stage. No drawing and no
// sentences, so every rule here can be tested alone. Half-reactions are never
// balanced: this is redox at the level of lessons 5.1 and 5.2.

import { contents, formulaHtml, read, type Equation } from './equations.ts';
import { shuffle } from './ionic.ts';
import { drawCards, type SortCard, type SorterStageBase, type Tray } from './sorter.ts';

/** "+4", "−3" or "0". An oxidation number always shows its sign, as in the lesson. */
export const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

// Species ---------------------------------------------------------------------

export interface Species {
  /** As typed below: "Fe^3+", "2Cl^-", "H2SO4". */
  id: string;
  coef: number;
  formula: string;
  /** The charge of one. */
  charge: number;
}

export function species(id: string): Species {
  const m = /^(\d*)([A-Za-z\d()]+)(?:\^(\d*)([+-]))?$/.exec(id);
  if (!m) throw new Error(`Not a species: ${id}`);
  return { id, coef: Number(m[1] || 1), formula: m[2]!, charge: m[4] ? Number(m[3] || 1) * (m[4] === '-' ? -1 : 1) : 0 };
}

/** A species as HTML. The element in `mark` is picked out. A charge of 1 is only a sign. */
export function speciesHtml(s: Species, mark?: string): string {
  const n = Math.abs(s.charge);
  return `${s.coef > 1 ? s.coef : ''}${markHtml(s.formula, mark)}${n ? `<sup>${n > 1 ? n : ''}${s.charge > 0 ? '+' : '−'}</sup>` : ''}`;
}

const markHtml = (formula: string, mark?: string): string =>
  formulaHtml(mark ? formula.replace(/[A-Z][a-z]?/g, (el) => (el === mark ? `<mark>${el}</mark>` : el)) : formula);

/** A reaction as HTML, with one element picked out. */
export function reactionHtml(eq: Equation, mark?: string): string {
  const side = (from: number, to: number): string =>
    eq.formulas.slice(from, to).map((f, i) => `<span class="nowrap">${eq.answer[from + i]! > 1 ? eq.answer[from + i] : ''}${markHtml(f, mark)}</span>`).join(' + ');
  return `<span class="formula">${side(0, eq.left)} → ${side(eq.left, eq.formulas.length)}</span>`;
}

// Oxidation numbers -------------------------------------------------------------

/** The rules of the lesson, then the metals with one charge. Peroxides and metal hydrides are never used here. */
const FIXED: Record<string, number> = { F: -1, Li: 1, Na: 1, K: 1, Mg: 2, Ca: 2, Ba: 2, Al: 3, Zn: 2, Ag: 1, H: 1, O: -2 };
/** For compounds with two unknown elements: the middle atom of a polyatomic ion, then one-atom anions. */
const IN_ION: readonly (readonly [string, string, number])[] = [['NO3', 'N', 5], ['SO4', 'S', 6], ['CO3', 'C', 4], ['PO4', 'P', 5]];
const ANIONS: Record<string, number> = { Cl: -1, Br: -1, I: -1, S: -2 };

/** The oxidation number of every element in a formula. */
export function numbers(formula: string, charge = 0): Map<string, number> {
  const atoms = [...contents(formula)];
  if (atoms.length === 1) return new Map([[atoms[0]![0], charge / atoms[0]![1]]]);
  const known = new Map(atoms.flatMap(([el]) => (el in FIXED ? [[el, FIXED[el]!] as const] : [])));
  const open = (): string[] => atoms.map(([el]) => el).filter((el) => !known.has(el));
  if (open().length > 1) for (const [ion, el, n] of IN_ION) if (formula.includes(ion)) known.set(el, n);
  if (open().length > 1) for (const el of open()) if (el in ANIONS) known.set(el, ANIONS[el]!);
  const sum = atoms.reduce((s, [el, n]) => s + n * (known.get(el) ?? 0), 0);
  const left = open();
  if (left.length === 1) known.set(left[0]!, (charge - sum) / contents(formula).get(left[0]!)!);
  else if (left.length || sum !== charge) throw new Error(`No oxidation numbers for ${formula}`);
  return new Map(atoms.map(([el]) => [el, known.get(el)!]));
}

export interface Change {
  el: string;
  before: number;
  after: number;
  /** The first formula on each side that has the element. */
  from: string;
  to: string;
}

/** Every element of a reaction, with its oxidation number on each side. */
export function changes(eq: Equation): Change[] {
  const find = (el: string, from: number, to: number): { n: number; f: string } => {
    const all = eq.formulas.slice(from, to).filter((f) => contents(f).has(el)).map((f) => ({ f, n: numbers(f).get(el)! }));
    if (new Set(all.map((x) => x.n)).size !== 1) throw new Error(`${el} has two oxidation numbers on one side of ${eq.id}`);
    return all[0]!;
  };
  const els = [...new Set(eq.formulas.slice(0, eq.left).flatMap((f) => [...contents(f).keys()]))];
  return els.map((el) => {
    const [a, b] = [find(el, 0, eq.left), find(el, eq.left, eq.formulas.length)];
    return { el, before: a.n, after: b.n, from: a.f, to: b.f };
  });
}

export const isRedox = (eq: Equation): boolean => changes(eq).some((c) => c.before !== c.after);

// Cards -------------------------------------------------------------------------

/** An atom or ion that changes, such as Na → Na⁺. */
export interface ChangeCard extends SortCard {
  kind: 'change';
  gate: 'oxidation' | 'reduction';
  from: Species;
  to: Species;
  /** Electrons lost or gained. */
  n: number;
  /** Whether the card writes the electrons, or only the charges. */
  written: boolean;
}

/** One element of a formula, to be given its oxidation number. The gate is the number. */
export interface NumberCard extends SortCard {
  kind: 'number';
  sp: Species;
  el: string;
  n: number;
}

/** One element of a reaction. */
export interface ElementCard extends SortCard {
  kind: 'element';
  gate: 'oxidized' | 'reduced' | 'same';
  eq: Equation;
  change: Change;
}

export interface ReactionCard extends SortCard {
  kind: 'reaction';
  gate: 'redox' | 'notRedox';
  eq: Equation;
}

export type RedoxCard = ChangeCard | NumberCard | ElementCard | ReactionCard;
export type RedoxTray = Tray<RedoxCard>;

export function changeCard(id: string, written: boolean): ChangeCard {
  const [from, to] = id.split('>').map(species) as [Species, Species];
  const lost = to.coef * to.charge - from.coef * from.charge;
  return { kind: 'change', id, gate: lost > 0 ? 'oxidation' : 'reduction', from, to, n: Math.abs(lost), written };
}

export function numberCard(id: string): NumberCard {
  const [text, el] = id.split(':') as [string, string];
  const sp = species(text);
  const n = numbers(sp.formula, sp.charge).get(el)!;
  return { kind: 'number', id, gate: signed(n), sp, el, n };
}

export const elementCards = (eq: Equation): ElementCard[] => changes(eq).map((change) => ({
  kind: 'element', id: `${eq.id}:${change.el}`, eq, change,
  gate: change.after > change.before ? 'oxidized' : change.after < change.before ? 'reduced' : 'same',
}));

export const reactionCard = (id: string): ReactionCard => {
  const eq = read(id);
  return { kind: 'reaction', id, gate: isRedox(eq) ? 'redox' : 'notRedox', eq };
};

/** A change as HTML, with electrons on the side they belong: "Fe³⁺ + e⁻ → Fe²⁺". */
export function changeHtml(c: ChangeCard, written = c.written): string {
  const e = ` + ${c.n > 1 ? c.n : ''}e<sup>−</sup>`;
  const [gain, lose] = [written && c.gate === 'reduction', written && c.gate === 'oxidation'];
  return `<span class="formula"><span class="nowrap">${speciesHtml(c.from)}${gain ? e : ''}</span> → <span class="nowrap">${speciesHtml(c.to)}${lose ? e : ''}</span></span>`;
}

// Mistakes with oxidation numbers ---------------------------------------------------

export type NumberMistake =
  | 'free' // gave a free element the charge of its ion
  | 'once' // left out how many atoms there are
  | 'undivided' // gave the total for all the atoms, not for one
  | 'charge' // made the numbers of an ion add up to 0
  | 'sign'
  | 'other';

/** The charge an uncombined element is likely to be given by mistake. */
const USUAL: Record<string, number> = { O: -2, N: -3, Cl: -1, Br: -1, H: 1, Fe: 3, Cu: 2, Mg: 2, Na: 1, Al: 3, Zn: 2 };

/** The wrong numbers this card invites, each with the mistake behind it. The first match is the diagnosis. */
export function traps(c: NumberCard): { n: number; mistake: NumberMistake }[] {
  const atoms = contents(c.sp.formula);
  const out: { n: number; mistake: NumberMistake }[] = [];
  const add = (n: number, mistake: NumberMistake): void => {
    if (Number.isInteger(n) && Math.abs(n) <= 7 && n !== c.n && !out.some((t) => t.n === n)) out.push({ n, mistake });
  };
  const count = atoms.get(c.el)!;
  if (atoms.size === 1) {
    if (c.sp.charge === 0) add(USUAL[c.el] ?? 1, 'free');
    else add(0, 'other');
  } else {
    const all = numbers(c.sp.formula, c.sp.charge);
    const others = [...atoms].filter(([el]) => el !== c.el);
    add(c.sp.charge - others.reduce((s, [el]) => s + all.get(el)!, 0), 'once');
    if (count > 1) add(count * c.n, 'undivided');
    if (c.sp.charge) add(-others.reduce((s, [el, n]) => s + n * all.get(el)!, 0) / count, 'charge');
  }
  add(-c.n, 'sign');
  return out;
}

export const diagnose = (c: NumberCard, gate: string): NumberMistake => traps(c).find((t) => signed(t.n) === gate)?.mistake ?? 'other';

/** "2(+1) + x + 4(−2) = 0", with the total of the known atoms and the number of unknown ones. */
export function solving(c: NumberCard): { sum: string; known: number; count: number } {
  const all = numbers(c.sp.formula, c.sp.charge);
  const atoms = [...contents(c.sp.formula)];
  const terms = atoms.map(([el, n]) => (el === c.el ? `${n > 1 ? n : ''}x` : `${n > 1 ? n : ''}(${signed(all.get(el)!)})`));
  const known = atoms.reduce((s, [el, n]) => s + (el === c.el ? 0 : n * all.get(el)!), 0);
  return { sum: `${terms.join(' + ')} = ${signed(c.sp.charge)}`, known, count: contents(c.sp.formula).get(c.el)! };
}

// The stages --------------------------------------------------------------------------

export type RedoxStageId = 'loseGain' | 'oxNumbers' | 'upDown' | 'redoxOrNot';

export interface RedoxStage extends SorterStageBase {
  id: RedoxStageId;
  /** Cards on each of the five trays. In `upDown` the reaction decides. */
  sizes: readonly number[];
  pools: readonly (readonly RedoxCard[])[];
}

const list = <T>(text: string, make: (id: string) => T): T[] => text.trim().split(/\s+/).map(make);
const written = (ids: string): RedoxCard[] => list(ids, (id) => changeCard(id, true));
const hidden = (ids: string): RedoxCard[] => list(ids, (id) => changeCard(id, false));
const nums = (ids: string): RedoxCard[] => list(ids, numberCard);
const reactions = (ids: string): RedoxCard[] => list(ids, reactionCard);

export const REDOX_STAGES: readonly RedoxStage[] = [
  {
    id: 'loseGain', spark: 0, sizes: [3, 3, 3, 4, 4],
    pools: [
      written('Na>Na^+ K>K^+ Mg>Mg^2+ Ca>Ca^2+ Li>Li^+ Cl>Cl^- F>F^- O>O^2- S>S^2- Br>Br^-'),
      written('Zn>Zn^2+ Al>Al^3+ Fe>Fe^2+ Cu>Cu^2+ Cu^2+>Cu Ag^+>Ag Zn^2+>Zn Fe^2+>Fe N>N^3-'),
      written('Fe^2+>Fe^3+ Cu^+>Cu^2+ Sn^2+>Sn^4+ 2Cl^->Cl2 Fe^3+>Fe^2+ Cu^2+>Cu^+ Sn^4+>Sn^2+ Cl2>2Cl^- 2H^+>H2'),
      // From here the electrons are left off, so the charges have to be compared.
      hidden('Na>Na^+ Ca>Ca^2+ Al>Al^3+ Zn>Zn^2+ S>S^2- Br>Br^- Ag^+>Ag Cu^2+>Cu Pb^2+>Pb'),
      hidden('Fe^2+>Fe^3+ Cu^+>Cu^2+ Sn^2+>Sn^4+ 2Br^->Br2 H2>2H^+ Fe^3+>Fe^2+ Sn^4+>Sn^2+ Br2>2Br^- 2H^+>H2 Pb^4+>Pb^2+'),
    ],
  },
  {
    id: 'oxNumbers', spark: 8, sizes: [3, 3, 3, 3, 3],
    pools: [
      nums('O2:O Fe:Fe Cl2:Cl N2:N Na^+:Na S^2-:S Mg^2+:Mg Cl^-:Cl Al^3+:Al Fe^3+:Fe'),
      nums('H2O:O H2O:H MgO:O NaCl:Na NaCl:Cl CaF2:Ca CaF2:F K2O:K AlCl3:Al AlCl3:Cl HCl:Cl'),
      nums('CO2:C CO:C CH4:C NH3:N SO2:S SO3:S NO2:N NO:N H2S:S Fe2O3:Fe FeO:Fe N2O:N'),
      nums('H2SO4:S HNO3:N H2CO3:C CaCO3:C Na2SO4:S H3PO4:P H2SO3:S HNO2:N KClO3:Cl KMnO4:Mn'),
      nums('NO3^-:N NH4^+:N SO4^2-:S CO3^2-:C NO2^-:N PO4^3-:P SO3^2-:S MnO4^-:Mn Cr2O7^2-:Cr'),
    ],
  },
  {
    id: 'upDown', spark: 7, sizes: [2, 2, 3, 3, 4],
    pools: [
      reactions('2Mg+O2>2MgO 2Na+Cl2>2NaCl 2Al+3Cl2>2AlCl3 2H2+O2>2H2O Mg+Cl2>MgCl2'),
      reactions('4Fe+3O2>2Fe2O3 N2+3H2>2NH3 2H2O>2H2+O2 4Al+3O2>2Al2O3 2HgO>2Hg+O2'),
      reactions('Zn+2HCl>ZnCl2+H2 Mg+2HCl>MgCl2+H2 Cl2+2NaBr>2NaCl+Br2 Zn+CuCl2>ZnCl2+Cu Cl2+2KI>2KCl+I2'),
      reactions('Fe2O3+3CO>2Fe+3CO2 CH4+2O2>CO2+2H2O 2Al+Fe2O3>Al2O3+2Fe C2H4+3O2>2CO2+2H2O 2KClO3>2KCl+3O2'),
      reactions('Zn+CuSO4>ZnSO4+Cu Cu+2AgNO3>Cu(NO3)2+2Ag Fe+CuSO4>FeSO4+Cu Zn+2AgNO3>Zn(NO3)2+2Ag Zn+H2SO4>ZnSO4+H2'),
    ],
  },
  {
    // Every pool has both answers, and drawCards picks them equally often.
    id: 'redoxOrNot', spark: 6, sizes: [3, 3, 3, 3, 3],
    pools: [
      reactions('2Mg+O2>2MgO 2Na+Cl2>2NaCl Zn+2HCl>ZnCl2+H2 AgNO3+NaCl>AgCl+NaNO3 NaOH+HCl>NaCl+H2O BaCl2+Na2SO4>BaSO4+2NaCl'),
      reactions('CH4+2O2>CO2+2H2O Zn+CuSO4>ZnSO4+Cu 2Al+3Cl2>2AlCl3 CaCl2+Na2CO3>CaCO3+2NaCl MgO+2HCl>MgCl2+H2O KOH+HCl>KCl+H2O'),
      // Decomposition and synthesis can be either.
      reactions('2H2O>2H2+O2 N2+3H2>2NH3 2HgO>2Hg+O2 CaCO3>CaO+CO2 CaO+H2O>Ca(OH)2 H2CO3>H2O+CO2'),
      reactions('Fe2O3+3CO>2Fe+3CO2 2KClO3>2KCl+3O2 Cu+2AgNO3>Cu(NO3)2+2Ag SO3+H2O>H2SO4 Mg(OH)2>MgO+H2O Fe2O3+6HCl>2FeCl3+3H2O'),
      reactions('2Al+3CuCl2>2AlCl3+3Cu 4Fe+3O2>2Fe2O3 Cl2+2KI>2KCl+I2 C2H4+3O2>2CO2+2H2O CaO+CO2>CaCO3 H2SO4+2NaOH>Na2SO4+2H2O 2Al(OH)3>Al2O3+3H2O CaCO3+2HCl>CaCl2+H2O+CO2'),
    ],
  },
];

/** The four number gates of a tray: the answers, then the numbers its mistakes lead to. */
export function numberGates(cards: readonly NumberCard[], rng: () => number): string[] {
  const out = new Set(cards.map((c) => c.n));
  for (const { n } of shuffle(cards.flatMap(traps), rng)) if (out.size < 4) out.add(n);
  for (const n of [-1, 1, -2, 2, 0]) if (out.size < 4) out.add(n);
  return [...out].sort((a, b) => a - b).map(signed);
}

/** The five trays of a run. No card comes up twice. */
export function pickTrays(stage: RedoxStage, rng: () => number): RedoxTray[] {
  const used = new Set<string>();
  return stage.pools.map((pool, i) => {
    if (stage.id === 'upDown') {
      const { eq } = pool[Math.floor(rng() * pool.length)] as ReactionCard;
      return { gates: ['oxidized', 'same', 'reduced'], cards: shuffle(elementCards(eq), rng), finds: [eq.id] };
    }
    const cards = drawCards(pool, stage.sizes[i]!, rng, used);
    const gates = stage.id === 'oxNumbers' ? numberGates(cards as NumberCard[], rng)
      : stage.id === 'loseGain' ? ['oxidation', 'reduction'] : ['redox', 'notRedox'];
    return { gates, cards, finds: cards.map((c) => c.id) };
  });
}

/** Everything that can be collected, once each: changes, oxidation numbers and reactions. */
export const ALL_REDOX: readonly RedoxCard[] = [...new Map(REDOX_STAGES.flatMap((s) => s.pools.flat()).map((c) => [c.id, c])).values()];

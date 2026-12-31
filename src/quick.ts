// The short questions of the boss fights and the Warm-Up Mission: one kind of
// question or more for each stage, made from the same chemistry and explained
// with the same words as the stage itself. No drawing and no page.

import {
  BAY_SORT, askHtml as solutionAsk, bayUnit, cardHtml as bayCard, explainCard as explainBay, gateLabel as bayGate,
} from './bayStrings.ts';
import { STAGES, chargeOnSymbol, chargeText, elementFor, pickTargets, type Lang, type StageId, type Target as AtomTarget } from './chem.ts';
import { valueChoices, type Conversion } from './convert.ts';
import {
  HEIGHTS_STAGES, atom, atomOf, boxesHtml, configHtml, fillUp, orderHtml, outer, spread, stageTargets, subHtml, valence, type HeightsStageId, type Sub, type Target as HeightsTarget,
} from './electrons.ts';
import { ENERGY_STAGES, type EnergyStageId } from './energy.ts';
import { RIDGE_STAGES, TYPES, classify, equationHtml, formulaHtml, stageEquations, termHtml, type Equation, type RidgeStageId } from './equations.ts';
import { FOREST, bonusFor, nameOf, spellings, worked } from './forestStrings.ts';
import { balance } from './harborStrings.ts';
import { HEIGHTS, trendWhy } from './heightsStrings.ts';
import { HARBOR_STAGES, IONS, compoundName, formulaOf, ionHtml, isPoly, labels, ratio, shuffle, stageCompounds, type Compound, type HarborStageId } from './ionic.ts';
import { explainValue, quantityHtml, setupHtml, type UnitHtml } from './minerStrings.ts';
import { explainMass, massSum, mineUnit, ratioAsk } from './minesStrings.ts';
import { FOREST_STAGES, POLAR_FROM, SHAPES, atomsOf as moleculeAtoms, polarity, pull, shapeOf, stageTargets as forestTargets, valence as moleculeValence, type ForestStageId } from './molecules.ts';
import { MINE_STAGES, SUBSTANCES, atomMass, atomsOf, elementsOf, massChoices, molarMass, type MineStageId, type MineTask } from './moles.ts';
import { REDOX_STAGES, elementCards, numberGates, type NumberCard as OxCard, type ReactionCard, type RedoxCard, type RedoxStageId } from './redox.ts';
import type { AnyStageId } from './registry.ts';
import { explainBridge, RIDGE } from './ridgeStrings.ts';
import { MINE_BAY_STAGES, SORT_BAY_STAGES, solubility, type BayStageId, type CurveCard, type NumberCard as PhCard } from './solutions.ts';
import { SPARK, cardHtml as sparkCard, explainCard as explainSpark, gateLabel as sparkGate } from './sparkStrings.ts';
import { capital, formName } from './strings.ts';
import { VOLCANO, cardHtml as volcanoCard, explainCard as explainVolcano, gateLabel as volcanoGate } from './volcanoStrings.ts';

export interface Quick {
  /** Two questions with the same id are the same question. */
  id: string;
  stage: AnyStageId;
  /** What is asked, and what it is about. Both are HTML. */
  ask: string;
  show: string;
  /** Two to four answers, as HTML, and the place of the right one. */
  options: string[];
  right: number;
  /** Why the answer at this place is wrong, with the rule and the working. */
  why(picked: number): string[];
}

type Rng = () => number;
type Made = Omit<Quick, 'stage'>;
type Maker = (rng: Rng, lang: Lang, es: boolean) => Made;

const one = <T>(list: readonly T[], rng: Rng): T => list[Math.floor(rng() * list.length)]!;

/** An answer, and what to say to a student who picks it. */
interface Choice { html: string; why?: string }

/** Put the right answer among up to three different wrong ones. `keep` leaves them in the order given. */
function made(id: string, ask: string, show: string, right: string, wrong: readonly (string | Choice)[], rule: readonly string[], rng: Rng): Made {
  const all: Choice[] = [{ html: right }];
  for (const w of wrong) {
    const c = typeof w === 'string' ? { html: w } : w;
    if (all.length < 4 && all.every((o) => o.html !== c.html)) all.push(c);
  }
  const options = shuffle(all, rng);
  return { id, ask, show, options: options.map((o) => o.html), right: options.findIndex((o) => o.html === right), why: (i) => [options[i]?.why ?? '', ...rule].filter(Boolean) };
}

/** A question whose answers always stand in the same order, such as acid or base. */
const sorted = (id: string, ask: string, show: string, gates: readonly string[], right: string, label: (gate: string) => string, why: (gate: string) => string[]): Made =>
  ({ id, ask, show, options: gates.map(label), right: gates.indexOf(right), why: (i) => why(gates[i]!) });

/** Whole numbers near the right one, after the ones that come from a real mistake. */
const near = (right: number, traps: readonly number[], least = 0): string[] =>
  [...traps, right + 1, right - 1, right + 2, right + 3].filter((n) => n >= least && n !== right).map(String);

const f = (html: string): string => `<span class="formula">${html}</span>`;

// Atom City ---------------------------------------------------------------------------

const PART = {
  en: { p: 'protons', n: 'neutrons', e: 'electrons' }, es: { p: 'protones', n: 'neutrones', e: 'electrones' },
} as const;
const many = (k: 'p' | 'n' | 'e', lang: Lang): string => (lang === 'es' ? `¿Cuántos ${PART.es[k]} tiene?` : `How many ${PART.en[k]} does it have?`);

function nuclide(t: AtomTarget, numbers: boolean): string {
  const e = elementFor(t.z)!;
  return `<span class="nuclide">${numbers ? `<span class="nums"><sup>${t.a}</sup><sub>${t.z}</sub></span>` : ''}<b>${e.symbol}</b>${t.charge ? `<sup class="chg">${chargeOnSymbol(t.charge)}</sup>` : ''}</span>`;
}

/** The rule for one particle, worked out for this atom. */
function atomRule(t: AtomTarget, k: 'p' | 'n' | 'e', es: boolean): string {
  if (k === 'p') return es ? `Protones = número atómico = ${t.z}.` : `Protons = atomic number = ${t.z}.`;
  if (k === 'n') return `${es ? 'Neutrones = número de masa − número atómico' : 'Neutrons = mass number − atomic number'} = ${t.a} − ${t.z} = ${t.a - t.z}.`;
  if (!t.charge) return es ? `En un átomo neutro, electrones = protones = ${t.z}.` : `In a neutral atom, electrons = protons = ${t.z}.`;
  const [n, lost] = [Math.abs(t.charge), t.charge > 0];
  return es ? `Una carga de ${chargeText(t.charge)} significa ${n} ${lost ? 'menos' : 'más'} que los protones: ${t.z} ${lost ? '−' : '+'} ${n} = ${t.z - t.charge}.`
    : `A charge of ${chargeText(t.charge)} means ${n} ${lost ? 'fewer' : 'more'} than the protons: ${t.z} ${lost ? '−' : '+'} ${n} = ${t.z - t.charge}.`;
}

function atomQuestion(stage: StageId): Maker {
  return (rng, lang, es) => {
    const pool = STAGES.find((s) => s.id === stage)!;
    const t = one(pickTargets(pool, rng), rng);
    const e = elementFor(t.z)!;
    const n = t.a - t.z;
    const electrons = t.z - t.charge;
    const number = es ? `Número atómico ${t.z}` : `Atomic number ${t.z}`;
    const answers = { p: t.z, n, e: electrons };
    const traps = { p: [t.a, n, electrons], n: [t.a, t.z, e.avg - t.z, t.a + t.z], e: [t.z, t.z + t.charge, n, t.a] };
    const about = (k: 'p' | 'n' | 'e', show: string): Made =>
      made(`${t.z}-${t.a}-${t.charge}-${k}`, many(k, lang), show, String(answers[k]), near(answers[k], traps[k]), [atomRule(t, k, es)], rng);
    if (stage === 'neutral') return about(one(['p', 'n', 'e'] as const, rng), `${formName(t, lang)} <small>${number}, ${es ? 'número de masa' : 'mass number'} ${t.a}. ${es ? 'Neutro' : 'Neutral'}.</small>`);
    if (stage === 'isotopes') return about('n', `${formName(t, lang)} <small>${number}</small>`);
    if (stage === 'symbols') return about(one(t.charge ? ['p', 'n', 'e', 'e'] as const : ['p', 'n', 'n'] as const, rng), nuclide(t, true));
    if (rng() < 0.5) return about('e', `${nuclide(t, false)} <small>${number}</small>`);
    const c = t.charge;
    return made(`${t.z}-charge-${c}`, es ? '¿Cuál es su carga?' : 'What is its charge?', es ? `${t.z} protones, ${electrons} electrones` : `${t.z} protons, ${electrons} electrons`,
      chargeText(c), [chargeText(-c), '0', ...[1, 2, 3].filter((k) => k !== Math.abs(c)).map((k) => chargeText(Math.sign(c) * k))],
      [es ? `Los protones son positivos y los electrones negativos: ${t.z} − ${electrons} = ${c > 0 ? c : `−${-c}`}.` : `Protons are positive and electrons are negative: ${t.z} − ${electrons} = ${c > 0 ? c : `−${-c}`}.`], rng);
  };
}

/** Isotopes found in nature, plus the best-known radioactive ones, by atomic number. */
const NATURAL: Record<number, readonly number[]> = {
  1: [1, 2, 3], 2: [3, 4], 3: [6, 7], 5: [10, 11], 6: [12, 13, 14], 7: [14, 15], 8: [16, 17, 18], 10: [20, 21, 22], 12: [24, 25, 26], 14: [28, 29, 30], 16: [32, 33, 34], 17: [35, 37], 18: [36, 38, 40], 19: [39, 40, 41], 20: [40, 42, 43, 44],
};

const isotopes: Maker = (rng, lang, es) => {
  const kind = rng();
  if (kind < 0.3) return atomQuestion('isotopes')(rng, lang, es);
  const z = Number(one(Object.keys(NATURAL), rng));
  const a = one(NATURAL[z]!, rng);
  const n = a - z;
  const name = formName({ z, a, charge: 0 }, lang);
  const parts = (p: number, k: number): string => (es ? `${p} ${p === 1 ? 'protón' : 'protones'}, ${k} ${k === 1 ? 'neutrón' : 'neutrones'}` : `${p} ${p === 1 ? 'proton' : 'protons'}, ${k} ${k === 1 ? 'neutron' : 'neutrons'}`);
  if (kind < 0.65) {
    return made(`mass-${z}-${a}`, es ? '¿Cuál es su número de masa?' : 'What is its mass number?', parts(z, n), String(a), near(a, [z, n, Math.abs(n - z), a + z], 1),
      [es ? `Número de masa = protones + neutrones = ${z} + ${n} = ${a}.` : `Mass number = protons + neutrons = ${z} + ${n} = ${a}.`], rng);
  }
  const b = one(NATURAL[z]!.filter((k) => k !== a), rng);
  return made(`isotope-${z}-${a}-${b}`, es ? '¿Cuál es otro isótopo del mismo elemento?' : 'Which is another isotope of the same element?', `${name} <small>${parts(z, n)}</small>`,
    parts(z, b - z), [parts(z + 1, n), ...(n > 1 ? [parts(z + 1, n - 1)] : []), parts(z + 2, n + 1), parts(z + 1, n + 2)],
    [es ? `Los isótopos tienen los mismos protones, aquí ${z}, y distinto número de neutrones.` : `Isotopes have the same number of protons, here ${z}, and different numbers of neutrons.`], rng);
};

// Electron Heights ----------------------------------------------------------------------

const heightsTargets = (id: HeightsStageId): HeightsTarget[] => stageTargets(HEIGHTS_STAGES.find((s) => s.id === id)!);

const ROOMS = { s: 1, p: 3, d: 5 } as const;

const orbitals: Maker = (rng, _lang, es) => {
  const kind = rng();
  if (kind < 0.15) {
    const letter = one(['s', 'p', 'd'] as const, rng);
    const [rooms, all] = [ROOMS[letter], ROOMS[letter] * 2];
    const rule = es ? `Un subnivel ${letter} tiene ${rooms} ${rooms === 1 ? 'orbital' : 'orbitales'}, con 2 electrones como máximo en cada uno: ${rooms} × 2 = ${all}.` : `${letter === 's' ? 'An' : 'A'} ${letter} sublevel has ${rooms} ${rooms === 1 ? 'orbital' : 'orbitals'}, with at most 2 electrons in each: ${rooms} × 2 = ${all}.`;
    return rng() < 0.5
      ? made(`room-${letter}`, es ? '¿Cuántos electrones caben?' : 'How many electrons fit?', es ? `un subnivel ${letter} completo` : `one whole ${letter} sublevel`, String(all), ['2', '6', '10', '8'], [rule], rng)
      : made(`orbitals-${letter}`, es ? '¿Cuántos orbitales tiene?' : 'How many orbitals does it have?', es ? `un subnivel ${letter}` : `one ${letter} sublevel`, String(rooms), ['1', '3', '5', '2'], [rule], rng);
  }
  if (kind < 0.35) {
    const z = one([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 31, 32, 33, 34, 35], rng);
    const last = z < 5 ? '2s' : z < 11 ? '2p' : z < 13 ? '3s' : z < 19 ? '3p' : '4p';
    const n = fillUp(z)[last]!;
    const rooms = last[1] === 's' ? 1 : 3;
    const single = n <= rooms ? n : rooms * 2 - n;
    return made(`unpaired-${z}`, es ? '¿Cuántos electrones están sin pareja?' : 'How many electrons are unpaired?', `${atomOf(z).symbol} <small>${configHtml(z)}</small>`,
      String(single), near(single, [n, 3, 1, 0], 0),
      [es ? `Solo importa el último subnivel, ${last}. Los demás están llenos, con todos en pareja.` : `Only the last sublevel, ${last}, matters. The others are full, with every electron paired.`,
        es ? `En ${last} hay ${n} en ${rooms} ${rooms === 1 ? 'orbital' : 'orbitales'}, uno en cada orbital antes de formar parejas: ${single} sin pareja.` : `${last} holds ${n} in ${rooms} ${rooms === 1 ? 'orbital' : 'orbitals'}, one in each before any pair: ${single} unpaired.`], rng);
  }
  if (kind < 0.55) {
    const z = one(Array.from({ length: 34 }, (_, i) => i + 3).filter((k) => k !== 24 && k !== 29), rng);
    const last: Sub = z < 5 ? '2s' : z < 11 ? '2p' : z < 13 ? '3s' : z < 19 ? '3p' : z < 21 ? '4s' : z < 31 ? '3d' : '4p';
    return made(`last-${z}`, es ? '¿A qué subnivel llega su último electrón?' : 'Which sublevel gets its last electron?', `${atomOf(z).symbol} <small>${es ? 'Número atómico' : 'Atomic number'} ${z}</small>`,
      last, shuffle((['2s', '2p', '3s', '3p', '4s', '3d', '4p'] as Sub[]).filter((x) => x !== last), rng).slice(0, 3),
      [es ? `Llena de menor a mayor energía hasta contar ${z}: ${configHtml(z)}.` : `Fill from the lowest energy up to a count of ${z}: ${configHtml(z)}.`, ...(last === '3d' || last === '4s' ? [es ? '4s se llena antes que 3d.' : '4s fills before 3d.'] : [])], rng);
  }
  if (kind < 0.72) {
    const order: Sub[] = ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p'];
    const at = 1 + Math.floor(rng() * 6); // 2s to 3d is full, and the next one is asked
    const next = order[at + 1]!;
    return made(`next-${next}`, es ? `¿Qué subnivel se llena después de ${order[at]}?` : `Which sublevel fills after ${order[at]}?`, order.slice(0, at + 1).join(' '),
      next, [order[at + 2] ?? '4d', order[at - 1]!, next === '4s' ? '3d' : '4s', '4d'],
      [`${es ? 'Se llena primero la menor energía' : 'The lowest energy fills first'}: ${order.join(' ')}.`, ...(next === '4s' || next === '3d' ? [es ? '4s tiene menos energía que 3d, así que se llena antes.' : '4s is lower in energy than 3d, so it fills first.'] : [])], rng);
  }
  const z = one([5, 6, 7, 8, 9, 13, 14, 15, 16, 17], rng);
  const sub: Sub = z < 11 ? '2p' : '3p';
  const n = fillUp(z)[sub]!;
  const { symbol } = elementFor(z)!;
  const box = (rooms: number[]): string => boxesHtml([[sub, rooms]]);
  const wrong: Record<number, number[][]> = {
    1: [[2, 0, 0], [1, 1, 0], [1, 1, 1]], 2: [[2, 0, 0], [1, 1, 1], [2, 1, 0]], 3: [[2, 1, 0], [2, 1, 1], [1, 1, 0]], 4: [[2, 2, 0], [1, 1, 1], [2, 2, 1]], 5: [[2, 2, 2], [2, 1, 1], [2, 2, 0]],
  };
  return made(`diagram-${z}`, es ? `¿Cuál es su diagrama ${sub}?` : `Which is its ${sub} diagram?`, `${symbol} <small>${es ? `${z} electrones` : `${z} electrons`}</small>`,
    box(spread(sub, n)), wrong[n]!.map(box),
    [es ? `${symbol} tiene ${n} ${n === 1 ? 'electrón' : 'electrones'} en ${sub}: ${configHtml(z)}.` : `${symbol} has ${n} ${n === 1 ? 'electron' : 'electrons'} in ${sub}: ${configHtml(z)}.`,
      es ? 'Regla de Hund: primero uno en cada orbital, y luego se aparean.' : 'Hund’s rule: one in each orbital first, then pair.'], rng);
};

const shorthand: Maker = (rng, _lang, es) => {
  const targets = heightsTargets('shorthand').map((t) => atom(t.atoms[0]!));
  const a = one(targets, rng);
  const config = fillUp(a.z);
  const sum = `${Object.values(config).join(' + ')} = ${a.z}`;
  // Past calcium the last sublevel depends on how the notation is written, so only the whole one is asked.
  if (a.z > 20 || a.z < 3 || rng() < 0.5) {
    const others = shuffle(targets.filter((b) => b.z !== a.z), rng).sort((x, y) => Math.abs(x.z - a.z) - Math.abs(y.z - a.z));
    return made(`whose-${a.z}`, es ? '¿De qué elemento es?' : 'Which element is this?', configHtml(a.z), `${a.symbol} (${a.z})`, others.slice(0, 3).map((b) => `${b.symbol} (${b.z})`),
      [`${es ? 'Suma los electrones' : 'Add up the electrons'}: ${sum}.`, es ? 'En un átomo neutro, esa suma es el número atómico.' : 'In a neutral atom, that sum is the atomic number.'], rng);
  }
  const subs = Object.entries(config) as [Sub, number][];
  const [sub, n] = subs[subs.length - 1]!;
  const cap = sub[1] === 's' ? 2 : 6;
  const other = `${Number(sub[0]) - 1 || 3}${sub[1]}` as Sub;
  const wrong = [n + 1, n - 1, n + 2, n - 2].filter((k) => k > 0 && k <= cap).map((k) => subHtml(sub, k));
  return made(`ends-${a.z}`, es ? '¿En qué termina su notación?' : 'How does its notation end?', `${a.symbol} <small>${es ? 'Número atómico' : 'Atomic number'} ${a.z}</small>`,
    subHtml(sub, n), [...wrong.slice(0, 2), subHtml(other === '1p' as Sub ? '3p' : other, n), subHtml(sub[1] === 's' ? '3p' : '4s', 1), subHtml('3d', 1)], [`${configHtml(a.z)}: ${sum}.`], rng);
};

const dots: Maker = (rng, _lang, es) => {
  const t = one(heightsTargets('valence'), rng);
  const a = atom(t.atoms[0]!);
  const n = valence(a);
  const byGroup = t.clue === 'group';
  const top = byGroup ? {} : outer(a.z);
  const parts = Object.values(top);
  const rule = byGroup
    ? a.group > 12 ? (es ? `Grupo ${a.group}: quita el 1 y quedan ${n}.` : `Group ${a.group}: drop the 1, and ${n} is left.`) : es ? `En los grupos 1 y 2 es el número del grupo: ${n}.` : `In groups 1 and 2 it is the group number: ${n}.`
    : `${es ? 'Cuenta todo el nivel más alto' : 'Count the whole highest level'}: ${Object.entries(top).map(([s, k]) => subHtml(s as Sub, k!)).join(' ')}, ${parts.length > 1 ? `${parts.join(' + ')} = ` : ''}${n}.`;
  return made(`valence-${a.symbol}`, es ? '¿Cuántos electrones de valencia?' : 'How many valence electrons?', byGroup ? `${a.symbol} <small>${es ? 'Grupo' : 'Group'} ${a.group}</small>` : `${a.symbol} <small>${configHtml(a.z)}</small>`,
    String(n), near(n, byGroup ? [a.group, a.period, 8 - n] : [parts[parts.length - 1]!, a.z, 8 - n], 1), [rule], rng);
};

const TREND_ASK = {
  en: { radius: ['Which atom is the smallest?', 'Which atom is the largest?'], energy: ['Which has the lowest ionization energy?', 'Which has the highest ionization energy?'], reactivity: ['Which is the least reactive?', 'Which is the most reactive?'] },
  es: { radius: ['¿Qué átomo es el más pequeño?', '¿Qué átomo es el más grande?'], energy: ['¿Cuál tiene la menor energía de ionización?', '¿Cuál tiene la mayor energía de ionización?'], reactivity: ['¿Cuál es el menos reactivo?', '¿Cuál es el más reactivo?'] },
} as const;
const trends: Maker = (rng, lang, es) => {
  const t = one(heightsTargets('trends'), rng);
  const last = rng() < 0.6;
  const a = atom(t.atoms[0]!);
  const group = a.group === atom(t.atoms[1]!).group;
  const h = HEIGHTS[lang];
  return made(`${t.id}-${last}`, TREND_ASK[lang][t.trend!][last ? 1 : 0], `<small>${h.trends[t.trend!]}, ${group ? `${es ? 'grupo' : 'group'} ${a.group}` : `${es ? 'periodo' : 'period'} ${a.period}`}</small>`,
    last ? t.atoms[t.atoms.length - 1]! : t.atoms[0]!, last ? t.atoms.slice(0, -1) : t.atoms.slice(1), [trendWhy(t, lang), `${h.ends[t.trend!][0]} &lt; ${h.ends[t.trend!][1]}: ${orderHtml(t.atoms)}.`], rng);
};

// Ion Harbor --------------------------------------------------------------------------------

const compoundsOf = (id: HarborStageId): Compound[] => stageCompounds(HARBOR_STAGES.find((s) => s.id === id)!);
const LABEL_WHY = {
  en: {
    parentheses: 'More than one polyatomic ion needs parentheses, with the subscript outside.', swapped: 'Those subscripts are on the wrong ions.', numeral: 'The Roman numeral is the charge of the metal, not its subscript.',
    notReduced: 'The charges cancel there, but it is not the lowest ratio.', inside: 'The small numbers inside a polyatomic ion never change.', counts: 'The charges do not cancel in that ratio.',
  },
  es: {
    parentheses: 'Más de un ion poliatómico va entre paréntesis, con el subíndice afuera.', swapped: 'Esos subíndices están en los iones equivocados.', numeral: 'El número romano es la carga del metal, no su subíndice.',
    notReduced: 'Ahí las cargas se cancelan, pero no es la proporción más pequeña.', inside: 'Los números pequeños dentro de un ion poliatómico nunca cambian.', counts: 'En esa proporción las cargas no se cancelan.',
  },
} as const;

function formulaQuestion(c: Compound, rng: Rng, lang: Lang, es: boolean): Made {
  const all = labels(c, rng);
  return {
    id: `formula-${c.id}`, ask: es ? '¿Cuál es la fórmula?' : 'Which is the formula?', show: `${capital(compoundName(c, lang))} <small>${ionHtml(c.cation)} ${es ? 'y' : 'and'} ${ionHtml(c.anion)}</small>`,
    options: all.map((l) => f(l.html)), right: all.findIndex((l) => !l.mistake),
    why: (i) => [...(all[i]?.mistake ? [LABEL_WHY[lang][all[i].mistake]] : []), `${es ? 'Las cargas deben sumar 0' : 'The charges must add up to 0'}: ${balance(c)}. ${es ? 'La fórmula es' : 'The formula is'} ${formulaOf(c)}.`],
  };
}

const equal: Maker = (rng, lang, es) => {
  if (rng() < 0.5) return formulaQuestion(one(compoundsOf('equal'), rng), rng, lang, es);
  const i = one([...IONS.values()].filter((x) => x.group !== undefined && x.id !== 'Al'), rng);
  const n = Math.abs(i.charge);
  const [right, back] = [chargeText(i.charge), chargeText(-i.charge)];
  const lost = i.charge > 0;
  const v = i.group! > 12 ? i.group! - 10 : i.group!;
  return made(`charge-${i.id}`, es ? '¿Qué carga tiene su ion?' : 'What charge does its ion have?', `${i.parts[0]![0]} <small>${es ? 'Grupo' : 'Group'} ${i.group}</small>`, right,
    [back, ...[1, 2, 3].filter((k) => k !== n).map((k) => chargeText(Math.sign(i.charge) * k))],
    [lost ? (es ? `Con ${v} de valencia, pierde ${n} y queda positivo: ${right}.` : `With ${v} valence, it loses ${n} and becomes positive: ${right}.`)
      : es ? `Con ${v} de valencia, gana ${n} para llegar a 8 y queda negativo: ${right}.` : `With ${v} valence, it gains ${n} to reach 8 and becomes negative: ${right}.`], rng);
};

const metals: Maker = (rng, lang, es) => {
  const c = one(compoundsOf('metals').filter((x) => x.cation.numeral), rng);
  if (rng() < 0.4) return formulaQuestion(c, rng, lang, es);
  const roman = ['', 'I', 'II', 'III', 'IV'];
  const bare = c.cation.name[lang].replace(/\(.*\)/, '');
  const name = (n: number | null): string => capital(compoundName({ ...c, cation: { ...c.cation, name: { ...c.cation.name, [lang]: n ? `${bare}(${roman[n]})` : bare } } }, lang));
  const { cation: a, anion: b } = ratio(c);
  const q = c.cation.charge;
  return made(`name-${c.id}`, es ? '¿Cuál es su nombre?' : 'What is its name?', f(formulaOf(c)), name(q), [...[a, b, 2, 3, 1, 4].filter((n) => n !== q && n < 5).slice(0, 2).map(name), name(null), name(q === 4 ? 1 : 4)],
    [`${es ? 'El número romano es la carga del metal' : 'The Roman numeral is the charge of the metal'}: ${balance(c)}.`, `${ionHtml(c.cation)} ${es ? 'es' : 'is'} ${bare}(${roman[q]}).`], rng);
};

// Reaction Ridge ------------------------------------------------------------------------------

function ridge(id: RidgeStageId): Maker {
  const all = stageEquations(RIDGE_STAGES.find((s) => s.id === id)!);
  return (rng, lang, es) => {
    const eq = one(all, rng);
    const h = RIDGE[lang];
    const type = classify(eq);
    if (rng() < 0.35) {
      // Burning a metal or hydrogen is both a synthesis and a combustion, so the two never stand together.
      const both = type === 'synthesis' && eq.formulas.includes('O2');
      return made(`type-${eq.id}`, es ? '¿Qué tipo de reacción es?' : 'Which type of reaction?', equationHtml(eq), capital(h.types[type]),
        shuffle(TYPES.filter((x) => x !== type && !(both && x === 'combustion')), rng).map((x) => capital(h.types[x])), [h.typeWhy[type]], rng);
    }
    const open = eq.answer.flatMap((n, i) => (n > 1 ? [i] : []));
    const at = open.length ? one(open, rng) : 0;
    const right = eq.answer[at]!;
    const wrong = [...eq.answer.filter((n) => n !== right), right * 2, right + 1, right - 1, right + 2].filter((n) => n > 0 && n !== right);
    return made(`coef-${eq.id}-${at}`, es ? '¿Qué coeficiente falta?' : 'Which coefficient is missing?', blank(eq, at), String(right),
      [...new Set(wrong)].slice(0, 3).map((n): Choice => ({ html: String(n) })), explainBridge(eq, eq.answer.map((n, i) => (i === at ? 0 : n)), { ok: false, mistake: 'unbalanced', off: eq.units }, lang, true).slice(1), rng);
  };
}
/** An equation with one coefficient left out. */
function blank(eq: Equation, at: number): string {
  const terms = eq.formulas.map((x, i) => `<span class="nowrap">${i === at ? `<mark class="gap">?</mark>${formulaHtml(x)}` : termHtml(x, eq.answer[i]!)}</span>`);
  return f(`${terms.slice(0, eq.left).join(' + ')} → ${terms.slice(eq.left).join(' + ')}`);
}

// Bond Forest -----------------------------------------------------------------------------------

/** A question from the end of a target starts with a small letter there. Here it stands alone. */
const alone = (text: string, es: boolean): string => (es ? `¿${capital(text.replace(/^¿/, ''))}` : capital(text));

function forest(id: ForestStageId): Maker {
  const all = forestTargets(FOREST_STAGES.find((s) => s.id === id)!);
  return (rng, lang, es) => {
    const t = one(all, rng);
    const h = FOREST[lang];
    const show = f(formulaHtml(t.id));
    if (t.kind === 'covalentNames') {
      if (t.to === 'name') {
        const [good, ...bad] = spellings(t.cmp, lang);
        return made(`name-${t.id}`, es ? '¿Cuál es su nombre?' : 'What is its name?', show, capital(good!), bad.map(capital), [...worked(t, lang), h.whySpelling], rng);
      }
      const { a, n, b, m } = t.cmp;
      const write = (x: number, y: number): string => f(formulaHtml(`${a}${x > 1 ? x : ''}${b}${y > 1 ? y : ''}`));
      return made(`formula-${t.id}`, es ? '¿Cuál es la fórmula?' : 'Which is the formula?', capital(nameOf(t.cmp, lang)), write(n, m), [write(m, n), write(n, m + 1), write(n + 1, m), write(1, 1)],
        [...worked(t, lang), es ? 'Cada prefijo dice cuántos átomos hay de su elemento.' : 'Each prefix gives the number of atoms of its element.'], rng);
    }
    const { mol } = t;
    if (t.kind === 'polarity') {
      const { polar, reason } = polarity(mol);
      const bonds = [...new Set(mol.outer.map((o, i) => `<span class="nowrap">${mol.center}–${o} ${pull(mol, i).diff.toFixed(2)}</span>`))];
      return sorted(`polar-${t.id}`, es ? '¿Es polar o no polar?' : 'Is it polar or nonpolar?', `${show} <small>${mol.outer.length > 1 ? `${capital(h.shapes[shapeOf(mol)])}. ` : ''}${es ? 'Diferencia de electronegatividad' : 'Electronegativity difference'}: ${bonds.join(', ')}</small>`,
        ['polar', 'nonpolar'], polar ? 'polar' : 'nonpolar', (g) => capital(h[g as 'polar' | 'nonpolar']),
        () => [h.reason[reason], reason === 'noPulls' ? (es ? `Una diferencia menor de ${POLAR_FROM} cuenta como no polar.` : `A difference under ${POLAR_FROM} counts as nonpolar.`) : ''].filter(Boolean));
    }
    if (t.kind === 'shapes' && rng() < 0.6) {
      const shape = shapeOf(mol);
      return made(`shape-${t.id}`, es ? '¿Qué forma tiene?' : 'What shape is it?', `${show} <small>${es ? `Pares libres en ${mol.center}` : `Lone pairs on ${mol.center}`}: ${mol.lone}</small>`, capital(h.shapes[shape]),
        shuffle(SHAPES.filter((x) => x !== shape), rng).map((x) => capital(h.shapes[x])), worked(t, lang), rng);
    }
    if (t.kind === 'lewis' && rng() < 0.6) {
      const n = moleculeValence(mol);
      return made(`count-${t.id}`, es ? '¿Cuántos electrones de valencia tiene en total?' : 'How many valence electrons in all?', show, String(n), near(n, [n + 2, n - 2, n + 4, n - 1], 1),
        [worked(t, lang)[0]!, es ? `Suma los de los ${moleculeAtoms(mol).length} átomos.` : `Add up all ${moleculeAtoms(mol).length} atoms.`], rng);
    }
    const q = bonusFor(t, lang, rng);
    const extra = t.kind === 'shapes' ? ` <small>${capital(h.shapes[shapeOf(mol)])}. ${es ? `Pares libres en ${mol.center}` : `Lone pairs on ${mol.center}`}: ${mol.lone}</small>` : '';
    const right = q.options[q.right]!;
    return made(`bonus-${t.id}`, alone(q.ask, es), show + extra, capital(right), shuffle(q.options.filter((o) => o !== right), rng).map(capital), [q.why], rng);
  };
}

// Spark Station -----------------------------------------------------------------------------------

function spark(id: RedoxStageId): Maker {
  const all = [...new Map(REDOX_STAGES.find((s) => s.id === id)!.pools.flat().map((c) => [c.id, c])).values()];
  return (rng, lang, es) => {
    // Each answer comes up equally often, however many cards the stage has for it.
    const pick = (cards: readonly RedoxCard[]): RedoxCard => {
      const gate = one([...new Set(cards.map((c) => c.gate))], rng);
      return one(cards.filter((c) => c.gate === gate), rng);
    };
    const card = id === 'upDown' ? pick(elementCards((one(all, rng) as ReactionCard).eq)) : id === 'oxNumbers' ? one(all, rng) : pick(all);
    const gates = id === 'loseGain' ? ['oxidation', 'reduction'] : id === 'upDown' ? ['oxidized', 'same', 'reduced'] : id === 'redoxOrNot' ? ['redox', 'notRedox'] : numberGates([card as OxCard], rng);
    const ask = card.kind === 'element' ? (es ? `¿Qué le pasa al ${card.change.el}?` : `What happens to ${card.change.el}?`) : card.kind === 'number' ? (es ? `¿Número de oxidación de ${card.el}?` : `Oxidation number of ${card.el}?`) : SPARK[lang].ask[id]!;
    return sorted(`${id}-${card.id}`, ask, sparkCard(card).replace(/<small>.*?<\/small>/, ''), gates, card.gate, (g) => sparkGate(g, lang), (g) => explainSpark(card, g, lang, true));
  };
}

// Mole Mines and the two number stages of Solution Bay ----------------------------------------------

/** Work out the value of a conversion. The setup is shown once it is answered. */
function value(id: string, ask: string, show: string, c: Conversion, unit: UnitHtml, rng: Rng, lang: Lang): Made {
  const all = valueChoices(c, rng);
  return {
    id, ask, show, options: all.map((o) => quantityHtml({ n: o.n, unit: c.want }, unit)), right: all.findIndex((o) => !o.mistake),
    why: (i) => [...(all[i]?.mistake ? [explainValue(c, all[i].mistake, unit, lang)] : []), setupHtml(c, c.path.map((k) => c.factors[k]!), unit, true)],
  };
}

function mines(id: MineStageId): Maker {
  const all = MINE_STAGES.find((s) => s.id === id)!.pools.flat() as MineTask[];
  return (rng, lang, es) => {
    const t = one(all, rng);
    const unit = mineUnit(lang);
    if (t.kind === 'mass') {
      const right = molarMass(t.formula);
      const list = massChoices(t.formula, rng);
      const sum = massSum(t.formula, atomsOf(t.formula));
      return {
        id: `mass-${t.id}`, ask: es ? '¿Cuál es su masa molar?' : 'What is its molar mass?', show: `${f(formulaHtml(t.formula))} <small>${elementsOf(t.formula).map((s) => `<span class="nowrap">${s} = ${atomMass(s)}</span>`).join(', ')}</small>`,
        options: list.map((o) => `${o.n} g/mol`), right: list.findIndex((o) => !o.mistake), why: (i) => [list[i] ? explainMass(list[i], right, lang) : '', `${formulaHtml(t.formula)}: ${sum} = ${right} g/mol.`].filter(Boolean),
      };
    }
    if (t.kind === 'ratio') return value(`ratio-${t.id}`, ratioAsk(t, lang), equationHtml(t.eq), t.conversion, unit, rng, lang);
    const { kind } = SUBSTANCES.get(t.formula)!;
    return value(`mole-${t.id}`, `${quantityHtml(t.conversion.start, unit)} ${formulaHtml(t.formula)} = ? ${unit(t.conversion.want)}`,
      `<small>1 mol ${es ? 'de' : 'of'} ${formulaHtml(t.formula)} = ${molarMass(t.formula)} g${id === 'particles' ? ` = 6.02 × 10<sup>23</sup> ${unit(kind)}` : ''}</small>`, t.conversion, unit, rng, lang);
  };
}

function solutions(id: 'molarity' | 'dilution'): Maker {
  const all = MINE_BAY_STAGES.find((s) => s.id === id)!.pools.flat();
  return (rng, lang, es) => {
    const t = one(all, rng);
    const facts = t.kind === 'grams' ? `1 mol ${es ? 'de' : 'of'} ${formulaHtml(t.solute)} = ${molarMass(t.solute)} g` : id === 'dilution' ? 'M<sub>1</sub>V<sub>1</sub> = M<sub>2</sub>V<sub>2</sub>' : 'M = mol/L';
    return value(`${id}-${t.id}`, solutionAsk(t, lang), `<small>${facts}</small>`, t.conversion, bayUnit, rng, lang);
  };
}

const curves: Maker = (rng, lang, es) => {
  const pools = SORT_BAY_STAGES.find((s) => s.id === 'solubility')!.pools.flat();
  const cards = pools.flatMap((p) => p.cards as readonly CurveCard[]);
  const gates = ['unsaturated', 'saturated', 'supersaturated'];
  const gate = one(gates, rng);
  const c = one(cards.filter((x) => x.gate === gate), rng);
  const most = solubility(c.solute, c.t);
  const x = formulaHtml(c.solute);
  // The curve itself would not fit here, so the question gives the point that would be read from it.
  return sorted(`curve-${c.id}`, es ? `100 g de agua a ${c.t} °C tienen ${c.g} g de ${x} disueltos.` : `100 g of water at ${c.t} °C has ${c.g} g of ${x} dissolved.`, `<small>${es ? `La curva a ${c.t} °C` : `The curve at ${c.t} °C`}: ${most} g</small>`, gates, c.gate, (g) => bayGate(g, lang), (g) => explainBay(c, g, lang, true));
};

const phScale: Maker = (rng, lang) => {
  const pool = one(SORT_BAY_STAGES.find((s) => s.id === 'phScale')!.pools.flat(), rng);
  const gate = one([...new Set(pool.cards.map((x) => x.gate))], rng);
  const c = one(pool.ask === 'ph' ? pool.cards : pool.cards.filter((x) => x.gate === gate), rng);
  const ph = Number(c.gate);
  const gates = pool.ask === 'ph' ? [...new Set([ph, 14 - ph, ph < 7 ? ph + 1 : ph - 1, ph < 7 ? 13 - ph : 15 - ph])].sort((a, b) => a - b).map(String)
    : { curve: [], scale: ['acidic', 'neutral', 'basic'], type: ['acid', 'base'], strength: ['strong', 'weak'], compare: ['more', 'less'] }[pool.ask];
  return sorted(`ph-${pool.than ?? ''}-${(c as PhCard).id}`, BAY_SORT[lang].ask[pool.ask].replace('{n}', String(pool.than)), bayCard(c, lang), gates, c.gate, (g) => bayGate(g, lang), (g) => explainBay(c, g, lang, true));
};

// Energy Volcano ----------------------------------------------------------------------------------------

function volcano(id: EnergyStageId): Maker {
  const { pools } = ENERGY_STAGES.find((s) => s.id === id)!;
  return (rng, lang) => {
    const pool = one(pools, rng);
    const gate = one([...new Set(pool.cards.map((c) => c.gate))], rng);
    const c = one(pool.cards.filter((x) => x.gate === gate), rng);
    return sorted(`${id}-${c.id}`, (VOLCANO[lang].ask as Record<string, string>)[pool.gates[0]!]!, volcanoCard(c, lang), pool.gates, c.gate, (g) => volcanoGate(g, lang), () => explainVolcano(c, lang, true));
  };
}

// All of them --------------------------------------------------------------------------------------------

type OtherStage = StageId | HeightsStageId | HarborStageId | RidgeStageId | ForestStageId | RedoxStageId | MineStageId | BayStageId | EnergyStageId;
const MAKERS: Record<OtherStage & AnyStageId, Maker> = {
  neutral: atomQuestion('neutral'), isotopes, ions: atomQuestion('ions'), symbols: atomQuestion('symbols'),
  orbitals, shorthand, valence: dots, trends,
  equal, ratio: (rng, lang, es) => formulaQuestion(one(compoundsOf('ratio'), rng), rng, lang, es), poly: (rng, lang, es) => formulaQuestion(one(compoundsOf('poly').filter((c) => isPoly(c.anion) || isPoly(c.cation)), rng), rng, lang, es), metals,
  joinSplit: ridge('joinSplit'), replace: ridge('replace'), burn: ridge('burn'), units: ridge('units'),
  lewis: forest('lewis'), shapes: forest('shapes'), polarity: forest('polarity'), covalentNames: forest('covalentNames'),
  loseGain: spark('loseGain'), oxNumbers: spark('oxNumbers'), upDown: spark('upDown'), redoxOrNot: spark('redoxOrNot'),
  molarMass: mines('molarMass'), gramsMoles: mines('gramsMoles'), particles: mines('particles'), moleRatio: mines('moleRatio'),
  molarity: solutions('molarity'), dilution: solutions('dilution'), solubility: curves, phScale,
  heatFlow: volcano('heatFlow'), energyHill: volcano('energyHill'), fastSlow: volcano('fastSlow'), shiftSides: volcano('shiftSides'),
};

/** A question from a stage. One whose id is in `used` is avoided while the stage has others. */
export function question(stage: AnyStageId, lang: Lang, rng: Rng, used: ReadonlySet<string> = new Set()): Quick {
  let q: Quick;
  let tries = 0;
  do q = { ...MAKERS[stage](rng, lang, lang === 'es'), stage };
  while (used.has(`${stage}:${q.id}`) && ++tries < 25);
  return { ...q, id: `${stage}:${q.id}` };
}

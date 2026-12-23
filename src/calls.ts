// "Call it first": one number to work out before a build, in the stages where
// pieces are counted. Without it a student could add one piece at a time until
// the game moved on. A wrong call costs the clean build, never a heart, and its
// hint names the rule without giving the number. No page and no drawing.

import { chargeOnSymbol, chargeText, elementFor, type Lang, type StageId, type Target } from './chem.ts';
import { each, equationHtml, formulaHtml, type Equation } from './equations.ts';
import { compoundName, ratio, type Compound } from './ionic.ts';
import { ATOMS, atomsOf as moleculeAtoms, valence, type Molecule } from './molecules.ts';
import { atomsOf, elementsOf } from './moles.ts';
import { capital, formName } from './strings.ts';

/** XP for a right call. */
export const CALL_XP = 5;

export interface Call {
  /** What is asked, and what it is about. Both are HTML. */
  ask: string;
  show: string;
  /** Three or four answers, smallest first, and the place of the right one. */
  options: string[];
  right: number;
  /** The rule to use, for a student who picked the answer at this place. */
  why(picked: number): string[];
}

/** The right number among three near it. `traps` come from real mistakes and go first. */
function numbers(ask: string, show: string, right: number, traps: readonly number[], least: number, why: string): Call {
  const wrong = [...new Set([...traps, right + 1, right - 1, right + 2, right + 3])].filter((n) => n >= least && n !== right).slice(0, 3);
  const all = [right, ...wrong].sort((a, b) => a - b);
  return { ask, show, options: all.map(String), right: all.indexOf(right), why: () => [why] };
}

const PART = { en: { n: 'neutrons', e: 'electrons' }, es: { n: 'neutrones', e: 'electrones' } } as const;

/** Atom City: the neutrons, or the electrons of an ion. */
export function atomCall(stage: StageId, t: Target, lang: Lang, rng: () => number): Call {
  const es = lang === 'es';
  const k = t.charge || (stage === 'neutral' && rng() < 0.4) ? 'e' : 'n';
  const e = elementFor(t.z)!;
  const symbol = `<span class="nuclide">${stage === 'symbols' ? `<span class="nums"><sup>${t.a}</sup><sub>${t.z}</sub></span>` : ''}<b>${e.symbol}</b>${t.charge ? `<sup class="chg">${chargeOnSymbol(t.charge)}</sup>` : ''}</span>`;
  const z = es ? `Número atómico ${t.z}` : `Atomic number ${t.z}`;
  const show = stage === 'symbols' ? symbol : stage === 'ions' ? `${symbol} <small>${z}</small>`
    : `${formName(t, lang)} <small>${z}${stage === 'neutral' ? `, ${es ? 'número de masa' : 'mass number'} ${t.a}. ${es ? 'Neutro' : 'Neutral'}` : ''}.</small>`;
  const ask = es ? `¿Cuántos ${PART.es[k]} necesita?` : `How many ${PART.en[k]} does it need?`;
  if (k === 'n') return numbers(ask, show, t.a - t.z, [t.a, t.z], 0, es ? 'Neutrones = número de masa − número atómico.' : 'Neutrons = mass number − atomic number.');
  const n = Math.abs(t.charge);
  const why = !t.charge ? (es ? 'En un átomo neutro, los electrones son iguales a los protones. Los protones son el número atómico.' : 'In a neutral atom, the electrons equal the protons. The protons are the atomic number.')
    : t.charge > 0 ? (es ? `Una carga de ${chargeText(t.charge)} significa ${n} menos que los protones. Los electrones son negativos, así que perderlos deja carga positiva.` : `A charge of ${chargeText(t.charge)} means ${n} fewer than the protons. Electrons are negative, so losing them leaves a positive charge.`)
      : es ? `Una carga de ${chargeText(t.charge)} significa ${n} más que los protones. Los electrones son negativos, así que ganarlos da carga negativa.` : `A charge of ${chargeText(t.charge)} means ${n} more than the protons. Electrons are negative, so gaining them gives a negative charge.`;
  return numbers(ask, show, t.z - t.charge, [t.z + t.charge, t.z, t.a - t.z], 0, why);
}

/** Ion Harbor: the lowest ratio, in words, so no charge is given away. */
export function ionCall(c: Compound, lang: Lang): Call {
  const es = lang === 'es';
  const { cation: a, anion: b } = ratio(c);
  const [p, q] = [Math.abs(c.cation.charge), Math.abs(c.anion.charge)];
  const wrong = [[b, a], [q, p], [1, 1], [1, 2], [2, 1], [2, 2], [2, 3]].filter(([x, y]) => x !== a || y !== b);
  const pairs = [...new Map([[a, b], ...wrong].map((x) => [x.join(), x as [number, number]])).values()].slice(0, 4).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  return {
    ask: es ? '¿Cuántos iones de cada uno necesita?' : 'How many of each ion does it need?',
    show: capital(compoundName(c, lang)),
    options: pairs.map(([x, y]) => `<span class="nowrap">${x} ${c.cation.name[lang]}</span> <span class="nowrap">+ ${y} ${c.anion.name[lang]}</span>`),
    right: pairs.findIndex(([x, y]) => x === a && y === b),
    why: (i) => {
      const [x, y] = pairs[i]!;
      if (x * p === y * q) return [es ? 'Esas cargas se cancelan, pero no es la proporción más baja.' : 'Those charges cancel, but it is not the lowest ratio.'];
      return [es ? `Cada ion ${c.cation.name.es} es ${p}+ y cada ion ${c.anion.name.es} es ${q}−. Ahí tienes ${x * p}+ y ${y * q}−, y los dos totales deben ser iguales.`
        : `Each ${c.cation.name.en} ion is ${p}+ and each ${c.anion.name.en} ion is ${q}−. That makes ${x * p}+ and ${y * q}−, and the two totals have to match.`];
    },
  };
}

/** Reaction Ridge: one coefficient of the balanced equation, above 1 if there is one. */
export function bridgeCall(eq: Equation, lang: Lang, rng: () => number): Call {
  const es = lang === 'es';
  const open = eq.answer.flatMap((n, i) => (n > 1 ? [i] : []));
  const at = open.length ? open[Math.floor(rng() * open.length)]! : 0;
  const x = formulaHtml(eq.formulas[at]!);
  const unit = eq.units.find((u) => each(eq, u)[at]! > 0)!;
  const k = each(eq, unit)[at]!;
  const u = formulaHtml(unit);
  return numbers(
    es ? `¿Qué coeficiente lleva ${x} al balancearla?` : `Which coefficient does ${x} get when it is balanced?`,
    `<span class="formula">${equationHtml(eq, eq.formulas.map(() => 1))}</span>`,
    eq.answer[at]!, eq.answer.filter((n) => n !== eq.answer[at]), 1,
    es ? `Cada ${x} lleva ${k} de ${u}. Los dos lados necesitan la misma cantidad de ${u}.` : `Each ${x} brings ${k} of ${u}. Both sides need the same number of ${u}.`,
  );
}

/** Mole Mines 1: the atoms of one element in a formula, the one that is hardest to count. */
export function formulaCall(formula: string, lang: Lang): Call {
  const es = lang === 'es';
  const have = atomsOf(formula);
  const right = Math.max(...have);
  const at = have.lastIndexOf(right);
  const group = /\((.+)\)(\d+)/.exec(formula);
  const x = elementsOf(formula)[at]!;
  const traps = group ? [Number(group[2]), right / Number(group[2]), right / Number(group[2]) + Number(group[2])] : have.filter((n) => n !== right);
  return numbers(
    es ? `¿Cuántos átomos de ${x} hay en la fórmula?` : `How many ${x} atoms are in the formula?`, `<span class="formula">${formulaHtml(formula)}</span>`,
    right, traps.filter(Number.isInteger), 1,
    group ? (es ? 'El número pequeño fuera del paréntesis multiplica todo lo que está dentro.' : 'The small number outside the parentheses multiplies everything inside.')
      : es ? 'El número pequeño después de un símbolo cuenta sus átomos. Sin número, hay 1.' : 'The small number after a symbol counts its atoms. No number means 1.',
  );
}

/** Lewis structures: the electrons there are to place. */
export function electronCall(m: Molecule, lang: Lang): Call {
  const es = lang === 'es';
  const right = valence(m);
  const kinds = [...new Set(moleculeAtoms(m))];
  const once = kinds.reduce((sum, a) => sum + ATOMS[a]!.valence, 0);
  const list = kinds.map((a) => `${a} ${ATOMS[a]!.valence}`).join(', ');
  return numbers(
    es ? '¿Cuántos electrones de valencia tiene en total?' : 'How many valence electrons are there in all?', `<span class="formula">${formulaHtml(m.id)}</span>`,
    right, [once, right + 2, right - 2, right + 4], 1,
    es ? `Suma los electrones de valencia de cada átomo: ${list}. Un átomo que se repite cuenta cada vez.` : `Add the valence electrons of every atom: ${list}. An atom that appears twice counts twice.`,
  );
}

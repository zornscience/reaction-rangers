// The words of Mole Mines, in English and Mexican Spanish. Terms follow the
// ZornScience Style Kit and lessons 6.1 to 6.7: masa molar, factor de conversión,
// número de Avogadro, unidades fórmula, relación molar. No em dashes.

import type { Lang } from './chem.ts';
import { WHOLE_MASSES } from './config.ts';
import { tidy, type Factor } from './convert.ts';
import { formulaHtml, termHtml } from './equations.ts';
import { MINER, quantityHtml, type MinerWords } from './minerStrings.ts';
import { atomMass, atomsOf, elementsOf, type MassChoice, type MassResult, type MineStageId, type RatioTask } from './moles.ts';

const about = (word: string): string => (WHOLE_MASSES ? `${word} ` : '');

const en = {
  ...MINER.en,
  mode: 'Mole Miner',
  world: 'Mole Mines',
  story: 'The Gremlin has mixed up every cart in the crystal caves. Dig in the right tunnels with Mr. Zorn and Louie to find out how much each cart holds, in grams, moles and particles.',
  opening: 'Story',
  scene: [
    ['Mr. Zorn', 'Look at these crystals, Louie. And nobody knows how much is in any cart.'],
    ['Louie', 'Woof! (Noses a sign that reads 1 mol.)'],
    ['Mr. Zorn', 'The mole! Atoms are too small to count one at a time, so we weigh them and convert.'],
    ['Entropy Gremlin', 'I took every label off. Grams, moles, molecules, who can tell them apart?'],
  ],
  toPlay: 'Into the mine',
  lessonNames: ['Sig-Figs & Molar Mass', '1-Step Conversions', '2-Step Conversions', 'Mole Ratios'],
  finds: 'Substances and recipes',
  findsNote: '{n} of {m} substances weighed, {a} of {b} recipes used.',
  findsNone: 'Finish a cart to add it here.',
  plan: 'Plan first. The clock starts when you move.',
  arena: 'Mr. Zorn in a crystal cave in front of a row of tunnels, each with a sign, with an ore cart on a ledge above and Louie the dog alongside',
  newCard: 'New in your collection',
  sign: `${about('about')}{n} g/mol`,
  massAsk: 'Molar mass of {f}',
  massStart: '{name}. Dig once for every atom in the formula.',
  massSoFar: 'So far: {x}',
  loaded: 'In the cart: {x}',
  steps: '1 or 2 steps. You choose.',
  cardMass: `1 mol is ${about('about')}{n} g`,
  inClass: 'With two decimal places, as in class: {n} g/mol',
  rounded: 'The molar mass is rounded to a whole number here.',
  verbs: { makes: 'make', with: 'react with', from: 'come from', beside: 'form along with' },
  units: { atoms: 'atoms', molecules: 'molecules', units: 'formula units' } as Record<string, string>,
  keys: 'Arrow keys or A and D to move, Space to dig. Enter checks the cart. 1 to 4 take something back out. P pauses.',
  touch: 'Use the arrows to move and the yellow button to dig. Tap a box at the top to take something back out.',
  stageInfo: {
    molarMass: {
      name: 'Molar mass',
      goal: 'Each tunnel holds one element. Dig once for every atom in the formula, then check and find the molar mass.',
      rules: ['Subscript = how many atoms', 'A number outside ( ) multiplies everything inside', 'Molar mass = the sum, in g/mol'],
      tip: 'The masses here are rounded to whole numbers, so you can do the math in your head.',
    },
    gramsMoles: {
      name: 'Grams and moles',
      goal: 'Each tunnel is a conversion factor. Dig out the one that cancels the unit you have, then find the value.',
      rules: ['The unit you want goes on top', 'The unit you have goes on the bottom', 'Molar mass connects g and mol'],
      tip: 'Units cross themselves out here. Check that only the unit you want is left.',
    },
    particles: {
      name: 'Particles',
      goal: 'Now some carts take two factors. Every conversion goes through moles.',
      rules: ['1 mol = 6.02 × 10<sup>23</sup> particles', 'Grams to moles, then moles to particles', 'Atoms, molecules or formula units'],
      tip: 'Step away from falling rocks. One that hits you knocks the last factor out of the cart.',
    },
    moleRatio: {
      name: 'Mole ratios',
      goal: 'Go from one substance to another. The coefficients of the balanced equation give the ratio.',
      rules: ['Coefficients count moles, not grams', 'What you want on top, what you have on the bottom', 'Subscripts are not part of the ratio'],
      tip: 'Two of the four tunnels hold factors that are simply not true. Compare them with the equation.',
    },
  } as Record<MineStageId, { name: string; goal: string; rules: string[]; tip: string }>,
};
export type MinesStrings = typeof en & MinerWords;

const es: MinesStrings = {
  ...MINER.es,
  mode: 'Mina de moles',
  world: 'Minas de Moles',
  story: 'El Gremlin revolvió todas las vagonetas de las cuevas de cristal. Excava en los túneles correctos con Mr. Zorn y Louie para saber cuánto lleva cada vagoneta, en gramos, moles y partículas.',
  opening: 'Historia',
  scene: [
    ['Mr. Zorn', 'Mira estos cristales, Louie. Y nadie sabe cuánto hay en ninguna vagoneta.'],
    ['Louie', '¡Guau! (Señala con la nariz un letrero que dice 1 mol.)'],
    ['Mr. Zorn', '¡El mol! Los átomos son demasiado pequeños para contarlos uno por uno, así que los pesamos y convertimos.'],
    ['Gremlin de la Entropía', 'Quité todas las etiquetas. Gramos, moles, moléculas, ¿quién los distingue?'],
  ],
  toPlay: 'Entrar a la mina',
  lessonNames: ['Cifras significativas y masa molar', 'Conversiones de 1 paso', 'Conversiones de 2 pasos', 'Relaciones molares'],
  finds: 'Sustancias y recetas',
  findsNote: '{n} de {m} sustancias pesadas, {a} de {b} recetas usadas.',
  findsNone: 'Termina una vagoneta para agregarla aquí.',
  plan: 'Primero planea. El reloj empieza cuando te mueves.',
  arena: 'Mr. Zorn en una cueva de cristal frente a una fila de túneles, cada uno con un letrero, con una vagoneta en la repisa de arriba y Louie a su lado',
  newCard: 'Nuevo en tu colección',
  sign: `${about('aprox.')}{n} g/mol`,
  massAsk: 'Masa molar de {f}',
  massStart: '{name}. Excava una vez por cada átomo de la fórmula.',
  massSoFar: 'Hasta ahora: {x}',
  loaded: 'En la vagoneta: {x}',
  steps: '1 o 2 pasos. Tú eliges.',
  cardMass: `1 mol son ${about('aprox.')}{n} g`,
  inClass: 'Con dos decimales, como en clase: {n} g/mol',
  rounded: 'Aquí la masa molar está redondeada a un número entero.',
  verbs: { makes: 'producen', with: 'reaccionan con', from: 'provienen de', beside: 'se forman junto con' },
  units: { atoms: 'átomos', molecules: 'moléculas', units: 'unidades fórmula' },
  keys: 'Flechas o A y D para moverte, Espacio para excavar. Enter revisa la vagoneta. Del 1 al 4 sacan algo de la vagoneta. P pone pausa.',
  touch: 'Usa las flechas para moverte y el botón amarillo para excavar. Toca un cuadro de arriba para sacar algo de la vagoneta.',
  stageInfo: {
    molarMass: {
      name: 'Masa molar',
      goal: 'Cada túnel tiene un elemento. Excava una vez por cada átomo de la fórmula; luego revisa y calcula la masa molar.',
      rules: ['Subíndice = cuántos átomos hay', 'Un número fuera de ( ) multiplica todo lo de adentro', 'Masa molar = la suma, en g/mol'],
      tip: 'Aquí las masas están redondeadas a números enteros para que hagas las cuentas en la cabeza.',
    },
    gramsMoles: {
      name: 'Gramos y moles',
      goal: 'Cada túnel es un factor de conversión. Saca el que cancela la unidad que tienes y luego calcula el valor.',
      rules: ['La unidad que buscas va arriba', 'La unidad que tienes va abajo', 'La masa molar conecta g y mol'],
      tip: 'Aquí las unidades se tachan solas. Revisa que quede solo la unidad que buscas.',
    },
    particles: {
      name: 'Partículas',
      goal: 'Ahora algunas vagonetas necesitan dos factores. Toda conversión pasa por los moles.',
      rules: ['1 mol = 6.02 × 10<sup>23</sup> partículas', 'De gramos a moles y de moles a partículas', 'Átomos, moléculas o unidades fórmula'],
      tip: 'Aléjate de las rocas que caen. Si una te pega, tira el último factor de la vagoneta.',
    },
    moleRatio: {
      name: 'Relaciones molares',
      goal: 'Pasa de una sustancia a otra. Los coeficientes de la ecuación balanceada dan la relación.',
      rules: ['Los coeficientes cuentan moles, no gramos', 'Lo que buscas arriba, lo que tienes abajo', 'Los subíndices no son parte de la relación'],
      tip: 'Dos de los cuatro túneles tienen factores que no son ciertos. Compáralos con la ecuación.',
    },
  },
};

export const MINES: Record<Lang, MinesStrings> = { en, es };

/** How a unit of this world is written: "mol NH3" with its subscript, and "molecules" in the language in use. */
export const mineUnit = (lang: Lang) => (unit: string): string => {
  const [word, formula] = unit.split(' ') as [string, string?];
  return `${MINES[lang].units[word] ?? word}${formula ? ` ${formulaHtml(formula)}` : ''}`;
};

/** "1 Ca + 2 N + 6 O" */
export const atomList = (formula: string, counts: readonly number[]): string =>
  elementsOf(formula).flatMap((s, i) => (counts[i] ? [`${counts[i]} ${s}`] : [])).join(' + ') || '0';

/** "1 × 40 + 2 × 14 + 6 × 16" */
export const massSum = (formula: string, counts: readonly number[]): string =>
  elementsOf(formula).flatMap((s, i) => (counts[i] ? [`${counts[i]} × ${atomMass(s)}`] : [])).join(' + ') || '0';

/** Explain a cart with the wrong atoms. A second miss also lists the right ones. */
export function explainAtoms(formula: string, have: readonly number[], result: MassResult, lang: Lang, again: boolean): string[] {
  const es = lang === 'es';
  const at = result.off[0]!;
  const symbol = elementsOf(formula)[at]!;
  const outside = /\)(\d+)/.exec(formula)?.[1];
  const inside = /\((\w+)\)/.exec(formula)?.[1] ?? '';
  const f = formulaHtml(formula);
  const first = ((): string => {
    switch (result.mistake!) {
      case 'empty':
        return es ? 'La vagoneta está vacía. Excava una vez por cada átomo.' : 'The cart is empty. Dig once for every atom.';
      case 'parentheses':
        return es ? `El ${outside} está fuera del paréntesis, así que multiplica todo lo de adentro: ${outside} grupos de ${formulaHtml(inside)}.`
          : `The ${outside} is outside the parentheses, so it multiplies everything inside: ${outside} groups of ${formulaHtml(inside)}.`;
      case 'subscripts':
        return es ? 'Pusiste un átomo por cada símbolo. Los subíndices dicen cuántos átomos hay de cada elemento.' : 'You loaded one atom for each symbol. The subscripts say how many atoms of each element there are.';
      case 'short':
      case 'over':
        return es ? `Vuelve a contar ${symbol}. En la vagoneta hay ${have[at]}, y ${f} tiene ${result.mistake === 'short' ? 'más' : 'menos'}.`
          : `Count ${symbol} again. The cart has ${have[at]}, and ${f} has ${result.mistake === 'short' ? 'more' : 'fewer'}.`;
    }
  })();
  return again ? [first, es ? `${f} tiene ${atomList(formula, atomsOf(formula))}.` : `${f} has ${atomList(formula, atomsOf(formula))}.`] : [first];
}

/** Explain a wrong molar mass, once the atoms are right. */
export function explainMass(choice: MassChoice, right: number, lang: Lang): string {
  const es = lang === 'es';
  switch (choice.mistake) {
    case 'parentheses':
      return es ? 'Ese valor no multiplica todo lo que está dentro del paréntesis.' : 'That value does not multiply everything inside the parentheses.';
    case 'subscripts':
      return es ? 'Ese valor suma cada elemento una sola vez. Multiplica cada masa por su número de átomos.' : 'That value adds each element only once. Multiply each mass by its number of atoms.';
    case 'sum': {
      const off = tidy(Math.abs(choice.n - right));
      return es ? `La suma no da eso: te ${choice.n > right ? 'sobran' : 'faltan'} ${off}. Vuelve a sumar.` : `The sum is off by ${off}: that is too ${choice.n > right ? 'high' : 'low'}. Add it again.`;
    }
    default:
      return '';
  }
}

/** "6 mol H2 makes ? mol NH3": what a mole ratio question asks. */
export function ratioAsk({ conversion: c, eq, given, want }: RatioTask, lang: Lang): string {
  const { verbs } = MINES[lang];
  const unit = mineUnit(lang);
  const [from, to] = [eq.formulas.indexOf(given) < eq.left, eq.formulas.indexOf(want) < eq.left];
  return `${quantityHtml(c.start, unit)} ${from ? (to ? verbs.with : verbs.makes) : to ? verbs.from : verbs.beside} ? ${unit(c.want)}`;
}

/** Explain a mole ratio that is not in the equation. */
export function explainRatio(t: RatioTask, f: Factor, lang: Lang): string {
  const es = lang === 'es';
  const term = (x: string): string => termHtml(x, t.eq.answer[t.eq.formulas.indexOf(x)]!);
  const both = `${term(t.given)} ${es ? 'y' : 'and'} ${term(t.want)}`;
  switch (f.slip) {
    case 'grams':
      return es ? 'Los coeficientes comparan moles, no gramos. Las sustancias tienen masas molares distintas, así que esa relación no sirve con gramos.'
        : 'Coefficients compare moles, not grams. The substances have different molar masses, so that ratio does not work in grams.';
    case 'subscripts':
      return es ? `Ese factor usa los subíndices, que cuentan átomos dentro de una fórmula. La relación viene de los coeficientes: ${both}.`
        : `That factor uses the subscripts, which count atoms inside one formula. The ratio comes from the coefficients: ${both}.`;
    default:
      return es ? `Ese factor dice 1 a 1 e ignora los coeficientes. La ecuación dice ${both}.` : `That factor says 1 to 1 and ignores the coefficients. The equation says ${both}.`;
  }
}

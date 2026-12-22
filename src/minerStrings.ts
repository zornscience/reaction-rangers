// The words of Mole Miner that fit any topic, in English and Mexican Spanish,
// and the explanations for a wrong setup or value. A world adds its own words.

import type { Lang } from './chem.ts';
import { numberHtml, struck, valueOf, type ChainResult, type Conversion, type Factor, type Quantity, type Units, type ValueMistake } from './convert.ts';
import type { WorldWords } from './world.ts';

const en = {
  /** Over the target: "Cart 2/5". */
  target: 'Cart',
  dig: 'Dig here',
  checkLabel: 'Check the cart',
  step: 'Step {n}',
  emptyStep: 'Step {n}: nothing chosen yet',
  takeOut: 'Take out {x}',
  noneIn: '{x}: none in the cart',
  unitsLeft: 'Units left: {x}',
  noUnits: 'none',
  fullPop: 'CART FULL',
  lostPop: '-1 LOAD',
  missPop: 'WATCH OUT!',
  heartLost: 'That check cost a heart. You have {n} left. The cart is as you left it, so you can fix it.',
  fix: 'Fix the cart',
  valueTitle: 'The setup is right',
  valueAgain: 'Not that value',
  valueHeart: 'That answer cost a heart. You have {n} left. Your setup is still right.',
  yourSetup: 'Your setup',
  yourCart: 'Your cart',
  done: 'Cart weighed',
  next: 'Next cart',
  left: 'Left',
  right: 'Right',
  stageOverNote: 'The Gremlin wins this round. The answer was {x}. You keep the XP and finds you earned.',
};
export type MinerBase = typeof en;

const es: MinerBase = {
  target: 'Vagoneta',
  dig: 'Excavar aquí',
  checkLabel: 'Revisar la vagoneta',
  step: 'Paso {n}',
  emptyStep: 'Paso {n}: todavía no eliges nada',
  takeOut: 'Sacar {x}',
  noneIn: '{x}: no hay en la vagoneta',
  unitsLeft: 'Unidades que quedan: {x}',
  noUnits: 'ninguna',
  fullPop: 'VAGONETA LLENA',
  lostPop: '-1 CARGA',
  missPop: '¡CUIDADO!',
  heartLost: 'Esa revisión te costó un corazón. Te quedan {n}. La vagoneta sigue como la dejaste para que la corrijas.',
  fix: 'Corregir la vagoneta',
  valueTitle: 'El planteamiento es correcto',
  valueAgain: 'Ese valor no es',
  valueHeart: 'Esa respuesta te costó un corazón. Te quedan {n}. Tu planteamiento sigue siendo correcto.',
  yourSetup: 'Tu planteamiento',
  yourCart: 'Tu vagoneta',
  done: 'Vagoneta pesada',
  next: 'Siguiente vagoneta',
  left: 'Izquierda',
  right: 'Derecha',
  stageOverNote: 'El Gremlin gana esta ronda. La respuesta era {x}. Conservas los XP y los hallazgos que ganaste.',
};

export const MINER: Record<Lang, MinerBase> = { en, es };

/** Everything a Mole Miner world has to say. */
export interface MinerWords extends WorldWords, MinerBase {
  plan: string;
  arena: string;
  newCard: string;
}

// Writing a setup -------------------------------------------------------------------

/** How a world writes one of its units, as HTML. */
export type UnitHtml = (unit: string) => string;

export const quantityHtml = (q: Quantity, unit: UnitHtml, cut = false): string =>
  `<span class="qty"><span>${numberHtml(q.n)}</span>${q.unit ? ` <span>${cut ? `<s>${unit(q.unit)}</s>` : unit(q.unit)}</span>` : ''}</span>`;

/** One factor as a fraction. A screen reader hears a slash. */
export const factorHtml = (f: Factor, unit: UnitHtml, cut: readonly [boolean, boolean] = [false, false]): string =>
  `<span class="frac">${quantityHtml(f.top, unit, cut[0])}<span class="sr"> / </span>${quantityHtml(f.bottom, unit, cut[1])}</span>`;

/** The whole line: the start times each factor, with the answer if it is asked for. */
export function setupHtml(c: Conversion, picks: readonly Factor[], unit: UnitHtml, answer = false): string {
  const cut = struck(c.start, picks);
  const line = [quantityHtml(c.start, unit, cut[0]), ...picks.map((f, i) => `× ${factorHtml(f, unit, [cut[1 + i * 2]!, cut[2 + i * 2]!])}`)];
  if (answer) line.push(`= ${quantityHtml({ n: valueOf(c.start, picks), unit: c.want }, unit)}`);
  return `<span class="setup">${line.map((x) => `<span class="nowrap">${x}</span>`).join(' ')}</span>`;
}

export function unitsHtml(left: Units, unit: UnitHtml, none: string): string {
  const side = (list: string[]): string => list.map(unit).join(' · ');
  return `${side(left.top) || (left.bottom.length ? '1' : none)}${left.bottom.length ? ` / ${side(left.bottom)}` : ''}`;
}

const solved = (c: Conversion, unit: UnitHtml, lang: Lang): string =>
  `${lang === 'es' ? 'Así queda' : 'Here it is'}: ${setupHtml(c, c.path.map((i) => c.factors[i]!), unit)}`;

/**
 * Explain a wrong setup. The first miss names the mistake. A second miss also
 * shows the right setup, without its value. The world explains its own slips.
 */
export function explainChain(c: Conversion, picks: readonly Factor[], result: ChainResult, unit: UnitHtml, lang: Lang, again: boolean, slip: (f: Factor) => string): string[] {
  const es = lang === 'es';
  const have = unitsHtml(result.left, unit, MINER[lang].noUnits);
  const want = unit(c.want);
  const first = ((): string => {
    switch (result.mistake!) {
      case 'empty':
        return es ? 'La vagoneta está vacía. Elige un factor de conversión.' : 'The cart is empty. Choose a conversion factor.';
      case 'slip':
        return slip(picks[result.at!]!);
      case 'flipped':
        return es ? `Tienes ${have} arriba y ese factor también tiene ${have} arriba, así que no se cancelan. Inviértelo: la unidad que tienes va abajo.`
          : `You have ${have} on top, and that factor has ${have} on top too, so they do not cancel. Flip it: the unit you have goes on the bottom.`;
      case 'noCancel':
        return es ? `Tienes ${have}, y ese factor no tiene ${have}, así que nada se cancela. Elige uno con ${have} abajo.`
          : `You have ${have}, and that factor has no ${have} in it, so nothing cancels. Choose one with ${have} on the bottom.`;
      case 'unfinished':
        return es ? `Las unidades se cancelan, pero quedan en ${have}. La pregunta pide ${want}.` : `The units cancel, but they leave you at ${have}. The question asks for ${want}.`;
    }
  })();
  return again ? [first, solved(c, unit, lang)] : [first];
}

/** Explain a wrong value, once the setup is right. */
export function explainValue(c: Conversion, mistake: ValueMistake, unit: UnitHtml, lang: Lang): string {
  const es = lang === 'es';
  const steps = c.path.map((i) => c.factors[i]!);
  switch (mistake) {
    case 'flipped':
      return es ? 'Ese valor cambia una multiplicación por una división. Multiplica por el número de arriba y divide entre el de abajo.'
        : 'That value swaps multiplying and dividing. Multiply by the number on top and divide by the number on the bottom.';
    case 'stopped': {
      const middle = unit(steps[0]!.top.unit);
      return es ? `Ese es el valor en ${middle}, después del primer paso. Falta el segundo factor.` : `That is the value in ${middle}, after the first step. The second factor is still to come.`;
    }
    case 'tens':
      return es ? 'Los dígitos están bien, pero el punto decimal o la potencia de diez no. Revisa el tamaño del número.' : 'The digits are right, but the decimal point or the power of ten is not. Check the size of the number.';
    case 'double':
      return es ? 'Ese valor es el doble o la mitad del correcto. Vuelve a hacer la cuenta.' : 'That value is double or half of the right one. Do the math again.';
  }
}

// The words of Spark Station, in English and Mexican Spanish. Terms follow the
// ZornScience Style Kit and lessons 5.1 and 5.2: número de oxidación, se oxida,
// se reduce, elemento libre. OIL RIG only works in English, so the Spanish hint
// gives the rule in words. No em dashes in either language.

import type { Lang } from './chem.ts';
import { classify, contents, formulaHtml } from './equations.ts';
import {
  changeHtml, changes, diagnose, reactionHtml, signed, solving, speciesHtml, type Change, type ElementCard, type NumberCard, type ReactionCard, type RedoxCard, type RedoxStageId,
} from './redox.ts';
import { SORTER, type SorterWords } from './sorterStrings.ts';

interface SparkWords extends SorterWords {
  gates: Record<'oxidation' | 'reduction' | 'oxidized' | 'reduced' | 'same' | 'redox' | 'notRedox', string>;
  stageInfo: Record<RedoxStageId, { name: string; goal: string; rules: string[]; tip: string }>;
}

const en: SparkWords = {
  ...SORTER.en,
  world: 'Spark Station',
  story: 'The lights flicker because electrons are running to the wrong places. Send every card to the correct gate with Mr. Zorn and Louie, and the town lights up again.',
  scene: [
    ['Mr. Zorn', 'The whole station is flickering, Louie. Electrons are running down the wrong cables.'],
    ['Louie', 'Woof! (Every hair on Louie is standing up.)'],
    ['Mr. Zorn', 'Electrons never just disappear. If one atom loses them, another atom gains them. Let’s sort out which is which.'],
    ['Entropy Gremlin', 'I switched every label in the station. Loss, gain, who can tell?'],
  ],
  toPlay: 'To the station',
  lessonNames: ['Intro to Redox Reactions', 'Identifying Redox Reactions'],
  arena: 'Mr. Zorn in a power station, in front of labeled gates joined by cables to a board that shows one card, with Louie the dog alongside',
  found: 'Charged cards',
  foundNote: '{n} of {m} cards sorted.',
  foundNone: 'Sort a tray to add its cards here.',
  ask: {
    loseGain: 'Oxidation or reduction?',
    oxNumbers: 'What is the oxidation number?',
    upDown: 'What happens to each element?',
    redoxOrNot: 'Is it a redox reaction?',
  },
  gates: { oxidation: 'Oxidation', reduction: 'Reduction', oxidized: 'Oxidized', reduced: 'Reduced', same: 'No change', redox: 'Redox', notRedox: 'Not redox' },
  stageInfo: {
    loseGain: {
      name: 'Lose or gain',
      goal: 'Each card shows an atom or ion that changes. Send it to oxidation or reduction, then check the tray.',
      rules: ['Oxidation is loss of electrons', 'Reduction is gain of electrons', 'OIL RIG'],
      tip: 'Later cards leave the electrons out. Compare the charges: electrons are negative, so losing them makes a charge go up.',
    },
    oxNumbers: {
      name: 'Oxidation numbers',
      goal: 'Find the oxidation number of the marked element, and send the card to that number.',
      rules: ['Free element: 0', 'Ion of one atom: its charge', 'O is −2, H is +1, F is −1', 'Group 1 is +1, group 2 is +2', 'The numbers add up to the total charge'],
      tip: 'Fill in the atoms you know, multiply by how many there are, then solve. Keep away from the falling sparks.',
    },
    upDown: {
      name: 'Oxidized or reduced',
      goal: 'One reaction per tray, one element per card. Compare its oxidation number on both sides of the arrow.',
      rules: ['Up: oxidized, it lost electrons', 'Down: reduced, it gained electrons', 'Same number: no change'],
      tip: 'Coefficients do not change an oxidation number. Oxidation and reduction always come as a pair.',
    },
    redoxOrNot: {
      name: 'Redox or not',
      goal: 'Each card is a whole reaction. Decide if any oxidation number changes.',
      rules: ['A number changes: redox', 'No number changes: not redox', 'A free element is a good clue'],
      tip: 'The reaction type is not always enough. Some decompositions are redox and some are not.',
    },
  },
};

const es: SparkWords = {
  ...SORTER.es,
  world: 'Estación Chispa',
  story: 'Las luces parpadean porque los electrones corren a los lugares equivocados. Envía cada tarjeta a la puerta correcta con Mr. Zorn y Louie, y el pueblo volverá a tener luz.',
  scene: [
    ['Mr. Zorn', 'Toda la estación parpadea, Louie. Los electrones corren por los cables equivocados.'],
    ['Louie', '¡Guau! (A Louie se le para todo el pelo.)'],
    ['Mr. Zorn', 'Los electrones no desaparecen sin más. Si un átomo los pierde, otro átomo los gana. Vamos a ver cuál es cuál.'],
    ['Gremlin de la Entropía', 'Cambié todas las etiquetas de la estación. Pérdida, ganancia, ¿quién las distingue?'],
  ],
  toPlay: 'Ir a la estación',
  lessonNames: ['Introducción a las reacciones redox', 'Identificación de reacciones redox'],
  arena: 'Mr. Zorn en una estación eléctrica, frente a puertas con etiquetas unidas por cables a un tablero que muestra una tarjeta, con Louie a su lado',
  found: 'Tarjetas con carga',
  foundNote: '{n} de {m} tarjetas clasificadas.',
  foundNone: 'Clasifica una bandeja para agregar aquí sus tarjetas.',
  ask: {
    loseGain: '¿Oxidación o reducción?',
    oxNumbers: '¿Cuál es el número de oxidación?',
    upDown: '¿Qué le pasa a cada elemento?',
    redoxOrNot: '¿Es una reacción redox?',
  },
  gates: { oxidation: 'Oxidación', reduction: 'Reducción', oxidized: 'Se oxida', reduced: 'Se reduce', same: 'Sin cambio', redox: 'Redox', notRedox: 'No es redox' },
  stageInfo: {
    loseGain: {
      name: 'Perder o ganar',
      goal: 'Cada tarjeta muestra un átomo o ion que cambia. Envíala a oxidación o a reducción y luego revisa la bandeja.',
      rules: ['La oxidación es pérdida de electrones', 'La reducción es ganancia de electrones'],
      tip: 'Más adelante, las tarjetas no muestran los electrones. Compara las cargas: los electrones son negativos, así que perderlos hace que la carga aumente.',
    },
    oxNumbers: {
      name: 'Números de oxidación',
      goal: 'Encuentra el número de oxidación del elemento marcado y envía la tarjeta a ese número.',
      rules: ['Elemento libre: 0', 'Ion de un solo átomo: su carga', 'O es −2, H es +1, F es −1', 'Grupo 1 es +1, grupo 2 es +2', 'Los números suman la carga total'],
      tip: 'Anota los átomos que conoces, multiplica por cuántos hay y despeja. Aléjate de las chispas que caen.',
    },
    upDown: {
      name: 'Se oxida o se reduce',
      goal: 'Una reacción por bandeja, un elemento por tarjeta. Compara su número de oxidación en los dos lados de la flecha.',
      rules: ['Sube: se oxida, perdió electrones', 'Baja: se reduce, ganó electrones', 'Mismo número: sin cambio'],
      tip: 'Los coeficientes no cambian un número de oxidación. La oxidación y la reducción siempre van en pareja.',
    },
    redoxOrNot: {
      name: 'Redox o no',
      goal: 'Cada tarjeta es una reacción completa. Decide si cambia algún número de oxidación.',
      rules: ['Cambia un número: es redox', 'No cambia ningún número: no es redox', 'Un elemento libre es una buena pista'],
      tip: 'El tipo de reacción no siempre basta. Algunas descomposiciones son redox y otras no.',
    },
  },
};

export const SPARK: Record<Lang, SparkWords> = { en, es };

export const gateLabel = (gate: string, lang: Lang): string => (SPARK[lang].gates as Record<string, string>)[gate] ?? gate;

// Cards ---------------------------------------------------------------------------

/** What the board shows. */
export function cardHtml(c: RedoxCard): string {
  switch (c.kind) {
    case 'change': return changeHtml(c);
    case 'number': return `<span class="formula">${speciesHtml(c.sp, c.el)}</span><small>${c.el} = ?</small>`;
    case 'element': return `<small>${c.change.el}</small>${reactionHtml(c.eq, c.change.el)}`;
    case 'reaction': return reactionHtml(c.eq);
  }
}

/** A few letters for the card's button. A whole reaction has none. */
export function cardTag(c: RedoxCard): string {
  switch (c.kind) {
    case 'change': return speciesHtml(c.from);
    case 'number': return speciesHtml(c.sp, c.el);
    case 'element': return c.change.el;
    case 'reaction': return '';
  }
}

// Explanations -------------------------------------------------------------------------

const keep = (text: string): string => `<span class="nowrap">${text}</span>`;
const step = (c: Change): string => keep(`${c.el}: ${signed(c.before)} → ${signed(c.after)}`);

/** The reason in a few signs, for the list of a finished tray. */
export function because(c: RedoxCard, lang: Lang): string {
  const es = lang === 'es';
  switch (c.kind) {
    case 'change': return `${c.gate === 'oxidation' ? (es ? 'pierde' : 'loses') : (es ? 'gana' : 'gains')} ${c.n} e<sup>−</sup>`;
    case 'number': return contents(c.sp.formula).size > 1 ? keep(solving(c).sum) : c.sp.charge ? (es ? 'su carga' : 'its charge') : (es ? 'elemento libre' : 'free element');
    case 'element': return keep(`${signed(c.change.before)} → ${signed(c.change.after)}`);
    case 'reaction': return c.gate === 'redox' ? changes(c.eq).filter((x) => x.before !== x.after).map(step).join(', ') : es ? 'ningún número cambia' : 'no number changes';
  }
}

/**
 * Explain a card at a wrong gate. The first miss names the mistake and starts the
 * working without giving the answer. A second miss on the same tray finishes it.
 */
export function explainCard(c: RedoxCard, gate: string, lang: Lang, again: boolean): string[] {
  const es = lang === 'es';
  switch (c.kind) {
    case 'change': {
      const rule = es ? 'La oxidación es pérdida de electrones. La reducción es ganancia de electrones.' : 'Oxidation is loss of electrons, and reduction is gain. Remember OIL RIG.';
      const [a, b] = [signed(c.from.charge), signed(c.to.charge)];
      const right = c.gate === 'oxidation';
      const look = c.written
        ? es ? `En ${changeHtml(c)}, los electrones están a la ${right ? 'derecha' : 'izquierda'} de la flecha. ¿Se pierden o se ganan?` : `In ${changeHtml(c)}, the electrons are on the ${right ? 'right' : 'left'} of the arrow. Are they lost or gained?`
        : es ? `En ${changeHtml(c)}, la carga pasa de ${a} a ${b}. Los electrones son negativos: perderlos hace que la carga aumente y ganarlos hace que disminuya.`
          : `In ${changeHtml(c)}, the charge goes from ${a} to ${b}. Electrons are negative: losing them makes the charge go up, and gaining them makes it go down.`;
      if (!again) return [look, rule];
      const many = es ? (c.n === 1 ? `Se ${right ? 'pierde' : 'gana'} 1 electrón` : `Se ${right ? 'pierden' : 'ganan'} ${c.n} electrones`) : c.n === 1 ? `1 electron is ${right ? 'lost' : 'gained'}` : `${c.n} electrons are ${right ? 'lost' : 'gained'}`;
      return [look, `${many}${es ? ', así que es' : ', so this is'} ${gateLabel(c.gate, lang).toLowerCase()}: ${changeHtml(c, true)}.`, rule];
    }
    case 'number': return explainNumber(c, gate, es, again);
    case 'element': return explainElement(c, gate, es, again);
    case 'reaction': return explainReaction(c, es, again);
  }
}

function explainNumber(c: NumberCard, gate: string, es: boolean, again: boolean): string[] {
  const it = speciesHtml(c.sp);
  const atoms = [...contents(c.sp.formula)];
  const total = signed(c.sp.charge);
  const answer = es ? `El número de oxidación es ${c.gate}.` : `The oxidation number is ${c.gate}.`;
  if (atoms.length === 1) {
    const rule = c.sp.charge
      ? es ? `${it} es un ion de un solo átomo. Su número de oxidación es igual a su carga.` : `${it} is an ion of one atom. Its oxidation number is the same as its charge.`
      : es ? `${it} es un elemento libre: no está combinado con un elemento distinto. Sus átomos no han perdido ni ganado electrones.` : `${it} is a free element: it is not combined with a different element. Its atoms have not lost or gained electrons.`;
    return again ? [rule, answer] : [rule];
  }
  const list = atoms.map(([el, n]) => keep(`${n} ${el}`));
  const has = `${list.slice(0, -1).join(', ')} ${es ? 'y' : 'and'} ${list[list.length - 1]}`;
  const { sum, known, count } = solving(c);
  const first = {
    free: '',
    once: es ? `Cuenta todos los átomos. ${it} tiene ${has}.` : `Count every atom. ${it} has ${has}.`,
    undivided: es ? `${gate} es el total de los ${count} átomos de ${c.el}. La tarjeta pregunta por uno solo, así que divide.` : `${gate} is the total for all ${count} ${c.el} atoms. The card asks about one of them, so divide.`,
    charge: es ? `${it} es un ion, así que los números suman su carga, ${total}, no 0.` : `${it} is an ion, so the numbers add up to its charge, ${total}, not to 0.`,
    sign: es ? `Revisa el signo. Los números tienen que sumar ${total}.` : `Check the sign. The numbers have to add up to ${total}.`,
    other: es ? `Anota primero los átomos que conoces. Los números tienen que sumar ${total}.` : `Fill in the atoms you know first. The numbers have to add up to ${total}.`,
  }[diagnose(c, gate)];
  const setup = es ? `Si ${c.el} es x: ${keep(sum)}.` : `If ${c.el} is x: ${keep(sum)}.`;
  if (!again) return [first, setup];
  const rest = signed(c.sp.charge - known);
  const solved = count > 1
    ? es ? `Los átomos conocidos suman ${signed(known)}, así que ${keep(`${count}x = ${rest}`)} y ${keep(`x = ${c.gate}`)}.` : `The known atoms add up to ${signed(known)}, so ${keep(`${count}x = ${rest}`)} and ${keep(`x = ${c.gate}`)}.`
    : es ? `Los átomos conocidos suman ${signed(known)}, así que ${keep(`x = ${c.gate}`)}.` : `The known atoms add up to ${signed(known)}, so ${keep(`x = ${c.gate}`)}.`;
  return [first, setup, solved];
}

function explainElement(c: ElementCard, gate: string, es: boolean, again: boolean): string[] {
  const { el, before, from, to } = c.change;
  const [a, b] = [formulaHtml(from), formulaHtml(to)];
  // The usual slip: "reduced" sounds like losing electrons, because the number gets smaller.
  const swapped = c.gate !== 'same' && gate !== 'same';
  const rule = swapped
    ? es ? 'Cuidado con las palabras: si el número baja, el átomo ganó electrones, porque los electrones son negativos. Eso es reducción.' : 'Watch the words: a number that goes down means electrons were gained, because electrons are negative. That is reduction.'
    : es ? 'Si el número sube, se oxida. Si baja, se reduce. Si es el mismo, no hay cambio.' : 'If the number goes up, it is oxidized. Down is reduced. The same number is no change.';
  if (!again) {
    return [es ? `A la izquierda, ${el} es ${signed(before)} en ${a}. ¿Cuánto es a la derecha, en ${b}?` : `On the left, ${el} is ${signed(before)} in ${a}. What is it on the right, in ${b}?`, rule];
  }
  const why = {
    oxidized: es ? `El número sube, así que ${el} perdió electrones y se oxida.` : `The number goes up, so ${el} lost electrons and is oxidized.`,
    reduced: es ? `El número baja, así que ${el} ganó electrones y se reduce.` : `The number goes down, so ${el} gained electrons and is reduced.`,
    same: es ? `El número es el mismo, así que ${el} ni se oxida ni se reduce.` : `The number stays the same, so ${el} is neither oxidized nor reduced.`,
  }[c.gate];
  return [`${step(c.change)}. ${why}`, rule];
}

function explainReaction(c: ReactionCard, es: boolean, again: boolean): string[] {
  const it = reactionHtml(c.eq);
  const all = changes(c.eq);
  if (c.gate === 'redox') {
    const free = (f: string): boolean => contents(f).size === 1;
    const x = all.find((k) => k.before !== k.after && (free(k.from) || free(k.to)))!;
    const left = free(x.from);
    const [alone, bound] = left ? [x.from, x.to] : [x.to, x.from];
    const look = es
      ? `En ${it}, ${formulaHtml(alone)} es un elemento libre a la ${left ? 'izquierda' : 'derecha'}, así que ahí ${x.el} es 0. ¿Cuánto es en ${formulaHtml(bound)}?`
      : `In ${it}, ${formulaHtml(alone)} is a free element on the ${left ? 'left' : 'right'}, so ${x.el} is 0 there. What is it in ${formulaHtml(bound)}?`;
    if (!again) return [look];
    return [look, `${all.filter((k) => k.before !== k.after).map(step).join(', ')}. ${es ? 'Hay números de oxidación que cambian, así que es redox.' : 'Oxidation numbers change, so it is redox.'}`];
  }
  const type = classify(c.eq);
  const look = [
    es ? `En ${it}, no hay ningún elemento libre. Es una pista, no una prueba: compara cada elemento en los dos lados.` : `In ${it}, there is no free element. That is a clue, not proof: compare each element on both sides.`,
    ...(type === 'synthesis' ? [es ? 'No toda síntesis es redox.' : 'Not every synthesis is redox.'] : type === 'decomposition' ? [es ? 'No toda descomposición es redox.' : 'Not every decomposition is redox.'] : []),
  ].join(' ');
  if (!again) return [look];
  const same = all.map((k) => keep(`${k.el} ${signed(k.before)}`)).join(', ');
  return [look, es ? `En los dos lados: ${same}. Ningún número cambia, así que no es redox.` : `On both sides: ${same}. No number changes, so it is not redox.`];
}

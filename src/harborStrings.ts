// The words of Ion Harbor, in English and Mexican Spanish. Terms follow the
// ZornScience Style Kit and the Unit 3 lessons: balance de cargas, cruzar las
// cargas, ion poliatómico, subíndice. No em dashes in either language.

import type { Lang } from './chem.ts';
import {
  checkCargo, compoundName, formulaOf, ionHtml, isPoly, ratio, type Cargo, type CargoResult, type Compound, type HarborStageId, type Ion, type Label, type LabelMistake,
} from './ionic.ts';
import { capital } from './strings.ts';

const en = {
  mode: 'Formula Blaster',
  world: 'Ion Harbor',
  story: 'The Gremlin has locked every crate in the harbor. Load the right ions with Mr. Zorn and Louie, make the charges cancel, and open them.',
  opening: 'Story',
  scene: [
    ['Mr. Zorn', 'Every crate is locked, Louie. All I can read is a name on each one.'],
    ['Louie', 'Woof! (Noses a crate marked with a big 0.)'],
    ['Mr. Zorn', 'Zero! So the charges inside have to cancel. Fetch the launcher.'],
    ['Entropy Gremlin', 'My crane leans to one side. Good luck getting anything to balance here.'],
  ],
  toPlay: 'To the dock',
  manifest: 'Opened crates',
  manifestNote: '{n} of {m} compounds collected.',
  manifestNone: 'Open a crate to add its compound here.',
  lessonNames: ['Predicting Charge', 'Binary Compounds', 'Ternary Compounds', 'Transition Metals'],
  crate: 'Crate',
  shoot: 'Shoot the hook',
  chart: 'Ions',
  chartLabel: 'Open the ion chart. The clock stops.',
  chartTitle: 'Ion chart',
  chartGroups: 'Metals lose all their valence electrons. Nonmetals gain enough to reach 8.',
  chartHead: ['Group', 'Elements', 'Valence electrons'],
  chartPoly: 'A polyatomic ion is one unit with one charge. Never change the small numbers inside it.',
  chartMetals: 'These metals form more than one charge, so the name has a Roman numeral: I = 1, II = 2, III = 3, IV = 4.',
  chartOne: 'These always have the same charge, so they have no numeral.',
  back: 'Back to the dock',
  emptyBay: { cation: 'Cation', anion: 'Anion' },
  bayEmpty: { cation: 'Cation bay, empty', anion: 'Anion bay, empty' },
  bayLabel: '{ion}: {n} loaded',
  group: '{x}: group {n}',
  plan: 'Plan first. The clock waits for you.',
  lostPop: '-1 ION',
  arena: 'Mr. Zorn on the dock with a hook launcher, under two rows of drifting ions, with Louie the dog alongside',
  labelHeart: 'That label cost a heart. You have {n} left.',
  fix: 'Fix the ions',
  opened: 'Crate opened',
  newCard: 'New compound',
  next: 'Next crate',
  pickLabel: 'The charges cancel. Now write the formula for {name}.',
  pickTitle: 'Label the crate',
  tryLabel: 'Pick another label',
  loaded: 'You loaded',
  nothing: 'nothing',
  stageOverNote: 'The Gremlin wins this round. The answer was {x}. You keep the XP and compounds you earned.',
  keys: 'Arrow keys or A and D to move, Space to shoot the hook. C opens the ion chart. P pauses.',
  touch: 'Use the arrows to move and the yellow button to shoot the hook. The ion with the gold outline is the one the hook will catch.',
  stageInfo: {
    equal: {
      name: 'Equal charges',
      goal: 'Read the name on the crate. Hook its cation and its anion. The crate opens by itself when the charges cancel.',
      rules: ['Metals lose electrons: cation (+)', 'Nonmetals gain electrons: anion (−)', 'The charges must add to 0'],
      tip: 'Some ions float by with a wrong charge. Use the group number to spot them.',
    },
    ratio: {
      name: 'Find the ratio',
      goal: 'The charges are not always equal now. Load as many of each ion as it takes to cancel them.',
      rules: ['Total positive = total negative', 'Use the lowest whole-number ratio', 'A subscript counts ions: MgCl<sub>2</sub> has 2 chloride ions'],
      tip: 'Move away from the sparks. Each hit knocks one ion out of your launcher.',
    },
    poly: {
      name: 'Polyatomic ions',
      goal: 'Some ions are groups of atoms that stay together. Load the ions, then pick the formula for the label.',
      rules: ['Hook a polyatomic ion as one unit', 'More than one of it: use parentheses', 'Read the ending: nitrate is not nitrite'],
      tip: 'Open the ion chart at any time. It stops the clock and costs nothing.',
    },
    metals: {
      name: 'Transition metals',
      goal: 'The Roman numeral tells you the charge of the metal. Load the ions, then pick the formula for the label.',
      rules: ['Iron(III) means Fe<sup>3+</sup>', 'The numeral is a charge, not a number of atoms', 'Silver is always 1+ and zinc is always 2+'],
      tip: 'The numeral never appears in the formula. Reduce the ratio as before.',
    },
  } as Record<HarborStageId, { name: string; goal: string; rules: string[]; tip: string }>,
};

export type HarborStrings = typeof en;

const es: HarborStrings = {
  mode: 'Lanzafórmulas',
  world: 'Puerto de los Iones',
  story: 'El Gremlin cerró todas las cajas del puerto. Carga los iones correctos con Mr. Zorn y Louie, haz que las cargas se cancelen y ábrelas.',
  opening: 'Historia',
  scene: [
    ['Mr. Zorn', 'Todas las cajas están cerradas, Louie. En cada una solo se lee un nombre.'],
    ['Louie', '¡Guau! (Olfatea una caja marcada con un gran 0.)'],
    ['Mr. Zorn', '¡Cero! Entonces las cargas de adentro tienen que cancelarse. Trae el lanzador.'],
    ['Gremlin de la Entropía', 'Mi grúa se inclina hacia un lado. Suerte si quieres balancear algo aquí.'],
  ],
  toPlay: 'Ir al puerto',
  manifest: 'Cajas abiertas',
  manifestNote: '{n} de {m} compuestos reunidos.',
  manifestNone: 'Abre una caja para agregar aquí su compuesto.',
  lessonNames: ['Predicción de la carga', 'Compuestos binarios', 'Compuestos ternarios', 'Metales de transición'],
  crate: 'Caja',
  shoot: 'Lanzar el gancho',
  chart: 'Iones',
  chartLabel: 'Abrir la tabla de iones. El reloj se detiene.',
  chartTitle: 'Tabla de iones',
  chartGroups: 'Los metales pierden todos sus electrones de valencia. Los no metales ganan los que les faltan para llegar a 8.',
  chartHead: ['Grupo', 'Elementos', 'Electrones de valencia'],
  chartPoly: 'Un ion poliatómico es una sola unidad con una sola carga. Nunca cambies los números pequeños que lleva dentro.',
  chartMetals: 'Estos metales forman más de una carga, así que su nombre lleva un número romano: I = 1, II = 2, III = 3, IV = 4.',
  chartOne: 'Estos siempre tienen la misma carga, así que no llevan número romano.',
  back: 'Volver al puerto',
  emptyBay: { cation: 'Catión', anion: 'Anión' },
  bayEmpty: { cation: 'Compartimento de cationes, vacío', anion: 'Compartimento de aniones, vacío' },
  bayLabel: '{ion}: {n} en el lanzador',
  group: '{x}: grupo {n}',
  plan: 'Primero planea. El reloj te espera.',
  lostPop: '-1 ION',
  arena: 'Mr. Zorn en el muelle con un lanzador de gancho, debajo de dos filas de iones que flotan, con Louie a su lado',
  labelHeart: 'Esa etiqueta te costó un corazón. Te quedan {n}.',
  fix: 'Corregir los iones',
  opened: 'Caja abierta',
  newCard: 'Nuevo compuesto',
  next: 'Siguiente caja',
  pickLabel: 'Las cargas se cancelan. Ahora escribe la fórmula: {name}.',
  pickTitle: 'Etiqueta la caja',
  tryLabel: 'Elige otra etiqueta',
  loaded: 'Cargaste',
  nothing: 'nada',
  stageOverNote: 'El Gremlin gana esta ronda. La respuesta era {x}. Conservas los XP y los compuestos que ganaste.',
  keys: 'Flechas o A y D para moverte, Espacio para lanzar el gancho. C abre la tabla de iones. P pone pausa.',
  touch: 'Usa las flechas para moverte y el botón amarillo para lanzar el gancho. El gancho atrapa el ion con borde dorado.',
  stageInfo: {
    equal: {
      name: 'Cargas iguales',
      goal: 'Lee el nombre en la caja. Engancha su catión y su anión. La caja se abre sola cuando las cargas se cancelan.',
      rules: ['Los metales pierden electrones: catión (+)', 'Los no metales ganan electrones: anión (−)', 'Las cargas deben sumar 0'],
      tip: 'Algunos iones pasan con una carga incorrecta. Usa el número del grupo para descubrirlos.',
    },
    ratio: {
      name: 'Encuentra la proporción',
      goal: 'Ahora las cargas no siempre son iguales. Carga los iones que hagan falta de cada uno para cancelarlas.',
      rules: ['Total positivo = total negativo', 'Usa la proporción de números enteros más pequeña', 'Un subíndice cuenta iones: MgCl<sub>2</sub> tiene 2 iones cloruro'],
      tip: 'Aléjate de las chispas. Cada una que te toca saca un ion de tu lanzador.',
    },
    poly: {
      name: 'Iones poliatómicos',
      goal: 'Algunos iones son grupos de átomos que se mantienen unidos. Carga los iones y luego elige la fórmula de la etiqueta.',
      rules: ['Engancha el ion poliatómico como una sola unidad', 'Si hay más de uno, usa paréntesis', 'Fíjate en la terminación: nitrato no es nitrito'],
      tip: 'Abre la tabla de iones cuando quieras. Detiene el reloj y no cuesta nada.',
    },
    metals: {
      name: 'Metales de transición',
      goal: 'El número romano te dice la carga del metal. Carga los iones y luego elige la fórmula de la etiqueta.',
      rules: ['Hierro(III) significa Fe<sup>3+</sup>', 'El número romano es una carga, no un número de átomos', 'La plata siempre es 1+ y el zinc siempre es 2+'],
      tip: 'El número romano nunca aparece en la fórmula. Reduce la proporción como antes.',
    },
  },
};

export const HARBOR: Record<Lang, HarborStrings> = { en, es };

/** "magnesium ion", "oxide ion"; "ion de magnesio", "ion óxido". */
export function ionName(i: Ion, lang: Lang): string {
  if (lang === 'en') return `${i.name.en} ion`;
  return i.charge > 0 && !isPoly(i) ? `ion de ${i.name.es}` : `ion ${i.name.es}`;
}

const size = (i: Ion): number => Math.abs(i.charge);
const signed = (i: Ion): string => `(${i.charge > 0 ? '+' : '−'}${size(i)})`;

/** The check from the lesson: "2(+3) + 3(−2) = 0". */
export function balance(c: Compound): string {
  const r = ratio(c);
  const term = (n: number, i: Ion): string => (n === 1 ? '' : n) + signed(i);
  return `${term(r.cation, c.cation)} + ${term(r.anion, c.anion)} = 0`;
}

/** How the charge of one ion is found. The answer itself comes with `again`. */
function chargeRule(i: Ion, lang: Lang, again: boolean): string {
  const es = lang === 'es';
  const n = size(i);
  const answer = again ? (es ? ` Su ion es ${ionHtml(i)}.` : ` Its ion is ${ionHtml(i)}.`) : '';
  if (i.group === undefined) {
    return again
      ? (es ? `El ${ionName(i, lang)} es ${ionHtml(i)}.` : `The ${ionName(i, lang)} is ${ionHtml(i)}.`)
      : (es ? `Busca el ${ionName(i, lang)} en la tabla de iones.` : `Look up the ${ionName(i, lang)} in the ion chart.`);
  }
  const valence = i.group > 10 ? i.group - 10 : i.group;
  const symbol = i.parts[0]![0];
  if (i.charge > 0) {
    return (es
      ? `${symbol} está en el grupo ${i.group}: tiene ${valence} ${valence === 1 ? 'electrón' : 'electrones'} de valencia y ${valence === 1 ? 'lo pierde' : 'los pierde todos'}.`
      : `${symbol} is in group ${i.group}: it has ${valence} valence electron${valence === 1 ? '' : 's'} and loses ${valence === 1 ? 'it' : 'them all'}.`) + answer;
  }
  return (es
    ? `${symbol} está en el grupo ${i.group}: tiene ${valence} electrones de valencia y gana los que le faltan para llegar a 8${again ? `: ${n}` : ''}.`
    : `${symbol} is in group ${i.group}: it has ${valence} valence electrons and gains enough to reach 8${again ? `: ${n}` : ''}.`) + answer;
}

/**
 * Explain a wrong launch. The first miss names the mistake and the rule, with
 * this crate's numbers. A second miss on the same crate works it out.
 */
export function explainCargo(c: Compound, have: Cargo, result: CargoResult, lang: Lang, again: boolean): string[] {
  const es = lang === 'es';
  const need = ratio(c);
  const want = c[result.side ?? 'cation'];
  const got = have[result.side ?? 'cation']?.ion;
  const [a, b] = [have.cation?.n ?? 0, have.anion?.n ?? 0];
  const [p, n] = [size(c.cation), size(c.anion)];
  const sums = es
    ? `Positivas: ${a} × ${p} = ${a * p}. Negativas: ${b} × ${n} = ${b * n}.`
    : `Positive: ${a} × ${p} = ${a * p}. Negative: ${b} × ${n} = ${b * n}.`;
  const solved = es
    ? `Necesitas ${need.cation} de ${ionHtml(c.cation)} y ${need.anion} de ${ionHtml(c.anion)}: ${need.cation} × ${p} = ${need.cation * p} y ${need.anion} × ${n} = ${need.anion * n}.`
    : `You need ${need.cation} of ${ionHtml(c.cation)} and ${need.anion} of ${ionHtml(c.anion)}: ${need.cation} × ${p} = ${need.cation * p} and ${need.anion} × ${n} = ${need.anion * n}.`;
  const equal = es ? 'Los dos totales deben ser iguales.' : 'The two totals must be equal.';
  const name = compoundName(c, lang);
  switch (result.mistake!) {
    case 'empty':
      return es
        ? [`Falta el ${result.side === 'cation' ? 'catión' : 'anión'}. Todo compuesto iónico tiene los dos: un ion positivo y uno negativo.`, `${capital(name)}: busca el ${ionName(want, lang)}.`]
        : [`The ${result.side} is missing. Every ionic compound has both a positive ion and a negative ion.`, `${capital(name)}: look for the ${ionName(want, lang)}.`];
    case 'signReversed':
      return es
        ? [want.charge > 0 ? 'La carga está al revés. Los metales pierden electrones, así que su ion es positivo.' : 'La carga está al revés. Los no metales ganan electrones, así que su ion es negativo.', chargeRule(want, lang, again)]
        : [want.charge > 0 ? 'That charge is reversed. Metals lose electrons, so their ions are positive.' : 'That charge is reversed. Nonmetals gain electrons, so their ions are negative.', chargeRule(want, lang, again)];
    case 'charge':
      return [es ? `Es el ion correcto, pero ${ionHtml(got!)} no tiene la carga correcta.` : `That is the right ion, but ${ionHtml(got!)} has the wrong charge.`, chargeRule(want, lang, again)];
    case 'numeral':
      return es
        ? [`El número romano es la carga del metal. Cargaste ${ionHtml(got!)}, pero el nombre dice ${want.name.es}.`, ...(again ? [`Necesitas ${ionHtml(want)}.`] : [])]
        : [`The Roman numeral is the charge of the metal. You loaded ${ionHtml(got!)}, but the name says ${want.name.en}.`, ...(again ? [`You need ${ionHtml(want)}.`] : [])];
    case 'similarName':
      return es
        ? [`Fíjate en la terminación del nombre. ${ionHtml(got!)} es ${got!.name.es}, y la caja dice ${want.name.es}.`, chargeRule(want, lang, again)]
        : [`Read the ending of the name. ${ionHtml(got!)} is ${got!.name.en}, and the crate says ${want.name.en}.`, chargeRule(want, lang, again)];
    case 'wrongIon':
      return es
        ? [`${ionHtml(got!)} no está en este compuesto. La caja dice ${name}.`, `Busca el ${ionName(want, lang)}${again ? `: ${ionHtml(want)}` : ''}.`]
        : [`${ionHtml(got!)} is not in this compound. The crate says ${name}.`, `Look for the ${ionName(want, lang)}${again ? `: ${ionHtml(want)}` : ''}.`];
    case 'notReduced': {
      const by = a / need.cation;
      return es
        ? [`Las cargas se cancelan, pero ${a} y ${b} no es la proporción más pequeña.`, again ? `Divide los dos números entre ${by}: ${need.cation} y ${need.anion}.` : `Divide los dos números entre el mismo número.`]
        : [`The charges cancel, but ${a} and ${b} is not the lowest ratio.`, again ? `Divide both numbers by ${by}: ${need.cation} and ${need.anion}.` : `Divide both numbers by the same number.`];
    }
    case 'numeralAsCount':
      return es
        ? [`Usaste el número romano como número de iones. Es la carga de cada ion: ${ionHtml(c.cation)}.`, again ? solved : `${sums} ${equal}`]
        : [`You used the Roman numeral as the number of ions. It is the charge of each ion: ${ionHtml(c.cation)}.`, again ? solved : `${sums} ${equal}`];
    case 'oneEach':
      return es
        ? [`Uno de cada ion solo funciona cuando las cargas son iguales. ${sums}`, again ? solved : 'Agrega iones hasta que los totales sean iguales.']
        : [`One of each ion works only when the charges are equal. ${sums}`, again ? solved : 'Add ions until the totals are equal.'];
    case 'swapped':
      return es
        ? [`Tienes los números correctos en los iones equivocados. ${sums}`, again ? solved : 'Al cruzar las cargas, el número de un ion va con el otro ion.']
        : [`You have the right numbers on the wrong ions. ${sums}`, again ? solved : 'When you criss-cross the charges, the number from one ion goes to the other ion.'];
    case 'unbalanced':
      return [es ? `Las cargas no se cancelan. ${sums}` : `The charges do not cancel. ${sums}`, again ? solved : equal];
  }
}

/** Said while the countdown runs: which ion to get rid of. */
export function overText(c: Compound, side: 'cation' | 'anion', have: Cargo, lang: Lang): string {
  const { ion } = have[side]!;
  const what = ionHtml(ion);
  if (ion.id !== c[side].id) {
    return lang === 'es' ? `¡${what} no va en esta caja! Llega a la plataforma brillante o pierdes un corazón.` : `${what} does not belong in this crate! Reach the glowing pad or lose a heart.`;
  }
  return lang === 'es' ? `¡Demasiados ${what}! Llega a la plataforma brillante o pierdes un corazón.` : `Too many ${what}! Reach the glowing pad or lose a heart.`;
}

/** Explain a bay that went over: a wrong ion, or more of the right one than the lowest ratio needs. */
export function explainOver(c: Compound, side: 'cation' | 'anion', have: Cargo, lang: Lang, again: boolean): string[] {
  const { ion, n } = have[side]!;
  const need = ratio(c);
  if (ion.id !== c[side].id) {
    // Judged on its own, as if the other bay were right.
    const other = side === 'cation' ? 'anion' : 'cation';
    const alone = { [side]: have[side], [other]: { ion: c[other], n: need[other] } } as unknown as Cargo;
    return explainCargo(c, alone, checkCargo(c, alone), lang, again);
  }
  const es = lang === 'es';
  const [a, b] = [c.cation, c.anion];
  const charge = (i: Ion): string => `${size(i)}${i.charge > 0 ? '+' : '−'}`;
  const first = es ? `${n} de ${ionHtml(ion)} es más de lo que lleva este compuesto. Cada ${ionHtml(a)} es ${charge(a)} y cada ${ionHtml(b)} es ${charge(b)}.`
    : `${n} of ${ionHtml(ion)} is more than this compound takes. Each ${ionHtml(a)} is ${charge(a)} and each ${ionHtml(b)} is ${charge(b)}.`;
  if (!again) return [first, es ? 'Busca los números más pequeños que hacen iguales los dos totales.' : 'Find the smallest numbers that make the two totals equal.'];
  return [first, es
    ? `Necesitas ${need.cation} de ${ionHtml(a)} y ${need.anion} de ${ionHtml(b)}: ${need.cation} × ${size(a)} = ${need.cation * size(a)} y ${need.anion} × ${size(b)} = ${need.anion * size(b)}.`
    : `You need ${need.cation} of ${ionHtml(a)} and ${need.anion} of ${ionHtml(b)}: ${need.cation} × ${size(a)} = ${need.cation * size(a)} and ${need.anion} × ${size(b)} = ${need.anion * size(b)}.`];
}

export function explainLabel(c: Compound, { mistake, ion }: Label, lang: Lang): string {
  const es = lang === 'es';
  const r = ratio(c);
  const group = isPoly(c.anion) && r.anion > 1 ? c.anion : c.cation;
  const poly = ion ?? c.anion;
  const counts = es
    ? `Cargaste ${r.cation} de ${ionHtml(c.cation)} y ${r.anion} de ${ionHtml(c.anion)}.`
    : `You loaded ${r.cation} of ${ionHtml(c.cation)} and ${r.anion} of ${ionHtml(c.anion)}.`;
  const text: Record<LabelMistake, string> = es ? {
    parentheses: `Hay más de un ion ${group.name.es}. Pon el ion entre paréntesis y el subíndice afuera.`,
    swapped: `Los subíndices están en los iones equivocados. ${counts}`,
    numeral: `El número romano es la carga del metal, no su subíndice. ${counts}`,
    notReduced: `Los subíndices cuentan iones, no cargas. ${counts}`,
    inside: `Los números pequeños dentro del ion ${poly.name.es} nunca cambian. Es ${ionHtml(poly)}.`,
    counts: `Los subíndices cuentan los iones. ${counts}`,
  } : {
    parentheses: `There is more than one ${group.name.en} ion. Put the ion in parentheses, with the subscript outside.`,
    swapped: `The subscripts are on the wrong ions. ${counts}`,
    numeral: `The Roman numeral is the charge of the metal, not its subscript. ${counts}`,
    notReduced: `Subscripts count ions, not charges. ${counts}`,
    inside: `The small numbers inside the ${poly.name.en} ion never change. It is ${ionHtml(poly)}.`,
    counts: `Subscripts count the ions. ${counts}`,
  };
  return text[mistake!];
}

/** "Al<sub>2</sub>O<sub>3</sub>, aluminum oxide". */
export const answer = (c: Compound, lang: Lang): string => `${formulaOf(c)}, ${compoundName(c, lang)}`;

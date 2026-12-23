// The words of Reaction Ridge, in English and Mexican Spanish. Terms follow the
// ZornScience Style Kit and lesson 3.8: balancear, coeficiente, subíndice,
// reactivo, sustitución simple. No em dashes in either language.

import type { Lang } from './chem.ts';
import { classify, contents, each, equationHtml, formulaHtml, tally, type BridgeResult, type Equation, type ReactionType, type RidgeStageId, type Row } from './equations.ts';

const en = {
  mode: 'Balance Bridge',
  world: 'Reaction Ridge',
  story: 'Every bridge on the mountain railway is out. Stack planks with Mr. Zorn and Louie until the atoms match on both sides, before the cart reaches the gap.',
  opening: 'Story',
  scene: [
    ['Mr. Zorn', 'Every bridge on the ridge is out, Louie, and the supply cart is already rolling.'],
    ['Louie', 'Woof! (Sniffs a plank stamped with a big 2.)'],
    ['Mr. Zorn', 'A coefficient! We can change how many of each formula we use, but never the formula itself.'],
    ['Entropy Gremlin', 'Two atoms over here, one over there. No bridge can stand on that!'],
  ],
  toPlay: 'To the gorge',
  built: 'Finished bridges',
  builtNote: '{n} of {m} equations balanced.',
  builtNone: 'Finish a bridge to add its equation here.',
  lessonNames: ['Balancing and Classifying', 'Single-Replacement Reactions', 'Double-Replacement Reactions'],
  target: 'Bridge',
  lay: 'Lay a plank',
  coefficient: '{f}: {n} planks',
  overload: 'Too many {f}! Reach the glowing pad or lose a heart.',
  counts: 'Atoms, left and right',
  countRow: '{x}: {l} left, {r} right',
  countIt: '{x}: count it yourself',
  plan: 'Plan first. The cart sets off with your first plank.',
  lostPop: '-1 PLANK',
  missPop: 'WATCH OUT!',
  cartPop: 'THE CART IS WAITING',
  arena: 'Mr. Zorn at the foot of a broken railway bridge, with one pier of planks for each formula and Louie the dog alongside',
  left: 'Left',
  right: 'Right',
  lockedTitle: 'Subscripts are locked',
  locked: 'The small numbers in {f} say which substance it is. A new subscript makes a new substance: H<sub>2</sub>O is water, and H<sub>2</sub>O<sub>2</sub> is hydrogen peroxide. Change only the big number in front.',
  back: 'Back to the bridge',
  typeTitle: 'The bridge holds',
  typeAsk: 'Bonus: what type of reaction is it?',
  typeRight: '+{n} XP bonus: {t}',
  typeWrong: 'No bonus. This is {t}, not {w}.',
  early: '+{n} XP: the cart never had to stop',
  late: 'The cart had to wait, so no time bonus.',
  done: 'Bridge finished',
  newCard: 'New equation',
  next: 'Next bridge',
  stageOverNote: 'The Gremlin wins this round. The answer was {x}. You keep the XP and equations you earned.',
  keys: 'Arrow keys or A and D to move, Space to lay a plank. P pauses.',
  touch: 'Use the arrows to move and the yellow button to lay a plank.',
  types: { synthesis: 'synthesis', decomposition: 'decomposition', single: 'single replacement', double: 'double replacement', combustion: 'combustion' } as Record<ReactionType, string>,
  typeWhy: {
    synthesis: 'Two or more reactants make one product.',
    decomposition: 'One reactant breaks into two or more products.',
    single: 'An element replaces another element in a compound.',
    double: 'Two compounds swap partners.',
    combustion: 'A hydrocarbon reacts with O<sub>2</sub> and makes CO<sub>2</sub> and H<sub>2</sub>O.',
  } as Record<ReactionType, string>,
  notBurning: 'Having O<sub>2</sub> is not enough for combustion. Look for CO<sub>2</sub> and H<sub>2</sub>O coming out.',
  stageInfo: {
    joinSplit: {
      name: 'Synthesis and decomposition',
      goal: 'Stand at a pier and lay planks. The number of planks is the coefficient. Every formula needs at least one.',
      rules: ['Same atoms on both sides', 'Coefficient × subscript = atoms', 'Never change a subscript'],
      tip: 'Here the table counts the atoms for you. Some bridges are already balanced, so count before you build.',
    },
    replace: {
      name: 'Replacement',
      goal: 'Now there are four piers. Fix one element at a time, then recount the others.',
      rules: ['Single: an element replaces another one', 'Double: two compounds swap partners', 'Use the lowest whole numbers'],
      tip: 'Step away from falling rocks. One that hits you knocks a plank off the pier you are at.',
    },
    burn: {
      name: 'Combustion',
      goal: 'Now you count the atoms. The table fills in only after a mistake.',
      rules: ['Balance C first, then H', 'Save O for last', 'Add the O in CO<sub>2</sub> and in H<sub>2</sub>O'],
      tip: 'Not every reaction with O<sub>2</sub> is combustion. Look at what comes out.',
    },
    units: {
      name: 'Polyatomic ions',
      goal: 'When a polyatomic ion is the same on both sides, count it as one unit. You do the counting here too.',
      rules: ['Al<sub>2</sub>(SO<sub>4</sub>)<sub>3</sub> has 3 SO<sub>4</sub> units', 'If the ion changes, count its atoms', 'Save H and O for last'],
      tip: 'The list above the gorge shows what to count.',
    },
  } as Record<RidgeStageId, { name: string; goal: string; rules: string[]; tip: string }>,
};

export type RidgeStrings = typeof en;

const es: RidgeStrings = {
  mode: 'Puente del balanceo',
  world: 'Sierra de las Reacciones',
  story: 'Todos los puentes del tren de la sierra están rotos. Apila tablones con Mr. Zorn y Louie hasta que los átomos coincidan en los dos lados, antes de que el vagón llegue al hueco.',
  opening: 'Historia',
  scene: [
    ['Mr. Zorn', 'Todos los puentes de la sierra están rotos, Louie, y el vagón de carga ya viene en camino.'],
    ['Louie', '¡Guau! (Olfatea un tablón marcado con un gran 2.)'],
    ['Mr. Zorn', '¡Un coeficiente! Podemos cambiar cuántas unidades usamos de cada fórmula, pero nunca la fórmula.'],
    ['Gremlin de la Entropía', 'Dos átomos por aquí, uno por allá. ¡Ningún puente se sostiene así!'],
  ],
  toPlay: 'Ir al barranco',
  built: 'Puentes terminados',
  builtNote: '{n} de {m} ecuaciones balanceadas.',
  builtNone: 'Termina un puente para agregar aquí su ecuación.',
  lessonNames: ['Balanceo y clasificación', 'Reacciones de sustitución simple', 'Reacciones de sustitución doble'],
  target: 'Puente',
  lay: 'Poner un tablón',
  coefficient: '{f}: {n} tablones',
  overload: '¡Demasiados {f}! Llega a la plataforma brillante o pierdes un corazón.',
  counts: 'Átomos, izquierda y derecha',
  countRow: '{x}: {l} a la izquierda, {r} a la derecha',
  countIt: '{x}: cuéntalo tú',
  plan: 'Primero planea. El vagón sale con tu primer tablón.',
  lostPop: '-1 TABLÓN',
  missPop: '¡CUIDADO!',
  cartPop: 'EL VAGÓN ESPERA',
  arena: 'Mr. Zorn al pie de un puente de tren roto, con una pila de tablones para cada fórmula y Louie a su lado',
  left: 'Izquierda',
  right: 'Derecha',
  lockedTitle: 'Los subíndices no se tocan',
  locked: 'Los números pequeños de {f} dicen qué sustancia es. Un subíndice nuevo produce una sustancia nueva: H<sub>2</sub>O es agua y H<sub>2</sub>O<sub>2</sub> es peróxido de hidrógeno. Cambia solo el número grande de adelante.',
  back: 'Volver al puente',
  typeTitle: 'El puente aguanta',
  typeAsk: 'Bono: ¿qué tipo de reacción es?',
  typeRight: '+{n} XP de bono: {t}',
  typeWrong: 'Sin bono. Es {t}, no {w}.',
  early: '+{n} XP: el vagón no tuvo que parar',
  late: 'El vagón tuvo que esperar, así que no hay bono de tiempo.',
  done: 'Puente terminado',
  newCard: 'Nueva ecuación',
  next: 'Siguiente puente',
  stageOverNote: 'El Gremlin gana esta ronda. La respuesta era {x}. Conservas los XP y las ecuaciones que ganaste.',
  keys: 'Flechas o A y D para moverte, Espacio para poner un tablón. P pone pausa.',
  touch: 'Usa las flechas para moverte y el botón amarillo para poner un tablón.',
  types: { synthesis: 'síntesis', decomposition: 'descomposición', single: 'sustitución simple', double: 'sustitución doble', combustion: 'combustión' },
  typeWhy: {
    synthesis: 'Dos o más reactivos forman un producto.',
    decomposition: 'Un reactivo se separa en dos o más productos.',
    single: 'Un elemento sustituye a otro elemento en un compuesto.',
    double: 'Dos compuestos intercambian parejas.',
    combustion: 'Un hidrocarburo reacciona con O<sub>2</sub> y produce CO<sub>2</sub> y H<sub>2</sub>O.',
  },
  notBurning: 'Tener O<sub>2</sub> no basta para que sea combustión. Fíjate si salen CO<sub>2</sub> y H<sub>2</sub>O.',
  stageInfo: {
    joinSplit: {
      name: 'Síntesis y descomposición',
      goal: 'Párate junto a un pilar y pon tablones. El número de tablones es el coeficiente. Cada fórmula necesita al menos uno.',
      rules: ['Los mismos átomos en los dos lados', 'Coeficiente × subíndice = átomos', 'Nunca cambies un subíndice'],
      tip: 'Aquí la tabla cuenta los átomos por ti. Algunos puentes ya están balanceados, así que cuenta antes de construir.',
    },
    replace: {
      name: 'Sustitución',
      goal: 'Ahora hay cuatro pilares. Arregla un elemento a la vez y vuelve a contar los demás.',
      rules: ['Simple: un elemento sustituye a otro', 'Doble: dos compuestos intercambian parejas', 'Usa los números enteros más pequeños'],
      tip: 'Aléjate de las rocas que caen. Si una te pega, tira un tablón del pilar donde estás.',
    },
    burn: {
      name: 'Combustión',
      goal: 'Ahora tú cuentas los átomos. La tabla se llena solo después de un error.',
      rules: ['Balancea primero C y luego H', 'Deja el O para el final', 'Suma el O del CO<sub>2</sub> y el del H<sub>2</sub>O'],
      tip: 'No toda reacción con O<sub>2</sub> es combustión. Fíjate en lo que sale.',
    },
    units: {
      name: 'Iones poliatómicos',
      goal: 'Si un ion poliatómico es igual en los dos lados, cuéntalo como una sola unidad. Aquí también cuentas tú.',
      rules: ['Al<sub>2</sub>(SO<sub>4</sub>)<sub>3</sub> tiene 3 unidades de SO<sub>4</sub>', 'Si el ion cambia, cuenta sus átomos', 'Deja el H y el O para el final'],
      tip: 'La lista de arriba muestra qué hay que contar.',
    },
  },
};

export const RIDGE: Record<Lang, RidgeStrings> = { en, es };

/** The working for one unit on one side: "3 × 2 + 4 × 1 = 10", coefficient first. */
function working(eq: Equation, have: readonly number[], unit: string, from: number, to: number): string {
  const terms = each(eq, unit).slice(from, to).flatMap((k, i) => (k ? [[have[from + i]!, k] as const] : []));
  const total = terms.reduce((s, [n, k]) => s + n * k, 0);
  return `${terms.map(([n, k]) => `${n} × ${k}`).join(' + ')} = ${total}`;
}

const sides = (eq: Equation, have: readonly number[], unit: string, lang: Lang): string => {
  const [l, r] = [working(eq, have, unit, 0, eq.left), working(eq, have, unit, eq.left, eq.formulas.length)];
  return lang === 'es' ? `${formulaHtml(unit)}: a la izquierda ${l}, a la derecha ${r}.` : `${formulaHtml(unit)}: left ${l}, right ${r}.`;
};

/**
 * Explain a wrong set of coefficients. The first miss names the mistake and counts one unit
 * that does not match. A second miss on the same bridge gives the answer and
 * counts it out.
 */
export function explainBridge(eq: Equation, have: readonly number[], result: BridgeResult, lang: Lang, again: boolean): string[] {
  const es = lang === 'es';
  const unit = result.off[0]!;
  const solved = [
    es ? `La ecuación balanceada es ${equationHtml(eq)}.` : `The balanced equation is ${equationHtml(eq)}.`,
    eq.units.map((u) => sides(eq, eq.answer, u, lang)).join(' '),
  ];
  const first = ((): string => {
    switch (result.mistake!) {
      case 'notReduced':
        return es ? `Los átomos coinciden, pero esos no son los coeficientes más pequeños. Todos se pueden dividir entre ${result.by}.` : `The atoms match, but those are not the lowest coefficients. All of them can be divided by ${result.by}.`;
      case 'untouched':
        return es ? 'Con un solo tablón en cada pilar, los átomos no coinciden. Hay que cambiar algún coeficiente.' : 'With one plank on every pier, the atoms do not match. A coefficient has to change.';
      case 'subscripts':
        return es ? 'Los coeficientes no bastan: también cuentan los subíndices. Multiplica el coeficiente por el subíndice.' : 'Coefficients are only part of the count. Multiply each coefficient by the subscript.';
      case 'almost':
        return es ? `Casi: solo falta ${formulaHtml(unit)}. Lo demás coincide.` : `Close: only ${formulaHtml(unit)} is off. Everything else matches.`;
      case 'unbalanced':
        return es ? 'Los átomos no coinciden. Arregla uno a la vez y vuelve a contar.' : 'The atoms do not match. Fix one at a time, then recount.';
    }
  })();
  if (again) return [first, ...solved];
  return result.mistake === 'notReduced' ? [first] : [first, sides(eq, have, unit, lang)];
}

/** Explain a pier with more planks than the lowest whole numbers need. */
export function explainOver(eq: Equation, part: number, have: readonly number[], lang: Lang, again: boolean): string[] {
  const f = formulaHtml(eq.formulas[part]!);
  const n = have[part]!;
  const first = lang === 'es' ? `${n} de ${f} es más de lo que necesita la ecuación con los coeficientes más pequeños.` : `${n} of ${f} is more than the equation needs with the lowest coefficients.`;
  if (again) {
    return [first, lang === 'es' ? `La ecuación balanceada es ${equationHtml(eq)}.` : `The balanced equation is ${equationHtml(eq)}.`, eq.units.map((u) => sides(eq, eq.answer, u, lang)).join(' ')];
  }
  // Count something that is in this formula, with one fewer of it, and leave the other side to the student.
  const unit = eq.units.find((u) => each(eq, u)[part]! > 0)!;
  const k = each(eq, unit)[part]!;
  return [first, lang === 'es' ? `Cada ${f} lleva ${k} de ${formulaHtml(unit)}. Cuenta ${formulaHtml(unit)} en los dos lados antes de poner otro tablón.` : `Each ${f} brings ${k} of ${formulaHtml(unit)}. Count ${formulaHtml(unit)} on both sides before you lay another plank.`];
}

/** Why the reaction is the type it is, after the bonus question. */
export function explainType(eq: Equation, picked: ReactionType, lang: Lang): string {
  const t = RIDGE[lang];
  const type = classify(eq);
  const oxygen = picked === 'combustion' && type !== 'combustion' && eq.formulas.some((f) => contents(f).has('O'));
  return oxygen ? `${t.typeWhy[type]} ${t.notBurning}` : t.typeWhy[type];
}

/** The atom table as HTML. `rows` is null while the student does the counting. */
export function atomTable(eq: Equation, have: readonly number[], shown: boolean, lang: Lang): string {
  const t = RIDGE[lang];
  const say = (r: Row): string => (shown ? t.countRow.replace('{l}', String(r.left)).replace('{r}', String(r.right)) : t.countIt).replace('{x}', r.unit);
  return `<ul class="atoms" aria-label="${t.counts}">${tally(eq, have).map((r) =>
    `<li><span class="sr">${say(r)}</span><span aria-hidden="true"><b>${formulaHtml(r.unit)}</b> ${shown ? `<u>${r.left}</u><i>|</i><u>${r.right}</u>` : '<u>?</u><i>|</i><u>?</u>'}</span></li>`).join('')}</ul>`;
}

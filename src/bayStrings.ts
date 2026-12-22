// The words of Solution Bay, in English and Mexican Spanish. Terms follow the
// ZornScience Style Kit and lessons 7.2 to 7.4, 8.6 and 8.7: molaridad, solución
// madre, no saturada, sobresaturada, ácido fuerte. No em dashes.

import type { Lang } from './chem.ts';
import { type Factor } from './convert.ts';
import { formulaHtml } from './equations.ts';
import { MINER, quantityHtml, type MinerWords } from './minerStrings.ts';
import { EVERYDAY, diagnosePh, isAcid, isStrong, solubility, type BayCard, type BayStageId, type BayTray, type CurveCard, type NumberCard, type Slip, type SolutionTask } from './solutions.ts';
import { SORTER, type SorterWords } from './sorterStrings.ts';

const en = {
  mode: 'Miner and Sorter',
  world: 'Solution Bay',
  story: 'The Gremlin has been pouring one tide pool into another. Some are too strong, some are too weak, and the lighthouse has gone dim. Mix, dilute and sort with Mr. Zorn and Louie to set the bay right.',
  opening: 'Story',
  scene: [
    ['Mr. Zorn', 'These tide pools look wrong, Louie. This one is far too salty.'],
    ['Louie', 'Woof! (Sniffs the pool and sneezes.)'],
    ['Mr. Zorn', 'And that one is almost plain water. Somebody has been pouring them together.'],
    ['Entropy Gremlin', 'A splash here, a splash there. Mixing is easy. Good luck sorting it out!'],
  ],
  toPlay: 'To the bay',
  lessonNames: ['Molarity Calculations', 'Dilutions', 'Solubility Curves', 'Classifying Acids & Bases', 'pH Calculations'],
  finds: 'Bottles on the shelf',
  findsNote: '{n} of {m} solutes, {a} of {b} everyday solutions.',
  findsNone: 'Finish a cart or a tray to add bottles here.',
  stageInfo: {
    molarity: {
      name: 'Molarity',
      goal: 'Each sea cave holds a factor. Dig out the one that gives the unit the question asks for, then find the value.',
      rules: ['Molarity: M = mol of solute ÷ L of solution', '2 M means 2 mol in every liter', '1000 mL = 1 L'],
      tip: 'The volume is always the whole solution, not just the water. The last cart starts in grams and takes two factors.',
    },
    dilution: {
      name: 'Dilution',
      goal: 'Water goes in and the moles stay the same. Dig out the factor that gives the new molarity or volume.',
      rules: ['M<sub>1</sub>V<sub>1</sub> = M<sub>2</sub>V<sub>2</sub>', 'V<sub>2</sub> is the total: solution plus water', 'Adding water lowers the molarity'],
      tip: 'Before you dig, decide if the answer has to be larger or smaller. Step away from falling rocks.',
    },
    solubility: {
      name: 'Solubility curves',
      goal: 'Each card is grams dissolved in 100 g of water. Read the curve at that temperature, then send the card to its gate.',
      rules: ['Below the curve: unsaturated', 'On the curve: saturated', 'Above the curve: supersaturated'],
      tip: 'Press Curve, or C, to open the graph. It stops the clock and costs nothing. A card within a few grams of the curve is on it.',
    },
    phScale: {
      name: 'Acids, bases and pH',
      goal: 'Five trays, five questions about acids and bases. Read the question first, because the gates change.',
      rules: ['Lower pH = more acidic, 7 is neutral', 'Strong acid: pH is the exponent, 0.01 M = 10<sup>−2</sup> M', 'Strong base: that exponent is the pOH, and pH = 14 − pOH'],
      tip: 'Strong acids: HCl, HBr, HI, HNO<sub>3</sub>, H<sub>2</sub>SO<sub>4</sub>, HClO<sub>4</sub>. Strong bases: the hydroxides of group 1, and of Ca, Sr and Ba. Any others are weak.',
    },
  } as Record<BayStageId, { name: string; goal: string; rules: string[]; tip: string }>,
};
type Shared = typeof en;

const es: Shared = {
  mode: 'Mina y clasificador',
  world: 'Bahía de las Soluciones',
  story: 'El Gremlin ha estado vaciando una poza de marea en otra. Unas están demasiado concentradas, otras demasiado diluidas, y el faro casi no alumbra. Mezcla, diluye y clasifica con Mr. Zorn y Louie para arreglar la bahía.',
  opening: 'Historia',
  scene: [
    ['Mr. Zorn', 'Estas pozas no están bien, Louie. Esta está saladísima.'],
    ['Louie', '¡Guau! (Huele la poza y estornuda.)'],
    ['Mr. Zorn', 'Y aquella es casi pura agua. Alguien las ha estado revolviendo.'],
    ['Gremlin de la Entropía', 'Un chorrito aquí, un chorrito allá. Mezclar es fácil. ¡Suerte para separarlas!'],
  ],
  toPlay: 'Ir a la bahía',
  lessonNames: ['Cálculos de molaridad', 'Diluciones', 'Curvas de solubilidad', 'Clasificación de ácidos y bases', 'Cálculos de pH'],
  finds: 'Frascos en el estante',
  findsNote: '{n} de {m} solutos, {a} de {b} soluciones de todos los días.',
  findsNone: 'Termina una vagoneta o una bandeja para agregar frascos aquí.',
  stageInfo: {
    molarity: {
      name: 'Molaridad',
      goal: 'Cada cueva tiene un factor. Saca el que da la unidad que pide la pregunta y luego calcula el valor.',
      rules: ['Molaridad: M = mol de soluto ÷ L de solución', '2 M significa 2 mol en cada litro', '1000 mL = 1 L'],
      tip: 'El volumen siempre es el de toda la solución, no solo el del agua. La última vagoneta empieza en gramos y necesita dos factores.',
    },
    dilution: {
      name: 'Dilución',
      goal: 'Entra agua y los moles se quedan igual. Saca el factor que da la nueva molaridad o el nuevo volumen.',
      rules: ['M<sub>1</sub>V<sub>1</sub> = M<sub>2</sub>V<sub>2</sub>', 'V<sub>2</sub> es el total: la solución más el agua', 'Agregar agua baja la molaridad'],
      tip: 'Antes de excavar, decide si la respuesta debe ser mayor o menor. Aléjate de las rocas que caen.',
    },
    solubility: {
      name: 'Curvas de solubilidad',
      goal: 'Cada tarjeta dice los gramos disueltos en 100 g de agua. Lee la curva a esa temperatura y envía la tarjeta a su puerta.',
      rules: ['Debajo de la curva: no saturada', 'Sobre la curva: saturada', 'Arriba de la curva: sobresaturada'],
      tip: 'Presiona Curva, o C, para abrir la gráfica. Detiene el reloj y no cuesta nada. Si una tarjeta queda a unos pocos gramos de la curva, está sobre ella.',
    },
    phScale: {
      name: 'Ácidos, bases y pH',
      goal: 'Cinco bandejas, cinco preguntas sobre ácidos y bases. Primero lee la pregunta, porque las puertas cambian.',
      rules: ['Menor pH = más ácido, 7 es neutro', 'Ácido fuerte: el pH es el exponente, 0.01 M = 10<sup>−2</sup> M', 'Base fuerte: ese exponente es el pOH, y pH = 14 − pOH'],
      tip: 'Ácidos fuertes: HCl, HBr, HI, HNO<sub>3</sub>, H<sub>2</sub>SO<sub>4</sub>, HClO<sub>4</sub>. Bases fuertes: los hidróxidos del grupo 1 y los de Ca, Sr y Ba. Los demás son débiles.',
    },
  },
};

const mineEn = {
  dig: 'Dig here',
  plan: 'Plan first. The clock starts when you move.',
  arena: 'Mr. Zorn on a beach in front of a row of sea caves, each with a sign, with a cart on the pier above and Louie the dog alongside',
  newCard: 'New on your shelf',
  meaning: 'M = mol/L',
  same: 'The moles stay the same.',
  cardMass: '1 mol is about {n} g',
  keys: 'Arrow keys or A and D to move, Space to dig. Enter checks the cart. 1 and 2 take a factor back out. P pauses.',
  touch: 'Use the arrows to move and the yellow button to dig. Tap a box at the top to take a factor back out.',
};
const mineEs: typeof mineEn = {
  dig: 'Excavar aquí',
  plan: 'Primero planea. El reloj empieza cuando te mueves.',
  arena: 'Mr. Zorn en una playa frente a una fila de cuevas, cada una con un letrero, con una vagoneta en el muelle de arriba y Louie a su lado',
  newCard: 'Nuevo en tu estante',
  meaning: 'M = mol/L',
  same: 'Los moles se quedan igual.',
  cardMass: '1 mol son aprox. {n} g',
  keys: 'Flechas o A y D para moverte, Espacio para excavar. Enter revisa la vagoneta. 1 y 2 sacan un factor. P pone pausa.',
  touch: 'Usa las flechas para moverte y el botón amarillo para excavar. Toca un cuadro de arriba para sacar un factor.',
};

const sortEn = {
  arena: 'Mr. Zorn on the lighthouse pier, in front of labeled gates joined by pipes to a board that shows one card, with Louie the dog alongside',
  curve: 'Curve',
  curveLabel: 'Open the solubility graph',
  curveTitle: 'Solubility in 100 g of water',
  curveNote: 'Go up from the temperature to the curve, then left to read the grams. Each square is 10 °C by 10 g.',
  axisT: 'Temperature (°C)',
  axisG: 'g per 100 g of water',
  back: 'Back to the tray',
  keys: `${SORTER.en.keys} C opens the graph in the curve stage.`,
  ask: { curve: 'Read the curve', scale: 'Acidic, neutral or basic?', type: 'Acid or base?', strength: 'Strong or weak?', compare: 'More or less acidic than pH {n}?', ph: 'What is the pH?' } as Record<BayTray['ask'], string>,
  gates: {
    unsaturated: 'Unsaturated', saturated: 'Saturated', supersaturated: 'Supersaturated', acidic: 'Acidic', neutral: 'Neutral', basic: 'Basic',
    acid: 'Acid', base: 'Base', strong: 'Strong', weak: 'Weak', more: 'More acidic', less: 'Less acidic',
  } as Record<string, string>,
};
const sortEs: typeof sortEn = {
  arena: 'Mr. Zorn en el muelle del faro, frente a puertas con etiquetas unidas por tubos a un tablero que muestra una tarjeta, con Louie a su lado',
  curve: 'Curva',
  curveLabel: 'Abrir la gráfica de solubilidad',
  curveTitle: 'Solubilidad en 100 g de agua',
  curveNote: 'Sube desde la temperatura hasta la curva y luego ve a la izquierda para leer los gramos. Cada cuadrito mide 10 °C por 10 g.',
  axisT: 'Temperatura (°C)',
  axisG: 'g por 100 g de agua',
  back: 'Volver a la bandeja',
  keys: `${SORTER.es.keys} C abre la gráfica en la etapa de las curvas.`,
  ask: { curve: 'Lee la curva', scale: '¿Ácido, neutro o básico?', type: '¿Ácido o base?', strength: '¿Fuerte o débil?', compare: '¿Más o menos ácido que pH {n}?', ph: '¿Cuál es el pH?' },
  gates: {
    unsaturated: 'No saturada', saturated: 'Saturada', supersaturated: 'Sobresaturada', acidic: 'Ácido', neutral: 'Neutro', basic: 'Básico',
    acid: 'Ácido', base: 'Base', strong: 'Fuerte', weak: 'Débil', more: 'Más ácido', less: 'Menos ácido',
  },
};

const collection = (s: Shared) => ({ found: s.finds, foundNote: s.findsNote, foundNone: s.findsNone });
export type BayMineWords = MinerWords & Shared & typeof mineEn;
export type BaySortWords = SorterWords & Shared & typeof sortEn;
/** Each mode's words, with the world's own on top. */
export const BAY_MINE: Record<Lang, BayMineWords> = { en: { ...MINER.en, ...mineEn, ...en }, es: { ...MINER.es, ...mineEs, ...es } };
export const BAY_SORT: Record<Lang, BaySortWords> = { en: { ...SORTER.en, ...sortEn, ...en, ...collection(en) }, es: { ...SORTER.es, ...sortEs, ...es, ...collection(es) } };

// Mole Miner's questions ---------------------------------------------------------------

/** "mol/L" is written M. */
export const bayUnit = (unit: string): string => (unit === 'mol/L' ? 'M' : unit);

export function askHtml(t: SolutionTask, lang: Lang): string {
  const es = lang === 'es';
  const f = formulaHtml(t.solute);
  const [a, b, c] = t.n as [number, number, number];
  /** "2 M NaCl" in English, "NaCl 2 M" in Spanish. */
  const strength = (M: number): string => `<span class="nowrap">${es ? `${f} ${M} M` : `${M} M ${f}`}</span>`;
  const of = es ? 'de' : 'of';
  switch (t.kind) {
    case 'conc': return es ? `${a} mol de ${f} en ${b} L de solución = ? M` : `${a} mol ${f} in ${b} L of solution = ? M`;
    case 'milli': return es ? `${a} mol de ${f} en ${b} mL de solución = ? M` : `${a} mol ${f} in ${b} mL of solution = ? M`;
    case 'grams': return es ? `${quantityHtml(t.conversion.start, bayUnit)} de ${f} en ${b} L de solución = ? M` : `${quantityHtml(t.conversion.start, bayUnit)} ${f} in ${b} L of solution = ? M`;
    case 'moles': return `${b} L ${of} ${strength(a)} = ? mol`;
    case 'liters': return es ? `${a} mol de ${f} = ? L de solución ${b} M` : `${a} mol ${f} = ? L of ${b} M solution`;
    case 'to': return `${a} mL ${of} ${strength(b)}, ${es ? 'diluidos hasta' : 'diluted to'} ${c} mL = ? M`;
    case 'water': return `${a} mL ${of} ${strength(b)} + ${c} mL ${es ? 'de agua' : 'of water'} = ? M`;
    case 'stock': return es ? `Para ${a} mL de ${strength(b)}: ? mL de solución madre ${c} M` : `For ${a} mL of ${strength(b)}: ? mL of ${c} M stock`;
    case 'total': return `${a} mL ${of} ${strength(b)}, ${es ? 'diluidos a' : 'diluted to'} ${c} M = ? mL ${es ? 'en total' : 'in total'}`;
  }
}

/** Explain a factor that does not fit the question. */
export function explainSlip(t: SolutionTask, f: Factor, lang: Lang): string {
  const es = lang === 'es';
  const [a, b, c] = t.n as [number, number, number];
  switch (f.slip as Slip) {
    case 'upside':
      return es ? 'La molaridad son moles por litro, así que los litros van abajo.' : 'Molarity is moles per liter, so the liters go on the bottom.';
    case 'volume':
      return t.kind === 'moles'
        ? es ? `${b} L es el volumen, no los moles. ${a} M significa ${a} mol en cada litro.` : `${b} L is the volume, not the moles. ${a} M means ${a} mol in every liter.`
        : es ? `${b} L es el volumen. Nada dice que haya ${b} mol en cada litro.` : `${b} L is the volume. Nothing says there are ${b} mol in every liter.`;
    case 'milli':
      return t.kind === 'milli' ? (es ? 'La molaridad usa litros, no mililitros. Primero divide los mililitros entre 1000.' : 'Molarity uses liters, not milliliters. Divide the milliliters by 1000 first.')
        : t.kind === 'conc' ? (es ? `El volumen es ${b} L, no ${b} mL.` : `The volume is ${b} L, not ${b} mL.`)
        : es ? 'M significa moles por litro, no por mililitro.' : 'M means moles per liter, not per milliliter.';
    case 'thousand':
      return es ? `${b} mL no son ${b} L. Hay 1000 mL en 1 L, así que divide entre 1000.` : `${b} mL is not ${b} L. There are 1000 mL in 1 L, so divide by 1000.`;
    case 'startMoles':
      return es ? `${a} mol es lo que tienes. Un litro tiene los moles que dice la molaridad.` : `${a} mol is how much you have. One liter holds the moles that the molarity gives.`;
    case 'dilUpside':
      return t.kind === 'stock' ? (es ? 'Ese factor pide más solución madre que solución final. La solución madre es más concentrada, así que necesitas menos.' : 'That factor asks for more stock than final solution. The stock is stronger, so you need less of it.')
        : t.kind === 'total' ? (es ? 'Ese factor hace el volumen más pequeño. Al agregar agua, el volumen crece.' : 'That factor makes the volume smaller. Adding water makes it larger.')
        : es ? 'Ese factor sube la molaridad. Al agregar agua, la molaridad baja.' : 'That factor raises the molarity. Adding water lowers it.';
    case 'addTotal':
      return es ? `${c} mL ya es el total: la solución más el agua. No le sumes nada.` : `${c} mL is already the total: the solution plus the water. Do not add to it.`;
    case 'onlyWater':
      return es ? `${c} mL es solo el agua. V<sub>2</sub> es el total: la solución más el agua.` : `${c} mL is only the water. V<sub>2</sub> is the total: the solution plus the water.`;
    case 'waterShare':
      return t.kind === 'stock' ? (es ? 'Ese factor da el agua que hay que agregar, no la solución madre.' : 'That factor gives the water to add, not the stock.')
        : t.kind === 'total' ? (es ? 'Ese factor da el agua que hay que agregar, no el volumen total.' : 'That factor gives the water to add, not the total volume.')
        : es ? `Ese factor usa los ${t.kind === 'to' ? c - a : c} mL de agua. El soluto venía en los ${a} mL de solución.` : `That factor uses the ${t.kind === 'to' ? c - a : c} mL of water. The solute came in the ${a} mL of solution.`;
    case 'difference':
      return es ? 'Ese factor usa la resta de las dos molaridades. En una dilución se comparan dividiendo una entre la otra.' : 'That factor uses one molarity minus the other. A dilution compares them by dividing.';
  }
}

// Reaction Sorter's cards ------------------------------------------------------------------

const M = (c: NumberCard): string => (c.power ? `1 × 10<sup>−${c.exp}</sup>` : (10 ** -c.exp).toFixed(c.exp));

/** What the board shows. */
export function cardHtml(c: BayCard, lang: Lang): string {
  const es = lang === 'es';
  switch (c.kind) {
    case 'curve': return `<span class="formula">${formulaHtml(c.solute)}</span> <span>${c.g} g ${es ? 'disueltos a' : 'dissolved at'} ${c.t} °C</span>`;
    case 'scale': return `<span>${EVERYDAY.get(c.item)![lang]}</span> <small>pH ${c.ph}</small>`;
    case 'species': return `<span class="formula">${formulaHtml(c.formula)}</span>`;
    case 'compare': return `<span>${c.power ? `[H<sub>3</sub>O<sup>+</sup>] = 10<sup>−${c.ph}</sup> M` : `pH ${c.ph}`}</span>`;
    case 'ph': return es ? `<span>${formulaHtml(c.formula)} ${M(c)} M</span>` : `<span>${M(c)} M ${formulaHtml(c.formula)}</span>`;
  }
}

/** A few letters for the card's button, or nothing. */
export const cardTag = (c: BayCard): string => (c.kind === 'curve' ? `${c.g} g` : c.kind === 'scale' ? `pH ${c.ph}` : c.kind === 'species' ? formulaHtml(c.formula) : '');

export const gateLabel = (gate: string, lang: Lang): string => BAY_SORT[lang].gates[gate] ?? gate;

const keep = (text: string): string => `<span class="nowrap">${text}</span>`;
const sign = (a: number, b: number): string => (a < b ? '&lt;' : a > b ? '&gt;' : '=');

/** The reason in a few signs, for the list of a finished tray. */
export function because(c: BayCard, lang: Lang): string {
  const es = lang === 'es';
  switch (c.kind) {
    case 'curve': return es ? `el máximo a ${c.t} °C es ${solubility(c.solute, c.t)} g` : `the most at ${c.t} °C is ${solubility(c.solute, c.t)} g`;
    case 'scale': return keep(`${c.ph} ${sign(c.ph, 7)} 7`);
    case 'species': {
      if (c.gate === 'strong') return isAcid(c.formula) ? (es ? 'uno de los seis ácidos fuertes' : 'one of the six strong acids') : es ? 'una de las bases fuertes' : 'one of the strong bases';
      if (c.gate === 'weak') return es ? 'no está entre los fuertes' : 'not one of the strong ones';
      return c.gate === 'acid' ? (es ? 'dona H<sup>+</sup>' : 'donates H<sup>+</sup>') : c.formula === 'NH3' ? (es ? 'acepta H<sup>+</sup>' : 'accepts H<sup>+</sup>') : es ? 'su OH<sup>−</sup> acepta H<sup>+</sup>' : 'its OH<sup>−</sup> accepts H<sup>+</sup>';
    }
    case 'compare': return keep(`pH ${c.ph} ${sign(c.ph, c.than)} pH ${c.than}`);
    case 'ph': return isAcid(c.formula) ? keep(`10<sup>−${c.exp}</sup> M, pH ${c.exp}`) : `${keep(`pOH ${c.exp}`)}, ${keep(`14 − ${c.exp} = ${14 - c.exp}`)}`;
  }
}

/**
 * Explain a card at a wrong gate. The first miss names the mistake or the rule
 * without giving the answer. A second miss on the same tray finishes it.
 */
export function explainCard(c: BayCard, gate: string, lang: Lang, again: boolean): string[] {
  const es = lang === 'es';
  const so = (text: string): string => (es ? `Así que va en ${text}.` : `So it goes to ${text}.`);
  const right = so(gateLabel(c.gate, lang));
  switch (c.kind) {
    case 'curve': return explainCurve(c, es, again, right);
    case 'scale': {
      const rule = es ? 'Menos de 7 es ácido, 7 es neutro y más de 7 es básico.' : 'Below 7 is acidic, 7 is neutral, and above 7 is basic.';
      const look = es ? `Compara el pH ${c.ph} con 7. Un pH alto no significa más ácido.` : `Compare pH ${c.ph} with 7. A high pH does not mean more acidic.`;
      return again ? [`${keep(`${c.ph} ${sign(c.ph, 7)} 7`)}. ${right}`, rule] : [look, rule];
    }
    case 'species': {
      const f = formulaHtml(c.formula);
      if (c.gate === 'acid' || c.gate === 'base') {
        const rule = es ? 'Un ácido dona H<sup>+</sup> y una base lo acepta. Muchos ácidos empiezan con H y muchas bases tienen OH junto a un metal.' : 'An acid donates H<sup>+</sup> and a base accepts it. Many acids start with H, and many bases have OH next to a metal.';
        const special = c.formula === 'NH3' ? (es ? 'El amoniaco acepta H<sup>+</sup> y forma NH<sub>4</sub><sup>+</sup>.' : 'Ammonia accepts H<sup>+</sup> to make NH<sub>4</sub><sup>+</sup>.')
          : c.formula === 'CH3COOH' ? (es ? 'El H de COOH es el que se dona. Aquí el OH no está junto a un metal.' : 'The H in COOH is the one it donates. The OH here is not next to a metal.') : '';
        return [es ? `Revisa ${f}.` : `Look at ${f} again.`, ...(again ? [special, `${f}: ${because(c, lang)}. ${right}`] : []), rule].filter(Boolean);
      }
      const acid = isAcid(c.formula);
      const list = acid ? 'HCl, HBr, HI, HNO<sub>3</sub>, H<sub>2</sub>SO<sub>4</sub>, HClO<sub>4</sub>' : 'LiOH, NaOH, KOH, RbOH, CsOH, Ca(OH)<sub>2</sub>, Sr(OH)<sub>2</sub>, Ba(OH)<sub>2</sub>';
      const hint = acid ? (es ? `${f} es un ácido. Solo hay seis ácidos fuertes que recordar.` : `${f} is an acid. There are only six strong acids to remember.`)
        : es ? `${f} es una base. Las bases fuertes son los hidróxidos del grupo 1 y los de Ca, Sr y Ba.` : `${f} is a base. The strong bases are the hydroxides of group 1, and of Ca, Sr and Ba.`;
      const what = es ? 'Un ácido o una base fuerte se ioniza por completo en agua. Uno débil, solo en parte.' : 'A strong acid or base ionizes completely in water. A weak one ionizes only in part.';
      return again ? [`${es ? (acid ? 'Los ácidos fuertes son' : 'Las bases fuertes son') : acid ? 'The strong acids are' : 'The strong bases are'} ${list}. ${isStrong(c.formula) ? (es ? `${f} está en la lista.` : `${f} is on the list.`) : es ? `${f} no está.` : `${f} is not.`} ${right}`, what] : [hint, what];
    }
    case 'compare': {
      const rule = es ? 'Menor pH = más ácido. Cada unidad de pH es 10 veces más o menos H<sub>3</sub>O<sup>+</sup>.' : 'Lower pH = more acidic. Each unit of pH is 10 times more or less H<sub>3</sub>O<sup>+</sup>.';
      const first = c.power ? (es ? 'El pH es el exponente sin el signo menos.' : 'The pH is the exponent without its minus sign.') : es ? `Un pH más alto que ${c.than} no significa más ácido.` : `A pH higher than ${c.than} does not mean more acidic.`;
      return again ? [`${because(c, lang)}. ${right}`, rule] : [c.power || c.ph > c.than ? first : es ? `Compara pH ${c.ph} con pH ${c.than}.` : `Compare pH ${c.ph} with pH ${c.than}.`, rule];
    }
    case 'ph': return explainPh(c, gate, es, again);
  }
}

function explainCurve(c: CurveCard, es: boolean, again: boolean, right: string): string[] {
  const rule = es ? 'Debajo de la curva es no saturada, sobre la curva es saturada y arriba es sobresaturada.' : 'Below the curve is unsaturated, on it is saturated, and above it is supersaturated.';
  if (!again) return [es ? `Abre la gráfica. Sube desde ${c.t} °C hasta la curva, ve a la izquierda y compara esos gramos con ${c.g} g.` : `Open the graph. Go up from ${c.t} °C to the curve, then left, and compare those grams with ${c.g} g.`, rule];
  const most = solubility(c.solute, c.t);
  const than = c.g === most ? (es ? 'justo el máximo' : 'exactly the most') : c.g < most ? (es ? 'menos que el máximo' : 'less than the most') : es ? 'más que el máximo' : 'more than the most';
  return [es ? `A ${c.t} °C se disuelven como máximo ${most} g, y ${c.g} g es ${than}. ${right}` : `At ${c.t} °C at most ${most} g dissolves, and ${c.g} g is ${than}. ${right}`, rule];
}

function explainPh(c: NumberCard, gate: string, es: boolean, again: boolean): string[] {
  const acid = isAcid(c.formula);
  const f = formulaHtml(c.formula);
  const first = {
    pOH: es ? `${gate} es el pOH. ${f} es una base, así que falta un paso: pH = 14 − pOH.` : `${gate} is the pOH. ${f} is a base, so there is one more step: pH = 14 − pOH.`,
    subtracted: es ? `${f} es un ácido, así que el exponente ya da el pH. No lo restes de 14.` : `${f} is an acid, so the exponent already gives the pH. Do not take it from 14.`,
    side: acid ? (es ? `${f} es un ácido, así que su pH es menor que 7.` : `${f} is an acid, so its pH is below 7.`) : es ? `${f} es una base, así que su pH es mayor que 7.` : `${f} is a base, so its pH is above 7.`,
    zeros: es ? 'No cuentes solo los ceros. Cuenta los lugares desde el punto decimal hasta el 1, con el 1 incluido.' : 'Do not count only the zeros. Count the places from the decimal point to the 1, and include the 1.',
    other: c.power ? (es ? 'Fíjate en el exponente del 10.' : 'Look at the exponent of the 10.') : es ? 'Escribe la concentración como potencia de diez y fíjate en el exponente.' : 'Write the concentration as a power of ten and look at the exponent.',
  }[diagnosePh(c, gate)];
  const rule = acid ? (es ? 'Ácido fuerte: el pH es el exponente sin el signo menos.' : 'Strong acid: the pH is the exponent without its minus sign.')
    : es ? 'Base fuerte: el exponente sin el signo menos es el pOH, y pH + pOH = 14.' : 'Strong base: the exponent without its minus sign is the pOH, and pH + pOH = 14.';
  if (!again) return [first, rule];
  const power = `${c.power ? '' : `${(10 ** -c.exp).toFixed(c.exp)} M = `}10<sup>−${c.exp}</sup> M`;
  return [first, acid ? `${keep(power)}, ${es ? 'así que' : 'so'} ${keep(`pH = ${c.exp}`)}.` : `${keep(power)}, ${es ? 'así que' : 'so'} ${keep(`pOH = ${c.exp}`)} ${es ? 'y' : 'and'} ${keep(`pH = 14 − ${c.exp} = ${14 - c.exp}`)}.`];
}

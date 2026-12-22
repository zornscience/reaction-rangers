// The words of Energy Volcano, in English and Mexican Spanish. Terms follow the
// ZornScience Style Kit and lessons 8.1, 8.5 and 9.1: loma, cima, energía de
// activación, perturbación, se desplaza. No em dashes in either language.

import type { Lang } from './chem.ts';
import { gasMoles, type EnergyCard, type EnergyStageId, type HillCard, type Level, type Reaction, type ShiftCard, type Term } from './energy.ts';
import { signed, speciesHtml } from './redox.ts';
import { SORTER, type SorterWords } from './sorterStrings.ts';

type GateId = 'exo' | 'endo' | 'ea' | 'dh' | 'neither' | 'lower' | 'same' | 'higher' | 'slower' | 'faster' | 'bounces' | 'reacts' | 'left' | 'none' | 'right';
interface VolcanoWords extends SorterWords {
  gates: Record<GateId, string>;
  stageInfo: Record<EnergyStageId, { name: string; goal: string; rules: string[]; tip: string }>;
}

const EA = 'E<sub>a</sub>';

const en: VolcanoWords = {
  ...SORTER.en,
  world: 'Energy Volcano',
  story: 'This volcano is the Gremlin’s own workshop, and heat flows the wrong way through every machine. Sort the cards with Mr. Zorn and Louie to set the machines right.',
  scene: [
    ['Mr. Zorn', 'So this is where the Gremlin lives. The oven is freezing and the ice machine is on fire.'],
    ['Louie', 'Woof! (Louie steps back from a warm pipe.)'],
    ['Entropy Gremlin', 'Welcome to my workshop! I turned all the pipes around. Isn’t it a beautiful mess?'],
    ['Mr. Zorn', 'We’ll fix it one machine at a time. Louie, stay close and mind the lava.'],
  ],
  toPlay: 'Into the volcano',
  lessonNames: ['PE Diagrams', 'Factors Affecting Reaction Rate', 'Le Châtelier’s Principle'],
  arena: 'Mr. Zorn in a workshop inside a volcano, in front of labeled gates joined by pipes to a board that shows one card, with Louie the dog alongside',
  found: 'Volcano cards',
  foundNote: '{n} of {m} cards sorted.',
  foundNone: 'Sort a tray to add its cards here.',
  // By the first gate of the tray, because a stage can ask more than one thing.
  ask: {
    exo: 'Exothermic or endothermic?',
    ea: 'What does the arrow show?',
    lower: 'What does a catalyst do to it?',
    slower: 'Is the reaction faster or slower?',
    bounces: 'Does this collision react?',
    left: 'Which way does it shift?',
  },
  gates: {
    exo: 'Exothermic', endo: 'Endothermic', ea: 'Eₐ', dh: 'ΔH', neither: 'Neither', lower: 'Lower', same: 'Same', higher: 'Higher',
    slower: 'Slower', faster: 'Faster', bounces: 'Bounces', reacts: 'Reacts', left: 'Left', none: 'No shift', right: 'Right',
  },
  stageInfo: {
    heatFlow: {
      name: 'Heat in or out',
      goal: 'Decide if each card is exothermic or endothermic, then check the tray.',
      rules: ['Exothermic: heat goes out, ΔH is negative', 'Endothermic: heat comes in, ΔH is positive', 'Breaking bonds absorbs energy, forming bonds releases it'],
      tip: 'When heat is written in the equation, find its side. Heat on the right is heat leaving. Running a reaction backward flips the sign of ΔH.',
    },
    energyHill: {
      name: 'Energy hills',
      goal: 'Read the energy diagrams, then decide what a catalyst changes.',
      rules: ['Products lower: exothermic', `${EA}: from the reactants to the peak`, 'ΔH: from the reactants to the products', 'A catalyst lowers the hill and nothing else on the diagram'],
      tip: 'Look at where the arrow starts and where it ends. Keep away from the falling sparks.',
    },
    fastSlow: {
      name: 'Faster or slower',
      goal: 'Each card changes a reaction. Decide if it goes faster or slower.',
      rules: ['Particles must collide', `They need at least ${EA}`, 'They need the correct orientation', 'More effective collisions: faster'],
      tip: 'Think about the particles. Do they hit more often, hit harder, or have a shorter hill to climb?',
    },
    shiftSides: {
      name: 'Shift the balance',
      goal: 'Each card shows a system at equilibrium and one change. Send it to the side it shifts toward.',
      rules: ['Add: shift away', 'Remove: shift toward', 'Less volume: toward fewer moles of gas', 'Treat heat like a reactant or a product', 'A catalyst causes no shift'],
      tip: 'Count only the gases (g). Some late cards compare Q with K: if Q is smaller, there is too little product.',
    },
  },
};

const es: VolcanoWords = {
  ...SORTER.es,
  world: 'Volcán de la Energía',
  story: 'Este volcán es el taller del Gremlin, y el calor va en sentido contrario en todas las máquinas. Clasifica las tarjetas con Mr. Zorn y Louie para arreglarlas.',
  scene: [
    ['Mr. Zorn', 'Así que aquí vive el Gremlin. El horno está congelado y la máquina de hielo está en llamas.'],
    ['Louie', '¡Guau! (Louie se aleja de un tubo caliente.)'],
    ['Gremlin de la Entropía', '¡Bienvenidos a mi taller! Volteé todos los tubos. ¿No es un desorden hermoso?'],
    ['Mr. Zorn', 'Vamos a arreglarlo, una máquina a la vez. Louie, quédate cerca y cuidado con la lava.'],
  ],
  toPlay: 'Entrar al volcán',
  lessonNames: ['Diagramas de energía potencial', 'Factores que afectan la velocidad de reacción', 'Principio de Le Châtelier'],
  arena: 'Mr. Zorn en un taller dentro de un volcán, frente a puertas con etiquetas unidas por tubos a un tablero que muestra una tarjeta, con Louie a su lado',
  found: 'Tarjetas del volcán',
  foundNote: '{n} de {m} tarjetas clasificadas.',
  foundNone: 'Clasifica una bandeja para agregar aquí sus tarjetas.',
  ask: {
    exo: '¿Exotérmica o endotérmica?',
    ea: '¿Qué muestra la flecha?',
    lower: '¿Qué le hace un catalizador?',
    slower: '¿La reacción es más rápida o más lenta?',
    bounces: '¿Esta colisión reacciona?',
    left: '¿Hacia dónde se desplaza?',
  },
  gates: {
    exo: 'Exotérmica', endo: 'Endotérmica', ea: 'Eₐ', dh: 'ΔH', neither: 'Ninguna', lower: 'Menor', same: 'Igual', higher: 'Mayor',
    slower: 'Más lenta', faster: 'Más rápida', bounces: 'Rebota', reacts: 'Reacciona', left: 'Izquierda', none: 'No cambia', right: 'Derecha',
  },
  stageInfo: {
    heatFlow: {
      name: 'Entra o sale calor',
      goal: 'Decide si cada tarjeta es exotérmica o endotérmica y luego revisa la bandeja.',
      rules: ['Exotérmica: sale calor, ΔH es negativo', 'Endotérmica: entra calor, ΔH es positivo', 'Romper enlaces absorbe energía, formar enlaces la libera'],
      tip: 'Si el calor está escrito en la ecuación, busca de qué lado está. El calor a la derecha es calor que sale. Una reacción al revés cambia el signo de ΔH.',
    },
    energyHill: {
      name: 'Lomas de energía',
      goal: 'Lee los diagramas de energía y luego decide qué cambia un catalizador.',
      rules: ['Productos más abajo: exotérmica', `${EA}: de los reactivos a la cima`, 'ΔH: de los reactivos a los productos', 'Un catalizador baja la loma y nada más en el diagrama'],
      tip: 'Mira dónde empieza y dónde termina la flecha. Aléjate de las chispas que caen.',
    },
    fastSlow: {
      name: 'Más rápida o más lenta',
      goal: 'Cada tarjeta cambia una reacción. Decide si va más rápido o más lento.',
      rules: ['Las partículas deben chocar', `Necesitan al menos la ${EA}`, 'Necesitan la orientación correcta', 'Más colisiones efectivas: más rápida'],
      tip: 'Piensa en las partículas. ¿Chocan más seguido, chocan con más fuerza o tienen una loma más baja que subir?',
    },
    shiftSides: {
      name: 'Mueve el equilibrio',
      goal: 'Cada tarjeta muestra un sistema en equilibrio y un cambio. Envíala al lado hacia donde se desplaza.',
      rules: ['Agregar: en sentido contrario', 'Quitar: hacia la sustancia', 'Menos volumen: hacia menos moles de gas', 'Trata el calor como un reactivo o un producto', 'Un catalizador no causa desplazamiento'],
      tip: 'Cuenta solo los gases (g). Al final, algunas tarjetas comparan Q con K: si Q es menor, hay muy poco producto.',
    },
  },
};

export const VOLCANO: Record<Lang, VolcanoWords> = { en, es };

export const gateLabel = (gate: string, lang: Lang): string => (VOLCANO[lang].gates as Record<string, string>)[gate] ?? gate;

// Word cards ----------------------------------------------------------------------------

type Pair = readonly [en: string, es: string];

/** What the board says, by `key`. */
export const TEXT: Record<string, Pair> = {
  campfire: ['A campfire burns', 'Arde una fogata'],
  candle: ['A candle burns', 'Arde una vela'],
  handWarmer: ['A hand warmer heats your hands', 'Una bolsa calienta tus manos'],
  stove: ['Gas burns on a stove', 'Arde el gas de una estufa'],
  fireworks: ['Fireworks explode', 'Explotan fuegos artificiales'],
  coldPack: ['An instant cold pack feels cold', 'Una compresa fría instantánea'],
  leaf: ['A leaf uses sunlight to make sugar', 'Una hoja usa la luz del Sol para hacer azúcar'],
  bakingVinegar: ['Baking soda and vinegar get cold', 'Bicarbonato y vinagre se enfrían'],
  productsLower: ['The products end lower', 'Los productos quedan más abajo'],
  productsHigher: ['The products end higher', 'Los productos quedan más arriba'],
  heatReleased: ['Heat is released', 'Se libera calor'],
  heatAbsorbed: ['Heat is absorbed', 'Se absorbe calor'],
  catEa: ['The activation energy', 'La energía de activación'],
  catPeak: ['The peak of the hill', 'La cima de la loma'],
  catDeltaH: ['ΔH', 'ΔH'],
  catProducts: ['The energy of the products', 'La energía de los productos'],
  catReactants: ['The energy of the reactants', 'La energía de los reactivos'],
  catSpeed: ['The reaction rate', 'La velocidad de reacción'],
  catHits: ['How many collisions react each second', 'Colisiones efectivas por segundo'],
  catReverseEa: ['The reverse activation energy', 'La energía de activación inversa'],
  catComplex: ['The energy at the transition state', 'La energía del estado de transición'],
  catTime: ['The time the reaction takes', 'El tiempo que tarda la reacción'],
  catHeat: ['The heat released in all', 'El calor total liberado'],
  catGap: ['The gap between the flat lines', 'La distancia entre las líneas planas'],
  catLeft: ['The amount of catalyst at the end', 'La cantidad de catalizador al final'],
  catBubbles: ['How fast H<sub>2</sub>O<sub>2</sub> bubbles', 'Qué tan rápido burbujea el H<sub>2</sub>O<sub>2</sub>'],
  catProductRate: ['How fast the product forms', 'Qué tan rápido se forma el producto'],
  heatUp: ['Raise the temperature', 'Sube la temperatura'],
  strongAcid: ['Use more concentrated acid', 'Usa un ácido más concentrado'],
  grind: ['Grind the solid into powder', 'Muele el sólido hasta hacerlo polvo'],
  addCatalyst: ['Add a catalyst', 'Agrega un catalizador'],
  iceBath: ['Put the beaker in ice', 'Pon el vaso en hielo'],
  dilute: ['Add water to dilute the acid', 'Agrega agua para diluir el ácido'],
  oneLump: ['Use one lump, not powder', 'Usa un trozo en lugar de polvo'],
  kindling: ['Split a log into thin sticks', 'Corta un tronco en ramitas'],
  steelWool: ['Burn steel wool, not a nail', 'Quema lana de acero, no un clavo'],
  chew: ['Chew food into small bits', 'Mastica la comida en pedacitos'],
  blowCoals: ['Give a fire more oxygen', 'Dale más oxígeno al fuego'],
  enzyme: ['An enzyme joins in', 'Participa una enzima'],
  hotGlow: ['Put a glow stick in hot water', 'Pon una barra luminosa en agua caliente'],
  fridge: ['Keep milk in the refrigerator', 'Guarda la leche en el refrigerador'],
  coldGlow: ['Put a glow stick in the freezer', 'Pon una barra luminosa en el congelador'],
  thinAir: ['Give a fire less oxygen', 'Dale menos oxígeno al fuego'],
  bigLog: ['Light a big log, not sticks', 'Prende un tronco, no ramitas'],
  from20to60: ['20 °C → 60 °C', '20 °C → 60 °C'],
  from25to4: ['25 °C → 4 °C', '25 °C → 4 °C'],
  from1to3M: ['1.0 M → 3.0 M', '1.0 M → 3.0 M'],
  from2to05M: ['2.0 M → 0.5 M', '2.0 M → 0.5 M'],
  from10to5L: ['Gases, 10 L → 5 L', 'Gases, 10 L → 5 L'],
  from5to20L: ['Gases, 5 L → 20 L', 'Gases, 5 L → 20 L'],
  ea80to40: [`Catalyst: ${EA} 80 → 40 kJ`, `Catalizador: ${EA} 80 → 40 kJ`],
  cut8: ['1 cube → 8 small cubes', '1 cubo → 8 cubos pequeños'],
  powderToLump: ['Powder → lump', 'Polvo → trozo'],
  pistonDown: ['Push the piston into the gases', 'Empuja el émbolo hacia los gases'],
  pistonUp: ['Pull the piston away from the gases', 'Jala el émbolo para dar más espacio a los gases'],
  hitHarder: ['The particles move faster', 'Las partículas se mueven más rápido'],
  hitSofter: ['The particles move slower', 'Las partículas se mueven más lento'],
  moreParticles: ['More particles in the same space', 'Más partículas en el mismo espacio'],
  fewerHits: ['Fewer particles in the same space', 'Menos partículas en el mismo espacio'],
  lowHill: [`A reaction with a lower ${EA}`, `Una reacción con menor ${EA}`],
  highHill: [`A reaction with a higher ${EA}`, `Una reacción con mayor ${EA}`],
  filterCatalyst: ['Take the catalyst out', 'Quita el catalizador'],
};

interface Why {
  /** A question for the first miss. It does not give the answer. */
  hint: Pair;
  /** The reason, a phrase with no capital and no period. */
  because: Pair;
}
const warmer: Pair = ['Think about what is around the reaction. Does it give heat or get heat?', 'Piensa en lo que rodea a la reacción. ¿Da calor o recibe calor?'];
const ends: Pair = ['If a reaction gives heat away, does it end with more stored energy or less?', 'Si una reacción cede calor, ¿termina con más energía almacenada o con menos?'];
const motion: Pair = ['What does temperature do to the particles? Think about how often they hit and how hard.', '¿Qué les hace la temperatura a las partículas? Piensa en qué tan seguido chocan y con cuánta fuerza.'];
const crowd: Pair = ['Are the reacting particles more crowded or more spread out?', '¿Las partículas que reaccionan están más juntas o más separadas?'];
const surface: Pair = ['Only the particles on the outside of a solid can be hit. Is more of the solid exposed, or less?', 'Solo las partículas de afuera de un sólido pueden recibir choques. ¿Queda expuesta más superficie o menos?'];
const space: Pair = ['Do the gases have more space or less space?', '¿Los gases tienen más espacio o menos espacio?'];
const path: Pair = ['What does a catalyst do to the activation energy?', '¿Qué le hace un catalizador a la energía de activación?'];
const climb: Pair = ['Is this hill easier or harder for the particles to get over?', '¿Esta loma es más fácil o más difícil de pasar para las partículas?'];

export const WHY: Record<string, Why> = {
  out: { hint: warmer, because: ['heat goes out to the surroundings', 'el calor sale hacia el entorno'] },
  in: { hint: warmer, because: ['heat comes in from the surroundings', 'el calor entra desde el entorno'] },
  light: { hint: ['Can a leaf do this in the dark? Think about where the energy comes from.', '¿Puede una hoja hacerlo a oscuras? Piensa de dónde viene la energía.'], because: ['energy comes in as sunlight', 'entra energía como luz del Sol'] },
  lower: { hint: ends, because: ['less stored energy at the end, so heat went out', 'al final hay menos energía almacenada, así que salió calor'] },
  higher: { hint: ends, because: ['more stored energy at the end, so heat came in', 'al final hay más energía almacenada, así que entró calor'] },
  catHill: { hint: ['A catalyst gives the reaction an easier path. What does the hill look like now?', 'Un catalizador le da a la reacción un camino más fácil. ¿Cómo queda la loma?'], because: ['the catalyst gives a path with a shorter hill', 'el catalizador da un camino con una loma más baja'] },
  catTime: { hint: ['First decide what a catalyst does to the speed. Then think about the time.', 'Primero decide qué le hace un catalizador a la velocidad. Luego piensa en el tiempo.'], because: ['a faster reaction takes less time', 'una reacción más rápida tarda menos'] },
  catEnds: { hint: ['A catalyst changes the hill. Does it change the start or the finish?', 'Un catalizador cambia la loma. ¿Cambia el principio o el final?'], because: ['the two flat lines stay where they are', 'las dos líneas planas se quedan donde están'] },
  catKept: { hint: ['Is a catalyst used up by the reaction?', '¿La reacción consume el catalizador?'], because: ['a catalyst is not used up', 'un catalizador no se consume'] },
  catRate: { hint: ['The hill is shorter with a catalyst. Can more collisions get over it, or fewer?', 'Con un catalizador la loma es más baja. ¿La pasan más colisiones o menos?'], because: ['more collisions have enough energy', 'más colisiones tienen energía suficiente'] },
  hot: { hint: motion, because: ['particles hit more often and harder', 'las partículas chocan más seguido y más fuerte'] },
  cold: { hint: motion, because: ['particles hit less often and more gently', 'las partículas chocan menos y con menos fuerza'] },
  crowded: { hint: crowd, because: ['more crowded, so more collisions', 'están más juntas, así que hay más colisiones'] },
  spread: { hint: crowd, because: ['more spread out, so fewer collisions', 'están más separadas, así que hay menos colisiones'] },
  surface: { hint: surface, because: ['more surface, so more collisions', 'más superficie, así que hay más colisiones'] },
  lump: { hint: surface, because: ['less surface, so fewer collisions', 'menos superficie, así que hay menos colisiones'] },
  gasIn: { hint: space, because: ['higher pressure, so more collisions', 'más presión, así que hay más colisiones'] },
  gasOut: { hint: space, because: ['lower pressure, so fewer collisions', 'menos presión, así que hay menos colisiones'] },
  catalyst: { hint: path, because: ['a lower hill, so more collisions react', 'una loma más baja, así que reaccionan más colisiones'] },
  noCatalyst: { hint: path, because: ['the hill is taller again', 'la loma vuelve a ser más alta'] },
  hillLow: { hint: climb, because: ['more collisions have enough energy', 'más colisiones tienen energía suficiente'] },
  hillHigh: { hint: climb, because: ['fewer collisions have enough energy', 'menos colisiones tienen energía suficiente'] },
};

// Cards ------------------------------------------------------------------------------------

const at = (lang: Lang): 0 | 1 => (lang === 'es' ? 1 : 0);
const nowrap = (text: string): string => `<span class="nowrap">${text}</span>`;
const nameHtml = (t: Term): string => speciesHtml({ ...t, coef: 1 });
const deltaH = (kJ: number): string => nowrap(`ΔH = ${signed(kJ)} kJ`);

/** A reaction with states, and with its heat on the side it belongs. */
function equationHtml(eq: Reaction, arrow: '→' | '⇌', lang: Lang): string {
  const heat = eq.kJ ? `${eq.kJ} kJ` : at(lang) ? 'calor' : 'heat';
  const side = (terms: readonly Term[], hot: boolean): string =>
    [...terms.map((t) => `${speciesHtml(t)}<i>(${t.state})</i>`), ...(hot ? [`<em>${heat}</em>`] : [])].map(nowrap).join(' + ');
  return `<span class="formula heat-eq">${side(eq.left, eq.heat === 'left')} ${arrow} ${side(eq.right, eq.heat === 'right')}</span>`;
}

const LEVELS: Record<Level, Pair> = {
  reactants: ['the reactants', 'los reactivos'], peak: ['the peak', 'la cima'], products: ['the products', 'los productos'], zero: ['zero', 'cero'],
};
/** "from the products to the peak" */
const route = (c: HillCard, lang: Lang): string => {
  const [a, b] = [LEVELS[c.arrow!.from][at(lang)], LEVELS[c.arrow!.to][at(lang)]];
  return at(lang) ? `de ${a} a ${b}` : `from ${a} to ${b}`;
};

/** The energy diagram, 64 by 26, with the levels in words for screen readers. */
export function hillHtml(c: HillCard, lang: Lang): string {
  const { reactants, peak, products } = c.hill;
  const y = (kJ: number): number => 24.5 - (kJ / 120) * 22;
  const [r, k, p] = [y(reactants), y(peak), y(products)];
  let lines = '';
  if (c.arrow) {
    const level: Record<Level, number> = { reactants: r, peak: k, products: p, zero: 24.5 };
    const [a, b] = [level[c.arrow.from], level[c.arrow.to]];
    const x = c.arrow.to === 'peak' ? 32 : 54;
    const back = Math.sign(a - b) * 4;
    lines = `<path class="hill-guide" d="M17 ${r}H61M3 ${p}H47"/><path class="hill-arrow" d="M${x} ${a}V${b}M${x - 3} ${b + back}L${x} ${b}L${x + 3} ${b + back}"/>`;
  }
  const said = at(lang)
    ? `Diagrama: reactivos en ${reactants} kJ, cima en ${peak} kJ, productos en ${products} kJ${c.arrow ? `. Flecha ${route(c, lang)}` : ''}`
    : `Diagram: reactants at ${reactants} kJ, peak at ${peak} kJ, products at ${products} kJ${c.arrow ? `. Arrow ${route(c, lang)}` : ''}`;
  return `<span class="hill"><svg viewBox="0 0 64 26" aria-hidden="true"><path class="hill-axis" d="M1.5 1V24.5H63"/>${lines}<path class="hill-line" d="M3 ${r}H17C25 ${r} 25 ${k} 32 ${k}S39 ${p} 47 ${p}H61"/></svg><span class="sr">${said}</span></span>`;
}

function stressHtml(c: ShiftCard, lang: Lang): string {
  const { stress } = c;
  if (stress.kind === 'add' || stress.kind === 'remove') {
    const verb = { add: ['Add', 'Agrega'], remove: ['Remove', 'Quita'] }[stress.kind][at(lang)];
    return `${verb} ${nameHtml(stress.what)}`;
  }
  const said: Record<typeof stress.kind, Pair> = {
    squeeze: ['Less volume', 'Menos volumen'], expand: ['More volume', 'Más volumen'], warm: ['Heat it', 'Caliéntalo'], cool: ['Cool it', 'Enfríalo'],
    catalyst: ['Add a catalyst', 'Agrega un catalizador'], argon: ['Add argon, same volume', 'Agrega argón, mismo volumen'],
  };
  return said[stress.kind][at(lang)];
}

/** What the board shows. */
export function cardHtml(c: EnergyCard, lang: Lang): string {
  const es = lang === 'es';
  switch (c.kind) {
    case 'word': return `<span class="words">${TEXT[c.key]![at(lang)]}</span>`;
    case 'sign': return deltaH(c.kJ);
    case 'heat': return `${c.backward ? `<small>${es ? 'Al revés:' : 'Backward:'}</small> ` : ''}${equationHtml(c.eq, '→', lang)}`;
    case 'bonds': return `<span class="words">${es ? `Romper: ${c.broken} kJ. Formar: ${c.formed} kJ` : `Break: ${c.broken} kJ. Form: ${c.formed} kJ`}</span>`;
    case 'hill': return hillHtml(c, lang);
    case 'hit': return `<span class="words">${es
      ? `Choque de ${c.energy} kJ, ${EA} ${c.ea} kJ, orientación ${c.aimed ? 'correcta' : 'incorrecta'}`
      : `${c.energy} kJ hit, ${EA} ${c.ea} kJ, ${c.aimed ? 'correct' : 'wrong'} orientation`}</span>`;
    case 'shift': return `<small>${stressHtml(c, lang)}</small> ${equationHtml(c.eq, '⇌', lang)}`;
    case 'quotient': return nowrap(`Q = ${c.q}, K = ${c.k}`);
  }
}

// Explanations ---------------------------------------------------------------------------------

const moles = (c: ShiftCard): [number, number] => [gasMoles(c.eq.left), gasMoles(c.eq.right)];

/** The reason in a few words, for the list of a finished tray. */
export function because(c: EnergyCard, lang: Lang): string {
  const es = lang === 'es';
  switch (c.kind) {
    case 'word': return WHY[c.why]!.because[at(lang)];
    case 'sign': return c.kJ < 0 ? (es ? 'negativo: sale calor' : 'negative: heat goes out') : (es ? 'positivo: entra calor' : 'positive: heat comes in');
    case 'heat': {
      const dh = deltaH(c.gate === 'exo' ? -c.eq.kJ! : c.eq.kJ!);
      if (c.backward) return `${es ? 'al revés' : 'backward'}, ${dh}`;
      return `${c.gate === 'exo' ? (es ? 'el calor es un producto' : 'heat is a product') : (es ? 'el calor es un reactivo' : 'heat is a reactant')}, ${dh}`;
    }
    case 'bonds': return c.gate === 'exo' ? (es ? 'sale más energía de la que entra' : 'more energy goes out than in') : (es ? 'entra más energía de la que sale' : 'more energy goes in than out');
    case 'hill':
      if (!c.arrow) return c.gate === 'exo' ? (es ? 'los productos quedan más abajo' : 'the products end lower') : (es ? 'los productos quedan más arriba' : 'the products end higher');
      return route(c, lang);
    case 'hit': {
      if (c.gate === 'reacts') return es ? 'energía suficiente y orientación correcta' : 'enough energy and correct orientation';
      return c.aimed ? (es ? 'no tiene energía suficiente' : 'not enough energy') : (es ? 'orientación incorrecta' : 'wrong orientation');
    }
    case 'shift': {
      const { stress } = c;
      const [l, r] = moles(c);
      switch (stress.kind) {
        case 'add': return es ? `en sentido contrario al ${nameHtml(stress.what)}` : `away from ${nameHtml(stress.what)}`;
        case 'remove': return es ? `hacia el ${nameHtml(stress.what)}` : `toward ${nameHtml(stress.what)}`;
        case 'warm': return es ? 'en sentido contrario al calor' : 'away from the heat';
        case 'cool': return es ? 'hacia el calor' : 'toward the heat';
        case 'catalyst': return es ? 'acelera igual los dos sentidos' : 'both directions speed up equally';
        case 'argon': return es ? 'el argón no reacciona' : 'argon does not react';
        default: return es ? `moles de gas: ${l} a la izquierda, ${r} a la derecha` : `moles of gas: ${l} left, ${r} right`;
      }
    }
    case 'quotient': return `Q ${c.q < c.k ? '&lt;' : c.q > c.k ? '&gt;' : '='} K`;
  }
}

/**
 * Explain a card at a wrong gate. The first miss asks the question that leads to
 * the answer. A second miss on the same tray gives the answer and the reason.
 */
export function explainCard(c: EnergyCard, lang: Lang, again: boolean): string[] {
  const es = lang === 'es';
  const { card, ask, reason } = explain(c, lang);
  // One line for each card, because the screen drops a line that repeats.
  return [again ? `${card} ${reason} ${es ? 'Respuesta' : 'Answer'}: ${nowrap(gateLabel(c.gate, lang))}.` : `${card} ${ask}`];
}

interface Explanation {
  /** The card again, so it is clear which one this is about. */
  card: string;
  ask: string;
  reason: string;
}

function explain(c: EnergyCard, lang: Lang): Explanation {
  const es = lang === 'es';
  switch (c.kind) {
    case 'word': {
      const text = TEXT[c.key]![at(lang)];
      const why = WHY[c.why]!;
      const reason = why.because[at(lang)];
      return { card: `<b>${text}.</b>`, ask: why.hint[at(lang)], reason: `${reason[0]!.toUpperCase()}${reason.slice(1)}.` };
    }
    case 'sign': return {
      card: `${cardHtml(c, lang)}.`,
      ask: es ? 'ΔH es la energía de los productos menos la de los reactivos. ¿Qué dice el signo sobre los productos?' : 'ΔH is the energy of the products minus the energy of the reactants. What does the sign say about the products?',
      reason: c.kJ < 0 ? (es ? 'Un ΔH negativo significa que los productos quedan más abajo y se libera calor.' : 'A negative ΔH means the products end lower and heat is released.')
        : (es ? 'Un ΔH positivo significa que los productos quedan más arriba y se absorbe calor.' : 'A positive ΔH means the products end higher and heat is absorbed.'),
    };
    case 'heat': {
      const out = c.eq.heat === 'right';
      const card = `${cardHtml(c, lang)}.`;
      const look = es ? `Busca el calor. ¿Está con los reactivos o con los productos?` : `Find the heat. Is it with the reactants or with the products?`;
      const forward = es
        ? `El calor está del lado de los ${out ? 'productos' : 'reactivos'}, así que la reacción ${out ? 'libera' : 'absorbe'} ${c.eq.kJ} kJ.`
        : `The heat is on the ${out ? 'product' : 'reactant'} side, so the reaction ${out ? 'releases' : 'absorbs'} ${c.eq.kJ} kJ.`;
      if (!c.backward) return { card, ask: look, reason: forward };
      return {
        card,
        ask: `${look} ${es ? 'Luego voltéalo, porque la reacción va al revés.' : 'Then flip it, because the reaction runs backward.'}`,
        reason: `${forward} ${es ? `Al revés, ${out ? 'absorbe' : 'libera'} la misma cantidad.` : `Backward, it ${out ? 'absorbs' : 'releases'} the same amount.`}`,
      };
    }
    case 'bonds': {
      const exo = c.gate === 'exo';
      return {
        card: `${cardHtml(c, lang)}.`,
        ask: es ? `Romper enlaces absorbe energía (${c.broken} kJ). Formar enlaces la libera (${c.formed} kJ). ¿Cuál es mayor?` : `Breaking bonds absorbs energy (${c.broken} kJ). Forming bonds releases it (${c.formed} kJ). Which is bigger?`,
        reason: es ? `${c.formed} es ${exo ? 'más' : 'menos'} que ${c.broken}, así que en total ${exo ? 'sale' : 'entra'} energía.` : `${c.formed} is ${exo ? 'more' : 'less'} than ${c.broken}, so overall energy ${exo ? 'goes out' : 'comes in'}.`,
      };
    }
    case 'hill': {
      const { reactants, products } = c.hill;
      const card = hillHtml(c, lang);
      if (!c.arrow) {
        const exo = c.gate === 'exo';
        return {
          card,
          ask: es ? 'Compara las dos líneas planas y olvida la cima. ¿La reacción termina más arriba o más abajo de donde empezó?' : 'Compare the two flat lines and forget the peak. Does the reaction end higher or lower than it started?',
          reason: es ? `Los reactivos están en ${reactants} kJ y los productos en ${products} kJ. Los productos quedan más ${exo ? 'abajo, así que se liberó' : 'arriba, así que se absorbió'} calor.`
            : `The reactants are at ${reactants} kJ and the products at ${products} kJ. The products end ${exo ? 'lower, so heat was released' : 'higher, so heat was absorbed'}.`,
        };
      }
      const { from, to } = c.arrow;
      const note = from === 'products' ? (es ? ` Esa es la ${EA} de la reacción inversa, no de esta.` : ` That is the ${EA} of the reverse reaction, not of this one.`)
        : from === 'zero' ? (es ? ` La ${EA} empieza en los reactivos, no en cero.` : ` ${EA} starts at the reactants, not at zero.`) : '';
      return {
        card,
        ask: es ? `Las dos medidas empiezan en los reactivos. La ${EA} llega a la cima y ΔH llega a los productos. ¿Dónde empieza y dónde termina esta flecha?` : `Both measurements start at the reactants. ${EA} goes to the peak, and ΔH goes to the products. Where does this arrow start, and where does it end?`,
        reason: `${es ? 'Esta flecha va' : 'This arrow goes'} ${route({ ...c, arrow: { from, to } }, lang)}.${note}`,
      };
    }
    case 'hit': {
      const enough = c.energy >= c.ea;
      return {
        card: `${cardHtml(c, lang)}.`,
        ask: es ? `Una colisión necesita dos cosas: al menos la ${EA} y la orientación correcta. Revisa las dos.` : `A collision needs two things: at least ${EA}, and the correct orientation. Check both.`,
        reason: [
          es ? `${c.energy} kJ ${enough ? `alcanza para pasar ${c.ea} kJ` : `es menos que ${c.ea} kJ`}.` : `${c.energy} kJ is ${enough ? `enough to get over ${c.ea} kJ` : `less than ${c.ea} kJ`}.`,
          ...(c.aimed ? [] : [es ? 'Pero las partículas chocan con la orientación incorrecta.' : 'But the particles hit with the wrong orientation.']),
        ].join(' '),
      };
    }
    case 'shift': return explainShift(c, lang);
    case 'quotient': {
      const [few, many] = [c.q < c.k, c.q > c.k];
      return {
        card: `${cardHtml(c, lang)}.`,
        ask: es ? `Q es productos sobre reactivos en este momento. Comparada con el equilibrio, ¿la mezcla tiene muy poco producto o demasiado?` : `Q is products over reactants right now. Compared with equilibrium, does the mixture have too little product or too much?`,
        reason: few ? (es ? 'Q es menor que K: hay muy poco producto, así que se forma más.' : 'Q is smaller than K: there is too little product, so more forms.')
          : many ? (es ? 'Q es mayor que K: hay demasiado producto, así que se forman más reactivos.' : 'Q is bigger than K: there is too much product, so more reactants form.')
            : (es ? 'Q es igual a K: la mezcla ya está en equilibrio.' : 'Q equals K: the mixture is already at equilibrium.'),
      };
    }
  }
}

function explainShift(c: ShiftCard, lang: Lang): Explanation {
  const es = lang === 'es';
  const { stress } = c;
  const card = `${cardHtml(c, lang)}.`;
  switch (stress.kind) {
    case 'add':
    case 'remove': {
      const x = nameHtml(stress.what);
      const add = stress.kind === 'add';
      const left = stress.side === 'left';
      return {
        card,
        ask: es ? `Busca el ${x}. El sistema trata de ${add ? 'consumir un poco del que agregaste' : 'reponer el que quitaste'}. ¿En qué sentido ocurre eso?` : `Find ${x}. The system tries to ${add ? 'use up some of what you added' : 'replace what you took away'}. Which direction does that?`,
        reason: es ? `El ${x} está a la ${left ? 'izquierda' : 'derecha'}, y el sistema se desplaza ${add ? 'en sentido contrario' : 'hacia él'}.` : `${x} is on the ${left ? 'left' : 'right'}, and the system shifts ${add ? 'away from it' : 'toward it'}.`,
      };
    }
    case 'warm':
    case 'cool': {
      const warm = stress.kind === 'warm';
      const left = c.eq.heat === 'left';
      return {
        card,
        ask: es ? `Trata el calor como una sustancia. ${warm ? 'Calentar es agregar calor' : 'Enfriar es quitar calor'}. ¿De qué lado está el calor?` : `Treat heat like a substance. ${warm ? 'Heating adds heat' : 'Cooling takes heat away'}. Which side is the heat on?`,
        reason: es ? `El calor está a la ${left ? 'izquierda' : 'derecha'}, y el sistema se desplaza ${warm ? 'en sentido contrario' : 'hacia él'}.` : `Heat is on the ${left ? 'left' : 'right'}, and the system shifts ${warm ? 'away from it' : 'toward it'}.`,
      };
    }
    case 'squeeze':
    case 'expand': {
      const less = stress.kind === 'squeeze';
      const [l, r] = moles(c);
      return {
        card,
        ask: es ? `${less ? 'Menos volumen es más presión, y el sistema va hacia menos' : 'Más volumen es menos presión, y el sistema va hacia más'} moles de gas. Cuenta solo los gases (g) de cada lado.` : `${less ? 'Less volume means more pressure, and the system goes toward fewer' : 'More volume means less pressure, and the system goes toward more'} moles of gas. Count only the gases (g) on each side.`,
        reason: es ? `Moles de gas: ${l} a la izquierda y ${r} a la derecha. ${l === r ? 'Ningún lado ayuda.' : `Va hacia el lado con ${less ? 'menos' : 'más'}.`}` : `Moles of gas: ${l} on the left and ${r} on the right. ${l === r ? 'Neither side helps.' : `It goes toward the side with ${less ? 'fewer' : 'more'}.`}`,
      };
    }
    case 'catalyst': return {
      card,
      ask: es ? '¿Un catalizador acelera un solo sentido o los dos?' : 'Does a catalyst speed up one direction, or both?',
      reason: es ? 'Acelera los dos sentidos por igual, así que ninguno gana.' : 'It speeds up both directions equally, so neither one wins.',
    };
    case 'argon': return {
      card,
      ask: es ? 'El argón no reacciona y el volumen no cambia. ¿Cambia la concentración de los gases que reaccionan?' : 'Argon does not react, and the volume does not change. Do the concentrations of the reacting gases change?',
      reason: es ? 'Esas concentraciones siguen iguales, así que no hay perturbación.' : 'Those concentrations stay the same, so there is no stress.',
    };
  }
}

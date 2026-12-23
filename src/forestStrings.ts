// The words of Bond Forest, in English and Mexican Spanish. Terms follow the
// ZornScience Style Kit and lessons 4.1 to 4.5: par libre, par enlazante, grupos
// de electrones, electronegatividad, no polar. No em dashes in either language.

import type { Lang } from './chem.ts';
import { formulaHtml } from './equations.ts';
import { shuffle } from './ionic.ts';
import {
  ANGLES, ATOMS, REASONS, SHAPES, angleOf, around, atomsOf, built, electronsUsed, polarity, pull, shapeOf, valence,
  type Angle, type Compound, type ForestMistake, type ForestResult, type ForestStageId, type ForestTarget, type Molecule, type Reason, type Shape, type Slot,
} from './molecules.ts';
import { capital, fill } from './strings.ts';

const en = {
  mode: 'Molecule Forge',
  world: 'Bond Forest',
  story: 'The trees of Bond Forest grow as molecules, and now their branches are bent the wrong way. Set every pair, shape and name right with Mr. Zorn and Louie before the sun goes down.',
  opening: 'Story',
  scene: [
    ['Mr. Zorn', 'Louie, these trees grow as molecules. Somebody has bent every branch out of shape.'],
    ['Louie', 'Woof! (Finds two glowing acorns stuck together.)'],
    ['Mr. Zorn', 'An electron pair! With enough of these we can grow the forest back.'],
    ['Entropy Gremlin', 'Straight ones, crooked ones, who can tell? I like my trees tangled!'],
  ],
  toPlay: 'Into the forest',
  built: 'Grown molecules',
  builtNote: '{n} of {m} molecules grown.',
  builtNone: 'Finish a molecule to add it here.',
  lessonNames: ['Lewis Structures', 'VSEPR', 'Bond Polarity', 'Overall Polarity', 'Naming and Formulas'],
  target: 'Molecule',
  put: 'Place',
  checkLabel: 'Check the molecule',
  undo: 'Undo',
  undoAt: 'Undo one step at {x}. Now: {n}.',
  plan: 'Plan first. The sun starts to set with your first piece.',
  fullPop: 'FULL',
  lostPop: 'KNOCKED LOOSE!',
  missPop: 'WATCH OUT!',
  duskPop: 'SUNDOWN',
  arena: 'Mr. Zorn in a forest clearing under a molecule, with a stump for each part to set and Louie the dog alongside',
  overload: 'More electrons than the atoms bring! Reach the glowing pad or lose a heart. It resets: {x}.',
  heartLost: 'That check cost a heart. You have {n} left. Your work is still there, so you can fix it.',
  fix: 'Fix the molecule',
  left: 'Left',
  right: 'Right',
  bonusTitle: 'The branches hold',
  bonus: 'Bonus: {x}',
  bonusRight: '+{n} XP bonus: {t}',
  bonusWrong: 'No bonus. Answer: {t}',
  early: '+{n} XP: finished before sundown',
  late: 'The sun was already down, so no time bonus.',
  done: 'Molecule grown',
  newCard: 'New molecule',
  next: 'Next molecule',
  stageOverNote: 'The Gremlin wins this round. The answer was: {x} You keep the XP and molecules you earned.',
  keys: 'Arrow keys or A and D to move, Space to place. Hold Space to keep placing. X or Down undoes one step at your stump. Enter checks. P pauses.',
  touch: 'Use the arrows to move and the yellow button to place. Hold it to keep placing. Tap Undo to take one step back at your stump.',
  // What a stump changes
  lonePairs: '{x} lone pairs',
  bond: '{x} bond',
  groups: 'Bond groups',
  groupsSign: 'Bond groups',
  lone: 'Lone pairs',
  shape: 'Shape',
  whole: 'Molecule',
  polar: 'polar',
  nonpolar: 'nonpolar',
  noPull: 'no pull',
  toward: 'toward {x}',
  // The line over the arena
  valence: 'Valence e⁻',
  used: 'Placed',
  writeName: 'Build the name',
  writeFormula: 'Build the formula',
  countCenter: 'Look at the central atom: {x}',
  shapes: { linear: 'linear', planar: 'trigonal planar', bent: 'bent', tetrahedral: 'tetrahedral', pyramidal: 'trigonal pyramidal' } as Record<Shape, string>,
  angles: { '180': '180°', '120': '120°', under120: 'less than 120°', '109': '109.5°', under109: 'less than 109.5°' } as Record<Angle, string>,
  bondTypes: ['single', 'double', 'triple'],
  askBond: 'what kind of bond joins {x}?',
  whyBond: '{n} shared pairs are {e} electrons.',
  whyBond1: '1 shared pair is 2 electrons.',
  askAngle: 'what is the bond angle?',
  whyAngle: '{n} electron groups spread {a} apart.',
  whyAngleLone: '{n} electron groups would spread {a} apart, but lone pairs push harder than bonds and squeeze the angle.',
  askReason: 'why is it {x}?',
  askSpelling: 'which name is spelled right?',
  whySpelling: 'Before oxide, a prefix drops its last a or o. The second element ends in -ide, and mono- never goes on the first.',
  askAtoms: 'how many atoms are in one {x} molecule?',
  reasonShort: {
    noPulls: 'It has no polar bonds', cancel: 'Equal pulls cancel out', oneBond: 'Its only bond is polar', lonePairs: 'Lone pairs on the center unbalance it', different: 'The outer atoms are different',
  } as Record<Reason, string>,
  reason: {
    noPulls: 'With no polar bonds, the molecule is nonpolar.',
    cancel: 'All the outer atoms are the same and the center has no lone pairs. The pulls are equal and cancel, so the molecule is nonpolar.',
    oneBond: 'There is one bond and it is polar. Nothing can cancel it, so the molecule is polar.',
    lonePairs: 'Lone pairs on the central atom make the shape lopsided. The pulls do not cancel, so the molecule is polar.',
    different: 'The outer atoms are not all the same. The pulls do not cancel, so the molecule is polar.',
  } as Record<Reason, string>,
  /** {x} is an atom, {b} a bond, {n} a count from the player's own work. */
  mistakes: {
    noBond: 'The {b} bond has no pair yet. Every outer atom needs at least one shared pair.',
    hydrogen: 'H holds only 2 electrons. One shared pair fills it, so it never has a lone pair or a double bond.',
    tooMany: 'You placed {n} electrons, and the atoms do not bring that many. Add up their valence electrons.',
    tooFew: 'You placed {n} electrons, and the atoms bring more than that. Add up their valence electrons, then place the rest.',
    centerShort: 'The total is right, but {x} in the center has only {n} electrons. Move a lone pair from an outer atom into a bond, so both atoms share it.',
    atomShort: 'The total is right, but {x} has only {n} electrons around it. It needs 8.',
    atomOver: 'The total is right, but {x} has {n} electrons around it. The octet rule stops at 8.',
    lopsided: 'Every atom has its octet, but one side gave two pairs and the other none. Take one pair from each outer atom instead.',
    noShape: 'The shape is not set yet. Go to the last stump and choose one.',
    ignoredLone: 'You left out the lone pairs on {x}. They take up space and push the bonds, so they change the shape.',
    loneShape: 'You counted the lone pairs on {x}, but this is the shape it would have without them. They push the bonds closer together.',
    outerLone: 'Count only the lone pairs on the central atom, {x}. Lone pairs on the outer atoms do not change the shape.',
    loneCount: 'Look at {x} again. It does not have that many lone pairs.',
    multiple: 'A double or triple bond is one group, because all its pairs point the same way. Count directions, not lines.',
    loneAsBond: 'Bond groups are only the bonds. The lone pairs on {x} are counted on their own stump.',
    groupCount: 'Count the bond groups again: one for each atom joined to {x}.',
    electronShape: 'Your counts are right, but that name also counts the lone pairs as corners. The name of a shape follows the atoms only.',
    shape: 'Your counts are right, but they do not go with that shape. Think of where the groups go to stay far apart.',
    smallDifference: 'The {b} difference is {n}, which is less than 0.5. The electrons are shared almost evenly, so there is no pull to mark.',
    missedPull: 'The {b} difference is {n}, which is 0.5 or more. That bond is polar, so mark which way it pulls.',
    backwards: 'The {b} arrow points the wrong way. Electrons are pulled toward the atom with the higher electronegativity.',
    noVerdict: 'The pulls are right. Now go to the last stump and decide about the whole molecule.',
    noPulls: 'You found no polar bonds. Without any pull, can the whole molecule be polar?',
    cancel: 'The pulls are right, but look at the whole shape. The same atom pulls equally on every side.',
    oneBond: 'The pull is right, and it is the only one. Is there anything to cancel it?',
    lonePairs: 'The pulls are right, but look at the lone pairs on {x}. Is this shape the same on every side?',
    different: 'The pulls are right, but compare the outer atoms. Do they all pull the same?',
    monoFirst: 'Never put mono- on the first element. With only one atom, its name stands alone.',
    noSecond: 'The second element always gets a prefix, even mono- for one atom.',
    missedFirst: 'The first element has more than one atom, so it needs a prefix too.',
    reduced: 'Do not reduce. A molecular formula gives the real number of atoms in one molecule.',
    swapped: 'The two numbers are swapped. Each prefix goes with its own element.',
    count: 'A prefix and its subscript are the same number. Compare them one element at a time.',
  } as Record<ForestMistake, string>,
  workLewis: '{s} = {n} valence electrons.',
  workPairs: 'Bonds: {b}. Lone pairs: {l}.',
  workShape: 'Bond groups on {x}: {g}. Lone pairs: {l}. So the shape is {s}.',
  workPull: '{b}: {a} − {c} = {d}, so {x} pulls.',
  workNoPull: '{b}: {a} − {c} = {d}, too small to pull.',
  workSame: '{b}: both atoms pull the same.',
  workName: '{f} is {n}.',
  stageInfo: {
    lewis: {
      name: 'Lewis structures',
      goal: 'Add up the valence electrons. Then stand at a stump and place that many, two at a time, as bonds and lone pairs.',
      rules: ['Place a bond to every outer atom first', 'Fill outer atoms to 8, but H only to 2', 'Center short of 8? Make a multiple bond'],
      tip: 'One line is a shared pair: 2 electrons. When every electron is placed but the center is short of 8, undo a lone pair and place it as a bond.',
    },
    shapes: {
      name: 'Molecular shapes',
      goal: 'Count the bond groups and the lone pairs on the central atom. Then bend the branches into the right shape.',
      rules: ['A double or triple bond is 1 group', 'Count lone pairs on the center only', 'The shape is named by its atoms'],
      tip: 'Step away from falling burrs. One that hits you undoes a step at the stump you are at.',
    },
    polarity: {
      name: 'Polarity',
      goal: 'Mark which way each bond pulls. Then decide if the whole molecule is polar.',
      rules: ['Difference under 0.5: no pull', 'The arrow points to the higher number', 'Equal pulls on every side cancel'],
      tip: 'Polar bonds do not always make a polar molecule. Check the lone pairs and the outer atoms.',
    },
    covalentNames: {
      name: 'Covalent names',
      goal: 'Build the name from the formula, or the formula from the name. The number at each stump is the number of atoms.',
      rules: ['No mono- on the first element', 'The second element always has a prefix', 'Never reduce the numbers'],
      tip: '1 mono, 2 di, 3 tri, 4 tetra, 5 penta, 6 hexa, 7 hepta, 8 octa, 9 nona, 10 deca.',
    },
  } as Record<ForestStageId, { name: string; goal: string; rules: string[]; tip: string }>,
};

export type ForestStrings = typeof en;

const es: ForestStrings = {
  mode: 'Forja de moléculas',
  world: 'Bosque de los Enlaces',
  story: 'Los árboles del Bosque de los Enlaces crecen como moléculas, y ahora sus ramas están mal dobladas. Corrige cada par, cada forma y cada nombre con Mr. Zorn y Louie antes de que se ponga el sol.',
  opening: 'Historia',
  scene: [
    ['Mr. Zorn', 'Louie, estos árboles crecen como moléculas. Alguien dobló todas las ramas.'],
    ['Louie', '¡Guau! (Encuentra dos bellotas brillantes, bien pegadas.)'],
    ['Mr. Zorn', '¡Un par de electrones! Con suficientes de estos podemos hacer crecer el bosque otra vez.'],
    ['Gremlin de la Entropía', 'Derechos, chuecos, ¿quién nota la diferencia? ¡A mí me gustan los árboles enredados!'],
  ],
  toPlay: 'Entrar al bosque',
  built: 'Moléculas formadas',
  builtNote: '{n} de {m} moléculas formadas.',
  builtNone: 'Termina una molécula para agregarla aquí.',
  lessonNames: ['Estructuras de Lewis', 'VSEPR', 'Polaridad de enlace', 'Polaridad molecular', 'Nomenclatura y fórmulas'],
  target: 'Molécula',
  put: 'Colocar',
  checkLabel: 'Revisar la molécula',
  undo: 'Deshacer',
  undoAt: 'Deshacer un paso en {x}. Ahora: {n}.',
  plan: 'Primero planea. El sol empieza a bajar con tu primera pieza.',
  fullPop: 'LLENO',
  lostPop: '¡SE SOLTÓ!',
  missPop: '¡CUIDADO!',
  duskPop: 'YA ANOCHECIÓ',
  arena: 'Mr. Zorn en un claro del bosque, bajo una molécula, con un tocón para cada parte que se ajusta y Louie a su lado',
  overload: '¡Más electrones de los que aportan los átomos! Llega a la plataforma brillante o pierdes un corazón. Se reinicia: {x}.',
  heartLost: 'Esa revisión te costó un corazón. Te quedan {n}. Tu trabajo sigue ahí para que lo corrijas.',
  fix: 'Corregir la molécula',
  left: 'Izquierda',
  right: 'Derecha',
  bonusTitle: 'Las ramas aguantan',
  bonus: 'Bono: {x}',
  bonusRight: '+{n} XP de bono: {t}',
  bonusWrong: 'Sin bono. Respuesta: {t}',
  early: '+{n} XP: terminaste antes de que anocheciera',
  late: 'Ya había anochecido, así que no hay bono de tiempo.',
  done: 'Molécula formada',
  newCard: 'Nueva molécula',
  next: 'Siguiente molécula',
  stageOverNote: 'El Gremlin gana esta ronda. La respuesta era: {x} Conservas los XP y las moléculas que ganaste.',
  keys: 'Flechas o A y D para moverte, Espacio para colocar. Mantén Espacio para seguir colocando. X o Abajo deshace un paso en tu tocón. Enter revisa. P pone pausa.',
  touch: 'Usa las flechas para moverte y el botón amarillo para colocar. Mantenlo presionado para seguir colocando. Toca Deshacer para quitar un paso en tu tocón.',
  lonePairs: 'Pares libres de {x}',
  bond: 'Enlace {x}',
  groups: 'Grupos enlazantes',
  groupsSign: 'Enlazantes',
  lone: 'Pares libres',
  shape: 'Forma',
  whole: 'Molécula',
  polar: 'polar',
  nonpolar: 'no polar',
  noPull: 'sin jalón',
  toward: 'hacia {x}',
  valence: 'e⁻ de valencia',
  used: 'Colocados',
  writeName: 'Forma el nombre',
  writeFormula: 'Forma la fórmula',
  countCenter: 'Fíjate en el átomo central: {x}',
  shapes: { linear: 'lineal', planar: 'trigonal plana', bent: 'angular', tetrahedral: 'tetraédrica', pyramidal: 'piramidal trigonal' },
  angles: { '180': '180°', '120': '120°', under120: 'menos de 120°', '109': '109.5°', under109: 'menos de 109.5°' },
  bondTypes: ['simple', 'doble', 'triple'],
  askBond: '¿qué tipo de enlace une {x}?',
  whyBond: '{n} pares compartidos son {e} electrones.',
  whyBond1: '1 par compartido son 2 electrones.',
  askAngle: '¿cuál es el ángulo de enlace?',
  whyAngle: '{n} grupos de electrones se separan {a}.',
  whyAngleLone: '{n} grupos de electrones se separarían {a}, pero los pares libres empujan más que los enlaces y cierran el ángulo.',
  askReason: '¿por qué es {x}?',
  askSpelling: '¿qué nombre está bien escrito?',
  whySpelling: 'Antes de óxido, el prefijo pierde su última a u o. Primero va el segundo elemento, con -uro u óxido, y mono- nunca va en el primero.',
  askAtoms: '¿cuántos átomos hay en una molécula de {x}?',
  reasonShort: {
    noPulls: 'No tiene enlaces polares', cancel: 'Los jalones iguales se cancelan', oneBond: 'Su único enlace es polar', lonePairs: 'Los pares libres del centro la desbalancean', different: 'Los átomos externos son distintos',
  },
  reason: {
    noPulls: 'Sin enlaces polares, la molécula es no polar.',
    cancel: 'Todos los átomos externos son iguales y el centro no tiene pares libres. Los jalones son iguales y se cancelan, así que la molécula es no polar.',
    oneBond: 'Hay un solo enlace y es polar. Nada lo puede cancelar, así que la molécula es polar.',
    lonePairs: 'Los pares libres del átomo central dejan la forma desbalanceada. Los jalones no se cancelan, así que la molécula es polar.',
    different: 'Los átomos externos no son todos iguales. Los jalones no se cancelan, así que la molécula es polar.',
  },
  mistakes: {
    noBond: 'El enlace {b} todavía no tiene ningún par. Cada átomo externo necesita al menos un par compartido.',
    hydrogen: 'El H solo admite 2 electrones. Un par compartido lo llena, así que nunca tiene pares libres ni enlaces dobles.',
    tooMany: 'Colocaste {n} electrones, y los átomos no aportan tantos. Suma sus electrones de valencia.',
    tooFew: 'Colocaste {n} electrones, y los átomos aportan más. Suma sus electrones de valencia y coloca los que faltan.',
    centerShort: 'El total está bien, pero el {x} del centro solo tiene {n} electrones. Convierte un par libre de un átomo externo en enlace, para que los dos átomos lo compartan.',
    atomShort: 'El total está bien, pero el {x} solo tiene {n} electrones a su alrededor. Necesita 8.',
    atomOver: 'El total está bien, pero el {x} tiene {n} electrones a su alrededor. La regla del octeto llega hasta 8.',
    lopsided: 'Todos los átomos tienen su octeto, pero un lado puso dos pares y el otro ninguno. Mejor toma un par de cada átomo externo.',
    noShape: 'Todavía no eliges la forma. Ve al último tocón y elige una.',
    ignoredLone: 'Te faltaron los pares libres del {x}. Ocupan espacio y empujan a los enlaces, así que cambian la forma.',
    loneShape: 'Contaste los pares libres del {x}, pero esta es la forma que tendría sin ellos. Empujan a los enlaces y los juntan más.',
    outerLone: 'Cuenta solo los pares libres del átomo central, {x}. Los pares libres de los átomos externos no cambian la forma.',
    loneCount: 'Fíjate otra vez en el {x}. No tiene tantos pares libres.',
    multiple: 'Un enlace doble o triple es un solo grupo, porque todos sus pares apuntan hacia el mismo lado. Cuenta direcciones, no líneas.',
    loneAsBond: 'Los grupos enlazantes son solo los enlaces. Los pares libres del {x} se cuentan en su propio tocón.',
    groupCount: 'Cuenta otra vez los grupos enlazantes: uno por cada átomo unido al {x}.',
    electronShape: 'Tus cuentas están bien, pero ese nombre también cuenta los pares libres como esquinas. El nombre de la forma sigue solo a los átomos.',
    shape: 'Tus cuentas están bien, pero no corresponden a esa forma. Piensa dónde se acomodan los grupos para quedar lejos unos de otros.',
    smallDifference: 'La diferencia de {b} es {n}, menos de 0.5. Los electrones se comparten casi por igual, así que no hay jalón que marcar.',
    missedPull: 'La diferencia de {b} es {n}, o sea, 0.5 o más. Ese enlace es polar, así que marca hacia dónde jala.',
    backwards: 'La flecha de {b} apunta al revés. Los electrones son jalados hacia el átomo con mayor electronegatividad.',
    noVerdict: 'Los jalones están bien. Ahora ve al último tocón y decide sobre toda la molécula.',
    noPulls: 'No encontraste enlaces polares. Sin ningún jalón, ¿puede ser polar toda la molécula?',
    cancel: 'Los jalones están bien, pero mira toda la forma. El mismo átomo jala igual por todos los lados.',
    oneBond: 'El jalón está bien, y es el único. ¿Hay algo que lo cancele?',
    lonePairs: 'Los jalones están bien, pero mira los pares libres del {x}. ¿Es igual esta forma por todos los lados?',
    different: 'Los jalones están bien, pero compara los átomos externos. ¿Todos jalan igual?',
    monoFirst: 'Nunca pongas mono- en el primer elemento. Si hay un solo átomo, su nombre va sin prefijo.',
    noSecond: 'El segundo elemento siempre lleva prefijo, incluso mono- cuando hay un solo átomo.',
    missedFirst: 'El primer elemento tiene más de un átomo, así que también necesita prefijo.',
    reduced: 'No simplifiques. Una fórmula molecular da el número real de átomos en una molécula.',
    swapped: 'Los dos números están intercambiados. Cada prefijo va con su propio elemento.',
    count: 'Un prefijo y su subíndice son el mismo número. Compáralos un elemento a la vez.',
  },
  workLewis: '{s} = {n} electrones de valencia.',
  workPairs: 'Enlaces: {b}. Pares libres: {l}.',
  workShape: 'Grupos enlazantes del {x}: {g}. Pares libres: {l}. Por eso la forma es {s}.',
  workPull: '{b}: {a} − {c} = {d}, así que jala el {x}.',
  workNoPull: '{b}: {a} − {c} = {d}, muy poco para jalar.',
  workSame: '{b}: los dos átomos jalan igual.',
  workName: '{f} es {n}.',
  stageInfo: {
    lewis: {
      name: 'Estructuras de Lewis',
      goal: 'Suma los electrones de valencia. Luego párate en un tocón y coloca esa cantidad, de dos en dos, como enlaces y pares libres.',
      rules: ['Primero pon un enlace a cada átomo externo', 'Llena los externos a 8, pero el H solo a 2', '¿Al centro le falta para 8? Enlace múltiple'],
      tip: 'Una línea es un par compartido: 2 electrones. Si ya colocaste todos y al centro le falta para 8, deshaz un par libre y colócalo como enlace.',
    },
    shapes: {
      name: 'Formas moleculares',
      goal: 'Cuenta los grupos enlazantes y los pares libres del átomo central. Luego dobla las ramas hasta la forma correcta.',
      rules: ['Un enlace doble o triple es 1 grupo', 'Cuenta solo los pares libres del centro', 'La forma se nombra por sus átomos'],
      tip: 'Aléjate de los erizos que caen. Si uno te pega, deshace un paso en el tocón donde estás.',
    },
    polarity: {
      name: 'Polaridad',
      goal: 'Marca hacia dónde jala cada enlace. Luego decide si toda la molécula es polar.',
      rules: ['Diferencia menor que 0.5: sin jalón', 'La flecha apunta al número mayor', 'Los jalones iguales por todos lados se cancelan'],
      tip: 'Los enlaces polares no siempre forman una molécula polar. Revisa los pares libres y los átomos externos.',
    },
    covalentNames: {
      name: 'Nombres covalentes',
      goal: 'Forma el nombre a partir de la fórmula, o la fórmula a partir del nombre. El número de cada tocón es el número de átomos.',
      rules: ['Sin mono- en el primer elemento', 'El segundo elemento siempre lleva prefijo', 'Nunca simplifiques los números'],
      tip: '1 mono, 2 di, 3 tri, 4 tetra, 5 penta, 6 hexa, 7 hepta, 8 octa, 9 nona, 10 deca.',
    },
  },
};

export const FOREST: Record<Lang, ForestStrings> = { en, es };

// Names ------------------------------------------------------------------------

const PREFIX = ['', 'mono', 'di', 'tri', 'tetra', 'penta', 'hexa', 'hepta', 'octa', 'nona', 'deca'];
const FIRST: Record<Lang, Record<string, string>> = {
  en: { C: 'carbon', N: 'nitrogen', S: 'sulfur', P: 'phosphorus', B: 'boron', O: 'oxygen', Si: 'silicon', Cl: 'chlorine', I: 'iodine' },
  es: { C: 'carbono', N: 'nitrógeno', S: 'azufre', P: 'fósforo', B: 'boro', O: 'oxígeno', Si: 'silicio', Cl: 'cloro', I: 'yodo' },
};
const SECOND: Record<Lang, Record<string, string>> = {
  en: { O: 'oxide', S: 'sulfide', F: 'fluoride', Cl: 'chloride', Br: 'bromide' },
  es: { O: 'óxido', S: 'sulfuro', F: 'fluoruro', Cl: 'cloruro', Br: 'bromuro' },
};

/** "dinitrogen", "nitrogen". */
const firstWord = (c: Compound, n: number, lang: Lang): string => PREFIX[n]! + FIRST[lang][c.a]!;
/** "tetroxide": before oxide the prefix drops its last a or o. */
const secondWord = (c: Compound, n: number, lang: Lang): string => (c.b === 'O' ? PREFIX[n]!.replace(/[ao]$/, '') : PREFIX[n]!) + SECOND[lang][c.b]!;
const join = (first: string, second: string, lang: Lang): string => (lang === 'es' ? `${second} de ${first}` : `${first} ${second}`);

export const nameOf = (c: Compound, lang: Lang): string => join(firstWord(c, c.n === 1 ? 0 : c.n, lang), secondWord(c, c.m, lang), lang);

/** The right name first, then three misspelled ones, each breaking one rule. */
export function spellings(c: Compound, lang: Lang): string[] {
  const n = c.n === 1 ? 0 : c.n;
  const [a, b] = [firstWord(c, n, lang), secondWord(c, c.m, lang)];
  const raw = PREFIX[c.m]!;
  const vowel = c.b === 'O' ? raw + SECOND[lang].O : /a$/.test(raw) ? raw.slice(0, -1) + SECOND[lang][c.b]! : '';
  return [
    join(a, b, lang),
    vowel && vowel !== b ? join(a, vowel, lang) : join(a, SECOND[lang][c.b]!, lang),
    join(n ? FIRST[lang][c.a]! : `mono${a}`, b, lang),
    join(a, (c.b === 'O' && /a$/.test(raw) ? raw.slice(0, -1) : raw) + ELEMENT[lang][c.b]!, lang),
  ];
}
const ELEMENT: Record<Lang, Record<string, string>> = {
  en: { O: 'oxygen', S: 'sulfur', F: 'fluorine', Cl: 'chlorine', Br: 'bromine' },
  es: { O: 'oxígeno', S: 'azufre', F: 'flúor', Cl: 'cloro', Br: 'bromo' },
};

// Labels -----------------------------------------------------------------------

const LINES = ['·', '–', '=', '≡'];
const bondText = (m: Molecule, i: number, order = 1): string => `${m.center}${LINES[order]}${m.outer[i]}`;

/** What the target asks for, as HTML. */
export function askHtml(t: ForestTarget, lang: Lang): string {
  return t.kind === 'covalentNames' && t.to === 'formula' ? `<span class="made-name">${nameOf(t.cmp, lang)}</span>` : `<span class="formula">${formulaHtml(t.id)}</span>`;
}

/** The facts next to the target. They are what a student could look up, never the count that is asked for. */
export function factsHtml(t: ForestTarget, vals: readonly number[], lang: Lang): string {
  const h = FOREST[lang];
  const chip = (a: string, b: string | number): string => `<li><b>${a}</b> ${b}</li>`;
  if (t.kind === 'shapes') return fill(h.countCenter, { x: t.mol.center });
  if (t.kind === 'covalentNames') return t.to === 'name' ? h.writeName : h.writeFormula;
  const kinds = [...new Set(atomsOf(t.mol))];
  if (t.kind === 'lewis') return `${h.valence}<ul class="atoms">${kinds.map((a) => chip(a, ATOMS[a]!.valence)).join('')}${chip(h.used, `<u>${electronsUsed(built(t.mol, vals))}</u>`)}</ul>`;
  const bonds = [...new Set(t.mol.outer.map((_, i) => bondText(t.mol, i)))].map((b) => [b, pull(t.mol, t.mol.outer.findIndex((_, i) => bondText(t.mol, i) === b)).diff] as const);
  return `<ul class="atoms">${kinds.map((a) => chip(a, ATOMS[a]!.en.toFixed(2))).join('')}${bonds.map(([b, d]) => `<li class="diff"><b>${b}</b> ${d.toFixed(2)}</li>`).join('')}</ul>`;
}

/** The name of what a stump changes. */
export function slotName(t: ForestTarget, s: Slot, lang: Lang): string {
  const h = FOREST[lang];
  if (t.kind === 'covalentNames') return s.part === 'first' ? t.cmp.a : t.cmp.b;
  switch (s.part) {
    case 'atom': return fill(h.lonePairs, { x: t.mol.outer[s.i]! });
    case 'center': return fill(h.lonePairs, { x: t.mol.center });
    case 'bond': case 'pull': return fill(h.bond, { x: bondText(t.mol, s.i) });
    case 'groups': return h.groups;
    case 'lone': return h.lone;
    case 'shape': return h.shape;
    default: return h.whole;
  }
}

/** The value at a stump, in words. */
export function slotValue(t: ForestTarget, s: Slot, v: number, lang: Lang): string {
  const h = FOREST[lang];
  if (t.kind === 'covalentNames') return String(v);
  if (s.part === 'shape') return v ? h.shapes[SHAPES[v - 1]!] : '?';
  if (s.part === 'whole') return ['?', h.nonpolar, h.polar][v]!;
  if (s.part === 'pull') return v ? fill(h.toward, { x: v === 1 ? t.mol.outer[s.i]! : t.mol.center }) : h.noPull;
  return String(v);
}

/** The sign on a stump, or '' in the Lewis stage, where the picture shows it. */
export function slotSign(t: ForestTarget, s: Slot, v: number, lang: Lang): string {
  if (t.kind === 'lewis') return '';
  if (t.kind === 'covalentNames') {
    const { cmp: c } = t;
    const [sym, word] = s.part === 'first' ? [c.a, FIRST[lang][c.a]!] : [c.b, SECOND[lang][c.b]!];
    if (t.to === 'formula') return `${sym}${v > 1 ? `<sub>${v}</sub>` : ''}`;
    return v ? `${PREFIX[v]!}·${word}` : s.part === 'first' ? word : `?·${word}`;
  }
  if (s.part === 'pull') return `${t.mol.center} ${['–', '→', '←'][v]!} ${t.mol.outer[s.i]!}`;
  if (s.part === 'groups' || s.part === 'lone') return `${s.part === 'groups' ? FOREST[lang].groupsSign : FOREST[lang].lone}: ${v}`;
  return v ? slotValue(t, s, v, lang) : `${slotName(t, s, lang)}: ?`;
}

// Explanations -------------------------------------------------------------------

/** The answer worked out, a line at a time. */
export function worked(t: ForestTarget, lang: Lang): string[] {
  const h = FOREST[lang];
  if (t.kind === 'covalentNames') return [fill(h.workName, { f: formulaHtml(t.id), n: nameOf(t.cmp, lang) })];
  const { mol: m } = t;
  if (t.kind === 'lewis') {
    return [
      fill(h.workLewis, { s: atomsOf(m).map((a) => `${a} ${ATOMS[a]!.valence}`).join(' + '), n: valence(m) }),
      fill(h.workPairs, { b: m.outer.map((_, i) => bondText(m, i, m.bonds[i])).join(', '), l: atomsOf(m).map((a, i) => `${a} ${i ? m.outerLone[i - 1] : m.lone}`).join(', ') }),
    ];
  }
  if (t.kind === 'shapes') return [fill(h.workShape, { x: m.center, g: m.outer.length, l: m.lone, s: h.shapes[shapeOf(m)] })];
  const first = m.outer.filter((o, i) => m.outer.indexOf(o) === i);
  return [
    ...first.map((o) => {
      const i = m.outer.indexOf(o);
      const { diff, to } = pull(m, i);
      const [c, e] = [ATOMS[m.center]!.en, ATOMS[o]!.en];
      const b = bondText(m, i);
      if (diff === 0) return fill(h.workSame, { b });
      return fill(to === 'none' ? h.workNoPull : h.workPull, { b, a: Math.max(c, e).toFixed(2), c: Math.min(c, e).toFixed(2), d: diff.toFixed(2), x: c > e ? m.center : o });
    }),
    h.reason[polarity(m).reason],
  ];
}

/** The first miss names the mistake. A second miss on the same molecule works out the answer. */
export function explainForest(t: ForestTarget, vals: readonly number[], result: ForestResult, lang: Lang, again: boolean): string[] {
  const h = FOREST[lang];
  const blanks: Record<string, string | number> = {};
  if (t.kind !== 'covalentNames') {
    const at = result.at ?? 0;
    blanks.x = atomsOf(t.mol)[at]!;
    if (at > 0) blanks.b = bondText(t.mol, at - 1);
    if (t.kind === 'polarity' && at > 0) blanks.n = pull(t.mol, at - 1).diff.toFixed(2);
    if (t.kind === 'lewis') {
      const b = built(t.mol, vals);
      blanks.n = result.at === undefined ? electronsUsed(b) : around(b)[at]!;
    }
  }
  const first = fill(h.mistakes[result.mistake!], blanks);
  return again ? [first, ...worked(t, lang)] : [first];
}

/** What the player has set, for the card after a check. */
export function summary(t: ForestTarget, vals: readonly number[], slots: readonly Slot[], lang: Lang): string {
  if (t.kind !== 'lewis') return slots.map((s, i) => `<span class="nowrap">${slotSign(t, s, vals[i]!, lang)}</span>`).join(' &nbsp; ');
  const b = built(t.mol, vals);
  return t.mol.outer.map((_, i) => `<span class="nowrap">${bondText(t.mol, i, b.bonds[i])}</span>`).join(' &nbsp; ');
}

// The bonus question ---------------------------------------------------------------

export interface Bonus {
  ask: string;
  options: string[];
  /** Place of the right option. */
  right: number;
  why: string;
}

export function bonusFor(t: ForestTarget, lang: Lang, rng: () => number): Bonus {
  const h = FOREST[lang];
  const f = formulaHtml(t.id);
  if (t.kind === 'covalentNames') {
    if (t.to === 'name') {
      const [good, ...bad] = spellings(t.cmp, lang);
      const options = shuffle([good!, ...bad], rng);
      return { ask: h.askSpelling, options, right: options.indexOf(good!), why: h.whySpelling };
    }
    const { a, b, n, m } = t.cmp;
    const all = n + m;
    const options = [...new Set([all, n * m, all + 1, all - 1, all + 2])].filter((k) => k > 0).slice(0, 4).sort((x, y) => x - y).map(String);
    return { ask: fill(h.askAtoms, { x: f }), options, right: options.indexOf(String(all)), why: `${n} ${a} + ${m} ${b} = ${all}` };
  }
  const { mol: m } = t;
  if (t.kind === 'lewis') {
    const order = Math.max(...m.bonds);
    const i = m.bonds.indexOf(order);
    const ends = lang === 'es' ? `${m.center} y ${m.outer[i]}` : `${m.center} and ${m.outer[i]}`;
    return { ask: fill(h.askBond, { x: ends }), options: h.bondTypes, right: order - 1, why: order === 1 ? h.whyBond1 : fill(h.whyBond, { n: order, e: order * 2 }) };
  }
  if (t.kind === 'shapes') {
    const all = m.outer.length + m.lone;
    return {
      ask: h.askAngle, options: ANGLES.map((a) => h.angles[a]), right: ANGLES.indexOf(angleOf(m)),
      why: fill(m.lone ? h.whyAngleLone : h.whyAngle, { n: all, a: { 2: '180°', 3: '120°', 4: '109.5°' }[all]! }),
    };
  }
  const { polar, reason } = polarity(m);
  return { ask: fill(h.askReason, { x: polar ? h.polar : h.nonpolar }), options: REASONS.map((r) => h.reasonShort[r]), right: REASONS.indexOf(reason), why: h.reason[reason] };
}

/** The answer as one line, for the end of a stage. */
export const answerLine = (t: ForestTarget, lang: Lang): string => worked(t, lang).slice(-1).map(capital).join(' ');

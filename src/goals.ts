// One plain line for every stage, in English and Mexican Spanish: what to do,
// what the yellow button does, and what costs a heart. The page shows them on
// the stage card, over the arena during play and on the pause card.

import type { Lang } from './chem.ts';
import type { AnyStageId } from './registry.ts';

export interface Goal {
  /** Always on the screen during play, so it has to be short. */
  now: string;
  /** What the yellow button and the Space key do. */
  act: string;
  /** What costs a heart. */
  risk: string;
  /** Keys beyond moving and the yellow button. Touch screens show these as buttons. */
  keys?: readonly (readonly [string, string])[];
}

const EN = {
  pad: 'One too many starts a countdown. Miss the glowing pad and you lose a heart.',
  ion: 'A wrong ion, or one too many, starts a countdown. Miss the glowing pad and you lose a heart.',
  card: 'The first wrong card on a tray is only a warning. The next one costs a heart.',
  factor: 'The first wrong factor in a cart is only a warning. The next one costs a heart, and so does a wrong value.',
  check: 'A wrong check costs a heart.',
};
const ES: typeof EN = {
  pad: 'Uno de más inicia una cuenta regresiva. Si no llegas a la plataforma que brilla, pierdes un corazón.',
  ion: 'Un ion equivocado, o uno de más, inicia una cuenta regresiva. Si no llegas a la plataforma que brilla, pierdes un corazón.',
  card: 'La primera tarjeta equivocada de una bandeja es solo un aviso. La siguiente cuesta un corazón.',
  factor: 'El primer factor equivocado de una vagoneta es solo un aviso. El siguiente cuesta un corazón, y un valor equivocado también.',
  check: 'Una revisión equivocada cuesta un corazón.',
};

const en: Record<AnyStageId, Goal> = {
  neutral: { now: 'Catch the protons, neutrons and electrons', act: 'Jump', risk: EN.pad },
  isotopes: { now: 'Catch the particles. Watch the neutrons', act: 'Jump', risk: EN.pad },
  ions: { now: 'Change only the electrons', act: 'Jump', risk: EN.pad, keys: [['3', 'Remove an electron']] },
  symbols: { now: 'Build what the symbol says', act: 'Jump', risk: EN.pad },

  orbitals: { now: 'Place every arrow, lowest energy first', act: 'Jump', risk: 'An arrow in too high a level, or in a full orbital, costs a heart.', keys: [['1', 'Arrow up'], ['2', 'Arrow down'], ['T', 'Table']] },
  shorthand: { now: 'Fill the tubes, lowest energy first', act: 'Send an electron', risk: 'One electron too many costs a heart.', keys: [['T', 'Table']] },
  valence: { now: 'Light one dot for each valence electron', act: 'Light a dot', risk: 'One dot too many costs a heart.', keys: [['T', 'Table']] },
  trends: { now: 'Put the atoms in order, then check', act: 'Pick up, set down', risk: EN.check, keys: [['Enter', 'Check'], ['T', 'Table']] },

  equal: { now: 'Hook ions until the charges cancel', act: 'Shoot the hook', risk: EN.ion, keys: [['C', 'Ion chart']] },
  ratio: { now: 'Hook ions until the charges cancel', act: 'Shoot the hook', risk: EN.ion, keys: [['C', 'Ion chart']] },
  poly: { now: 'Hook ions until the charges cancel', act: 'Shoot the hook', risk: `${EN.ion} A wrong label costs a heart.`, keys: [['C', 'Ion chart']] },
  metals: { now: 'Hook ions until the charges cancel', act: 'Shoot the hook', risk: `${EN.ion} A wrong label costs a heart.`, keys: [['C', 'Ion chart']] },

  joinSplit: { now: 'Lay planks until both sides have the same atoms', act: 'Lay a plank', risk: EN.pad },
  replace: { now: 'Lay planks until both sides have the same atoms', act: 'Lay a plank', risk: EN.pad },
  burn: { now: 'Lay planks until both sides have the same atoms', act: 'Lay a plank', risk: EN.pad },
  units: { now: 'Lay planks until both sides have the same atoms', act: 'Lay a plank', risk: EN.pad },

  lewis: { now: 'Place every valence electron, two at a time', act: 'Place a pair', risk: 'More electrons than the atoms bring starts a countdown. Miss the glowing pad and you lose a heart.', keys: [['X', 'Undo']] },
  shapes: { now: 'Count, pick the shape, then check', act: 'Count or change', risk: EN.check, keys: [['Enter', 'Check'], ['X', 'Undo']] },
  polarity: { now: 'Mark each pull, decide, then check', act: 'Change', risk: EN.check, keys: [['Enter', 'Check'], ['X', 'Undo']] },
  covalentNames: { now: 'Set the number of atoms, then check', act: 'Add an atom', risk: EN.check, keys: [['Enter', 'Check'], ['X', 'Undo']] },

  loseGain: { now: 'Send each card to its gate', act: 'Send the card', risk: EN.card },
  oxNumbers: { now: 'Send each card to its gate', act: 'Send the card', risk: EN.card },
  upDown: { now: 'Send each card to its gate', act: 'Send the card', risk: EN.card },
  redoxOrNot: { now: 'Send each card to its gate', act: 'Send the card', risk: EN.card },

  molarMass: { now: 'Load every atom in the formula', act: 'Dig', risk: 'One atom too many starts a countdown. Miss the glowing pad and you lose a heart. A wrong molar mass costs a heart too.' },
  gramsMoles: { now: 'Load the factor that cancels the units', act: 'Dig', risk: EN.factor },
  particles: { now: 'Load the factors that cancel the units', act: 'Dig', risk: EN.factor },
  moleRatio: { now: 'Load the factors that cancel the units', act: 'Dig', risk: EN.factor },

  molarity: { now: 'Load the factors that cancel the units', act: 'Load', risk: EN.factor },
  dilution: { now: 'Load the factors that cancel the units', act: 'Load', risk: EN.factor },
  solubility: { now: 'Read the graph, then send each card', act: 'Send the card', risk: EN.card, keys: [['C', 'Graph']] },
  phScale: { now: 'Send each card to its gate', act: 'Send the card', risk: EN.card },

  heatFlow: { now: 'Send each card to its gate', act: 'Send the card', risk: EN.card },
  energyHill: { now: 'Send each card to its gate', act: 'Send the card', risk: EN.card },
  fastSlow: { now: 'Send each card to its gate', act: 'Send the card', risk: EN.card },
  shiftSides: { now: 'Send each card to its gate', act: 'Send the card', risk: EN.card },
};

const es: typeof en = {
  neutral: { now: 'Atrapa los protones, neutrones y electrones', act: 'Saltar', risk: ES.pad },
  isotopes: { now: 'Atrapa las partículas. Fíjate en los neutrones', act: 'Saltar', risk: ES.pad },
  ions: { now: 'Cambia solo los electrones', act: 'Saltar', risk: ES.pad, keys: [['3', 'Quitar un electrón']] },
  symbols: { now: 'Construye lo que dice el símbolo', act: 'Saltar', risk: ES.pad },

  orbitals: { now: 'Pon todas las flechas, primero la menor energía', act: 'Saltar', risk: 'Una flecha en un nivel demasiado alto, o en un orbital lleno, cuesta un corazón.', keys: [['1', 'Flecha arriba'], ['2', 'Flecha abajo'], ['T', 'Tabla']] },
  shorthand: { now: 'Llena los tubos, primero la menor energía', act: 'Subir un electrón', risk: 'Un electrón de más cuesta un corazón.', keys: [['T', 'Tabla']] },
  valence: { now: 'Enciende un punto por electrón de valencia', act: 'Encender un punto', risk: 'Un punto de más cuesta un corazón.', keys: [['T', 'Tabla']] },
  trends: { now: 'Ordena los átomos y luego revisa', act: 'Levantar, dejar', risk: ES.check, keys: [['Enter', 'Revisar'], ['T', 'Tabla']] },

  equal: { now: 'Engancha iones hasta cancelar las cargas', act: 'Lanzar el gancho', risk: ES.ion, keys: [['C', 'Tabla de iones']] },
  ratio: { now: 'Engancha iones hasta cancelar las cargas', act: 'Lanzar el gancho', risk: ES.ion, keys: [['C', 'Tabla de iones']] },
  poly: { now: 'Engancha iones hasta cancelar las cargas', act: 'Lanzar el gancho', risk: `${ES.ion} Una etiqueta equivocada cuesta un corazón.`, keys: [['C', 'Tabla de iones']] },
  metals: { now: 'Engancha iones hasta cancelar las cargas', act: 'Lanzar el gancho', risk: `${ES.ion} Una etiqueta equivocada cuesta un corazón.`, keys: [['C', 'Tabla de iones']] },

  joinSplit: { now: 'Pon tablones hasta que los dos lados tengan los mismos átomos', act: 'Poner un tablón', risk: ES.pad },
  replace: { now: 'Pon tablones hasta que los dos lados tengan los mismos átomos', act: 'Poner un tablón', risk: ES.pad },
  burn: { now: 'Pon tablones hasta que los dos lados tengan los mismos átomos', act: 'Poner un tablón', risk: ES.pad },
  units: { now: 'Pon tablones hasta que los dos lados tengan los mismos átomos', act: 'Poner un tablón', risk: ES.pad },

  lewis: { now: 'Coloca los electrones de valencia, de dos en dos', act: 'Colocar un par', risk: 'Más electrones de los que aportan los átomos inicia una cuenta regresiva. Si no llegas a la plataforma que brilla, pierdes un corazón.', keys: [['X', 'Deshacer']] },
  shapes: { now: 'Cuenta, elige la forma y luego revisa', act: 'Contar o cambiar', risk: ES.check, keys: [['Enter', 'Revisar'], ['X', 'Deshacer']] },
  polarity: { now: 'Marca cada jalón, decide y luego revisa', act: 'Cambiar', risk: ES.check, keys: [['Enter', 'Revisar'], ['X', 'Deshacer']] },
  covalentNames: { now: 'Pon el número de átomos y luego revisa', act: 'Agregar un átomo', risk: ES.check, keys: [['Enter', 'Revisar'], ['X', 'Deshacer']] },

  loseGain: { now: 'Envía cada tarjeta a su puerta', act: 'Enviar la tarjeta', risk: ES.card },
  oxNumbers: { now: 'Envía cada tarjeta a su puerta', act: 'Enviar la tarjeta', risk: ES.card },
  upDown: { now: 'Envía cada tarjeta a su puerta', act: 'Enviar la tarjeta', risk: ES.card },
  redoxOrNot: { now: 'Envía cada tarjeta a su puerta', act: 'Enviar la tarjeta', risk: ES.card },

  molarMass: { now: 'Carga todos los átomos de la fórmula', act: 'Excavar', risk: 'Un átomo de más inicia una cuenta regresiva. Si no llegas a la plataforma que brilla, pierdes un corazón. Una masa molar equivocada también cuesta un corazón.' },
  gramsMoles: { now: 'Carga el factor que cancela las unidades', act: 'Excavar', risk: ES.factor },
  particles: { now: 'Carga los factores que cancelan las unidades', act: 'Excavar', risk: ES.factor },
  moleRatio: { now: 'Carga los factores que cancelan las unidades', act: 'Excavar', risk: ES.factor },

  molarity: { now: 'Carga los factores que cancelan las unidades', act: 'Cargar', risk: ES.factor },
  dilution: { now: 'Carga los factores que cancelan las unidades', act: 'Cargar', risk: ES.factor },
  solubility: { now: 'Lee la gráfica y envía cada tarjeta', act: 'Enviar la tarjeta', risk: ES.card, keys: [['C', 'Gráfica']] },
  phScale: { now: 'Envía cada tarjeta a su puerta', act: 'Enviar la tarjeta', risk: ES.card },

  heatFlow: { now: 'Envía cada tarjeta a su puerta', act: 'Enviar la tarjeta', risk: ES.card },
  energyHill: { now: 'Envía cada tarjeta a su puerta', act: 'Enviar la tarjeta', risk: ES.card },
  fastSlow: { now: 'Envía cada tarjeta a su puerta', act: 'Enviar la tarjeta', risk: ES.card },
  shiftSides: { now: 'Envía cada tarjeta a su puerta', act: 'Enviar la tarjeta', risk: ES.card },
};

export const GOALS: Record<Lang, Record<AnyStageId, Goal>> = { en, es };

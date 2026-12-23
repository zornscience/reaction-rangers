// The words of Electron Heights, in English and Mexican Spanish. Terms follow
// the ZornScience Style Kit and the Unit 2 lessons: nivel de energía, subnivel,
// orbital, desapareado, notación abreviada, radio atómico. No em dashes.

import type { Lang } from './chem.ts';
import {
  atom, configHtml, diagramHtml, dotsHtml, fillUp, holds, level, measured, orderHtml, orbitals, outer, placeDots, subHtml, valence,
  type DotMistake, type FillMistake, type HeightsStageId, type PlaceMistake, type Spin, type Sub, type Target, type Trend, type TrendMistake,
} from './electrons.ts';
import { fill } from './strings.ts';

const en = {
  mode: 'Electron Stacker',
  world: 'Electron Heights',
  story: 'In these towers every floor is an energy level, and the Gremlin has thrown the electrons out of their rooms. Send them home with Mr. Zorn and Louie, lowest energy first.',
  opening: 'Story',
  scene: [
    ['Mr. Zorn', 'Every floor in this tower is an energy level, Louie, and every room is an orbital for two electrons.'],
    ['Louie', 'Woof! (Barks at an electron asleep on the sidewalk.)'],
    ['Mr. Zorn', 'They are all out on the street. We fill the lowest energy first, and nobody shares until every room on the hall has one.'],
    ['Entropy Gremlin', 'Rules? I gave them random rooms. Much more entropy that way!'],
  ],
  toPlay: 'To the tower',
  tenants: 'Elements housed',
  tenantsNote: '{n} of {m} elements have their electrons back.',
  tenantsNone: 'Finish an atom to light its square.',
  lessonNames: ['Orbital Filling Diagrams', 'Shorthand Notation', 'Lewis Structures', 'Trends: Periods', 'Trends: Groups'],
  target: 'Tower',
  send: { orbitals: 'Jump', shorthand: 'Send an electron up', valence: 'Light a dot', trends: 'Pick up or set down an atom' } as Record<HeightsStageId, string>,
  left: 'Left',
  right: 'Right',
  table: 'Table',
  tableLabel: 'Open the periodic table. The clock stops.',
  tableTitle: 'Periodic table',
  tableNote: 'Rows are periods and columns are groups. The atomic number is on top. A neutral atom has that many electrons.',
  close: 'Back to the tower',
  electrons: '{x}, atomic number {z}',
  core: 'The {x} core ({n}) is home',
  spin: { up: 'Place an arrow up where you stand', down: 'Place an arrow down where you stand' } as Record<Spin, string>,
  nudge: { street: 'JUMP ON A BOX', full: 'FULL', first: 'FIRST ARROW UP' },
  dropTitle: 'It dropped back out',
  dropCost: 'That arrow cost a heart. You have {n} left. The rest of the diagram is still in place.',
  group: 'Group {n}',
  trends: { radius: 'Atomic radius', energy: 'Ionization energy', reactivity: 'Reactivity' } as Record<Trend, string>,
  ends: { radius: ['smallest', 'largest'], energy: ['lowest', 'highest'], reactivity: ['least', 'most'] } as Record<Trend, string[]>,
  plan: 'Plan first. The clock starts with your first move.',
  fullPop: 'NO ROOM',
  lostPop: '-1 ELECTRON',
  swapPop: 'SWAPPED!',
  missPop: 'WATCH OUT!',
  arena: 'Mr. Zorn at the foot of an apartment tower at dusk, sending electrons up to their rooms, with Louie the dog alongside',
  heartLost: 'That check cost a heart. You have {n} left. Everything is still in place, so you can fix it.',
  overTitle: 'One too many',
  overCost: 'That electron cost a heart. You have {n} left. It is back on the street, and the rest is still in place.',
  fix: 'Fix it',
  done: { orbitals: 'Everyone is home', shorthand: 'Notation complete', valence: 'The sign lights up', trends: 'In order' } as Record<HeightsStageId, string>,
  newCard: 'New element housed',
  next: 'Next tower',
  yours: 'Yours: {x}',
  stageOverNote: 'The Gremlin wins this round. The answer was {x}. You keep the XP and elements you earned.',
  keys: 'Arrow keys or A and D to move, Space for the yellow button. T opens the periodic table. P pauses.',
  touch: 'Use the arrows to move and the yellow button to act. Table opens the periodic table.',
  stageInfo: {
    orbitals: {
      name: 'Orbital diagrams',
      goal: 'Each box is an orbital, and higher means more energy. Jump onto a box and place an arrow in it, up or down.',
      rules: ['Fill the lowest energy first', 'One electron in each orbital of a sublevel, then pair', 'A pair has one arrow up and one down'],
      tip: 'Too many electrons in a level or an orbital costs a heart, and the arrow drops back out. A finished atom moves on by itself.',
      keys: 'Arrow keys or A and D to move, Space to jump. 1 places an arrow up, 2 places an arrow down. Down or S drops through a box. T opens the periodic table. P pauses.',
      touch: 'Use the arrows to move and the yellow button to jump. The two purple buttons place an arrow up or down. Table opens the periodic table.',
    },
    shorthand: {
      name: 'Shorthand notation',
      goal: 'Each tube is a sublevel. The small raised number counts its electrons. Hold the yellow button to send many, and let go in time: one too many costs a heart.',
      rules: ['Most electrons: s 2, p 6, d 10', '4s fills before 3d', 'The raised numbers add up to the atomic number'],
      tip: 'Step away from falling sparks. One that hits you brings an electron back from the tube you are at.',
    },
    valence: {
      name: 'Valence electrons',
      goal: 'Light one dot for each valence electron. Each switch is wired to one side of the symbol. One too many costs a heart.',
      rules: ['Valence electrons are in the highest energy level', 'Groups 1 and 2: the group number. Groups 13 to 18: drop the 1', 'One dot on each side, then pair'],
      tip: 'A filled 3d is not in the highest level once there is a 4s. Helium is the exception to the group rule: it has 2.',
    },
    trends: {
      name: 'Periodic trends',
      goal: 'Put the atoms in order. Press to pick one up, walk, and press again to swap it with another.',
      rules: ['Down a group: more energy levels', 'Across a period: stronger pull, same levels', 'Read the sign: small to large, left to right'],
      tip: 'Open the table to see where each atom is. It stops the clock and costs nothing.',
      keys: 'Arrow keys or A and D to move, Space to pick up or set down. Enter checks. T opens the periodic table. P pauses.',
      touch: 'Use the arrows to move and the yellow button to pick up or set down. Then press Check. Table opens the periodic table.',
    },
  } as Record<HeightsStageId, { name: string; goal: string; rules: string[]; tip: string; keys?: string; touch?: string }>,
};

export type HeightsStrings = typeof en;

const es: HeightsStrings = {
  mode: 'Torre de electrones',
  world: 'Cumbres de los Electrones',
  story: 'En estas torres cada piso es un nivel de energía, y el Gremlin sacó a los electrones de sus cuartos. Mándalos a casa con Mr. Zorn y Louie, primero los de menor energía.',
  opening: 'Historia',
  scene: [
    ['Mr. Zorn', 'Cada piso de esta torre es un nivel de energía, Louie, y cada cuarto es un orbital para dos electrones.'],
    ['Louie', '¡Guau! (Le ladra a un electrón dormido en la banqueta.)'],
    ['Mr. Zorn', 'Todos están en la calle. Llenamos primero la menor energía, y nadie comparte hasta que cada cuarto del pasillo tenga uno.'],
    ['Gremlin de la Entropía', '¿Reglas? Yo les di cuartos al azar. ¡Así hay mucha más entropía!'],
  ],
  toPlay: 'Ir a la torre',
  tenants: 'Elementos en casa',
  tenantsNote: '{n} de {m} elementos ya tienen sus electrones.',
  tenantsNone: 'Termina un átomo para encender su casilla.',
  lessonNames: ['Diagramas de llenado de orbitales', 'Notación abreviada', 'Estructuras de Lewis', 'Tendencias: periodos', 'Tendencias: grupos'],
  target: 'Torre',
  send: { orbitals: 'Saltar', shorthand: 'Subir un electrón', valence: 'Encender un punto', trends: 'Levantar o dejar un átomo' },
  left: 'Izquierda',
  right: 'Derecha',
  table: 'Tabla',
  tableLabel: 'Abrir la tabla periódica. El reloj se detiene.',
  tableTitle: 'Tabla periódica',
  tableNote: 'Las filas son periodos y las columnas son grupos. Arriba está el número atómico. Un átomo neutro tiene esa cantidad de electrones.',
  close: 'Volver a la torre',
  electrons: '{x}, número atómico {z}',
  core: 'El núcleo de {x} ({n}) ya está',
  spin: { up: 'Poner una flecha hacia arriba donde estás', down: 'Poner una flecha hacia abajo donde estás' },
  nudge: { street: 'SUBE A UNA CAJA', full: 'LLENO', first: 'PRIMERO ARRIBA' },
  dropTitle: 'Se volvió a caer',
  dropCost: 'Esa flecha te costó un corazón. Te quedan {n}. El resto del diagrama sigue en su lugar.',
  group: 'Grupo {n}',
  trends: { radius: 'Radio atómico', energy: 'Energía de ionización', reactivity: 'Reactividad' },
  ends: { radius: ['menor', 'mayor'], energy: ['menor', 'mayor'], reactivity: ['menor', 'mayor'] },
  plan: 'Primero planea. El reloj empieza cuando te mueves.',
  fullPop: 'NO CABE',
  lostPop: '-1 ELECTRÓN',
  swapPop: '¡CAMBIADOS!',
  missPop: '¡CUIDADO!',
  arena: 'Mr. Zorn al pie de una torre de departamentos al anochecer, subiendo electrones a sus cuartos, con Louie a su lado',
  heartLost: 'Esa revisión te costó un corazón. Te quedan {n}. Todo sigue en su lugar para que lo corrijas.',
  overTitle: 'Uno de más',
  overCost: 'Ese electrón te costó un corazón. Te quedan {n}. Ya volvió a la calle, y lo demás sigue en su lugar.',
  fix: 'Corregir',
  done: { orbitals: 'Todos están en casa', shorthand: 'Notación completa', valence: 'El letrero se enciende', trends: 'En orden' },
  newCard: 'Nuevo elemento en casa',
  next: 'Siguiente torre',
  yours: 'El tuyo: {x}',
  stageOverNote: 'El Gremlin gana esta ronda. La respuesta era {x}. Conservas los XP y los elementos que ganaste.',
  keys: 'Flechas o A y D para moverte, Espacio para el botón amarillo. T abre la tabla periódica. P pone pausa.',
  touch: 'Usa las flechas para moverte y el botón amarillo para actuar. Tabla abre la tabla periódica.',
  stageInfo: {
    orbitals: {
      name: 'Diagramas de orbitales',
      goal: 'Cada caja es un orbital, y más arriba significa más energía. Salta a una caja y pon una flecha en ella, hacia arriba o hacia abajo.',
      rules: ['Llena primero la menor energía', 'Un electrón en cada orbital del subnivel y luego se aparean', 'Un par tiene una flecha hacia arriba y otra hacia abajo'],
      tip: 'Demasiados electrones en un nivel o en un orbital te cuestan un corazón, y la flecha se vuelve a caer. Un átomo terminado avanza solo.',
      keys: 'Flechas o A y D para moverte, Espacio para saltar. 1 pone una flecha hacia arriba, 2 pone una hacia abajo. Abajo o S te baja de una caja. T abre la tabla periódica. P pone pausa.',
      touch: 'Usa las flechas para moverte y el botón amarillo para saltar. Los dos botones morados ponen una flecha hacia arriba o hacia abajo. Tabla abre la tabla periódica.',
    },
    shorthand: {
      name: 'Notación abreviada',
      goal: 'Cada tubo es un subnivel. El superíndice cuenta sus electrones. Mantén presionado el botón amarillo para subir muchos y suéltalo a tiempo: uno de más cuesta un corazón.',
      rules: ['Máximo de electrones: s 2, p 6, d 10', '4s se llena antes que 3d', 'Los superíndices suman el número atómico'],
      tip: 'Aléjate de las chispas que caen. Si una te pega, baja un electrón del tubo donde estás.',
    },
    valence: {
      name: 'Electrones de valencia',
      goal: 'Enciende un punto por cada electrón de valencia. Cada interruptor va a un lado del símbolo. Uno de más cuesta un corazón.',
      rules: ['Los electrones de valencia están en el nivel de energía más alto', 'Grupos 1 y 2: el número del grupo. Grupos 13 a 18: quítale el 1', 'Un punto en cada lado y luego se aparean'],
      tip: 'Un 3d lleno no está en el nivel más alto cuando ya hay 4s. El helio es la excepción a la regla de los grupos: tiene 2.',
    },
    trends: {
      name: 'Tendencias periódicas',
      goal: 'Ordena los átomos. Presiona para levantar uno, camina y presiona otra vez para cambiarlo por otro.',
      rules: ['Al bajar por un grupo: más niveles de energía', 'A lo largo de un periodo: más jalón, mismos niveles', 'Lee el letrero: de menor a mayor, de izquierda a derecha'],
      tip: 'Abre la tabla para ver dónde está cada átomo. Detiene el reloj y no cuesta nada.',
      keys: 'Flechas o A y D para moverte, Espacio para levantar o dejar. Enter revisa. T abre la tabla periódica. P pone pausa.',
      touch: 'Usa las flechas para moverte y el botón amarillo para levantar o dejar. Luego presiona Revisar. Tabla abre la tabla periódica.',
    },
  },
};

export const HEIGHTS: Record<Lang, HeightsStrings> = { en, es };

/** The right answer as it is written on cards. */
export function answerHtml(stage: HeightsStageId, t: Target): string {
  const a = atom(t.atoms[0]!);
  if (stage === 'orbitals') return diagramHtml(a.z, t.core);
  if (stage === 'shorthand') return configHtml(a.z);
  return stage === 'valence' ? dotsHtml(a.symbol, placeDots(valence(a))) : orderHtml(t.atoms);
}

/** What is being asked, as plain words. */
export function askText(t: Target, lang: Lang): string {
  const h = HEIGHTS[lang];
  if (t.trend) return `${h.trends[t.trend]}: ${h.ends[t.trend].join(' → ')}`;
  const a = atom(t.atoms[0]!);
  return fill(h.electrons, { x: a.name[lang], z: a.z });
}

const s = (n: number): string => (n === 1 ? '' : 's');

/**
 * Why an arrow dropped back out. The first miss names the rule and the place.
 * After that it also says where the next arrow goes.
 */
export function explainPlace(t: Target, why: PlaceMistake, next: { sub: Sub; spin: Spin }, lang: Lang, again: boolean): string[] {
  const es = lang === 'es';
  const { at } = why;
  const first = ((): string => {
    switch (why.mistake) {
      case 'order': {
        const { open } = why;
        const swap = open === '4s' && at === '3d';
        return es
          ? `Principio de Aufbau: ${open} todavía tiene lugar y ${swap ? 'tiene un poco menos energía que 3d' : `está más abajo que ${at}`}. Llena primero la menor energía.`
          : `Aufbau principle: ${open} still has room, and it is ${swap ? 'slightly lower in energy than 3d' : `lower than ${at}`}. Fill the lowest energy first.`;
      }
      case 'hund':
        return es
          ? `Regla de Hund: ${at} todavía tiene un orbital vacío. Pon un electrón en cada orbital antes de aparear.`
          : `Hund's rule: ${at} still has an empty orbital. Put one electron in each orbital before you pair.`;
      case 'spin':
        return es
          ? 'Principio de Pauli: un par tiene espines opuestos, una flecha hacia arriba y otra hacia abajo.'
          : 'Pauli principle: a pair has opposite spins, one arrow up and one down.';
    }
  })();
  if (!again) return [first];
  const { sub, spin } = next;
  const free = orbitals(sub) > 1 && spin === 'up';
  return [first, es
    ? `${atom(t.atoms[0]!).symbol}: la siguiente flecha va en ${sub}, ${free ? 'en un orbital vacío, ' : ''}hacia ${spin === 'up' ? 'arriba' : 'abajo'}.`
    : `${atom(t.atoms[0]!).symbol}: the next arrow goes in ${sub}, ${free ? 'in an empty orbital, ' : ''}pointing ${spin}.`];
}

/**
 * Explain a wrong notation. The first miss names the mistake and the place. A
 * second miss on the same atom gives the answer.
 */
export function explainFill(t: Target, result: FillMistake, lang: Lang, again: boolean): string[] {
  const es = lang === 'es';
  const { z, symbol } = atom(t.atoms[0]!);
  const first = ((): string => {
    switch (result.mistake) {
      case 'over':
        return es ? `En ${result.sub} caben ${holds(result.sub)} electrones como máximo. El exceso pasa al siguiente subnivel.` : `${result.sub} holds ${holds(result.sub)} electrons at most. The extra ones go to the next sublevel.`;
      case 'order': {
        const { open, later } = result;
        const swap = open === '4s' && later === '3d';
        return es
          ? `Principio de Aufbau: pusiste electrones en ${later}, pero ${open} todavía tiene lugar.${swap ? ' 4s tiene menos energía que 3d, así que se llena antes.' : ' Llena primero la menor energía.'}`
          : `Aufbau principle: you put electrons in ${later}, but ${open} still has room.${swap ? ' 4s is lower in energy than 3d, so it fills first.' : ' Fill the lowest energy first.'}`;
      }
      default:
        return es
          ? `Un átomo neutro tiene tantos electrones como su número atómico. ${symbol} es el número ${z}, y aquí hay ${result.have}: ${result.mistake === 'many' ? 'sobran' : 'faltan'}.`
          : `A neutral atom has as many electrons as its atomic number. ${symbol} is number ${z}, and you have ${result.have}: too ${result.mistake}.`;
    }
  })();
  if (!again) return [first];
  const sum = Object.values(fillUp(z));
  return [first, es ? `La respuesta es ${answerHtml('shorthand', t)}.` : `The answer is ${answerHtml('shorthand', t)}.`,
    sum.length > 1 ? (es ? `Suma: ${sum.join(' + ')} = ${z}.` : `Add them up: ${sum.join(' + ')} = ${z}.`) : (es ? `Tiene ${z} electrón${z === 1 ? '' : 'es'}.` : `It has ${z} electron${s(z)}.`)];
}

export function explainDots(t: Target, result: DotMistake, lang: Lang, again: boolean): string[] {
  const es = lang === 'es';
  const a = atom(t.atoms[0]!);
  const n = valence(a);
  const byGroup = t.clue === 'group';
  const top = byGroup ? {} : outer(a.z);
  const subs = Object.keys(top) as Sub[];
  const first = ((): string => {
    if (result.mistake === 'pairs') return es ? 'Hay un par y todavía queda un lado vacío. Pon un punto en cada lado antes de aparear.' : 'There is a pair while another side is still empty. Put one dot on each side before you pair.';
    if (byGroup) {
      return a.group > 12
        ? (es ? `Encendiste ${result.have}. ${a.symbol} está en el grupo ${a.group}. En los grupos 13 a 18, quítale el 1 al número del grupo.` : `You lit ${result.have}. ${a.symbol} is in group ${a.group}. For groups 13 to 18, drop the 1 from the group number.`)
        : (es ? `Encendiste ${result.have}. ${a.symbol} está en el grupo ${a.group}. En los grupos 1 y 2, usa el número del grupo.` : `You lit ${result.have}. ${a.symbol} is in group ${a.group}. In groups 1 and 2, use the group number.`);
    }
    const where = es ? `El nivel de energía más alto es el nivel ${level(subs[0]!)}` : `The highest energy level is level ${level(subs[0]!)}`;
    return es ? `Encendiste ${result.have}. ${where}. Cuenta solo los electrones de ese nivel.` : `You lit ${result.have}. ${where}. Count only the electrons in that level.`;
  })();
  if (!again) return [first];
  const count = byGroup
    ? (es ? `El grupo ${a.group} tiene ${n} ${n === 1 ? 'electrón' : 'electrones'} de valencia` : `Group ${a.group} has ${n} valence electron${s(n)}`)
    : (es ? `${subs.map((x) => subHtml(x, top[x]!)).join(' ')} da ${n}` : `${subs.map((x) => subHtml(x, top[x]!)).join(' ')} gives ${n}`);
  return [first, `${count}: ${answerHtml('valence', t)}`];
}

/** Why a trend goes the way it does, for the place in the table these atoms are in. */
export function trendWhy(t: Target, lang: Lang): string {
  const es = lang === 'es';
  const [a, b] = [atom(t.atoms[0]!), atom(t.atoms[1]!)];
  const down = a.group === b.group;
  switch (t.trend!) {
    case 'radius':
      return down
        ? (es ? 'Al bajar por un grupo se agrega un nivel de energía en cada paso, así que el radio aumenta.' : 'Each step down a group adds an energy level, so the radius increases.')
        : (es ? 'A lo largo de un periodo los niveles son los mismos, pero hay más protones. El núcleo jala más fuerte y el radio disminuye.' : 'Across a period the energy levels stay the same but there are more protons. The nucleus pulls harder, so the radius decreases.');
    case 'energy':
      return down
        ? (es ? 'Al bajar por un grupo el electrón externo está más lejos del núcleo, así que se necesita menos energía para quitarlo.' : 'Down a group the outer electron is farther from the nucleus, so it takes less energy to remove.')
        : (es ? 'A lo largo de un periodo el núcleo jala más fuerte a los electrones externos, así que se necesita más energía para quitar uno.' : 'Across a period the nucleus pulls harder on the outer electrons, so it takes more energy to remove one.');
    case 'reactivity':
      if (a.group === 17) return es ? 'Los halógenos reaccionan ganando un electrón. Más arriba en el grupo, el núcleo está más cerca y lo jala más fuerte.' : 'Halogens react by gaining an electron. Higher in the group, the nucleus is closer and pulls it in harder.';
      return down
        ? (es ? 'Los metales reaccionan perdiendo electrones. Más abajo en el grupo, los electrones externos están más lejos y se pierden más fácil.' : 'Metals react by losing electrons. Lower in the group, the outer electrons are farther away and easier to lose.')
        : (es ? 'Los metales reaccionan perdiendo electrones. Más a la izquierda en el periodo, el núcleo los jala menos y tienen menos que perder.' : 'Metals react by losing electrons. Farther left in the period, the nucleus pulls less and there are fewer to lose.');
  }
}

export function explainOrder(t: Target, result: TrendMistake, lang: Lang, again: boolean): string[] {
  const es = lang === 'es';
  const h = HEIGHTS[lang];
  const [a, b] = result.pair.map(atom) as [ReturnType<typeof atom>, ReturnType<typeof atom>];
  const [from, to] = h.ends[t.trend!] as [string, string];
  const down = a.group === b.group;
  const first = result.mistake === 'reversed'
    ? (es ? `Están justo al revés. El letrero pide de ${from} a ${to}, de izquierda a derecha.` : `They are exactly backwards. The sign asks for ${from} to ${to}, left to right.`)
    : down
      ? (es ? `Compara ${a.symbol} y ${b.symbol}. Están en el grupo ${a.group}, en los periodos ${a.period} y ${b.period}. ¿Cuál tiene sus electrones externos más lejos del núcleo?` : `Compare ${a.symbol} and ${b.symbol}. Both are in group ${a.group}, in periods ${a.period} and ${b.period}. Which has its outer electrons farther from the nucleus?`)
      : (es ? `Compara ${a.symbol} y ${b.symbol}. Los dos están en el periodo ${a.period}, con ${a.z} y ${b.z} protones. ¿Cuál núcleo jala más fuerte a sus electrones externos?` : `Compare ${a.symbol} and ${b.symbol}. Both are in period ${a.period}, with ${a.z} and ${b.z} protons. Which nucleus pulls harder on its outer electrons?`);
  return again ? [first, trendWhy(t, lang), es ? `El orden es ${orderHtml(t.atoms)}.` : `The order is ${orderHtml(t.atoms)}.`] : [first];
}

/** The line under a right answer. */
export function learned(stage: HeightsStageId, t: Target, lang: Lang): string {
  const es = lang === 'es';
  const a = atom(t.atoms[0]!);
  if (stage === 'trends') {
    const values = measured(t);
    return `${trendWhy(t, lang)}${values ? ` (${values.join(', ')} ${t.trend === 'radius' ? 'pm' : 'kJ/mol'})` : ''}`;
  }
  if (stage === 'valence') {
    const n = valence(a);
    return es ? `${n} ${n === 1 ? 'electrón' : 'electrones'} de valencia${n === 8 ? ': un octeto completo' : ''}.` : `${n} valence electron${s(n)}${n === 8 ? ': a full octet' : ''}.`;
  }
  return stage === 'orbitals' ? configHtml(a.z) : `${Object.values(fillUp(a.z)).join(' + ')} = ${a.z}`;
}

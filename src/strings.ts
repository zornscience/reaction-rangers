// Every word the player reads, in English and Mexican Spanish. Spanish follows
// the ZornScience Style Kit: tú, número de masa, ion without an accent,
// lentes de seguridad. No em dashes in either language.

import { chargeText, elementFor, solve, type Counts, type Lang, type Mistake, type Particle, type StageId, type Target } from './chem.ts';

const en = {
  mode: 'Atom Builder Arcade',
  world: 'Atom City',
  worlds: 'Choose a world',
  story: 'The Entropy Gremlin has scrambled the periodic table. Help Mr. Zorn and Louie rebuild it, one atom at a time.',
  opening: 'Story',
  language: 'Language',
  soundOn: 'Sound: on',
  soundOff: 'Sound: off',
  slowOn: 'Speed: slow',
  slowOff: 'Speed: normal',
  slowNote: 'Slow runs earn XP but no personal best.',
  level: 'Level {n}',
  xpToGo: '{n} XP to level {m}',
  stages: 'Choose a stage',
  stage: 'Stage {n}',
  bestNone: 'No best time yet',
  best: 'Best: {t}',
  table: 'Your periodic table',
  tableNote: '{n} of 20 elements restored. {f} of {g} element cards collected.',
  tableHint: 'Tap an element to see its cards.',
  scrambled: '{name}, still scrambled',
  restored: '{name}, restored',
  locker: 'Lab locker',
  coats: 'Lab coat',
  goggles: 'Safety goggles',
  gear: { white: 'White', sky: 'Sky blue', gold: 'Gold', rose: 'Rose', cyan: 'Clear blue', amber: 'Amber', lime: 'Lime', red: 'Red' } as Record<string, string>,
  locked: 'Level {n}',
  lessons: 'Lessons for this game',
  lessonNames: ['Atomic Structure', 'Ions', 'Average Atomic Mass'],
  savedHere: 'Progress is saved only in this browser. Nothing is sent anywhere.',
  testPage: 'Test version. Progress made here will not carry over to the finished game.',
  notSaved: 'This browser is blocking storage, so progress lasts only for this visit.',
  reset: 'Erase progress',
  resetAsk: 'Erase your XP, cards and best times from this browser?',
  resetYes: 'Erase it all',
  cancel: 'Cancel',
  close: 'Close',
  start: 'Start',
  home: 'Main menu',
  resume: 'Resume',
  restart: 'Start stage over',
  paused: 'Paused',
  pause: 'Pause',
  next: 'Next atom',
  fix: 'Fix the atom',
  results: 'See results',
  again: 'Play again',
  nextStage: 'Next stage',
  check: 'Check',
  checkLabel: 'Check the atom',
  left: 'Move left',
  right: 'Move right',
  jump: 'Jump',
  build: 'Build',
  particles: { p: 'protons', n: 'neutrons', e: 'electrons' } as Record<Particle, string>,
  one: { p: 'proton', n: 'neutron', e: 'electron' } as Record<Particle, string>,
  toss: 'Remove one {what}. You have {n}.',
  nucleusLocked: 'Locked. You have {n} {what}.',
  atomicNumber: 'Atomic number {n}',
  massNumber: 'Mass number {n}',
  neutral: 'Neutral atom',
  charge: 'Charge {c}',
  hearts: '{n} of 3 hearts left',
  streak: 'Streak {n}',
  score: 'Score {n}',
  rival: 'Rival',
  ahead: '{t} s ahead of your best',
  behind: '{t} s behind your best',
  plan: 'Plan first. The clock starts when you move.',
  lockedPop: 'PROTONS STAY',
  lockedPopN: 'NEUTRONS STAY',
  lostE: '-1 ELECTRON',
  notYet: 'Not yet',
  heartLost: 'That check cost a heart. You have {n} left. Your atom is still here, so you can fix it.',
  built: 'Atom built',
  builtIon: 'Ion built',
  newCard: 'New element card',
  radioactive: 'Radioactive: its nucleus is unstable and breaks down over time.',
  cation: 'cation',
  anion: 'anion',
  stageClear: 'Stage clear',
  stageOver: 'Out of hearts',
  stageOverNote: 'The Gremlin wins this round. The answer was {x}. You keep the XP and cards you earned.',
  newBest: 'New personal best',
  rivalTime: 'Your best is still {t}',
  slowRun: 'Slow speed, so no time was recorded',
  firstTry: '{n} of {m} right on the first check',
  bestStreak: 'Longest streak: {n}',
  xpGained: '+{n} XP',
  levelUp: 'Level {n}',
  unlocked: 'Unlocked: {x}. Put it on in the lab locker.',
  cardsNone: 'Build it in a stage to restore it.',
  cardsTitle: '{name} cards',
  rotate: 'Mr. Zorn catching particles in the lab, with Louie the dog alongside',
  woof: 'Woof!',
  louieHint: 'Louie brought a hint',
  louieHappy: 'Louie is barking happily',
  keys: 'Arrow keys or A and D to move, Space to jump. Enter checks the atom. 1, 2 and 3 remove a proton, neutron or electron. P pauses.',
  touch: 'Use the arrow and jump buttons. Tap a counter to remove one particle.',
  stageInfo: {
    neutral: {
      name: 'Neutral atoms',
      goal: 'Catch the right number of protons, neutrons and electrons.',
      rules: ['Protons = atomic number', 'Neutrons = mass number − atomic number', 'Electrons = protons, in a neutral atom'],
      tip: 'The game never tells you when to stop. Work out the counts, build the atom, then press Check.',
    },
    isotopes: {
      name: 'Isotopes',
      goal: 'Same element, different number of neutrons. Read the mass number after the hyphen.',
      rules: ['Carbon-14 has a mass number of 14', 'Neutrons = mass number − atomic number'],
      tip: 'Jump over the sparks. Each one that hits you knocks an electron off your atom.',
    },
    ions: {
      name: 'Ions',
      goal: 'You start with a finished neutral atom. Change only its electrons to make the ion.',
      rules: ['Cation (+): fewer electrons than protons', 'Anion (−): more electrons than protons', 'The number says how many: 2− means 2 more'],
      tip: 'Here a spark is useful: touch one to lose an electron. Catch a falling electron to gain one.',
    },
    symbols: {
      name: 'Nuclide symbols',
      goal: 'Build atoms and ions from nothing. The symbol tells you everything you need.',
      rules: ['Upper left: mass number', 'Lower left: atomic number', 'Upper right: charge'],
      tip: 'Bundles save time. A ×5 is worth five particles.',
    },
  } as Record<StageId, { name: string; goal: string; rules: string[]; tip: string }>,
};

type Strings = typeof en;

const es: Strings = {
  mode: 'Constructor de átomos',
  world: 'Ciudad Atómica',
  worlds: 'Elige un mundo',
  story: 'El Gremlin de la Entropía revolvió la tabla periódica. Ayuda a Mr. Zorn y a Louie a reconstruirla, átomo por átomo.',
  opening: 'Historia',
  language: 'Idioma',
  soundOn: 'Sonido: sí',
  soundOff: 'Sonido: no',
  slowOn: 'Velocidad: lenta',
  slowOff: 'Velocidad: normal',
  slowNote: 'Con velocidad lenta ganas XP, pero no récord personal.',
  level: 'Nivel {n}',
  xpToGo: 'Faltan {n} XP para el nivel {m}',
  stages: 'Elige una etapa',
  stage: 'Etapa {n}',
  bestNone: 'Aún no tienes récord',
  best: 'Récord: {t}',
  table: 'Tu tabla periódica',
  tableNote: '{n} de 20 elementos restaurados. {f} de {g} tarjetas de elementos reunidas.',
  tableHint: 'Toca un elemento para ver sus tarjetas.',
  scrambled: '{name}, todavía revuelto',
  restored: '{name}, restaurado',
  locker: 'Casillero del laboratorio',
  coats: 'Bata de laboratorio',
  goggles: 'Lentes de seguridad',
  gear: { white: 'Blanca', sky: 'Azul cielo', gold: 'Dorada', rose: 'Rosa', cyan: 'Azul claro', amber: 'Ámbar', lime: 'Verde lima', red: 'Rojo' },
  locked: 'Nivel {n}',
  lessons: 'Lecciones para este juego',
  lessonNames: ['Estructura atómica', 'Iones', 'Masa atómica promedio'],
  savedHere: 'Tu progreso se guarda solo en este navegador. No se envía nada.',
  testPage: 'Versión de prueba. El progreso que logres aquí no pasará al juego final.',
  notSaved: 'Este navegador bloquea el almacenamiento, así que tu progreso dura solo esta visita.',
  reset: 'Borrar progreso',
  resetAsk: '¿Quieres borrar tus XP, tarjetas y récords de este navegador?',
  resetYes: 'Borrar todo',
  cancel: 'Cancelar',
  close: 'Cerrar',
  start: 'Empezar',
  home: 'Menú principal',
  resume: 'Continuar',
  restart: 'Reiniciar la etapa',
  paused: 'En pausa',
  pause: 'Pausa',
  next: 'Siguiente átomo',
  fix: 'Corregir el átomo',
  results: 'Ver resultados',
  again: 'Jugar otra vez',
  nextStage: 'Siguiente etapa',
  check: 'Revisar',
  checkLabel: 'Revisar el átomo',
  left: 'Mover a la izquierda',
  right: 'Mover a la derecha',
  jump: 'Saltar',
  build: 'Construye',
  particles: { p: 'protones', n: 'neutrones', e: 'electrones' },
  one: { p: 'protón', n: 'neutrón', e: 'electrón' },
  toss: 'Quitar un {what}. Tienes {n}.',
  nucleusLocked: 'Bloqueado. Tienes {n} {what}.',
  atomicNumber: 'Número atómico {n}',
  massNumber: 'Número de masa {n}',
  neutral: 'Átomo neutro',
  charge: 'Carga {c}',
  hearts: 'Te quedan {n} de 3 corazones',
  streak: 'Racha {n}',
  score: 'Puntos {n}',
  rival: 'Rival',
  ahead: '{t} s delante de tu récord',
  behind: '{t} s detrás de tu récord',
  plan: 'Primero planea. El reloj empieza cuando te mueves.',
  lockedPop: 'LOS PROTONES NO CAMBIAN',
  lockedPopN: 'LOS NEUTRONES NO CAMBIAN',
  lostE: '-1 ELECTRÓN',
  notYet: 'Todavía no',
  heartLost: 'Esa revisión te costó un corazón. Te quedan {n}. Tu átomo sigue aquí para que lo corrijas.',
  built: 'Átomo construido',
  builtIon: 'Ion construido',
  newCard: 'Nueva tarjeta de elemento',
  radioactive: 'Radiactivo: su núcleo es inestable y se desintegra con el tiempo.',
  cation: 'catión',
  anion: 'anión',
  stageClear: 'Etapa completada',
  stageOver: 'Te quedaste sin corazones',
  stageOverNote: 'El Gremlin gana esta ronda. La respuesta era {x}. Conservas los XP y las tarjetas que ganaste.',
  newBest: 'Nuevo récord personal',
  rivalTime: 'Tu récord sigue siendo {t}',
  slowRun: 'Velocidad lenta: no se registró el tiempo',
  firstTry: '{n} de {m} correctos en la primera revisión',
  bestStreak: 'Racha más larga: {n}',
  xpGained: '+{n} XP',
  levelUp: 'Nivel {n}',
  unlocked: 'Desbloqueaste: {x}. Póntelo en el casillero del laboratorio.',
  cardsNone: 'Constrúyelo en una etapa para restaurarlo.',
  cardsTitle: 'Tarjetas de {name}',
  rotate: 'Mr. Zorn atrapa partículas en el laboratorio con Louie a su lado',
  woof: '¡Guau!',
  louieHint: 'Louie te trajo una pista',
  louieHappy: 'Louie ladra de alegría',
  keys: 'Flechas o A y D para moverte, Espacio para saltar. Enter revisa el átomo. 1, 2 y 3 quitan un protón, un neutrón o un electrón. P pone pausa.',
  touch: 'Usa los botones de flechas y de salto. Toca un contador para quitar una partícula.',
  stageInfo: {
    neutral: {
      name: 'Átomos neutros',
      goal: 'Atrapa el número correcto de protones, neutrones y electrones.',
      rules: ['Protones = número atómico', 'Neutrones = número de masa − número atómico', 'Electrones = protones, en un átomo neutro'],
      tip: 'El juego nunca te dice cuándo parar. Calcula las cantidades, construye el átomo y luego presiona Revisar.',
    },
    isotopes: {
      name: 'Isótopos',
      goal: 'El mismo elemento con distinto número de neutrones. Lee el número de masa después del guion.',
      rules: ['Carbono-14 tiene un número de masa de 14', 'Neutrones = número de masa − número atómico'],
      tip: 'Salta sobre las chispas. Cada una que te toca le quita un electrón a tu átomo.',
    },
    ions: {
      name: 'Iones',
      goal: 'Empiezas con un átomo neutro terminado. Cambia solo sus electrones para formar el ion.',
      rules: ['Catión (+): menos electrones que protones', 'Anión (−): más electrones que protones', 'El número dice cuántos: 2− significa 2 más'],
      tip: 'Aquí la chispa es útil: toca una para perder un electrón. Atrapa un electrón que cae para ganar uno.',
    },
    symbols: {
      name: 'Símbolos nucleares',
      goal: 'Construye átomos e iones desde cero. El símbolo te dice todo lo que necesitas.',
      rules: ['Arriba a la izquierda: número de masa', 'Abajo a la izquierda: número atómico', 'Arriba a la derecha: carga'],
      tip: 'Los grupos ahorran tiempo. Un ×5 vale cinco partículas.',
    },
  },
};

export const STRINGS: Record<Lang, Strings> = { en, es };
export type { Strings };

export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));
}

export const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** "Carbon-14", "sodium ion", "chloride ion"; in Spanish "Carbono-14", "ion de sodio", "ion cloruro". */
export function formName(t: Target, lang: Lang): string {
  const e = elementFor(t.z)!;
  if (t.charge === 0) return `${capital(e.name[lang])}-${t.a}`;
  if (lang === 'es') return t.charge > 0 ? `Ion de ${e.name.es}` : `Ion ${e.anion?.es ?? e.name.es}`;
  return capital(`${t.charge > 0 ? e.name.en : (e.anion?.en ?? e.name.en)} ion`);
}

const some = (n: number, k: Particle, lang: Lang): string =>
  `${n} ${n === 1 ? STRINGS[lang].one[k] : STRINGS[lang].particles[k]}`;

/** The electrons of an ion as a count up or down from the protons, so no student has to subtract a negative number. */
function electronLine(t: Target, lang: Lang, answer: boolean): string {
  const n = Math.abs(t.charge);
  const lost = t.charge > 0;
  const sum = `${t.z} ${lost ? '−' : '+'} ${n}${answer ? ` = ${solve(t).e}` : ''}`;
  return lang === 'es'
    ? `Una carga de ${chargeText(t.charge)} significa ${some(n, 'e', lang)} ${lost ? 'menos' : 'más'} que protones: ${sum}.`
    : `A charge of ${chargeText(t.charge)} means ${n} ${lost ? 'fewer' : 'more'} electron${n === 1 ? '' : 's'} than protons: ${sum}.`;
}

/**
 * Explain a wrong check. The first miss names the mistake and gives the rule
 * with this target's numbers in it. A second miss on the same target works it out.
 */
export function explain(t: Target, have: Counts, mistake: Mistake, lang: Lang, again: boolean): string[] {
  const need = solve(t);
  const E = elementFor(t.z)!;
  const name = E.name[lang];
  const Name = capital(name);
  const made = elementFor(have.p)?.name[lang];
  const c = chargeText(t.charge);
  const nSetup = `${t.a} − ${t.z}`;
  const nWork = `${nSetup} = ${need.n}`;
  const es = lang === 'es';
  switch (mistake) {
    case 'protonsForCharge':
      return es
        ? [`Cambiaste los protones para obtener la carga. Eso lo convierte en otro elemento${made ? `: ${made}` : ''}.`,
           `Para formar un ion solo cambian los electrones. El ${name} siempre tiene ${some(t.z, 'p', lang)}.`]
        : [`You changed the protons to get the charge. That makes a different element${made ? `: ${made}` : ''}.`,
           `Only electrons change to make an ion. ${Name} always has ${some(t.z, 'p', lang)}.`];
    case 'protons':
      if (have.p === 0) {
        return es
          ? [`Sin protones todavía no hay elemento. El ${name} tiene ${some(t.z, 'p', lang)}, igual que su número atómico.`]
          : [`With no protons, there is no element yet. ${Name} has ${some(t.z, 'p', lang)}, the same as its atomic number.`];
      }
      return es
        ? [`Los protones deciden el elemento. ${made ? `Con ${some(have.p, 'p', lang)} es ${made}.` : `Tienes ${some(have.p, 'p', lang)}.`} El ${name} tiene ${t.z}, igual que su número atómico.`]
        : [`Protons decide the element. ${made ? `${capital(some(have.p, 'p', lang))} makes ${made}.` : `You have ${some(have.p, 'p', lang)}.`} ${Name} has ${t.z}, the same as its atomic number.`];
    case 'neutronsMass':
      return es
        ? [`Usaste el número de masa como número de neutrones. El número de masa cuenta protones y neutrones juntos.`,
           `Neutrones = número de masa − número atómico = ${again ? nWork : nSetup}.`]
        : [`You used the mass number as the number of neutrons. The mass number counts protons and neutrons together.`,
           `Neutrons = mass number − atomic number = ${again ? nWork : nSetup}.`];
    case 'neutronsAverage':
      return es
        ? [`Esos neutrones salen de la masa atómica promedio. Este isótopo tiene su propio número de masa: ${t.a}.`,
           `Neutrones = número de masa − número atómico = ${again ? nWork : nSetup}.`]
        : [`Those neutrons come from the average atomic mass. This isotope has its own mass number: ${t.a}.`,
           `Neutrons = mass number − atomic number = ${again ? nWork : nSetup}.`];
    case 'neutrons':
      return es
        ? [`Los protones están bien, pero los neutrones no. Tienes ${some(have.n, 'n', lang)}.`,
           `Neutrones = número de masa − número atómico = ${again ? nWork : nSetup}.`]
        : [`The protons are right, but the neutrons are not. You have ${some(have.n, 'n', lang)}.`,
           `Neutrons = mass number − atomic number = ${again ? nWork : nSetup}.`];
    case 'leftNeutral':
      return es
        ? [`Tus protones y electrones son iguales, así que este átomo es neutro. El objetivo tiene una carga de ${c}.`,
           electronLine(t, lang, again)]
        : [`Your protons and electrons are equal, so this atom is neutral. The target has a charge of ${c}.`,
           electronLine(t, lang, again)];
    case 'signReversed': {
      const yours = chargeText(-t.charge);
      return es
        ? [`La carga quedó al revés: ${yours} en lugar de ${c}. ${t.charge > 0 ? 'Un catión pierde electrones.' : 'Un anión gana electrones.'}`,
           electronLine(t, lang, again)]
        : [`The charge is reversed: ${yours} instead of ${c}. ${t.charge > 0 ? 'A cation loses electrons.' : 'An anion gains electrons.'}`,
           electronLine(t, lang, again)];
    }
    case 'electrons':
      if (t.charge === 0) {
        return es
          ? [`El núcleo está bien. En un átomo neutro, los electrones son iguales a los protones.`,
             `Tienes ${some(have.p, 'p', lang)} y ${some(have.e, 'e', lang)}.`]
          : [`The nucleus is right. In a neutral atom, the electrons equal the protons.`,
             `You have ${some(have.p, 'p', lang)} and ${some(have.e, 'e', lang)}.`];
      }
      return es
        ? [`El núcleo está bien, pero los electrones no dan una carga de ${c}. Tienes ${some(have.e, 'e', lang)}.`,
           electronLine(t, lang, again)]
        : [`The nucleus is right, but the electrons do not give a charge of ${c}. You have ${some(have.e, 'e', lang)}.`,
           electronLine(t, lang, again)];
  }
}

/** "6 protons, 8 neutrons, 6 electrons". */
export function recipe(c: Counts, lang: Lang): string {
  return (['p', 'n', 'e'] as const).map((k) => some(c[k], k, lang)).join(', ');
}

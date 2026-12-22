// The words of Reaction Sorter that do not depend on the topic, in English and
// Mexican Spanish. A world spreads them into its own words and adds the rest.

import type { Lang } from './chem.ts';
import type { WorldWords } from './world.ts';

const en = {
  mode: 'Reaction Sorter',
  opening: 'Story',
  target: 'Tray',
  send: 'Send the card',
  checkLabel: 'Check the tray',
  card: 'Card {n}',
  cardSent: 'Card {n}, {x}, sent to {g}. Press to bring it back.',
  cardWaits: 'Card {n}, {x}, not sorted. Press to put it on the board.',
  cardUp: 'Card {n}, {x}, on the board',
  allSent: 'All sorted. Check the tray.',
  plan: 'Read the card first. The clock starts when you move.',
  emptyPop: 'NO CARD LEFT',
  sortPop: 'SORT EVERY CARD',
  lostPop: 'CARD BACK!',
  missPop: 'WATCH OUT!',
  score: '{n} of {m} cards are at the right gate',
  heartLost: 'That check cost a heart. You have {n} left. The cards stay where they are, so you can move them.',
  fix: 'Fix the tray',
  left: 'Left',
  right: 'Right',
  done: 'Tray sorted',
  newCard: 'New',
  next: 'Next tray',
  stageOverNote: 'The Gremlin wins this round. The answers were {x}. You keep the XP and cards you earned.',
  keys: 'Arrow keys or A and D to move, Space to send the card to the gate you are at. Enter checks the tray. 1 to 4 bring a card back. P pauses.',
  touch: 'Use the arrows to move and the yellow button to send the card to the gate you are at. Tap a card at the top to bring it back.',
};

const es: typeof en = {
  mode: 'Clasificador de reacciones',
  opening: 'Historia',
  target: 'Bandeja',
  send: 'Enviar la tarjeta',
  checkLabel: 'Revisar la bandeja',
  card: 'Tarjeta {n}',
  cardSent: 'Tarjeta {n}, {x}, enviada a {g}. Presiona para traerla de vuelta.',
  cardWaits: 'Tarjeta {n}, {x}, sin clasificar. Presiona para ponerla en el tablero.',
  cardUp: 'Tarjeta {n}, {x}, en el tablero',
  allSent: 'Todo clasificado. Revisa la bandeja.',
  plan: 'Primero lee la tarjeta. El reloj empieza cuando te mueves.',
  emptyPop: 'YA NO HAY TARJETAS',
  sortPop: 'CLASIFICA TODAS',
  lostPop: '¡TARJETA DE VUELTA!',
  missPop: '¡CUIDADO!',
  score: '{n} de {m} tarjetas están en la puerta correcta',
  heartLost: 'Esa revisión te costó un corazón. Te quedan {n}. Las tarjetas siguen donde están para que las muevas.',
  fix: 'Corregir la bandeja',
  left: 'Izquierda',
  right: 'Derecha',
  done: 'Bandeja clasificada',
  newCard: 'Nueva',
  next: 'Siguiente bandeja',
  stageOverNote: 'El Gremlin gana esta ronda. Las respuestas eran {x}. Conservas los XP y las tarjetas que ganaste.',
  keys: 'Flechas o A y D para moverte, Espacio para enviar la tarjeta a la puerta donde estás. Enter revisa la bandeja. Del 1 al 4 traen una tarjeta de vuelta. P pone pausa.',
  touch: 'Usa las flechas para moverte y el botón amarillo para enviar la tarjeta a la puerta donde estás. Toca una tarjeta de arriba para traerla de vuelta.',
};

export const SORTER: Record<Lang, typeof en> = { en, es };

/** What a sorting world's words must have. */
export type SorterWords = typeof en & WorldWords & {
  /** What the arena shows, for screen readers. */
  arena: string;
  /** The question over the cards, by stage id. */
  ask: Record<string, string>;
  /** The collection on the menu. */
  found: string;
  foundNote: string;
  foundNone: string;
};

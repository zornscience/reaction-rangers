// Help for every stage: the steps, what a student would look up in class (a mini
// periodic table, ion charges, prefixes, shapes and so on) and one worked example.
// It gives rules and data, never the answer: every example is about something its
// stage does not ask for, and a test checks that. No page and no drawing.

import { type Lang } from './chem.ts';
import { WHOLE_MASSES } from './config.ts';
import { ATOMS, ORDER, boxesHtml, configHtml, holds, spread, subHtml, type Atom } from './electrons.ts';
import { formulaHtml } from './equations.ts';
import { IONS, POLYATOMIC, ionHtml, type Ion } from './ionic.ts';
import { FOREST } from './forestStrings.ts';
import { angleOf, shapeFor, type Molecule } from './molecules.ts';
import type { AnyStageId } from './registry.ts';
import { RIDGE } from './ridgeStrings.ts';
import { STRONG_ACIDS, STRONG_BASES } from './solutions.ts';
import { capital } from './strings.ts';

type Words = Record<Lang, string>;
const w = (en: string, es: string): Words => ({ en, es });

// The elements -------------------------------------------------------------------------

/** Heavier elements that only appear in formulas. */
const EXTRA: readonly Atom[] = [
  { z: 47, symbol: 'Ag', name: w('silver', 'plata'), period: 5, group: 11 },
  { z: 80, symbol: 'Hg', name: w('mercury', 'mercurio'), period: 6, group: 12 },
  { z: 82, symbol: 'Pb', name: w('lead', 'plomo'), period: 6, group: 14 },
];
export const TABLE: readonly Atom[] = [...ATOMS, ...EXTRA].sort((a, b) => a.z - b.z);
const BY_SYMBOL = new Map(TABLE.map((a) => [a.symbol, a]));

/** Atomic masses to two decimal places, for the whole table. The ones Mole Mines uses are the same there. */
export const MASSES: Readonly<Record<string, number>> = {
  H: 1.01, He: 4.00, Li: 6.94, Be: 9.01, B: 10.81, C: 12.01, N: 14.01, O: 16.00, F: 19.00, Ne: 20.18, Na: 22.99, Mg: 24.31, Al: 26.98, Si: 28.09, P: 30.97, S: 32.06, Cl: 35.45, Ar: 39.95,
  K: 39.10, Ca: 40.08, Sc: 44.96, Ti: 47.87, V: 50.94, Cr: 52.00, Mn: 54.94, Fe: 55.85, Co: 58.93, Ni: 58.69, Cu: 63.55, Zn: 65.38, Ga: 69.72, Ge: 72.63, As: 74.92, Se: 78.97, Br: 79.90, Kr: 83.80,
  Rb: 85.47, Sr: 87.62, Ag: 107.87, In: 114.82, Sn: 118.71, Sb: 121.76, Te: 127.60, I: 126.90, Xe: 131.29, Cs: 132.91, Ba: 137.33, Hg: 200.59, Pb: 207.2,
};
const mass = (s: string): string => (WHOLE_MASSES ? String(Math.round(MASSES[s]!)) : MASSES[s]!.toFixed(2));

/** The element symbols written in a piece of HTML, each once: "2Fe<sub>2</sub>O<sub>3</sub>" gives Fe and O. */
export const symbolsIn = (html: string): string[] =>
  [...new Set(html.replace(/<small>.*?<\/small>/g, ' ').replace(/<[^>]+>/g, '').match(/[A-Z][a-z]?(?![a-z])/g) ?? [])].filter((s) => BY_SYMBOL.has(s));

/** What the table adds to the numbers and symbols: valence electrons over the groups, or a mass in each cell. */
type TableKind = 'plain' | 'valence' | 'mass';

const T = {
  title: w('Mini periodic table', 'Mini tabla periódica'),
  groups: w('Group', 'Grupo'),
  valence: w('Valence electrons (He: 2)', 'Electrones de valencia (He: 2)'),
  tap: w('Pick an element to see its name.', 'Elige un elemento para ver su nombre.'),
  number: w('atomic number', 'número atómico'),
  group: w('group', 'grupo'),
  period: w('period', 'periodo'),
  mass: w('g/mol', 'g/mol'),
};

/** One line about an element. It holds what is printed on a wall table, and nothing worked out from it. */
export function elementLine(symbol: string, kind: TableKind, lang: Lang): string {
  const a = BY_SYMBOL.get(symbol)!;
  return `<b>${a.symbol}</b> ${a.name[lang]}: ${T.number[lang]} ${a.z}, ${T.group[lang]} ${a.group}, ${T.period[lang]} ${a.period}${kind === 'mass' ? `, ${mass(symbol)} ${T.mass[lang]}` : ''}`;
}

export function tableHtml(kind: TableKind, marks: readonly string[], lang: Lang): string {
  const main = [1, 2, 13, 14, 15, 16, 17, 18];
  // Wide screens show all 18 columns. Phones close the gap, and the metals in the middle go below.
  const head = (g: number, row: number, text: string | number): string => `<span class="pt-head" style="--g:${g + 1};--c:${main.indexOf(g) + 1};--r:${row}">${text}</span>`;
  const heads = main.map((g) => head(g, 1, g)).join('');
  const valence = kind === 'valence' ? main.map((g) => head(g, 2, g > 12 ? g - 10 : g)).join('') : '';
  const top = kind === 'valence' ? 2 : 1;
  const family = (a: Atom): string => (a.group > 2 && a.group < 13 ? 'metal' : `g${a.group < 3 ? a.group - 1 : a.group - 11}`);
  // Tab stops at one element, and the arrow keys go to the others.
  const start = marks.find((m) => BY_SYMBOL.has(m)) ?? 'H';
  const cells = TABLE.map((a) => {
    const middle = a.group > 2 && a.group < 13;
    const c = middle ? a.group - 2 : main.indexOf(a.group) + 1;
    return `<button type="button" tabindex="${a.symbol === start ? 0 : -1}" class="pt ${family(a)}${marks.includes(a.symbol) ? ' on' : ''}" data-el="${a.symbol}" aria-label="${a.name[lang]}, ${a.z}" style="--g:${a.group + 1};--c:${c};--r:${a.period + top};--m:${a.period - 3}"><small>${a.z}</small><b>${a.symbol}</b>${kind === 'mass' ? `<i>${mass(a.symbol)}</i>` : ''}</button>`;
  }).join('');
  const lines = marks.filter((m) => BY_SYMBOL.has(m)).map((m) => `<p>${elementLine(m, kind, lang)}</p>`).join('');
  return `<h3>${T.title[lang]}</h3>
    <div class="ptab ${kind}" role="group" aria-label="${T.title[lang]}"><span class="pt-side" style="--r:1">${T.groups[lang]}</span>${valence ? `<span class="pt-side" style="--r:2">${T.valence[lang]}</span>` : ''}${heads}${valence}${cells}</div>
    <div id="element" class="element" aria-live="polite">${lines || `<p>${T.tap[lang]}</p>`}</div>`;
}

// Charts ---------------------------------------------------------------------------------

const rows = (head: readonly string[], body: readonly (readonly string[])[]): string =>
  `<table class="chart"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table>`;
const note = (text: string): string => `<p>${text}</p>`;
const sub = (f: string): string => `<span class="formula">${formulaHtml(f)}</span>`;
const formulas = (list: readonly string[]): string => list.map((f) => sub(f)).join(', ');
const ionList = (list: readonly Ion[], lang: Lang): string => `<ul class="ions">${list.map((i) => `<li>${ionHtml(i)}<span>${i.name[lang]}</span></li>`).join('')}</ul>`;

// Questions from memory ------------------------------------------------------------------

/** A part of a chart that is itself the answer to some questions. */
export type Recall = 'strength' | 'fill' | 'angle';
/** What a quick question asks for from memory, by how its id starts. Every mode that asks quick questions uses this. */
const RECALL: readonly (readonly [string, Recall])[] = [['phScale:ph--type ', 'strength'], ['phScale:ph--strength ', 'strength'], ['orbitals:next-', 'fill'], ['orbitals:room-', 'fill'], ['shapes:bonus-', 'angle']];
export const recallOf = (question: string): Recall | null => RECALL.find(([start]) => question.startsWith(start))?.[1] ?? null;
const HIDDEN: Record<Recall, Words> = {
  strength: w('The list of strong acids and bases is hidden, because this question asks for it from memory.', 'La lista de ácidos y bases fuertes está oculta, porque esta pregunta la pide de memoria.'),
  fill: w('The sublevel chart is hidden, because this question asks for it from memory.', 'La lista de subniveles está oculta, porque esta pregunta la pide de memoria.'),
  angle: w('The angles are hidden, because this question asks for them from memory.', 'Los ángulos están ocultos, porque esta pregunta los pide de memoria.'),
};

/** Reactants, products, the activation energy and ΔH on one curve, each with its own arrow. */
function hillChart(lang: Lang): string {
  const es = lang === 'es';
  const arrow = (x: number, from: number, to: number): string => `<path class="pull" d="M${x} ${from}V${to}M${x - 5} ${to + (to < from ? 8 : -8)}L${x} ${to}L${x + 5} ${to + (to < from ? 8 : -8)}"/>`;
  return `<svg class="hill-chart" viewBox="0 0 340 170" role="img" aria-label="${es ? 'La energía de activación va de los reactivos a la cima. ΔH va de los reactivos a los productos.' : 'Activation energy runs from the reactants to the peak. ΔH runs from the reactants to the products.'}">
    <path class="axis" d="M20 8V160H332"/><path class="level" d="M100 100H300M150 22H190"/>
    <path class="path" d="M30 100H90C130 100 130 22 165 22S215 135 250 135H325"/>
    ${arrow(112, 100, 24)}${arrow(285, 100, 133)}
    <text x="26" y="92">${es ? 'reactivos' : 'reactants'}</text><text x="250" y="153">${es ? 'productos' : 'products'}</text><text x="84" y="56">E<tspan dy="4" font-size="12">a</tspan></text><text x="293" y="122">ΔH</text></svg>`;
}

const CHARTS = {
  fill: (lang: Lang, recall: Recall | null = null): string => recall === 'fill' ? note(HIDDEN.fill[lang]) : `<h3>${w('Filling order, lowest energy first', 'Orden de llenado, primero la menor energía')[lang]}</h3>
    <ol class="fill">${ORDER.map((s) => `<li><b>${s}</b><small>${w('holds', 'caben')[lang]} ${holds(s)}</small></li>`).join('')}</ol>`,
  poly: (lang: Lang): string => `<h3>${w('Polyatomic ions', 'Iones poliatómicos')[lang]}</h3>${ionList(POLYATOMIC, lang)}`,
  metals: (lang: Lang): string => `<h3>${w('Transition metals', 'Metales de transición')[lang]}</h3>${note(w('The Roman numeral is the charge: I = 1+, II = 2+, III = 3+, IV = 4+. These two never have one:', 'El número romano es la carga: I = 1+, II = 2+, III = 3+, IV = 4+. Estos dos nunca lo llevan:')[lang])}${ionList(['Ag', 'Zn'].map((id) => IONS.get(id)!), lang)}`,
  types: (lang: Lang): string => {
    const t = RIDGE[lang].types;
    return `<h3>${w('Types of reactions', 'Tipos de reacciones')[lang]}</h3>${rows([w('Type', 'Tipo')[lang], w('Pattern', 'Patrón')[lang]], [
      [capital(t.synthesis), 'A + B → AB'], [capital(t.decomposition), 'AB → A + B'], [capital(t.single), 'A + BC → AC + B'], [capital(t.double), 'AB + CD → AD + CB'], [capital(t.combustion), `C<sub>x</sub>H<sub>y</sub> + O<sub>2</sub> → CO<sub>2</sub> + H<sub>2</sub>O`],
    ])}`;
  },
  shapes: (lang: Lang, recall: Recall | null = null): string => {
    const angles = recall !== 'angle';
    const h = FOREST[lang];
    const spots: [number, number][] = [[2, 0], [3, 0], [2, 1], [4, 0], [3, 1], [2, 2]];
    return `<h3>${w('Shapes', 'Formas')[lang]}</h3>${rows([w('Bond groups', 'Grupos de enlace')[lang], w('Lone pairs', 'Pares libres')[lang], w('Shape', 'Forma')[lang], ...(angles ? [w('Angle', 'Ángulo')[lang]] : [])],
      spots.map(([g, l]) => [String(g), String(l), capital(h.shapes[shapeFor(g, l)!]), ...(angles ? [h.angles[angleOf({ outer: Array(g).fill('H'), lone: l } as unknown as Molecule)]] : [])]))}${angles ? '' : note(HIDDEN.angle[lang])}`;
  },
  prefixes: (lang: Lang): string => `<h3>${w('Prefixes', 'Prefijos')[lang]}</h3><ol class="fill">${['mono', 'di', 'tri', 'tetra', 'penta', 'hexa', 'hepta', 'octa', 'nona', 'deca'].map((p, i) => `<li><b>${i + 1}</b><small>${p}</small></li>`).join('')}</ol>`,
  oxidation: (lang: Lang): string => `<h3>${w('Usual oxidation numbers', 'Números de oxidación usuales')[lang]}</h3>${rows([w('Where', 'Dónde')[lang], w('Number', 'Número')[lang]], [
    [w('Element by itself', 'Elemento solo')[lang], '0'], [w('Ion of one atom', 'Ion de un solo átomo')[lang], w('its charge', 'su carga')[lang]], [w('Group 1', 'Grupo 1')[lang], '+1'], [w('Group 2', 'Grupo 2')[lang], '+2'],
    [w('F in a compound', 'F en un compuesto')[lang], '−1'], [w('H with nonmetals', 'H con no metales')[lang], '+1'], [w('O in a compound', 'O en un compuesto')[lang], '−2'], [w('Nonmetal with only a metal', 'No metal junto a solo un metal')[lang], `<span class="nowrap">${w('group − 18', 'grupo − 18')[lang]}</span>`],
  ])}`,
  ionsInside: (lang: Lang): string => `<h3>${w('Ions that stay together', 'Iones que no se separan')[lang]}</h3>${ionList(['SO4', 'NO3', 'OH', 'CO3'].map((id) => IONS.get(id)!), lang)}`,
  moles: (lang: Lang): string => `<h3>${w('Mole map', 'Mapa del mol')[lang]}</h3><p class="map"><b>${w('grams', 'gramos')[lang]}</b><span>⇄<small>${w('molar mass', 'masa molar')[lang]}</small></span><b>${w('moles', 'moles')[lang]}</b><span>⇄<small>6.02 × 10<sup>23</sup></small></span><b>${w('particles', 'partículas')[lang]}</b></p>`,
  liters: (lang: Lang): string => `<h3>${w('Units', 'Unidades')[lang]}</h3>${rows([w('Unit', 'Unidad')[lang], w('Means', 'Significa')[lang]], [['M', w('mol of solute ÷ L of solution', 'mol de soluto ÷ L de solución')[lang]], ['1 L', '1000 mL']])}`,
  dilute: (lang: Lang): string => `<p class="map"><b>M<sub>1</sub>V<sub>1</sub> = M<sub>2</sub>V<sub>2</sub></b></p>${rows([w('Letter', 'Letra')[lang], w('Means', 'Significa')[lang]], [
    ['M<sub>1</sub>, V<sub>1</sub>', w('before adding water', 'antes de agregar agua')[lang]], ['M<sub>2</sub>, V<sub>2</sub>', w('after adding water (V<sub>2</sub> is the total)', 'después de agregar agua (V<sub>2</sub> es el total)')[lang]]])}`,
  curve: (lang: Lang): string => rows([w('Point', 'Punto')[lang], w('Solution', 'Solución')[lang]], [
    [w('Below the curve', 'Debajo de la curva')[lang], w('unsaturated', 'no saturada')[lang]], [w('On the curve', 'Sobre la curva')[lang], w('saturated', 'saturada')[lang]], [w('Above the curve', 'Arriba de la curva')[lang], w('supersaturated', 'sobresaturada')[lang]]]),
  ph: (lang: Lang, recall: Recall | null = null): string => `<h3>${w('pH scale', 'Escala de pH')[lang]}</h3><ol class="ph" aria-hidden="true">${Array.from({ length: 15 }, (_, i) => `<li style="--h:${Math.round(i * 19)}">${i}</li>`).join('')}</ol>
    <p class="ph-ends"><span>${w('more acidic', 'más ácido')[lang]}</span><span>${w('7 is neutral', '7 es neutro')[lang]}</span><span>${w('more basic', 'más básico')[lang]}</span></p>
    ${recall === 'strength' ? note(HIDDEN.strength[lang]) : rows([w('Group', 'Grupo')[lang], w('Which ones', 'Cuáles')[lang]], [
      [w('Strong acids', 'Ácidos fuertes')[lang], formulas(STRONG_ACIDS)], [w('Strong bases', 'Bases fuertes')[lang], formulas(STRONG_BASES)],
      [w('Weak', 'Débiles')[lang], w('any other acid or base here', 'cualquier otro ácido o base de aquí')[lang]]])}`,
  hill: hillChart,
  heat: (lang: Lang): string => rows(['', w('Exothermic', 'Exotérmica')[lang], w('Endothermic', 'Endotérmica')[lang]], [
    [w('Heat', 'Calor')[lang], w('goes out', 'sale')[lang], w('comes in', 'entra')[lang]], ['ΔH', w('negative', 'negativo')[lang], w('positive', 'positivo')[lang]],
    [w('In the equation', 'En la ecuación')[lang], w('heat on the right', 'calor a la derecha')[lang], w('heat on the left', 'calor a la izquierda')[lang]],
    [w('Bonds', 'Enlaces')[lang], w('forming releases more', 'formar libera más')[lang], w('breaking takes more', 'romper absorbe más')[lang]]]),
  rate: (lang: Lang): string => rows([w('Change', 'Cambio')[lang], w('What the particles do', 'Qué hacen las partículas')[lang]], [
    [w('Temperature', 'Temperatura')[lang], w('hotter: hit more often and harder', 'más calor: chocan más y con más fuerza')[lang]],
    [w('Concentration', 'Concentración')[lang], w('more in the same space: hit more often', 'más en el mismo espacio: chocan más')[lang]],
    [w('Surface', 'Superficie')[lang], w('smaller pieces: more places to hit', 'pedazos más pequeños: más lugares para chocar')[lang]],
    [w('Catalyst', 'Catalizador')[lang], w('lower E<sub>a</sub>: more hits count', 'menor E<sub>a</sub>: más choques sirven')[lang]]]),
  shift: (lang: Lang): string => rows([w('Change', 'Cambio')[lang], w('Shifts', 'Se desplaza')[lang]], [
    [w('Add a substance', 'Agregar una sustancia')[lang], w('away from it', 'al lado contrario')[lang]], [w('Remove a substance', 'Quitar una sustancia')[lang], w('toward it', 'hacia ella')[lang]],
    [w('Heat or cool', 'Calentar o enfriar')[lang], w('treat heat as a substance', 'trata el calor como una sustancia')[lang]],
    [w('Less volume', 'Menos volumen')[lang], w('toward fewer moles of gas', 'hacia menos moles de gas')[lang]], [w('More volume', 'Más volumen')[lang], w('toward more moles of gas', 'hacia más moles de gas')[lang]],
    [w('Catalyst, or an inert gas at constant volume', 'Catalizador, o un gas inerte a volumen constante')[lang], w('no shift', 'no se desplaza')[lang]],
    ['Q &lt; K', w('right', 'a la derecha')[lang]], ['Q &gt; K', w('left', 'a la izquierda')[lang]]]),
};

// Every stage ----------------------------------------------------------------------------

interface Guide {
  /** What to do, in order. */
  steps: Record<Lang, readonly string[]>;
  table?: TableKind;
  charts?: readonly (keyof typeof CHARTS)[];
  /** `about` names what the example uses, so a test can check that the stage never asks for it. */
  example: Words & { about: string };
}
const guide = (en: readonly string[], es: readonly string[], example: [string, string, string], more: Pick<Guide, 'table' | 'charts'> = {}): Guide =>
  ({ steps: { en, es }, example: { about: example[0], en: example[1], es: example[2] }, ...more });

export const GUIDES: Readonly<Record<AnyStageId, Guide>> = {
  neutral: guide(
    ['Protons = atomic number', 'Neutrons = mass number − atomic number', 'Neutral atom: electrons = protons'],
    ['Protones = número atómico', 'Neutrones = número de masa − número atómico', 'Átomo neutro: electrones = protones'],
    ['9-19-0', 'Fluorine-19 has atomic number 9: 9 protons, 19 − 9 = 10 neutrons and 9 electrons.', 'El flúor-19 tiene número atómico 9: 9 protones, 19 − 9 = 10 neutrones y 9 electrones.'], { table: 'plain' }),
  isotopes: guide(
    ['The number after the hyphen is the mass number', 'Neutrons = mass number − atomic number', 'Protons and electrons = atomic number'],
    ['El número después del guion es el número de masa', 'Neutrones = número de masa − número atómico', 'Protones y electrones = número atómico'],
    ['17-37-0', 'Chlorine-37 has atomic number 17: 17 protons, 37 − 17 = 20 neutrons and 17 electrons.', 'El cloro-37 tiene número atómico 17: 17 protones, 37 − 17 = 20 neutrones y 17 electrones.'], { table: 'plain' }),
  ions: guide(
    ['Start from the protons, which never change', 'Positive charge: that many fewer electrons', 'Negative charge: that many more electrons'],
    ['Empieza con los protones, que nunca cambian', 'Carga positiva: esa cantidad menos de electrones', 'Carga negativa: esa cantidad más de electrones'],
    ['35-80--1', 'Br<sup>−</sup> has 35 protons and one extra electron: 35 + 1 = 36 electrons.', 'Br<sup>−</sup> tiene 35 protones y un electrón extra: 35 + 1 = 36 electrones.'], { table: 'plain' }),
  symbols: guide(
    ['Lower left: atomic number = protons', 'Upper left: mass number. Subtract the protons to get the neutrons', 'Upper right: charge. + means fewer electrons, − means more'],
    ['Abajo a la izquierda: número atómico = protones', 'Arriba a la izquierda: número de masa. Resta los protones para obtener los neutrones', 'Arriba a la derecha: carga. + significa menos electrones y − significa más'],
    ['15-31--3', '<sup>31</sup><sub>15</sub>P<sup>3−</sup>: 15 protons, 31 − 15 = 16 neutrons, 15 + 3 = 18 electrons.', '<sup>31</sup><sub>15</sub>P<sup>3−</sup>: 15 protones, 31 − 15 = 16 neutrones, 15 + 3 = 18 electrones.'], { table: 'plain' }),

  orbitals: guide(
    ['Atomic number = how many electrons to place', 'Fill the lowest box first', 'In a sublevel, put one arrow in each box before you pair', 'A pair is one arrow up and one down'],
    ['Número atómico = cuántos electrones hay que colocar', 'Llena primero la caja más baja', 'En un subnivel, pon una flecha en cada caja antes de aparear', 'Un par es una flecha arriba y una abajo'],
    ['4p', `Four electrons in 4p: one in each box, then one pair. ${boxesHtml([['4p', spread('4p', 4)]])}`, `Cuatro electrones en 4p: uno en cada caja y luego un par. ${boxesHtml([['4p', spread('4p', 4)]])}`], { charts: ['fill'], table: 'plain' }),
  shorthand: guide(
    ['Atomic number = how many electrons to place', 'Fill each sublevel before the next one', 'Stop when the raised numbers add up to the atomic number'],
    ['Número atómico = cuántos electrones hay que colocar', 'Llena cada subnivel antes de pasar al siguiente', 'Detente cuando los números elevados sumen el número atómico'],
    ['Ga', `Gallium, 31 electrons: ${configHtml(31)}`, `Galio, 31 electrones: ${configHtml(31)}`], { charts: ['fill'], table: 'plain' }),
  valence: guide(
    ['From a configuration: find the highest level and add all its electrons', 'From a group: groups 1 and 2 use the group number, and groups 13 to 18 drop the 1', 'Put one dot on each side, then pair'],
    ['Con la configuración: busca el nivel más alto y suma todos sus electrones', 'Con el grupo: en los grupos 1 y 2 es el número del grupo, y en los grupos 13 a 18 quita el 1', 'Pon un punto en cada lado y luego aparéalos'],
    ['Be', `Beryllium, 1s<sup>2</sup> ${subHtml('2s', 2)}: level 2 is the highest, so it has 2.`, `Berilio, 1s<sup>2</sup> ${subHtml('2s', 2)}: el nivel 2 es el más alto, así que tiene 2.`], { table: 'plain' }),
  trends: guide(
    ['Find the atoms in the table. They share a row or a column, or sit apart in both', 'Radius: more levels (farther down) is larger, a stronger pull (farther right) is smaller', 'Ionization energy: the opposite of radius', 'Reactivity: metals react more the easier they lose electrons, and halogens the easier they gain them'],
    ['Busca los átomos en la tabla. Comparten una fila o una columna, o están separados en las dos', 'Radio: con más niveles (más abajo) es mayor, con más atracción (más a la derecha) es menor', 'Energía de ionización: lo contrario del radio', 'Reactividad: los metales reaccionan más si pierden electrones con facilidad, y los halógenos si los ganan con facilidad'],
    ['Mg<Sr<Ba', 'Radius of Mg, Sr and Ba: same group, and each row down adds a level, so Mg &lt; Sr &lt; Ba.', 'Radio de Mg, Sr y Ba: mismo grupo, y cada fila hacia abajo agrega un nivel, así que Mg &lt; Sr &lt; Ba.'], { table: 'plain' }),

  equal: guide(
    ['Find each element in the table', 'A metal loses its valence electrons: +', 'A nonmetal gains enough to reach 8: −', 'Load ions until the charges add up to 0'],
    ['Busca cada elemento en la tabla', 'Un metal pierde sus electrones de valencia: +', 'Un no metal gana los que faltan para llegar a 8: −', 'Carga iones hasta que las cargas sumen 0'],
    ['SrO', 'Strontium oxide: Sr has 2 valence electrons and loses them, 2+. O has 6 and gains 2, 2−. One of each: SrO.', 'Óxido de estroncio: Sr tiene 2 electrones de valencia y los pierde, 2+. O tiene 6 y gana 2, 2−. Uno de cada uno: SrO.'], { table: 'valence' }),
  ratio: guide(
    ['Find the charge of each ion from its valence electrons', 'Add ions until total + equals total −', 'Use the lowest ratio. 2 and 2 becomes 1 and 1'],
    ['Encuentra la carga de cada ion con sus electrones de valencia', 'Agrega iones hasta que el total + sea igual al total −', 'Usa la proporción más baja. 2 y 2 se vuelve 1 y 1'],
    ['Ba3N2', `Barium nitride: Ba<sup>2+</sup> and N<sup>3−</sup>. Three 2+ make 6+ and two 3− make 6−: ${sub('Ba3N2')}.`, `Nitruro de bario: Ba<sup>2+</sup> y N<sup>3−</sup>. Tres de 2+ dan 6+ y dos de 3− dan 6−: ${sub('Ba3N2')}.`], { table: 'valence' }),
  poly: guide(
    ['Find the polyatomic ion in the list. Read the ending with care', 'Cancel the charges in the lowest ratio', 'More than one polyatomic ion: put it in parentheses, with the number outside'],
    ['Busca el ion poliatómico en la lista. Lee bien la terminación', 'Cancela las cargas en la proporción más baja', 'Más de un ion poliatómico: ponlo entre paréntesis, con el número afuera'],
    ['Mg(NO2)2', `Magnesium nitrite: Mg<sup>2+</sup> needs two NO<sub>2</sub><sup>−</sup>: ${sub('Mg(NO2)2')}.`, `Nitrito de magnesio: Mg<sup>2+</sup> necesita dos NO<sub>2</sub><sup>−</sup>: ${sub('Mg(NO2)2')}.`], { charts: ['poly'], table: 'valence' }),
  metals: guide(
    ['Read the Roman numeral: it is the charge of the metal', 'Find the charge of the other ion', 'Cancel the charges in the lowest ratio. The numeral is not a subscript'],
    ['Lee el número romano: es la carga del metal', 'Encuentra la carga del otro ion', 'Cancela las cargas en la proporción más baja. El número romano no es un subíndice'],
    ['Cr2O3', `Chromium(III) oxide: Cr<sup>3+</sup> and O<sup>2−</sup>. Two 3+ cancel three 2−: ${sub('Cr2O3')}.`, `Óxido de cromo(III): Cr<sup>3+</sup> y O<sup>2−</sup>. Dos de 3+ cancelan tres de 2−: ${sub('Cr2O3')}.`], { charts: ['metals', 'poly'], table: 'valence' }),

  joinSplit: guide(
    ['Count each element on both sides: coefficient × subscript', 'Pick one that does not match and add planks on the side that has less', 'Count again after every change'],
    ['Cuenta cada elemento en los dos lados: coeficiente × subíndice', 'Elige uno que no coincida y pon tablones en el lado que tiene menos', 'Vuelve a contar después de cada cambio'],
    ['2Ba+O2>2BaO', `Ba + ${sub('O2')} → BaO: O is 2 and 1, so write 2BaO. Now Ba is 1 and 2, so write 2Ba.`, `Ba + ${sub('O2')} → BaO: O es 2 y 1, así que escribe 2BaO. Ahora Ba es 1 y 2, así que escribe 2Ba.`], { charts: ['types'] }),
  replace: guide(
    ['Count each element on both sides: coefficient × subscript', 'Fix one element at a time, and save an element that stands alone for last', 'Count again after every change'],
    ['Cuenta cada elemento en los dos lados: coeficiente × subíndice', 'Corrige un elemento a la vez y deja para el final el que está solo', 'Vuelve a contar después de cada cambio'],
    ['Ca+2HCl>CaCl2+H2', `Ca + HCl → ${sub('CaCl2')} + ${sub('H2')}: Cl is 1 and 2, so write 2HCl. H is then 2 and 2.`, `Ca + HCl → ${sub('CaCl2')} + ${sub('H2')}: Cl es 1 y 2, así que escribe 2HCl. H queda en 2 y 2.`], { charts: ['types'] }),
  burn: guide(
    ['Balance C, then H', `Count the O in ${'CO<sub>2</sub>'} and ${'H<sub>2</sub>O'} together, and fix ${'O<sub>2</sub>'} last`, `Odd number of O? Double every other coefficient`],
    ['Balancea C y luego H', `Cuenta juntos los O de ${'CO<sub>2</sub>'} y ${'H<sub>2</sub>O'}, y corrige ${'O<sub>2</sub>'} al final`, 'Si hay un número impar de O, duplica los demás coeficientes'],
    ['2C2H6+7O2>4CO2+6H2O', `${sub('C2H6')} makes 2${sub('CO2')} + 3${sub('H2O')}, which is 7 O. That is odd, so double them: 2${sub('C2H6')} + 7${sub('O2')} → 4${sub('CO2')} + 6${sub('H2O')}.`, `${sub('C2H6')} produce 2${sub('CO2')} + 3${sub('H2O')}, que son 7 O. Es impar, así que duplica: 2${sub('C2H6')} + 7${sub('O2')} → 4${sub('CO2')} + 6${sub('H2O')}.`], { charts: ['types'] }),
  units: guide(
    ['Look for a polyatomic ion that is the same on both sides', 'Count it as one unit. The number outside ( ) says how many', 'Balance the metals and the ions, then H and O'],
    ['Busca un ion poliatómico que sea igual en los dos lados', 'Cuéntalo como una unidad. El número fuera de ( ) dice cuántos hay', 'Balancea los metales y los iones, y luego H y O'],
    ['Fe(NO3)3+3KOH>Fe(OH)3+3KNO3', `${sub('Fe(NO3)3')} + KOH → ${sub('Fe(OH)3')} + ${sub('KNO3')}: 3 NO<sub>3</sub> on the left, so write 3${sub('KNO3')}. K is now 3, so write 3KOH, and OH is 3 and 3.`, `${sub('Fe(NO3)3')} + KOH → ${sub('Fe(OH)3')} + ${sub('KNO3')}: hay 3 NO<sub>3</sub> a la izquierda, así que escribe 3${sub('KNO3')}. Ahora K es 3, así que escribe 3KOH, y OH queda en 3 y 3.`], { charts: ['types'] }),

  lewis: guide(
    ['Add the valence electrons of every atom', 'Put a pair between the center and each outer atom', 'Fill the outer atoms to 8, but H only to 2, then the center', 'Center short of 8? Turn a lone pair into another bond'],
    ['Suma los electrones de valencia de todos los átomos', 'Pon un par entre el centro y cada átomo de afuera', 'Completa los átomos de afuera a 8, pero H solo a 2, y luego el centro', '¿Al centro le faltan para 8? Convierte un par libre en otro enlace'],
    ['SiF4', `${sub('SiF4')}: 4 + 4 × 7 = 32 electrons, or 16 pairs. Four are bonds, and three go on each F.`, `${sub('SiF4')}: 4 + 4 × 7 = 32 electrones, o 16 pares. Cuatro son enlaces y van tres en cada F.`], { table: 'valence' }),
  shapes: guide(
    ['Bond groups = atoms joined to the center. A double or triple bond counts once', 'Count the lone pairs on the center only', 'Find both numbers in the chart'],
    ['Grupos de enlace = átomos unidos al centro. Un enlace doble o triple cuenta una vez', 'Cuenta solo los pares libres del centro', 'Busca los dos números en la tabla de formas'],
    ['AsH3', `${sub('AsH3')}: As has 5 valence electrons. Three make bonds, so one lone pair is left: 3 groups and 1 lone pair.`, `${sub('AsH3')}: As tiene 5 electrones de valencia. Tres forman enlaces, así que queda un par libre: 3 grupos y 1 par libre.`], { charts: ['shapes'], table: 'valence' }),
  polarity: guide(
    ['Subtract the electronegativities. Under 0.5 there is no pull', 'From 0.5 up, the pull goes to the higher number', 'Equal pulls on every side cancel: nonpolar', 'Lone pairs on the center, or different outer atoms, usually leave it polar'],
    ['Resta las electronegatividades. Con menos de 0.5 no hay jalón', 'Desde 0.5, el jalón va hacia el número mayor', 'Los jalones iguales en todos los lados se cancelan: no polar', 'Los pares libres en el centro, o átomos de afuera distintos, casi siempre la dejan polar'],
    ['SiF4', `${sub('SiF4')}: 3.98 − 1.90 = 2.08, so every bond pulls toward F. Four equal pulls cancel, so the molecule is nonpolar.`, `${sub('SiF4')}: 3.98 − 1.90 = 2.08, así que cada enlace jala hacia F. Cuatro jalones iguales se cancelan: la molécula es no polar.`]),
  covalentNames: guide(
    ['Each prefix gives the number of atoms of its element', 'The first element takes no mono-', 'The second element always takes a prefix'],
    ['Cada prefijo dice cuántos átomos hay de su elemento', 'El primer elemento de la fórmula no lleva mono-', 'El segundo elemento siempre lleva prefijo'],
    ['N2F4', `${sub('N2F4')}: 2 is di and 4 is tetra, so dinitrogen tetrafluoride.`, `${sub('N2F4')}: 2 es di y 4 es tetra, así que tetrafluoruro de dinitrógeno.`], { charts: ['prefixes'] }),

  loseGain: guide(
    ['Compare the charge before and after the arrow', 'Charge goes up: electrons were lost, oxidation', 'Charge goes down: electrons were gained, reduction'],
    ['Compara la carga antes y después de la flecha', 'La carga sube: perdió electrones, oxidación', 'La carga baja: ganó electrones, reducción'],
    ['Ba>Ba^2+', 'Ba → Ba<sup>2+</sup>: 0 to 2+ goes up, so Ba lost 2 electrons. Oxidation.', 'Ba → Ba<sup>2+</sup>: de 0 a 2+ sube, así que Ba perdió 2 electrones. Oxidación.']),
  oxNumbers: guide(
    ['Write the numbers you know from the chart', 'Multiply each by how many atoms there are', 'The total is 0 for a compound, or the charge of the ion. Solve for the one left'],
    ['Escribe los números que conoces de la tabla', 'Multiplica cada uno por la cantidad de átomos', 'El total es 0 en un compuesto, o la carga del ion. Despeja el que falta'],
    ['HClO4', `Cl in ${sub('HClO4')}: +1 + x + 4(−2) = 0, so x = +7.`, `Cl en ${sub('HClO4')}: +1 + x + 4(−2) = 0, así que x = +7.`], { charts: ['oxidation'], table: 'plain' }),
  upDown: guide(
    ['Find the oxidation number of the element on each side of the arrow', 'Up: oxidized. Down: reduced', 'The same on both sides: no change'],
    ['Encuentra el número de oxidación del elemento en cada lado de la flecha', 'Sube: se oxida. Baja: se reduce', 'Igual en los dos lados: sin cambio'],
    ['Ca+Br2>CaBr2', `Ca + ${sub('Br2')} → ${sub('CaBr2')}: Ca goes from 0 to +2, oxidized. Br goes from 0 to −1, reduced.`, `Ca + ${sub('Br2')} → ${sub('CaBr2')}: Ca va de 0 a +2, se oxida. Br va de 0 a −1, se reduce.`], { charts: ['oxidation', 'ionsInside'], table: 'plain' }),
  redoxOrNot: guide(
    ['Look for an element by itself on one side and in a compound on the other: redox', 'None? Compare the oxidation numbers on both sides', 'Nothing changes: not redox'],
    ['Busca un elemento solo en un lado y en un compuesto en el otro: es redox', '¿No hay? Compara los números de oxidación en los dos lados', 'Nada cambia: no es redox'],
    ['LiOH+HBr>LiBr+H2O', `LiOH + HBr → LiBr + ${sub('H2O')}: Li stays +1, O −2, H +1 and Br −1. Not redox.`, `LiOH + HBr → LiBr + ${sub('H2O')}: Li sigue en +1, O en −2, H en +1 y Br en −1. No es redox.`], { charts: ['oxidation', 'ionsInside'], table: 'plain' }),

  molarMass: guide(
    ['Count the atoms of each element. A number outside ( ) multiplies everything inside', 'Multiply each count by the atomic mass', 'Add them up. The unit is g/mol'],
    ['Cuenta los átomos de cada elemento. Un número fuera de ( ) multiplica todo lo de adentro', 'Multiplica cada cantidad por la masa atómica', 'Súmalo todo. La unidad es g/mol'],
    ['Mg3N2', `${sub('Mg3N2')}: 3 × 24 + 2 × 14 = 100 g/mol.`, `${sub('Mg3N2')}: 3 × 24 + 2 × 14 = 100 g/mol.`], { table: 'mass' }),
  gramsMoles: guide(
    ['Look at the unit you have and the unit you want', 'Pick the factor with the unit you have on the bottom and the unit you want on top', 'Multiply by the top and divide by the bottom'],
    ['Mira la unidad que tienes y la que buscas', 'Elige el factor con la unidad que tienes abajo y la que buscas arriba', 'Multiplica por lo de arriba y divide entre lo de abajo'],
    ['Ca', '80 g Ca × (1 mol ÷ 40 g) = 2 mol Ca.', '80 g Ca × (1 mol ÷ 40 g) = 2 mol Ca.'], { charts: ['moles'] }),
  particles: guide(
    ['Find where you start and where you end on the map', 'Each arrow is one factor. Grams to particles takes two', 'The unit you have goes on the bottom of each factor'],
    ['Busca en el mapa dónde empiezas y dónde terminas', 'Cada flecha es un factor. De gramos a partículas son dos', 'La unidad que tienes va abajo en cada factor'],
    ['Ca', '40 g Ca × (1 mol ÷ 40 g) × (6.02 × 10<sup>23</sup> atoms ÷ 1 mol) = 6.02 × 10<sup>23</sup> atoms.', '40 g Ca × (1 mol ÷ 40 g) × (6.02 × 10<sup>23</sup> átomos ÷ 1 mol) = 6.02 × 10<sup>23</sup> átomos.'], { charts: ['moles'] }),
  moleRatio: guide(
    ['Read the two coefficients in the balanced equation. No number means 1', 'What you want goes on top, what you have goes on the bottom', 'Multiply by the top and divide by the bottom'],
    ['Lee los dos coeficientes en la ecuación balanceada. Sin número significa 1', 'Lo que buscas va arriba y lo que tienes va abajo', 'Multiplica por lo de arriba y divide entre lo de abajo'],
    ['2CO+O2>2CO2', `2CO + ${sub('O2')} → 2${sub('CO2')}: 3 mol ${sub('O2')} × (2 mol ${sub('CO2')} ÷ 1 mol ${sub('O2')}) = 6 mol ${sub('CO2')}.`, `2CO + ${sub('O2')} → 2${sub('CO2')}: 3 mol ${sub('O2')} × (2 mol ${sub('CO2')} ÷ 1 mol ${sub('O2')}) = 6 mol ${sub('CO2')}.`]),

  molarity: guide(
    ['Molarity is moles divided by liters', 'Change mL to L first, and grams to moles', 'Pick the factor that leaves only the unit you want'],
    ['La molaridad es moles entre litros', 'Primero cambia mL a L, y gramos a moles', 'Elige el factor que deja solo la unidad que buscas'],
    ['LiCl', '3 mol LiCl in 2 L of solution: 3 mol ÷ 2 L = 1.5 M.', '3 mol de LiCl en 2 L de solución: 3 mol ÷ 2 L = 1.5 M.'], { charts: ['liters'] }),
  dilution: guide(
    ['Find the total volume after the water goes in', 'More volume means a lower molarity, so the smaller volume goes on top', 'Looking for a volume? Put the larger molarity on top to get the total, or the smaller one to get the stock'],
    ['Encuentra el volumen total después de agregar el agua', 'Más volumen da menor molaridad, así que el volumen menor va arriba', '¿Buscas un volumen? Pon arriba la molaridad mayor para el total, o la menor para la solución madre'],
    ['LiCl', '40 mL of 5 M LiCl diluted to 200 mL: 5 M × (40 mL ÷ 200 mL) = 1 M.', '40 mL de LiCl 5 M diluidos a 200 mL: 5 M × (40 mL ÷ 200 mL) = 1 M.'], { charts: ['dilute'] }),
  solubility: guide(
    ['Open the graph', 'Go up from the temperature to the curve, then left to read the grams', 'Compare that with the grams on the card'],
    ['Abre la gráfica', 'Sube desde la temperatura hasta la curva y ve a la izquierda para leer los gramos', 'Compáralos con los gramos de la tarjeta'],
    ['sugar', 'If the curve says 50 g and 30 g are dissolved, more could dissolve: unsaturated.', 'Si la curva dice 50 g y hay 30 g disueltos, todavía cabe más: no saturada.'], { charts: ['curve'] }),
  phScale: guide(
    ['Read the question first. It changes with each tray', 'Most acids here start with H or end in COOH. Most bases end in OH, and NH<sub>3</sub> is a base', 'Strong acid: write the molarity as a power of 10. The exponent without its sign is the pH', 'Strong base: that number is the pOH, and pH = 14 − pOH'],
    ['Primero lee la pregunta. Cambia en cada bandeja', 'Aquí casi todos los ácidos empiezan con H o terminan en COOH. Casi todas las bases terminan en OH, y NH<sub>3</sub> es una base', 'Ácido fuerte: escribe la molaridad como potencia de 10. El exponente sin su signo es el pH', 'Base fuerte: ese número es el pOH, y pH = 14 − pOH'],
    ['RbOH e6', '0.000001 M = 10<sup>−6</sup> M. For a strong acid the pH is 6. For a strong base the pOH is 6, and the pH is 14 − 6 = 8.', '0.000001 M = 10<sup>−6</sup> M. En un ácido fuerte el pH es 6. En una base fuerte el pOH es 6, y el pH es 14 − 6 = 8.'], { charts: ['ph'] }),

  heatFlow: guide(
    ['Ask where the heat goes: out of the reaction or into it', 'Look for a sign, a side of the equation, or two bond energies', 'Running a reaction backward turns the answer around'],
    ['Pregunta a dónde va el calor: sale de la reacción o entra', 'Busca un signo, un lado de la ecuación o dos energías de enlace', 'Si la reacción va al revés, la respuesta se invierte'],
    ['ice', 'Ice melts in your hand: it takes heat from you, so heat comes in. Endothermic.', 'El hielo se derrite en tu mano: toma calor de ti, así que el calor entra. Endotérmico.'], { charts: ['heat'] }),
  energyHill: guide(
    ['Compare the ends: products lower is exothermic, products higher is endothermic', 'E<sub>a</sub> starts at the reactants and ends at the peak', 'ΔH starts at the reactants and ends at the products', 'A catalyst lowers the peak. Both ends stay where they are'],
    ['Compara los extremos: productos más abajo es exotérmica, productos más arriba es endotérmica', 'E<sub>a</sub> empieza en los reactivos y termina en la cima', 'ΔH empieza en los reactivos y termina en los productos', 'Un catalizador baja la cima. Los dos extremos se quedan donde están'],
    ['40-100-10', 'Reactants at 40 kJ, peak at 100 kJ, products at 10 kJ: E<sub>a</sub> = 100 − 40 = 60 kJ and ΔH = 10 − 40 = −30 kJ.', 'Reactivos en 40 kJ, cima en 100 kJ, productos en 10 kJ: E<sub>a</sub> = 100 − 40 = 60 kJ y ΔH = 10 − 40 = −30 kJ.'], { charts: ['hill'] }),
  fastSlow: guide(
    ['Think about the particles: do they hit more often, or harder?', 'A collision reacts only with enough energy (E<sub>a</sub> or more) and the right orientation', 'More collisions that count means faster'],
    ['Piensa en las partículas: ¿chocan más seguido o con más fuerza?', 'Un choque reacciona solo con suficiente energía (E<sub>a</sub> o más) y la orientación correcta', 'Más choques que sirven significa más rápido'],
    ['flour', 'Flour dust burns faster than a pile of flour: more of it touches the air.', 'El polvo de harina arde más rápido que un montón de harina: hay más en contacto con el aire.'], { charts: ['rate'] }),
  shiftSides: guide(
    ['Find what changed and which side it is on', 'The system moves to undo part of that change', 'For volume, count only the moles of gas (g) on each side. Equal counts: no shift'],
    ['Busca qué cambió y de qué lado está', 'El sistema se mueve para deshacer parte de ese cambio', 'Para el volumen, cuenta solo los moles de gas (g) en cada lado. Si son iguales, no se desplaza'],
    ['2CO+O2>2CO2', `2CO(g) + ${sub('O2')}(g) ⇌ 2${sub('CO2')}(g) + heat. Add ${sub('O2')}: shifts right. Heat it: shifts left. Squeeze it: 3 mol of gas against 2, shifts right.`, `2CO(g) + ${sub('O2')}(g) ⇌ 2${sub('CO2')}(g) + calor. Agrega ${sub('O2')}: va a la derecha. Caliéntalo: va a la izquierda. Comprímelo: 3 mol de gas contra 2, va a la derecha.`], { charts: ['shift'] }),
};

const H = { example: w('Example', 'Ejemplo'), free: w('The clock is stopped. Help costs nothing.', 'El reloj está detenido. La ayuda no cuesta nada.') };

/**
 * The inside of the help card. `marks` are the elements of what is being asked, lit up in the table.
 * `recall` is the part a question asks for from memory, which is left out while that question is up.
 */
export function guideHtml(stage: AnyStageId, marks: readonly string[], lang: Lang, recall: Recall | null = null): string {
  const g = GUIDES[stage];
  return `<ol class="steps">${g.steps[lang].map((s) => `<li>${s}</li>`).join('')}</ol>
    ${(g.charts ?? []).map((c) => CHARTS[c](lang, recall)).join('')}
    ${g.table ? tableHtml(g.table, marks, lang) : ''}
    <div class="example"><p class="over">${H.example[lang]}</p><p>${g.example[lang]}</p></div>
    <p class="how">${H.free[lang]}</p>`;
}
export const tableKind = (stage: AnyStageId): TableKind => GUIDES[stage].table ?? 'plain';

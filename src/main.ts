// The page: menu, heads-up display, cards, input and the frame loop.

import { PARTICLE_COLORS, drawArena, drawMenuScene, drawPortrait, loadArt, louieImage, particleImage, type Ctx, type Pop } from './art.ts';
import { Sfx } from './audio.ts';
import {
  ELEMENTS, STAGES, chargeOnSymbol, chargeText, elementFor, formId, isRadioactive, pickTargets, solve,
  type Lang, type Particle, type StageId, type Target,
} from './chem.ts';
import { GAME_TITLE, LICENSE_URL, TEST_PAGE_MODE } from './config.ts';
import { HarborGame, type Shell } from './harbor.ts';
import { drawHarborScene } from './harborArt.ts';
import { HARBOR } from './harborStrings.ts';
import { InputState, type Action } from './input.ts';
import { icon } from './icons.ts';
import { ALL_COMPOUNDS, HARBOR_STAGES, IONS, compoundName, formulaOf, ionHtml, type HarborStageId } from './ionic.ts';
import { DT, FixedStepClock } from './loop.ts';
import { Louie } from './louie.ts';
import { ALL_FORMS, COATS, GOGGLES, Progress, levelFor, xpFor, type AnyStageId, type Gear, type WorldId } from './progress.ts';
import { HEARTS, Run, type Attempt } from './run.ts';
import { PLAYER, Sim, type SimEvent } from './sim.ts';
import { STRINGS, capital, explain, fill, formName, recipe } from './strings.ts';

const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document): T => root.querySelector<T>(sel)!;
const home = $('#home');
const play = $('#play');
const hud = $('#hud');
const arena = $('#arena');
const canvas = $<HTMLCanvasElement>('#game');
const plan = $('#plan');
const overlay = $('#overlay');
const card = $('#card');
const live = $('#live');
const ctx = canvas.getContext('2d')!;

const PARTICLES = ['p', 'n', 'e'] as const;
const LESSONS: Record<WorldId, { unit: string; pages: string[] }> = {
  atom: { unit: 'unit-1-atomic-structure', pages: ['atomic-structure', 'ions', 'average-atomic-mass'] },
  harbor: { unit: 'unit-3-ionic-bonding', pages: ['valence-electrons-and-predicting-charge', 'binary-compounds', 'ternary-compounds', 'transition-metals'] },
};
const query = new URLSearchParams(location.search);
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const progress = new Progress(storage());
const sfx = new Sfx();
const input = new InputState();
const clock = new FixedStepClock();

const asked = query.get('lang');
let lang: Lang = asked === 'es' || asked === 'en' ? asked : progress.data.lang ?? (navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en');
// A link can open a world directly: ?world=harbor
const askedWorld = query.get('world');
if (askedWorld === 'atom' || askedWorld === 'harbor') progress.data.world = askedWorld;
const s = (): (typeof STRINGS)['en'] => STRINGS[lang];

let sim: Sim | null = null;
let run: Run | null = null;
let stageIndex = 0;
let ticks = 0; // play time of this attempt, over all its targets
let louie = new Louie(0);
let pops: Pop[] = [];
let mode: 'home' | 'play' | 'card' = 'home';
let cheer = false;
let seconds = 0;
/** What Escape does on the open card, or null when the card needs an answer. */
let closeCard: (() => void) | null = null;

// Formatting ----------------------------------------------------------------

const time = (t: number): string => {
  const tenths = Math.round(t * DT * 10);
  const m = Math.floor(tenths / 600);
  return `${m}:${String(Math.floor((tenths % 600) / 10)).padStart(2, '0')}.${tenths % 10}`;
};

/** A nuclide symbol with real sub and sup, and words for screen readers. */
function nuclide(t: Target, numbers = true): string {
  const e = elementFor(t.z)!;
  const said = [formName(t, lang), numbers ? fill(s().massNumber, { n: t.a }) : '', numbers ? fill(s().atomicNumber, { n: t.z }) : '',
    t.charge ? fill(s().charge, { c: chargeText(t.charge) }) : ''].filter(Boolean).join(', ');
  return `<span class="nuclide"><span class="sr">${said}</span><span aria-hidden="true">${
    numbers ? `<span class="nums"><sup>${t.a}</sup><sub>${t.z}</sub></span>` : ''
  }<b>${e.symbol}</b>${t.charge ? `<sup class="chg">${chargeOnSymbol(t.charge)}</sup>` : ''}</span></span>`;
}

const glyph = (k: Particle): string => `<span class="glyph glyph-${k}" aria-hidden="true"></span>`;
const button = (id: string, label: string, kind = ''): string => `<button type="button" id="${id}" class="btn ${kind}">${label}</button>`;
const gearName = (g: Gear): string => `${g.kind === 'coat' ? s().coats : s().goggles} (${s().gear[g.id]!.toLowerCase()})`;

function say(text: string): void {
  live.textContent = '';
  requestAnimationFrame(() => (live.textContent = text));
}

// Menu ----------------------------------------------------------------------

function showHome(focus?: string): void {
  mode = 'home';
  sim = null;
  run = null;
  harbor.leave();
  hud.classList.remove('harbor');
  hideCard();
  play.hidden = true;
  home.hidden = false;
  const { world } = progress.data;
  const isHarbor = world === 'harbor';
  const words = isHarbor ? HARBOR[lang] : s();
  document.title = `${words.mode} | ${GAME_TITLE}`;
  document.documentElement.lang = lang === 'es' ? 'es-MX' : 'en';
  const d = progress.data;
  const level = levelFor(d.xp);
  const [from, to] = [xpFor(level), xpFor(level + 1)];
  const base = `https://zornscience.org${lang === 'es' ? '/es' : ''}/science/chemistry/${LESSONS[world].unit}/`;
  const stages: readonly { id: AnyStageId }[] = isHarbor ? HARBOR_STAGES : STAGES;
  const stageName = (id: AnyStageId): string => (isHarbor ? HARBOR[lang].stageInfo[id as HarborStageId] : s().stageInfo[id as StageId]).name;

  home.innerHTML = `
    <header class="bar">
      <a class="brand" href="https://zornscience.org${lang === 'es' ? '/es/' : '/'}"><img src="./logo.png" alt="" width="34" height="33"><span><b>Zorn</b>Science</span></a>
      <div class="bar-end">
        <div class="seg" role="group" aria-label="${s().language}">
          <button type="button" id="lang-en" lang="en" aria-pressed="${lang === 'en'}">English</button><button type="button" id="lang-es" lang="es" aria-pressed="${lang === 'es'}">Español</button>
        </div>
      </div>
    </header>
    ${import.meta.env.MODE === TEST_PAGE_MODE ? `<p class="test-note">${s().testPage}</p>` : ''}
    <section class="hero">
      <div class="scene"><canvas id="scene" aria-hidden="true"></canvas></div>
      <div class="hero-text"><p class="game-title">${GAME_TITLE}</p><h1>${words.mode}</h1><p>${words.story}</p></div>
    </section>
    <nav class="worlds" aria-label="${s().worlds}">${(['atom', 'harbor'] as const).map((w) =>
      `<button type="button" class="btn world" id="world-${w}" aria-pressed="${w === world}"><b>${w === 'atom' ? s().world : HARBOR[lang].world}</b><span>${w === 'atom' ? s().mode : HARBOR[lang].mode}</span></button>`).join('')}${isHarbor ? button('story', HARBOR[lang].opening, 'quiet') : ''}</nav>
    <section class="stages" aria-labelledby="stages-h">
      <h2 id="stages-h">${s().stages}</h2>
      <ol>${stages.map((st, i) => {
        const best = d.best[st.id];
        return `<li><button type="button" class="stage stage-${i + 1}" id="stage-${i}"><span class="stage-pic">${stagePicture(st.id)}</span><span class="stage-name"><small>${fill(s().stage, { n: i + 1 })}</small><b>${stageName(st.id)}</b><span>${best ? fill(s().best, { t: time(best.ticks) }) : s().bestNone}</span></span></button></li>`;
      }).join('')}</ol>
    </section>
    <div class="lower">
      ${isHarbor ? manifestPanel() : tablePanel()}
      <section class="locker" aria-labelledby="locker-h">
        <h2 id="locker-h">${s().locker}</h2>
        <div class="xp"><b>${fill(s().level, { n: level })}</b><span>${fill(s().xpToGo, { n: to - d.xp, m: level + 1 })}</span>
          <div class="meter"><i style="width:${((d.xp - from) / (to - from)) * 100}%"></i></div></div>
        <div class="fitting"><canvas id="portrait" width="176" height="272" aria-hidden="true"></canvas>
          <div>${([['coat', COATS, d.coat], ['goggles', GOGGLES, d.goggles]] as const).map(([kind, list, on]) => `
            <fieldset><legend>${kind === 'coat' ? s().coats : s().goggles}</legend><div class="swatches">${list.map((g) => {
              const open = level >= g.level;
              return `<button type="button" class="swatch" id="${kind}-${g.id}" ${open ? '' : 'disabled'} aria-pressed="${g.id === on}"><i style="background:${g.colors[0]}"></i>${open ? s().gear[g.id]! : fill(s().locked, { n: g.level })}</button>`;
            }).join('')}</div></fieldset>`).join('')}</div></div>
      </section>
    </div>
    <section class="settings">
      <div class="row">${button('sound', d.sound ? s().soundOn : s().soundOff, 'quiet')}${button('slow', d.slow ? s().slowOn : s().slowOff, 'quiet')}${button('reset', s().reset, 'quiet')}</div>
      <p>${s().slowNote} ${progress.persistent ? s().savedHere : s().notSaved}</p>
      <p class="lessons"><b>${s().lessons}:</b> ${LESSONS[world].pages.map((l, i) => `<a href="${base}${l}/">${words.lessonNames[i]}</a>`).join(' ')}</p>
    </section>
    <footer>ZornScience | <a href="${LICENSE_URL}">CC BY-NC-SA 4.0</a> | <a href="https://zornscience.org">zornscience.org</a></footer>`;

  for (const l of ['en', 'es'] as const) $(`#lang-${l}`).onclick = () => setLang(l, `#lang-${l}`);
  for (const w of ['atom', 'harbor'] as const) {
    $(`#world-${w}`).onclick = () => {
      progress.data.world = w;
      progress.save();
      sfx.play('click');
      showHome(`#world-${w}`);
    };
  }
  stages.forEach((_, i) => ($(`#stage-${i}`).onclick = () => (isHarbor ? harbor.enter(i) : brief(i))));
  if (isHarbor) $('#story').onclick = () => harbor.scene(() => showHome('#story'), '#story');
  else for (const e of ELEMENTS) $(`#el-${e.z}`).onclick = () => showCards(e.z);
  for (const g of [...COATS, ...GOGGLES]) {
    $(`#${g.kind}-${g.id}`).onclick = () => {
      progress.data[g.kind] = g.id;
      progress.save();
      sfx.play('click');
      showHome(`#${g.kind}-${g.id}`);
    };
  }
  $('#sound').onclick = () => {
    toggleSound();
    showHome('#sound');
  };
  $('#slow').onclick = () => {
    progress.data.slow = !progress.data.slow;
    progress.save();
    showHome('#slow');
  };
  $('#reset').onclick = askReset;
  drawHomeArt();
  if (focus) $(focus)?.focus({ preventScroll: true });
}

function tablePanel(): string {
  const forms = new Set(progress.data.forms);
  const restored = new Set(ALL_FORMS.filter((t) => forms.has(formId(t))).map((t) => t.z));
  return `<section class="table" aria-labelledby="table-h">
    <h2 id="table-h">${s().table}</h2>
    <p>${fill(s().tableNote, { n: restored.size, f: forms.size, g: ALL_FORMS.length })} ${s().tableHint}</p>
    <div class="ptable">${ELEMENTS.map((e) => {
      const on = restored.has(e.z);
      const label = fill(on ? s().restored : s().scrambled, { name: capital(e.name[lang]) });
      return `<button type="button" class="cell g${e.col} ${on ? 'on' : ''}" id="el-${e.z}" style="grid-area:${e.row}/${e.col + 1};--tilt:${((e.z * 37) % 17) - 8}deg" aria-label="${label}"><small>${e.z}</small><b>${e.symbol}</b></button>`;
    }).join('')}</div>
  </section>`;
}

/** Every compound whose crate has been opened. */
function manifestPanel(): string {
  const h = HARBOR[lang];
  const got = ALL_COMPOUNDS.filter((c) => progress.data.compounds.includes(c.id));
  return `<section class="table" aria-labelledby="table-h">
    <h2 id="table-h">${h.manifest}</h2>
    <p>${fill(h.manifestNote, { n: got.length, m: ALL_COMPOUNDS.length })} ${got.length ? '' : h.manifestNone}</p>
    <ul class="manifest">${got.map((c) => `<li><b class="formula">${formulaOf(c)}</b><span>${compoundName(c, lang)}</span></li>`).join('')}</ul>
  </section>`;
}

function stagePicture(id: AnyStageId): string {
  const T = (z: number, a: number, charge: number): Target => ({ z, a, charge });
  const e = (t: Target): string => elementFor(t.z)!.symbol;
  const ions = (...ids: string[]): string => ids.map((i) => `<b>${ionHtml(IONS.get(i)!)}</b>`).join('&nbsp;');
  const pictures: Record<AnyStageId, string> = {
    neutral: `${glyph('p')}${glyph('n')}${glyph('e')}`,
    isotopes: `<b>${e(T(6, 14, 0))}-14</b>`,
    ions: `<b>Na<sup>+</sup></b>`,
    symbols: `<span class="nums"><sup>27</sup><sub>13</sub></span><b>Al<sup>3+</sup></b>`,
    equal: ions('Na', 'Cl'),
    ratio: '<b>MgCl<sub>2</sub></b>',
    poly: ions('NO3'),
    metals: ions('Fe3'),
  };
  return `<span aria-hidden="true">${pictures[id]}</span>`;
}

function drawHomeArt(): void {
  const scene = document.querySelector<HTMLCanvasElement>('#scene');
  if (!scene || home.hidden) return;
  const { clientWidth: w, clientHeight: h } = scene.parentElement!;
  if (!w || !h) return;
  // Whole-number enlargement in screen pixels, so every art pixel is the same size.
  const k = Math.max(1, Math.round((h * devicePixelRatio) / 118));
  scene.width = Math.ceil((w * devicePixelRatio) / k);
  scene.height = Math.ceil((h * devicePixelRatio) / k);
  scene.style.width = `${(scene.width * k) / devicePixelRatio}px`;
  scene.style.height = `${(scene.height * k) / devicePixelRatio}px`;
  (progress.data.world === 'harbor' ? drawHarborScene : drawMenuScene)(scene.getContext('2d')!, scene.width, scene.height, progress.data);
  drawPortrait($<HTMLCanvasElement>('#portrait').getContext('2d')!, progress.data);
}

function setLang(l: Lang, focus?: string): void {
  lang = l;
  progress.data.lang = l;
  progress.save();
  if (mode === 'home') showHome(focus);
}

function toggleSound(): void {
  progress.data.sound = !progress.data.sound;
  progress.save();
  sfx.set(progress.data.sound);
  if (progress.data.sound) setTimeout(() => sfx.play('click'), 60);
}

// Cards ---------------------------------------------------------------------

function showCard(html: string, buttons: Record<string, () => void>, options: { tone?: string; escape?: () => void } = {}): void {
  input.clearAll();
  card.className = options.tone ?? '';
  card.innerHTML = html;
  overlay.hidden = false;
  home.inert = play.inert = true;
  closeCard = options.escape ?? null;
  // A key or thumb still down from play must not press the new card's button.
  const opened = performance.now();
  for (const [id, act] of Object.entries(buttons)) {
    $(`#${id}`, card).onclick = () => {
      if (performance.now() - opened < 350) return;
      sfx.play('click');
      act();
    };
  }
  card.scrollTop = 0;
  (card.querySelector<HTMLElement>('.main') ?? card).focus({ preventScroll: true });
}

function hideCard(): void {
  overlay.hidden = true;
  home.inert = play.inert = false;
  card.innerHTML = '';
  closeCard = null;
}

function showCards(z: number): void {
  const e = elementFor(z)!;
  const mine = ALL_FORMS.filter((t) => t.z === z);
  const got = new Set(progress.data.forms);
  const name = lang === 'es' ? e.name.es : capital(e.name.en);
  const back = (): void => {
    hideCard();
    $(`#el-${z}`).focus({ preventScroll: true });
  };
  showCard(
    `<h2 id="card-title">${fill(s().cardsTitle, { name })}</h2>
     <ul class="cards">${mine.map((t) => got.has(formId(t))
       ? `<li class="ecard g${e.col}">${nuclide(t)}<b>${formName(t, lang)}</b><span>${recipe(solve(t), lang)}</span>${isRadioactive(t) ? `<em>${s().radioactive}</em>` : ''}</li>`
       : `<li class="ecard unknown"><span class="nuclide" aria-hidden="true">?</span><span>${s().cardsNone}</span></li>`).join('') || `<li>${s().cardsNone}</li>`}</ul>
     <div class="row">${button('close', s().close, 'main')}</div>`,
    { close: back }, { escape: back },
  );
}

function askReset(): void {
  const back = (): void => {
    hideCard();
    $('#reset').focus({ preventScroll: true });
  };
  showCard(
    `<h2 id="card-title">${s().reset}</h2><p>${s().resetAsk}</p>
     <div class="row">${button('cancel', s().cancel, 'main')}${button('erase', s().resetYes, 'danger')}</div>`,
    { cancel: back, erase: () => { progress.reset(); showHome('#reset'); } },
    { escape: back },
  );
}

function brief(i: number): void {
  const stage = STAGES[i]!;
  const info = s().stageInfo[stage.id];
  showCard(
    `<p class="over">${fill(s().stage, { n: i + 1 })}</p><h2 id="card-title">${info.name}</h2>
     <p class="lead">${info.goal}</p>
     <ul class="rules">${info.rules.map((r) => `<li>${r}</li>`).join('')}</ul>
     <p>${info.tip}</p><p class="how how-keys">${s().keys}</p><p class="how how-touch">${s().touch}</p>
     <div class="row">${button('go', s().start, 'main')}${button('back', s().home)}</div>`,
    { go: () => startStage(i), back: () => showHome(`#stage-${i}`) },
    { escape: () => showHome(`#stage-${i}`) },
  );
}

// Play ----------------------------------------------------------------------

function startStage(i: number): void {
  stageIndex = i;
  const stage = STAGES[i]!;
  const rng = Math.random;
  run = new Run(stage, pickTargets(stage, rng));
  ticks = 0;
  hideCard();
  const size = openPlay();
  buildHud();
  sim = new Sim(stage, run.target, size.w, size.h, rng, progress.data.slow ? 0.6 : 1);
  louie = new Louie(sim.x + PLAYER.w / 2 - sim.facing * 34);
  beginTarget();
}

/** Swap the menu for the arena. Returns the arena's size. */
function openPlay(): { w: number; h: number } {
  home.hidden = true;
  play.hidden = false;
  scrollTo(0, 0);
  return arenaSize();
}

function beginTarget(): void {
  sim!.setTarget(run!.target);
  pops = [];
  cheer = false;
  showTarget();
  layout();
  resume();
  const start = formName(run!.target, lang);
  say(`${s().build}: ${start}. ${s().plan}`);
}

function resume(): void {
  hideCard();
  mode = 'play';
  clock.reset();
  input.clearAll();
  updateHud();
  canvas.focus({ preventScroll: true });
}

function buildHud(): void {
  hud.innerHTML = `
    <div id="target"></div>
    <div id="counters">${PARTICLES.map((k, i) => `<button type="button" class="counter" id="toss-${k}" style="--c:${PARTICLE_COLORS[k].base}">${glyph(k)}<b id="count-${k}">0</b><span class="minus" aria-hidden="true">−1</span><kbd aria-hidden="true">${i + 1}</kbd></button>`).join('')}
      <button type="button" class="btn go" id="check" aria-label="${s().checkLabel}">${s().check}</button></div>
    ${statusHtml()}`;
  for (const k of PARTICLES) $(`#toss-${k}`).onclick = () => toss(k);
  $('#check').onclick = checkAtom;
  $('#pause').onclick = pause;
  canvas.setAttribute('aria-label', s().rotate);
  for (const pad of document.querySelectorAll<HTMLElement>('[data-pad]')) pad.setAttribute('aria-label', s()[pad.dataset.pad as Action]);
}

const statusHtml = (): string => `<div id="status"><span id="hearts" role="img"></span><span id="streak"></span><span id="clock"></span><span id="rival"></span>
      <button type="button" class="btn icon" id="pause" aria-label="${s().pause}">${icon('pause')}</button></div>`;

function showTarget(): void {
  const t = run!.target;
  const e = elementFor(t.z)!;
  const id = run!.stage.id;
  const tile = `<span class="tile g${e.col}"><small>${e.z}</small><b>${e.symbol}</b></span>`;
  const [pic, name, note] = {
    neutral: [tile, formName(t, lang), `${fill(s().atomicNumber, { n: t.z })}, ${fill(s().massNumber, { n: t.a }).toLowerCase()}. ${s().neutral}.`],
    isotopes: [tile, formName(t, lang), `${s().neutral}.`],
    ions: [tile, `${nuclide(t, false)}`, `${formName(t, lang)}. ${fill(s().charge, { c: chargeText(t.charge) })}.`],
    symbols: ['', nuclide(t), t.charge ? '' : `${s().neutral}.`],
  }[id] as [string, string, string];
  $('#target').innerHTML = `${pic}<div><p class="over">${s().build} ${run!.index + 1}/${run!.targets.length}</p><h2>${name}</h2>${note ? `<p>${note}</p>` : ''}</div>`;
}

function updateHud(): void {
  if (harbor.sim) return harbor.updateHud();
  if (!sim || !run) return;
  for (const k of PARTICLES) {
    const n = sim.counts[k];
    const locked = sim.locked && k !== 'e';
    const counter = $<HTMLButtonElement>(`#toss-${k}`);
    set($(`#count-${k}`), String(n));
    const label = locked ? fill(s().nucleusLocked, { n, what: s().particles[k] }) : fill(s().toss, { n, what: s().one[k] });
    if (counter.getAttribute('aria-label') !== label) counter.setAttribute('aria-label', label);
    counter.disabled = locked || n === 0;
    counter.classList.toggle('locked', locked);
  }
  updateStatus(run, ticks, sim.started, s().plan);
}

/** Hearts, streak, clock and rival time, and the note shown before the first move. */
function updateStatus(run: Attempt<{ id: AnyStageId }, unknown>, ticks: number, started: boolean, planText: string): void {
  const hearts = $('#hearts');
  const label = fill(s().hearts, { n: run.hearts });
  if (hearts.getAttribute('aria-label') !== label) {
    hearts.setAttribute('aria-label', label);
    hearts.innerHTML = Array.from({ length: HEARTS }, (_, i) =>
      icon('heart', i < run.hearts ? '' : 'gone')).join('');
  }
  set($('#streak'), run.streak > 1 ? fill(s().streak, { n: run.streak }) : '');
  set($('#clock'), time(ticks).slice(0, -2));
  const best = progress.data.best[run.stage.id];
  set($('#rival'), best && !progress.data.slow ? `${s().rival} ${time(best.splits[run.index]!).slice(0, -2)}` : '');
  plan.hidden = started;
  if (!started) set(plan, planText);
}

const set = (node: HTMLElement, text: string): void => {
  if (node.textContent !== text) node.textContent = text;
};

function toss(k: Particle): void {
  if (mode !== 'play' || !sim?.toss(k)) return;
  sfx.play('toss');
  updateHud();
}

function pop(text: string, color: string, x: number, y: number): void {
  pops.push({ text, color, x, y, age: 0 });
  if (pops.length > 5) pops.shift();
}

function onEvent(e: SimEvent): void {
  switch (e.kind) {
    case 'catch':
      pop(`+${e.n}`, PARTICLE_COLORS[e.type].hi, e.x, e.y);
      sfx.play(e.type);
      bump(`#toss-${e.type}`);
      break;
    case 'locked':
      pop(e.type === 'p' ? s().lockedPop : s().lockedPopN, '#ffe14d', e.x, e.y);
      sfx.play('locked');
      break;
    case 'spark':
      if (e.lost) pop(s().lostE, PARTICLE_COLORS.e.hi, e.x, e.y - 20);
      sfx.play('spark');
      bump('#toss-e');
      break;
    case 'jump':
      sfx.play('jump');
      break;
    case 'drop':
      break;
  }
}

function bump(sel: string): void {
  const node = $(sel);
  node.classList.remove('bump');
  void node.offsetWidth;
  node.classList.add('bump');
}

const soundButton = (): string => button('psound', progress.data.sound ? s().soundOn : s().soundOff);
const soundAction = {
  psound: (): void => {
    toggleSound();
    $('#psound').textContent = progress.data.sound ? s().soundOn : s().soundOff;
  },
};

function pause(): void {
  if (harbor.sim) return harbor.pause();
  if (mode !== 'play' || !run) return;
  mode = 'card';
  const t = run.target;
  const info = s().stageInfo[run.stage.id];
  showCard(
    `<h2 id="card-title">${s().paused}</h2><p class="lead">${s().build}: ${run.stage.id === 'symbols' ? nuclide(t) : formName(t, lang)}</p>
     <ul class="rules">${info.rules.map((r) => `<li>${r}</li>`).join('')}</ul>
     <div class="row">${button('resume', s().resume, 'main')}${button('restart', s().restart)}${soundButton()}${button('quit', s().home)}</div>`,
    {
      resume,
      restart: () => startStage(stageIndex),
      ...soundAction,
      quit: () => showHome(`#stage-${stageIndex}`),
    },
    { escape: resume },
  );
}

function checkAtom(): void {
  if (mode !== 'play' || !sim || !run) return;
  mode = 'card';
  const t = run.target;
  const have = { ...sim.counts };
  const result = run.check(have, ticks);
  const table = (bad: readonly Particle[]): string =>
    `<ul class="tally">${PARTICLES.map((k) => `<li class="${bad.includes(k) ? 'bad' : 'good'}">${glyph(k)}<b>${have[k]}</b><span>${have[k] === 1 ? s().one[k] : s().particles[k]}</span></li>`).join('')}</ul>`;

  if (!result.ok) {
    sfx.play('wrong');
    sfx.play('bark', 0.45);
    const why = explain(t, have, result.mistake!, lang, run.misses > 1);
    if (run.over) return stageOver(why, table(result.wrong));
    updateHud();
    showCard(
      `${withLouie(s().notYet, 'hint', true)}${table(result.wrong)}
       <div class="why"><p class="over">${s().louieHint}</p>${why.map(line).join('')}</div>
       <p>${fill(s().heartLost, { n: run.hearts })}</p>
       <div class="row">${button('fix', s().fix, 'main')}</div>`,
      { fix: resume }, { tone: 'bad', escape: resume },
    );
    return;
  }

  cheer = true;
  sfx.play('right');
  if (run.streak > 1) sfx.play('bark', 0.6);
  updateHud();
  const fresh = progress.collect(t);
  const e = elementFor(t.z)!;
  const kind = t.charge > 0 ? ` (${s().cation})` : t.charge < 0 ? ` (${s().anion})` : '';
  const go = (): void => {
    if (run!.last) {
      const i = stageIndex;
      return stageClear(run!, ticks, s().stageInfo[run!.stage.id].name, STAGES[i + 1] ? () => brief(i + 1) : null, () => startStage(i), `#stage-${i}`);
    }
    run!.next();
    beginTarget();
  };
  showCard(
    `${withLouie(t.charge ? s().builtIon : s().built, 'bark', run.streak > 1)}
     <div class="ecard big g${e.col}">${fresh ? `<strong>${s().newCard}</strong>` : ''}${nuclide(t)}<b>${formName(t, lang)}${kind}</b><span>${recipe(have, lang)}</span>${isRadioactive(t) ? `<em>${s().radioactive}</em>` : ''}</div>
     ${gainHtml(run, ticks, result.xp)}
     <div class="row">${button('next', run.last ? s().results : s().next, 'main')}</div>`,
    { next: go }, { tone: 'good' },
  );
}

/** Save a right answer's XP, and say what it brought. */
function gainHtml(run: Attempt<{ id: AnyStageId }, unknown>, ticks: number, xp: number): string {
  progress.streak(run.bestStreak);
  const gained = progress.addXp(xp);
  const best = progress.data.best[run.stage.id];
  let versus = '';
  if (best && !progress.data.slow) {
    const gap = (ticks - best.splits[run.index]!) * DT;
    versus = `<p class="${gap <= 0 ? 'ahead' : 'behind'}">${fill(gap <= 0 ? s().ahead : s().behind, { t: Math.abs(gap).toFixed(1) })}</p>`;
  }
  return `<p class="gain">${fill(s().xpGained, { n: xp })}${run.streak > 1 ? ` · ${fill(s().streak, { n: run.streak })}` : ''}</p>${versus}${levelUp(gained)}`;
}

/** One line of a hint. A sum such as 16 + 2 = 18 is kept on one line of the screen. */
const line = (text: string): string => `<p>${text.replace(/(\d) ([−+=×]) (?=\d)/g, '$1\u00a0$2\u00a0')}</p>`;

/** A card's title with Louie next to it. */
const withLouie = (title: string, pose: 'hint' | 'bark', bark: boolean): string =>
  `<div class="top"><h2 id="card-title">${title}</h2><span class="louie">${bark ? `<span class="woof" aria-hidden="true">${s().woof}</span>` : ''}<img src="${louieImage(pose)}" width="88" height="60" alt="${pose === 'hint' ? s().louieHint : s().louieHappy}"></span></div>`;

function levelUp(g: { from: number; to: number; unlocked: Gear[] }): string {
  if (g.to === g.from) return '';
  setTimeout(() => sfx.play('level'), 550);
  return `<p class="levelup"><b>${fill(s().levelUp, { n: g.to })}</b>${g.unlocked.length ? ` ${fill(s().unlocked, { x: g.unlocked.map(gearName).join(', ') })}` : ''}</p>`;
}

function stageOver(why: string[], table: string): void {
  const t = run!.target;
  const again = (): void => startStage(stageIndex);
  showCard(
    `${withLouie(s().stageOver, 'hint', false)}${table}
     <div class="why">${why.map(line).join('')}</div>
     <p>${fill(s().stageOverNote, { x: recipe(solve(t), lang) })}</p>
     <div class="row">${button('again', s().again, 'main')}${button('quit', s().home)}</div>`,
    { again, quit: () => showHome(`#stage-${stageIndex}`) }, { tone: 'bad' },
  );
}

function stageClear(r: Attempt<{ id: AnyStageId }, unknown>, ticks: number, name: string, next: (() => void) | null, again: () => void, focus: string): void {
  mode = 'card';
  const timed = !progress.data.slow;
  const old = progress.data.best[r.stage.id];
  const isBest = progress.finish(r.stage.id, { ticks, splits: r.splits, score: r.score }, timed);
  showCard(
    `<h2 id="card-title">${s().stageClear}</h2><p class="lead">${name}</p>
     <p class="bigtime">${time(ticks)}</p>
     <p class="${isBest ? 'ahead' : ''}">${!timed ? s().slowRun : isBest ? s().newBest : fill(s().rivalTime, { t: time(old!.ticks) })}</p>
     <ul class="facts"><li>${fill(s().firstTry, { n: r.firstTry, m: r.targets.length })}</li><li>${fill(s().bestStreak, { n: r.bestStreak })}</li><li>${fill(s().score, { n: r.score })}</li><li>${fill(s().xpGained, { n: r.xp })}</li></ul>
     <div class="row">${next ? button('onward', s().nextStage, 'main') : ''}${button('again', s().again, next ? '' : 'main')}${button('quit', s().home)}</div>`,
    {
      ...(next ? { onward: next } : {}),
      again,
      quit: () => showHome(focus),
    },
    { tone: 'good' },
  );
}

// Size and frames -----------------------------------------------------------

/** Wide screens get a 480 x 270 arena. Upright phones get a narrower, taller one, so nothing shrinks. */
function arenaSize(): { w: number; h: number } {
  const { clientWidth: w, clientHeight: h } = arena;
  if (!w || !h || w / h > 1.25) return { w: 480, h: 270 };
  return { w: 300, h: Math.round(Math.max(230, Math.min(340, (300 * h) / w))) };
}

function layout(): void {
  if (play.hidden || !(sim || harbor.sim)) return drawHomeArt();
  const size = arenaSize();
  if (sim && (size.w !== sim.w || size.h !== sim.h)) sim.resize(size.w, size.h);
  const fit = Math.min(arena.clientWidth / size.w, arena.clientHeight / size.h);
  canvas.width = size.w;
  canvas.height = size.h;
  canvas.style.width = `${Math.floor(size.w * fit)}px`;
  canvas.style.height = `${Math.floor(size.h * fit)}px`;
  harbor.resize(size, fit);
  draw();
}

function draw(): void {
  if (harbor.sim) return harbor.draw();
  if (!sim) return;
  const d = progress.data;
  drawArena(ctx as Ctx, sim, { coat: d.coat, goggles: d.goggles, time: calmQuery.matches ? 0 : seconds, calm: calmQuery.matches, pops, cheer, louie });
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  if (!(sim || harbor.sim) || play.hidden) return;
  if (mode === 'play') {
    const steps = clock.advance(now);
    for (let i = 0; i < steps; i++) step();
    if (steps === 0) return;
    updateHud();
  } else if (harbor.sim ? !harbor.animating : !cheer) return;
  else if (!calmQuery.matches) seconds += 1 / 60;
  else return;
  draw();
}

function step(): void {
  if (harbor.sim) return harbor.step(input.sample());
  if (!sim) return;
  const before = sim.ticks;
  sim.step(input.sample());
  ticks += sim.ticks - before;
  seconds += DT;
  louie.step(sim.x + PLAYER.w / 2, sim.facing, sim.w, DT);
  for (const p of pops) p.age += DT;
  pops = pops.filter((p) => p.age < 1.1);
  for (const e of sim.events.splice(0)) onEvent(e);
}

// Input ---------------------------------------------------------------------

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape' && !overlay.hidden) {
    closeCard?.();
    return;
  }
  if (!overlay.hidden) {
    trapTab(e);
    return;
  }
  if (e.code === 'KeyM' && !e.repeat) {
    toggleSound();
    if (mode === 'home') showHome('#sound');
    return;
  }
  if (mode !== 'play') return;
  const onButton = (e.target as HTMLElement).closest?.('button');
  if (onButton && (e.code === 'Space' || e.code === 'Enter')) return; // the focused button takes it
  if (input.keyDown(e.code, e.repeat)) {
    e.preventDefault();
    return;
  }
  if (e.repeat) return;
  if (harbor.sim) {
    if (e.code === 'Enter' || e.code === 'NumpadEnter') e.preventDefault(); // as below
    harbor.key(e.code);
    return;
  }
  const digit = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code.replace('Numpad', 'Digit'));
  if (digit >= 0) toss(PARTICLES[digit]!);
  else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
    e.preventDefault(); // or the new card's button would be pressed by this same key
    checkAtom();
  } else if (e.code === 'KeyP' || e.code === 'Escape') pause();
});
addEventListener('keyup', (e) => input.keyUp(e.code));

/** Keep Tab inside the open card. */
function trapTab(e: KeyboardEvent): void {
  if (e.key !== 'Tab') return;
  const items = [...card.querySelectorAll<HTMLElement>('button, a')];
  const [first, last] = [items[0], items[items.length - 1]];
  const at = document.activeElement;
  if (e.shiftKey ? at === first || at === card : at === last) {
    e.preventDefault();
    (e.shiftKey ? last : first)?.focus();
  }
}

// After a mouse or finger press the arena takes the keys back.
play.addEventListener('click', (e) => {
  if (e.detail > 0 && mode === 'play') canvas.focus({ preventScroll: true });
});

const pads = $('#pads');
const padAt = (e: PointerEvent): Action | undefined =>
  document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-pad]')?.dataset.pad as Action | undefined;
const lightPads = (): void => {
  for (const p of pads.querySelectorAll<HTMLElement>('[data-pad]')) p.classList.toggle('down', input.isHeld(p.dataset.pad as Action));
};
pads.addEventListener('pointerdown', (e) => {
  const action = padAt(e);
  if (!action || mode !== 'play') return;
  e.preventDefault();
  pads.setPointerCapture(e.pointerId);
  input.pointerDown(e.pointerId, action);
  lightPads();
});
pads.addEventListener('pointermove', (e) => {
  const action = padAt(e);
  // One thumb can slide between left and right.
  if (action && action !== 'jump') input.pointerMove(e.pointerId, action);
  lightPads();
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
  pads.addEventListener(type, (e) => {
    input.pointerUp((e as PointerEvent).pointerId);
    lightPads();
  });
}
pads.addEventListener('contextmenu', (e) => e.preventDefault());

// The touch buttons appear on touch screens, and on any device once a finger is used.
const showPads = (): void => {
  if (document.body.classList.contains('touch')) return;
  document.body.classList.add('touch');
  layout();
};
if (matchMedia('(pointer: coarse)').matches) showPads();
addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') showPads();
}, true);

addEventListener('blur', () => input.clearAll());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
new ResizeObserver(() => layout()).observe(arena);
addEventListener('resize', layout);

// The browser only lets sound start from a press, so a saved "on" waits for the first one.
const wake = (): void => {
  if (progress.data.sound) sfx.set(true);
};
addEventListener('pointerdown', wake, { once: true });
addEventListener('keydown', wake, { once: true });

// Worlds --------------------------------------------------------------------

const shell: Shell = {
  lang: () => lang, s, progress, sfx, canvas, ctx, hud,
  calm: () => calmQuery.matches,
  mode: () => mode,
  setMode: (m) => (mode = m),
  resume, openPlay, layout, showHome, showCard, hideCard, button, withLouie, line, say, soundButton, soundAction, statusHtml, updateStatus, gainHtml, stageClear,
};
const harbor = new HarborGame(shell, $('#labels'));

void loadArt().then(() => {
  for (const k of PARTICLES) document.documentElement.style.setProperty(`--${k}`, `url(${particleImage(k)})`);
  for (const pad of document.querySelectorAll<HTMLElement>('[data-pad]')) pad.innerHTML = icon(pad.dataset.pad as Action);
  showHome();
  requestAnimationFrame(frame);
});

// Kept on the device after the first visit, so the game opens without a connection and can be installed.
if (import.meta.env.PROD) navigator.serviceWorker?.register('./sw.js').catch(() => undefined);

// The browser check's own build (npm run build:check) can see the arena. The published build cannot.
if (import.meta.env.MODE === 'check') {
  void import('../tests/bot.ts').then(({ botInput, harborInput }) => {
    Object.assign(window, { rangers: { botInput, harborInput, get sim() { return sim; }, get run() { return run; }, get harbor() { return harbor; }, get mode() { return mode; } } });
  });
}

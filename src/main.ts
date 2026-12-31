// The page: menu, heads-up display, cards, input and the frame loop.

import { BURST_SECONDS, PARTICLE_COLORS, drawArena, drawMenuScene, drawPortrait, loadArt, louieImage, particleImage, type Burst, type Ctx, type Pop } from './art.ts';
import { atomCall } from './calls.ts';
import { BARK_WAIT, CARD_WAIT, GOLD_PITCH, Sfx } from './audio.ts';
import { FIRST_TICK, tickGap } from './judge.ts';
import { assignedCode, readAssigned } from './assigned.ts';
import { ALL_STAGES, isRestored, today, needsTuneUp, restoredWorlds, stagesOf, worldOf } from './battle.ts';
import { MACHINE, drawMachine, drawStory } from './battleArt.ts';
import { BattleGame, DAILY_BONUS } from './battleGame.ts';
import { BayGame } from './bay.ts';
import {
  ELEMENTS, STAGES, chargeOnSymbol, chargeText, elementFor, formId, isRadioactive, pickTargets, solve,
  type Lang, type Particle, type StageId, type Target,
} from './chem.ts';
import { GAME_TITLE, LICENSE_URL, TEST_PAGE_MODE } from './config.ts';
import { CASUAL } from './casualStrings.ts';
import { CLOSET, PARTNER_CHOICES, missedStages } from './closet.ts';
import { factFor } from './facts.ts';
import { ForestGame } from './forest.ts';
import { GOALS } from './goals.ts';
import { elementLine, guideHtml, tableKind } from './guide.ts';
import { HarborGame } from './harbor.ts';
import { HeightsGame } from './heights.ts';
import { InputState, type Action } from './input.ts';
import { icon } from './icons.ts';
import { DT, FixedStepClock } from './loop.ts';
import { LOUIE_FOLLOW_GAP, LOUIE_SIZE, Louie, wearLouie } from './louie.ts';
import { Music, TRACKS, type Track } from './music.ts';
import { ALL_FORMS, COATS_BY_LEVEL, Progress, levelFor, xpFor, type Gear } from './progress.ts';
import { PARTNER_PARTS, closetHtml, factHtml, factList, nudgeHtml, partnerHtml, picksHtml, quipHtml, skillPage, teachPage, type Names } from './pages.ts';
import { QUEST } from './questStrings.ts';
import { REGISTRY, WORLDS, type AnyStageId, type WorldId } from './registry.ts';
import { MinesGame } from './mines.ts';
import { RidgeGame } from './ridge.ts';
import { squares, DAILY_ROUNDS, QUICK_ROUNDS, readChallenge, type Solo } from './rounds.ts';
import { RoundsGame, address, copyText } from './roundsGame.ts';
import { HEARTS, Run, type Attempt } from './run.ts';
import { makeCode, mergeCode, readCode } from './saveCode.ts';
import { PLAYER, Sim, type SimEvent } from './sim.ts';
import { SparkGame } from './spark.ts';
import { SCENES, STORY, bossName, milestones, type SceneId } from './story.ts';
import { STRINGS, capital, fill, formName, recipe, some, tooMany } from './strings.ts';
import { TEACHER } from './teacherStrings.ts';
import { VolcanoGame } from './volcano.ts';
import { askCall, controlsHtml, missionHtml, openCall, riskHtml, single, talkHtml, type Playable, type Shell, type Standing, type World } from './world.ts';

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
const help = $('#help');
const guide = $('#guide');
const ctx = canvas.getContext('2d')!;

const PARTICLES = ['p', 'n', 'e'] as const;
const ATOM_LESSONS = { unit: 'unit-1-atomic-structure', pages: ['atomic-structure', 'ions', 'average-atomic-mass'] };
const query = new URLSearchParams(location.search);
/** The skills of a teacher's link (?set=t...), kept on the menu while this page is open. */
let assigned: AnyStageId[] | null = readAssigned(query.get('set') ?? '');
/** The skills picked on the teacher's page. */
let teachPicks: AnyStageId[] = [];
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
const music = new Music();
const input = new InputState();
const clock = new FixedStepClock();

const asked = query.get('lang');
let lang: Lang = asked === 'es' || asked === 'en' ? asked : progress.data.lang ?? (navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en');
// A link can open a world directly: ?world=ridge
progress.data.world = WORLDS.find((w) => w === query.get('world')) ?? progress.data.world;
const s = (): (typeof STRINGS)['en'] => STRINGS[lang];
const q = (): (typeof QUEST)['en'] => QUEST[lang];
const c = (): (typeof CASUAL)['en'] => CASUAL[lang];

let sim: Sim | null = null;
let run: Run | null = null;
let stageIndex = 0;
let ticks = 0; // play time of this attempt, over all its targets
let louie = new Louie(0);
let pops: Pop[] = [];
let bursts: Burst[] = [];
/** Right catches in a row since the last mistake. */
let combo = 0;
/** Set by the first catch of a stage. Until then the strip shows the controls. */
let played = false;
let mode: 'home' | 'play' | 'card' = 'home';
/** Set while Atom City runs one round of a mixed run. */
let solo: Solo | null = null;
/** The very first atom: each step is explained as it comes up, with no card before it. */
let coaching = false;
/** A fact about the card that just turned gold, for the card that comes next. */
let fact = '';
/** The screen of the menu that is open. */
let page: 'menu' | 'skills' | 'cards' | 'locker' | 'teach' = 'menu';
/** The topics of the next class battle. */
let classTopics: WorldId[] = [];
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
const gearName = (g: Gear): string => `${s().coats} (${s().gear[g.id]!.toLowerCase()})`;

function say(text: string): void {
  live.textContent = '';
  requestAnimationFrame(() => (live.textContent = text));
}

/** The world or battle being played, or null for Atom City, which this file runs itself. */
const visiting = (): Playable | null => Object.values(guests).find((g) => g.sim) ?? (battle.sim ? battle : null);
const wordsOf = (w: WorldId) => (w === 'atom' ? s() : guests[w].h);

// Menu ----------------------------------------------------------------------

const names = (): Names => ({ lang, world: (w) => wordsOf(w).world, stage: (id) => (wordsOf(worldOf(id)).stageInfo as Record<string, { name: string }>)[id]!.name });

/** Take every simulation off the page. */
function clearArena(): void {
  sim = null;
  run = null;
  solo = null;
  coaching = false;
  fact = '';
  for (const g of Object.values(guests)) g.leave();
  battle.leave();
  hud.className = '';
}

function openHome(): void {
  mode = 'home';
  music.play('map');
  clearArena();
  hideCard();
  play.hidden = true;
  home.hidden = false;
  document.documentElement.lang = lang === 'es' ? 'es-MX' : 'en';
  wearLouie(progress.data.wear);
}

const topBar = (): string => `
    <header class="bar">
      <a class="brand" href="https://zornscience.org${lang === 'es' ? '/es/' : '/'}"><img src="./logo.png" alt="" width="34" height="33"><span><b>Zorn</b>Science</span></a>
      <div class="bar-end">
        <div class="seg" role="group" aria-label="${s().language}">
          <button type="button" id="lang-en" lang="en" aria-pressed="${lang === 'en'}">English</button><button type="button" id="lang-es" lang="es" aria-pressed="${lang === 'es'}">Español</button>
        </div>
      </div>
    </header>`;
const wireLang = (): void => {
  for (const l of ['en', 'es'] as const) $(`#lang-${l}`).onclick = () => setLang(l, `#lang-${l}`);
};

/** The three ways to play without choosing a stage. They stand right under the picture. */
function modesPanel(): string {
  const d = progress.data;
  const w = c();
  const marks = d.daily.day === today() ? d.daily.marks : '';
  const wide = (id: string, name: string, note: string, kind = ''): string => `<button type="button" class="btn ${kind}" id="${id}">${name}<span>${note}</span></button>`;
  const drawn = d.topics.length ? d.topics.map((t) => wordsOf(t).world).join(', ') : w.mix;
  const t = TEACHER[lang];
  return `<section class="modes" aria-label="${w.modes}">
    ${assigned ? wide('assigned', t.from, fill(t.menuNote[assigned.length === 1 ? 0 : 1]!, { n: assigned.length }), 'main') : ''}
    <div class="mode">${wide('quick', w.quick, d.quickBest ? fill(w.quickBest, { n: d.quickBest }) : fill(w.quickNote, { n: QUICK_ROUNDS }), assigned ? '' : 'main')}<button type="button" class="btn small" id="topics"><b>${w.topics}:</b> ${drawn}</button></div>
    ${wide('daily', w.daily, marks.length === DAILY_ROUNDS ? fill(w.dailyDone, { x: squares(marks) }) : marks ? fill(w.dailyResume, { n: marks.length }) : w.dailyNote)}
    ${wide('class', w.classBattle, w.classNote)}
  </section>
  <nav class="links" aria-label="${s().home}">${button('open-skills', w.skills)}${button('open-cards', w.cards)}${button('open-locker', s().locker)}</nav>`;
}

function showHome(focus?: string): void {
  openHome();
  page = 'menu';
  const { world } = progress.data;
  const words = wordsOf(world);
  const guest = world === 'atom' ? null : guests[world];
  document.title = `${words.mode} | ${GAME_TITLE}`;
  const d = progress.data;
  const lessons = guest?.lessons ?? ATOM_LESSONS;
  const base = `https://zornscience.org${lang === 'es' ? '/es' : ''}/science/chemistry/${lessons.unit}/`;
  const stages: readonly { id: AnyStageId }[] = REGISTRY[world].stages;
  const stageInfo: Partial<Record<AnyStageId, { name: string }>> = words.stageInfo;

  home.innerHTML = `${topBar()}
    ${import.meta.env.MODE === TEST_PAGE_MODE ? `<p class="test-note">${s().testPage}</p>` : ''}
    <section class="hero">
      <div class="scene"><canvas id="scene" aria-hidden="true"></canvas></div>
      <div class="hero-text"><p class="game-title">${GAME_TITLE}</p><h1>${words.mode}</h1>${playButton(world)}</div>
    </section>
    ${modesPanel()}
    <section class="places" aria-labelledby="places-h"><h2 id="places-h">${c().worlds}</h2><p>${words.story}</p></section>
    <nav class="worlds" aria-label="${s().worlds}">${WORLDS.map((w) =>
      `<button type="button" class="btn world ${isRestored(d, w) ? 'done' : ''}" id="world-${w}" aria-pressed="${w === world}"><b>${wordsOf(w).world}</b><span>${wordsOf(w).mode}</span>${worldMark(w)}</button>`).join('')}${button('story', words.opening, 'quiet')}</nav>
    <section class="stages" aria-labelledby="stages-h">
      <h2 id="stages-h">${s().stages}</h2>
      <ol>${stages.map((st, i) => {
        const best = d.best[st.id];
        return `<li><button type="button" class="stage stage-${i + 1}" id="stage-${i}"><span class="stage-pic"><span aria-hidden="true">${guest ? guest.picture(st.id) : atomPicture(st.id as StageId)}</span></span><span class="stage-name"><small>${fill(s().stage, { n: i + 1 })}</small><b>${stageInfo[st.id]!.name}</b>${d.stars[st.id] ? starsHtml(d.stars[st.id]!) : ''}<span>${best ? fill(s().best, { t: time(best.ticks) }) : s().bestNone}</span>${needsTuneUp(d, st.id) ? `<span class="due"><img src="${louieImage('stand0')}" alt="">${icon('wrench')}<span>${q().tuneUp}</span></span>` : ''}</span></button></li>`;
      }).join('')}</ol>
      <button type="button" class="stage boss" id="boss"><canvas id="boss-pic" width="${MACHINE.w}" height="${MACHINE.h}" aria-hidden="true"></canvas><span><small>${q().boss}</small><b>${bossName(world, lang)}</b>${d.bosses[world] ? starsHtml(d.bosses[world]!) : ''}<span>${d.bosses[world] ? q().bossDone : q().bossOpen}</span></span></button>
    </section>
    ${questPanel()}
    <section class="settings">
      <div class="row">${button('sound', d.sound ? s().soundOn : s().soundOff, 'quiet')}${button('music', d.music ? s().musicOn : s().musicOff, 'quiet')}${button('slow', d.slow ? s().slowOn : s().slowOff, 'quiet')}${button('reset', s().reset, 'quiet')}</div>
      <p>${s().slowNote} ${progress.persistent ? s().savedHere : s().notSaved}</p>
      <div class="row">${button('open-teach', TEACHER[lang].open, 'quiet')}</div>
      <p class="lessons"><b>${s().lessons}:</b> ${lessons.pages.map((l, i) => `<a href="${base}${l}/">${words.lessonNames[i]}</a>`).join(' ')}</p>
    </section>
    <footer>ZornScience | <a href="${LICENSE_URL}">CC BY-NC-SA 4.0</a> | <a href="https://zornscience.org">zornscience.org</a> | ${s().musicCredit} | ${s().soundCredit}</footer>`;

  wireLang();
  for (const w of WORLDS) {
    $(`#world-${w}`).onclick = () => {
      progress.data.world = w;
      progress.save();
      sfx.play('click');
      showHome(`#world-${w}`);
    };
  }
  stages.forEach((_, i) => ($(`#stage-${i}`).onclick = () => (guest ? guest.enter(i) : brief(i))));
  $('#play-next').onclick = () => {
    if (isFresh() && world === 'atom') return firstAtom();
    const { world: w, stage } = upNext(world);
    d.world = w;
    progress.save();
    if (w === 'atom') brief(stage);
    else guests[w].enter(stage);
  };
  $('#quick').onclick = () => rounds.quick();
  if (assigned) $('#assigned').onclick = () => rounds.inviteAssigned(assigned!);
  $('#open-teach').onclick = () => showTeach();
  $('#daily').onclick = () => rounds.daily();
  $('#topics').onclick = () => showTopics();
  $('#class').onclick = () => showClass();
  $('#open-skills').onclick = () => showSkills();
  $('#open-cards').onclick = () => showCollection();
  $('#open-locker').onclick = () => showLocker();
  const again = (): void => showHome('#story');
  $('#story').onclick = () => (guest ? guest.scene(again, '#story') : atomScene(again, '#story'));
  for (const [id, kind] of [['boss', world], ['final', 'final'], ['warmup', 'warmup']] as const) $(`#${id}`).onclick = () => battle.enter(kind);
  $('#scenes').onclick = showStory;
  $('#code').onclick = () => showCode();
  $('#sound').onclick = () => {
    toggleSound();
    showHome('#sound');
  };
  $('#music').onclick = () => {
    toggleMusic();
    showHome('#music');
  };
  $('#slow').onclick = () => {
    progress.data.slow = !progress.data.slow;
    progress.save();
    showHome('#slow');
  };
  $('#reset').onclick = askReset;
  drawHomeArt();
  if (focus) $(focus)?.focus({ preventScroll: true });
  // How it all began waits until something was built. After that the story moves on with
  // the number of worlds restored. Only the newest scene plays, and the others wait in the list.
  const due: SceneId[] = milestones(restoredWorlds(d).length).filter((m) => !d.scenes.includes(m));
  if (d.xp > 0 && !d.scenes.includes('opening')) due.unshift('opening');
  if (due.length) {
    progress.watch(...due);
    showScene(due[due.length - 1]!, () => showHome(focus), focus);
  }
}

// The menu's own screens ----------------------------------------------------------

/** One screen of the menu, with the way back at the top. */
function showPage(name: typeof page, html: string, focus = '#back-home'): void {
  const [at, stay] = [scrollY, page === name && mode === 'home'];
  openHome();
  page = name;
  home.innerHTML = `${topBar()}<div class="page page-${name}">${button('back-home', c().back)}${html}</div>`;
  wireLang();
  $('#back-home').onclick = () => showHome(`#open-${name}`);
  scrollTo(0, stay ? at : 0);
  $(focus)?.focus({ preventScroll: focus === '#back-home' || stay });
}

function showSkills(focus?: string): void {
  showPage('skills', skillPage(progress.data, names()), focus);
  for (const id of ALL_STAGES) $(`#skill-${id}`).onclick = () => rounds.practice(id);
  const fix = document.querySelector<HTMLElement>('#fix-now');
  if (fix) fix.onclick = () => rounds.fix(missedStages(progress.data));
}

/** Where a teacher picks skills and copies the link. Nothing here is saved or sent. */
function showTeach(focus?: string): void {
  showPage('teach', teachPage(teachPicks, names()), focus);
  const t = TEACHER[lang];
  const link = (): string => (address() ? `${address()}?set=${assignedCode(teachPicks)}` : assignedCode(teachPicks));
  const refresh = (): void => {
    teachPicks = ALL_STAGES.filter((id) => teachPicks.includes(id));
    const n = teachPicks.length;
    for (const id of ALL_STAGES) $(`#teach-${id}`).setAttribute('aria-pressed', String(teachPicks.includes(id)));
    for (const w of WORLDS) $(`#all-${w}`).setAttribute('aria-pressed', String(stagesOf(w).every((id) => teachPicks.includes(id))));
    $('#teach-count').textContent = n ? `${fill(t.count[n === 1 ? 0 : 1]!, { n })}. ${n > QUICK_ROUNDS ? t.spreads : n > 1 ? t.covers : ''} ${address() ? '' : t.codeNote}`.trim() : t.none;
    $('#share').hidden = !n;
    $('#share').textContent = n ? link() : '';
    $('#copy').textContent = address() ? t.copy : t.copyCode;
    for (const id of ['copy', 'try-link', 'clear']) $<HTMLButtonElement>(`#${id}`).disabled = !n;
  };
  const press = (id: string, act: () => void): void => {
    $(id).onclick = () => {
      act();
      sfx.play('click');
      refresh();
    };
  };
  for (const id of ALL_STAGES) press(`#teach-${id}`, () => (teachPicks = teachPicks.includes(id) ? teachPicks.filter((x) => x !== id) : [...teachPicks, id]));
  for (const w of WORLDS) {
    press(`#all-${w}`, () => {
      const own = stagesOf(w);
      const rest = teachPicks.filter((id) => !own.includes(id));
      teachPicks = own.every((id) => teachPicks.includes(id)) ? rest : [...rest, ...own];
    });
  }
  press('#clear', () => (teachPicks = []));
  $('#copy').onclick = () => copyText(link(), '#share', '#copy', c().copied, say);
  $('#try-link').onclick = () => openAssigned(teachPicks);
  refresh();
}

/** The first card of a teacher's link. The menu behind it keeps a button for it. */
function openAssigned(stages: AnyStageId[]): void {
  assigned = [...stages];
  showHome();
  rounds.inviteAssigned(assigned);
}

function badLink(): void {
  const t = TEACHER[lang];
  const back = (): void => showHome();
  showCard(`<h2 id="card-title">${t.badTitle}</h2><p>${t.badNote}</p><div class="row">${button('back', s().home, 'main')}</div>`, { back }, { escape: back });
}

function showCollection(focus?: string): void {
  const { world } = progress.data;
  const guest = world === 'atom' ? null : guests[world];
  showPage('cards', `<div class="tabs" role="group" aria-label="${s().worlds}">${WORLDS.map((w) => `<button type="button" class="btn" id="cards-${w}" aria-pressed="${w === world}">${wordsOf(w).world}</button>`).join('')}</div>
    ${guest ? foundPanel(guest) : tablePanel()}${factList(progress.data, world, lang)}`, focus);
  for (const w of WORLDS) {
    $(`#cards-${w}`).onclick = () => {
      progress.data.world = w;
      progress.save();
      showCollection(`#cards-${w}`);
    };
  }
  if (!guest) for (const e of ELEMENTS) $(`#el-${e.z}`).onclick = () => showCards(e.z);
}

function showLocker(focus?: string): void {
  const d = progress.data;
  const level = levelFor(d.xp);
  const [from, to] = [xpFor(level), xpFor(level + 1)];
  wearLouie(d.wear); // before the pictures of the page are made
  progress.newItems(); // seen here, so no end card announces them again
  showPage('locker', `<section class="locker" aria-labelledby="locker-h">
      <h2 id="locker-h">${s().locker}</h2>
      <div class="xp"><b>${fill(s().level, { n: level })}</b><span>${fill(s().xpToGo, { n: to - d.xp, m: level + 1 })}</span>
        <div class="meter"><i style="width:${((d.xp - from) / (to - from)) * 100}%"></i></div></div>
      <div class="fitting"><canvas id="portrait" width="176" height="272" aria-hidden="true"></canvas>
        <div><fieldset><legend>${s().coats}</legend><div class="swatches">${COATS_BY_LEVEL.map((g) => {
            const open = level >= g.level;
            return `<button type="button" class="swatch" id="coat-${g.id}" ${open ? '' : 'disabled'} aria-pressed="${g.id === d.coat}"><i style="background:${g.colors[0]}"></i>${open ? s().gear[g.id]! : fill(s().locked, { n: g.level })}</button>`;
          }).join('')}</div></fieldset></div></div>
    </section>${closetHtml(d, lang)}${partnerHtml(d, lang)}`, focus);
  const press = (id: string, act: () => void): void => {
    $(id).onclick = () => {
      act();
      progress.save();
      sfx.play('click');
      showLocker(id);
    };
  };
  for (const g of COATS_BY_LEVEL) press(`#${g.kind}-${g.id}`, () => (d[g.kind] = g.id));
  for (const i of CLOSET) press(`#wear-${i.id}`, () => progress.dress(i.slot, i.id));
  for (const k of PARTNER_PARTS) press(`#partner-${k}`, () => (d.partner[k] = (d.partner[k] + 1) % PARTNER_CHOICES[k]));
  press('#partner-on', () => (d.partner.on = !d.partner.on));
  drawPortrait($<HTMLCanvasElement>('#portrait').getContext('2d')!, d);
}

/** Switch worlds on and off in an open card, without losing the place in it. */
function wirePicks(picked: WorldId[]): void {
  for (const w of WORLDS) {
    const node = $(`#pick-${w}`, card);
    node.onclick = () => {
      const at = picked.indexOf(w);
      if (at >= 0) picked.splice(at, 1);
      else picked.push(w);
      node.setAttribute('aria-pressed', String(at < 0));
      sfx.play('click');
    };
  }
}

/** What Quick Play asks about, and the way in to a friend's challenge. */
function showTopics(): void {
  const w = c();
  const picked = [...progress.data.topics];
  const keep = (): void => {
    progress.data.topics = WORLDS.filter((t) => picked.includes(t));
    progress.save();
  };
  const back = (): void => {
    keep();
    showHome('#topics');
  };
  showCard(
    `<h2 id="card-title">${w.pickTitle}</h2><p>${w.pickNote}</p>${picksHtml(picked, names())}
     <details><summary>${w.haveCode}</summary><div class="enter"><label for="typed">${w.enterCode}</label><textarea id="typed" class="as-typed" rows="2" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea><output id="code-note" for="typed"></output>${button('open-code', w.openCode)}</div></details>
     <div class="row">${button('go', w.start, 'main')}${button('back', s().home)}</div>`,
    {
      go: () => {
        keep();
        rounds.quick();
      },
      back,
      'open-code': () => {
        const typed = $<HTMLTextAreaElement>('#typed').value;
        const rival = readChallenge(typed);
        const set = readAssigned(typed);
        if (rival) rounds.invite(rival);
        else if (set) openAssigned(set);
        else $('#code-note').textContent = w.badCode;
      },
    },
    { escape: back },
  );
  wirePicks(picked);
}

function showClass(): void {
  const w = c();
  const back = (): void => showHome('#class');
  showCard(
    `<h2 id="card-title">${w.classTitle}</h2><ul class="rules">${w.classRules.map((r) => `<li>${r}</li>`).join('')}</ul><p>${w.classPick}</p>${picksHtml(classTopics, names())}
     <div class="row">${button('go', w.start, 'main')}${button('back', s().home)}</div>`,
    { go: () => battle.enterClass(WORLDS.filter((t) => classTopics.includes(t))), back }, { escape: back },
  );
  wirePicks(classTopics);
}

const isFresh = (): boolean => !progress.data.xp && !Object.keys(progress.data.played).length && !Object.keys(progress.data.stars).length;

/** Nothing stands between a new player and the first atom. */
function firstAtom(): void {
  startStage(0);
  coaching = true;
  updateHud();
}

/**
 * What the large button on the menu opens: the first stage of this world with no
 * star yet, or of the next world once this one has them all. With a star on
 * every stage it goes back to the one with the fewest.
 */
function upNext(from: WorldId): { world: WorldId; stage: number; done: boolean } {
  const { stars } = progress.data;
  const at = WORLDS.indexOf(from);
  for (const w of [...WORLDS.slice(at), ...WORLDS.slice(0, at)]) {
    const stage = REGISTRY[w].stages.findIndex((st) => !stars[st.id]);
    if (stage >= 0) return { world: w, stage, done: false };
  }
  const own: readonly { id: AnyStageId }[] = REGISTRY[from].stages;
  const least = Math.min(...own.map((st) => stars[st.id]!));
  return { world: from, stage: own.findIndex((st) => stars[st.id] === least), done: true };
}

function playButton(from: WorldId): string {
  const { world, stage, done } = upNext(from);
  const id = REGISTRY[world].stages[stage]!.id;
  const { name } = (wordsOf(world).stageInfo as Record<string, { name: string }>)[id]!;
  return button('play-next', isFresh() && world === 'atom' ? s().playFirst : fill(done ? s().playAgain : s().playNow, { x: world === from ? name : `${wordsOf(world).world}, ${name}` }), 'main play-next');
}

const starsHtml = (n: number): string =>
  `<span class="stars" role="img" aria-label="${fill(q().starsOf, { n })}">${[1, 2, 3].map((i) => icon('star', i <= n ? '' : 'gone')).join('')}</span>`;

/** On a world's button: restored, or how many of its twelve stars. */
function worldMark(w: WorldId): string {
  const { data } = progress;
  if (isRestored(data, w)) return `<span class="count">✓ ${q().restoredMark}</span>`;
  const n = REGISTRY[w].stages.reduce((sum: number, st) => sum + (data.stars[st.id] ?? 0), 0);
  return n ? `<span class="count stars" aria-label="${fill(q().worldStars, { n })}">${icon('star')} ${n}/12</span>` : '';
}

/** The whole game: worlds restored, the warm-up, the final battle, the story and the save code. */
function questPanel(): string {
  const d = progress.data;
  const n = restoredWorlds(d).length;
  const open = n === WORLDS.length;
  const played = ALL_STAGES.some((id) => d.played[id] !== undefined);
  const wide = (id: string, name: string, note: string, kind = '', off = false): string =>
    `<button type="button" class="btn ${kind}" id="${id}" ${off ? 'disabled' : ''}>${name}<span>${note}</span></button>`;
  return `<section class="quest" aria-labelledby="quest-h"><h2 id="quest-h">${q().quest}</h2>
    <p>${fill(q().restored, { n })}. ${d.bosses.final ? q().helper : q().restoreHow}</p>
    <div class="trail" aria-hidden="true">${WORLDS.map((w) => `<i class="${isRestored(d, w) ? 'on' : ''}"></i>`).join('')}</div>
    <div class="quest-row">${wide('warmup', q().warmup, `${played ? q().warmupNote : q().warmupNew}${d.bonusDay < today() ? `. ${fill(q().dailyDue, { n: DAILY_BONUS })}` : ''}`, 'main')}
      ${wide('final', `${q().finalName}${d.bosses.final ? ` ${starsHtml(d.bosses.final)}` : ''}`, open ? q().finalOpen : q().finalLocked, open ? 'main' : '', !open)}
      ${wide('scenes', q().story, `${d.scenes.length + d.seen.length}/${SCENES.length + WORLDS.length}`)}${wide('code', q().saveCode, `${s().level.replace('{n}', String(levelFor(d.xp)))}, ${d.xp} XP`)}</div></section>`;
}

// Story ---------------------------------------------------------------------

function sceneCard(id: SceneId | 'atom', go: () => void, focus?: string): void {
  const scene = STORY[lang][id];
  const names = { z: 'Mr. Zorn', l: 'Louie', g: lang === 'es' ? 'Gremlin de la Entropía' : 'Entropy Gremlin' };
  showCard(
    `<canvas class="picture" id="picture" width="300" height="130" aria-hidden="true"></canvas><h2 id="card-title">${scene.title}</h2>
     ${talkHtml(scene.lines.map(([who, said]) => [names[who], said]))}
     <div class="row">${button('go', q().goOn, 'main')}${focus ? button('back', s().home) : ''}</div>`,
    { go, ...(focus ? { back: () => showHome(focus) } : {}) }, { escape: go },
  );
  const [part, of] = id.split('-') as [string, WorldId | 'final' | undefined];
  const world = of && of !== 'final' ? of : 'atom';
  drawStory($<HTMLCanvasElement>('#picture').getContext('2d')!, 300, 130, {
    world,
    machine: of ?? (id === 'opening' || id === 'nine' ? 'final' : null),
    fixed: part === 'close' ? 1 : id === 'opening' ? 0.25 : 0,
    gremlin: id === 'close-final' ? 'friend' : id === 'two' || id === 'four' ? null : id === 'six' || id === 'nine' || part === 'close' ? 'beside' : 'above',
  }, progress.data);
}

function showScene(id: SceneId, then: () => void, focus?: string): void {
  if (id === 'close-final') music.play('ending');
  sceneCard(id, () => {
    progress.watch(id);
    then();
  }, focus);
}

function atomScene(then: () => void, focus?: string): void {
  sceneCard('atom', () => {
    if (!progress.data.seen.includes('atom')) progress.data.seen.push('atom');
    progress.save();
    then();
  }, focus);
}

/** Every scene seen so far, to watch again. */
function showStory(): void {
  const back = (): void => showHome('#scenes');
  const { scenes, seen } = progress.data;
  const list: [string, string, () => void][] = [
    ...SCENES.filter((id) => scenes.includes(id)).map((id): [string, string, () => void] => [`scene-${id}`, STORY[lang][id].title, () => showScene(id, showStory, '#scenes')]),
    ...WORLDS.filter((w) => seen.includes(w)).map((w): [string, string, () => void] =>
      [`scene-world-${w}`, wordsOf(w).world, () => (w === 'atom' ? atomScene(showStory, '#scenes') : guests[w].scene(showStory, '#scenes'))]),
  ];
  if (!list.length) list.push(['scene-opening', STORY[lang].opening.title, () => showScene('opening', showStory, '#scenes')]);
  showCard(
    `<h2 id="card-title">${q().story}</h2><p>${q().storyNote}</p><div class="scenes">${list.map(([id, name]) => button(id, name)).join('')}</div>
     <div class="row">${button('close', s().close, 'main')}</div>`,
    { close: back, ...Object.fromEntries(list.map(([id, , act]) => [id, act])) }, { escape: back },
  );
}

// Save codes ----------------------------------------------------------------

function showCode(note = ''): void {
  const back = (): void => showHome('#code');
  const [short, long] = [makeCode(progress.data), makeCode(progress.data, true)];
  const copy = (id: string, text: string) => (): void => {
    const done = (): void => {
      $(`#${id}`).textContent = q().codeCopied;
      say(q().codeCopied);
    };
    // Without clipboard access the code is selected, ready to copy by hand.
    const pick = (): void => void getSelection()?.selectAllChildren($(id === 'copy' ? '#short-code' : '#long-code'));
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, pick);
    else pick();
  };
  showCard(
    `<h2 id="card-title">${q().codeTitle}</h2><p>${q().codeNote}</p>
     <p class="over">${q().codeShort}</p><p class="code" id="short-code">${short}</p>
     <details><summary>${q().codeLong}</summary><p class="code" id="long-code">${long}</p>${button('copy-long', q().codeCopy)}</details>
     <div class="enter"><label for="typed">${q().codeEnter}</label><textarea id="typed" rows="2" autocomplete="off" autocapitalize="characters" spellcheck="false"></textarea><output id="code-note" for="typed">${note}</output></div>
     <p class="how">${q().codeTimes}</p>
     <div class="row">${button('copy', q().codeCopy, 'main')}${button('load', q().codeLoad)}${button('close', s().close)}</div>`,
    {
      copy: copy('copy', short),
      'copy-long': copy('copy-long', long),
      load: () => {
        const code = readCode($<HTMLTextAreaElement>('#typed').value);
        if (!code) return void ($('#code-note').textContent = q().codeBad);
        mergeCode(progress, code);
        showCode(q().codeGood);
      },
      close: back,
    },
    { escape: back },
  );
}

function tablePanel(): string {
  const forms = new Set(progress.data.forms);
  const restored = new Set(ALL_FORMS.filter((t) => forms.has(formId(t))).map((t) => t.z));
  return `<section class="table" aria-labelledby="table-h">
    <h2 id="table-h">${s().table}</h2>
    <p>${fill(s().tableNote, { n: restored.size, f: forms.size, g: ALL_FORMS.length })} ${s().tableHint} ${goldNote('atom')}</p>
    <div class="ptable">${ELEMENTS.map((e) => {
      const on = restored.has(e.z);
      const label = fill(on ? s().restored : s().scrambled, { name: capital(e.name[lang]) });
      return `<button type="button" class="cell g${e.col} ${on ? 'on' : ''}" id="el-${e.z}" style="grid-area:${e.row}/${e.col + 1};--tilt:${((e.z * 37) % 17) - 8}deg" aria-label="${label}"><small>${e.z}</small><b>${e.symbol}</b></button>`;
    }).join('')}</div>
  </section>`;
}

const goldNote = (w: WorldId): string => fill(s().goldNote, { n: progress.data.gold.filter((g) => g.startsWith(`${w}/`)).length });

function foundPanel(world: World): string {
  const { title, note, list } = world.collection();
  return `<section class="table" aria-labelledby="table-h"><h2 id="table-h">${title}</h2><p>${note} ${goldNote(world.id)}</p>${list}</section>`;
}

/** The pictures on Atom City's stage buttons. */
function atomPicture(id: StageId): string {
  return {
    neutral: `${glyph('p')}${glyph('n')}${glyph('e')}`,
    isotopes: '<b>C-14</b>',
    ions: '<b>Na<sup>+</sup></b>',
    symbols: '<span class="nums"><sup>27</sup><sub>13</sub></span><b>Al<sup>3+</sup></b>',
  }[id];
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
  const { world } = progress.data;
  (world === 'atom' ? drawMenuScene : guests[world].drawMenu)(scene.getContext('2d')!, scene.width, scene.height, progress.data);
  const boss = $<HTMLCanvasElement>('#boss-pic').getContext('2d')!;
  boss.clearRect(0, 0, MACHINE.w, MACHINE.h);
  drawMachine(boss, world, MACHINE.w / 2, MACHINE.h - 6, progress.data.bosses[world] ? 1 : 0, 0.35);
}

function setLang(l: Lang, focus?: string): void {
  lang = l;
  progress.data.lang = l;
  progress.save();
  if (mode !== 'home') return;
  ({ menu: showHome, skills: showSkills, cards: showCollection, locker: showLocker, teach: showTeach })[page](focus);
}

function toggleSound(): void {
  progress.data.sound = !progress.data.sound;
  progress.save();
  sfx.set(progress.data.sound);
  if (progress.data.sound) setTimeout(() => sfx.play('click'), 60);
}

function toggleMusic(): void {
  progress.data.music = !progress.data.music;
  progress.save();
  music.set(progress.data.music);
}

/** What the M key turned off, to turn the same back on. */
let muted = { sound: true, music: false };

/** M silences everything at once. A second press brings back what was on. */
function mute(): void {
  const { sound, music: tune } = progress.data;
  if (sound || tune) muted = { sound, music: tune };
  const back = !(sound || tune);
  if (sound || (back && muted.sound)) toggleSound();
  if (tune || (back && muted.music)) toggleMusic();
}

// Cards ---------------------------------------------------------------------

/**
 * Leave a card by itself after the time it takes to read, shown as the button filling up.
 * A press anywhere else on the card keeps it open, but not in the first moment: a thumb still
 * playing when the card comes up would otherwise hold it there.
 */
function leaveSoon(go: () => void): void {
  const words = card.textContent!.trim().split(/\s+/).length;
  const wait = Math.max(card.querySelector('.levelup') ? 5000 : 3000, Math.min(9000, 1200 + words * 160));
  const main = card.querySelector<HTMLElement>('.main');
  main?.style.setProperty('--wait', `${wait}ms`);
  main?.classList.add('filling');
  moveOn = setTimeout(go, wait);
  const opened = performance.now();
  card.onpointerdown = (e) => {
    if (performance.now() - opened < 600 || (e.target as HTMLElement).closest('button')) return;
    clearTimeout(moveOn);
    main?.classList.remove('filling');
  };
}

/** The timer that leaves the card of a finished build by itself. */
let moveOn: ReturnType<typeof setTimeout> | undefined;

function showCard(html: string, buttons: Record<string, () => void>, options: { tone?: string; escape?: () => void; auto?: () => void } = {}): void {
  clearTimeout(moveOn);
  input.clearAll();
  card.className = options.tone ?? '';
  card.onpointerdown = null;
  card.innerHTML = html;
  if (options.auto) leaveSoon(options.auto);
  overlay.hidden = false;
  home.inert = play.inert = true;
  closeCard = options.escape ?? null;
  // A question, or the reason for a mistake, can be looked up without leaving it.
  if (topic() && options.tone !== 'good' && card.querySelector('.labels, .why') && !card.querySelector('#again')) {
    if (!card.querySelector('.row')) card.insertAdjacentHTML('beforeend', '<div class="row"></div>');
    card.querySelector('.row')!.insertAdjacentHTML('beforeend', helpButton());
  }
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
  clearTimeout(moveOn);
  overlay.hidden = true;
  home.inert = play.inert = false;
  card.innerHTML = '';
  closeCard = null;
}

// Help ----------------------------------------------------------------------

/** The stage being played, or the stage a battle's question comes from. */
const topic = (): AnyStageId | null => {
  const guest = visiting();
  return guest ? guest.topic : (run?.stage.id ?? null);
};
const helpButton = (): string => `<button type="button" class="btn help" data-help aria-label="${s().helpLabel}">${s().help}</button>`;
/** What had the focus on the card under the help, to give it back. Null when help was opened from play. */
let helpFrom: HTMLElement | null = null;

/** Open the help over play or over an open question. It stops the clock and costs nothing. */
function openHelp(): void {
  const id = topic();
  const asked = !overlay.hidden && card.querySelector<HTMLElement>('[data-help]');
  if (!id || !help.hidden || !(mode === 'play' || asked)) return;
  sfx.play('click');
  input.clearAll();
  helpFrom = asked ? (card.contains(document.activeElement) ? (document.activeElement as HTMLElement) : asked) : null;
  mode = 'card';
  const marks = visiting()?.marks ?? [elementFor(run!.target.z)!.symbol];
  guide.innerHTML = `<div><p class="over">${s().help}</p><h2 id="guide-title">${shell.stageName(id)}</h2></div>${guideHtml(id, marks, lang, visiting()?.recall)}
    <div class="row">${button('help-back', s().helpBack, 'main')}</div>`;
  const cells = [...guide.querySelectorAll<HTMLElement>('[data-el]')];
  for (const cell of cells) {
    cell.onclick = () => {
      for (const other of cells) {
        other.classList.toggle('picked', other === cell);
        other.tabIndex = other === cell ? 0 : -1;
      }
      $('#element').innerHTML = `<p>${elementLine(cell.dataset.el!, tableKind(id), lang)}</p>`;
    };
    cell.onkeydown = (e) => {
      const next = neighbor(cells, cell, e.key);
      if (!next) return;
      e.preventDefault();
      next.click();
      next.focus();
    };
  }
  help.hidden = false;
  play.inert = overlay.inert = true;
  guide.scrollTop = 0;
  const back = $('#help-back');
  back.onclick = closeHelp;
  back.focus({ preventScroll: true });
}

/** The nearest element in the direction of an arrow key, by where the cells are on this screen. */
function neighbor(cells: readonly HTMLElement[], from: HTMLElement, key: string): HTMLElement | undefined {
  const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[key];
  if (!way) return undefined;
  const middle = (n: HTMLElement): [number, number] => {
    const r = n.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  const [x, y] = middle(from);
  const [dx, dy] = way;
  // Steps to the side count twenty times, so an arrow stays in its row or column where it can.
  const far = (n: HTMLElement): number => {
    const [a, b] = middle(n);
    const along = (a - x) * dx + (b - y) * dy;
    return along > 4 ? along + 20 * Math.abs((a - x) * dy + (b - y) * dx) : Infinity;
  };
  const best = [...cells].sort((a, b) => far(a) - far(b))[0]!;
  return far(best) < Infinity ? best : undefined;
}

function closeHelp(): void {
  help.hidden = true;
  guide.innerHTML = '';
  overlay.inert = false;
  if (!helpFrom) return resume();
  helpFrom.focus({ preventScroll: true });
  helpFrom = null;
}

addEventListener('click', (e) => {
  if ((e.target as Element).closest?.('[data-help]')) openHelp();
});

function showCards(z: number): void {
  const e = elementFor(z)!;
  const mine = ALL_FORMS.filter((t) => t.z === z);
  const got = new Set(progress.data.forms);
  const name = lang === 'es' ? e.name.es : capital(e.name.en);
  const facts = [...new Set(mine.filter((t) => progress.isGold('atom', formId(t))).map((t) => factFor('atom', formId(t), lang)))].filter((f): f is string => !!f);
  const back = (): void => {
    hideCard();
    $(`#el-${z}`).focus({ preventScroll: true });
  };
  showCard(
    `<h2 id="card-title">${fill(s().cardsTitle, { name })}</h2>
     <ul class="cards">${mine.map((t) => got.has(formId(t))
       ? `<li class="ecard g${e.col}${progress.isGold('atom', formId(t)) ? ' gold' : ''}">${progress.isGold('atom', formId(t)) ? `<strong>${s().gold}</strong>` : ''}${nuclide(t)}<b>${formName(t, lang)}</b><span>${recipe(solve(t), lang)}</span>${isRadioactive(t) ? `<em>${s().radioactive}</em>` : ''}</li>`
       : `<li class="ecard unknown"><span class="nuclide" aria-hidden="true">?</span><span>${s().cardsNone}</span></li>`).join('') || `<li>${s().cardsNone}</li>`}</ul>${facts.map((f) => factHtml(f, lang)).join('')}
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
  const goal = GOALS[lang][stage.id];
  showCard(
    `<p class="over">${fill(s().stage, { n: i + 1 })}</p><h2 id="card-title">${info.name}</h2>
     <p class="lead">${info.goal}</p>
     <ul class="rules">${info.rules.map((r) => `<li>${r}</li>`).join('')}</ul>
     ${riskHtml(goal, s().risk)}${controlsHtml(goal, s().move)}
     <p class="how">${s().helpFree}</p>
     <div class="row">${button('go', s().start, 'main')}${button('back', s().home)}</div>`,
    { go: () => startStage(i), back: () => showHome(`#stage-${i}`) },
    { escape: () => showHome(`#stage-${i}`) },
  );
}

// Play ----------------------------------------------------------------------

function startStage(i: number, one: Solo | null = null): void {
  stageIndex = i;
  const stage = STAGES[i]!;
  solo = one;
  coaching = false;
  const rng = one?.rng ?? Math.random;
  run = new Run(stage, pickTargets(stage, rng));
  if (one) single(run, one);
  ticks = 0;
  combo = 0;
  played = false;
  bursts = [];
  hideCard();
  hud.className = '';
  const size = openPlay(one ? 'map' : undefined);
  buildHud();
  sim = new Sim(stage, run.target, size.w, size.h, Math.random, progress.data.slow ? 0.6 : 1);
  louie = new Louie(sim.x + PLAYER.w / 2 - sim.facing * LOUIE_FOLLOW_GAP);
  beginTarget();
}

/** Swap the menu for the arena. Returns the arena's size. */
function openPlay(track: Track = progress.data.world): { w: number; h: number } {
  music.play(track);
  home.hidden = true;
  play.hidden = false;
  scrollTo(0, 0);
  return arenaSize();
}

function beginTarget(told = false): void {
  // The story waits until the first atom is done, and then takes one card. The city's own scene waits for the next stage.
  if (run!.index === 1 && !told) {
    const { scenes, seen } = progress.data;
    if (!scenes.includes('opening')) return showScene('opening', () => beginTarget(true));
    if (!seen.includes('atom')) return atomScene(() => beginTarget(true));
  }
  sim!.setTarget(run!.target);
  pops = [];
  cheer = false;
  showTarget();
  layout();
  resume();
  const start = formName(run!.target, lang);
  say(`${s().build}: ${start}. ${s().plan}`);
  // The first atom shows how a stage plays. From the second on, a number is called before building.
  if (run!.index > 0) askCall(shell, run!, atomCall(run!.stage.id, run!.target, lang, Math.random));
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
    <div id="counters">${PARTICLES.map((k, i) => `<button type="button" class="counter" id="toss-${k}" style="--c:${PARTICLE_COLORS[k].base}">${glyph(k)}<b id="count-${k}">0</b><small aria-hidden="true">${s().particles[k]}</small>${run!.stage.startNeutral ? `<span class="minus" aria-hidden="true">−1</span><kbd aria-hidden="true">${i + 1}</kbd>` : ''}</button>`).join('')}</div>
    ${statusHtml()}`;
  for (const k of PARTICLES) $(`#toss-${k}`).onclick = () => toss(k);
  $('#pause').onclick = pause;
  canvas.setAttribute('aria-label', s().rotate);
  for (const pad of document.querySelectorAll<HTMLElement>('[data-pad]')) pad.setAttribute('aria-label', s()[pad.dataset.pad as Action]);
}

const statusHtml = (): string => `<div id="status"><span id="hearts" role="img"></span><span id="streak"></span><span id="clock"></span><span id="rival"></span>
      ${helpButton()}<button type="button" class="btn icon" id="pause" aria-label="${s().pause}">${icon('pause')}</button></div>`;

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
  $('#target').innerHTML = `${pic}<div>${solo ? missionHtml(s().round, solo.at, solo.of, GOALS[lang][id]) : missionHtml(s().build, run!.index, run!.targets.length, GOALS[lang][id])}<h2>${name}</h2>${note ? `<p>${note}</p>` : ''}</div>`;
}

function updateHud(): void {
  const guest = visiting();
  if (guest) return guest.updateHud();
  if (!sim || !run) return;
  for (const k of PARTICLES) {
    const n = sim.counts[k];
    const locked = sim.locked && k !== 'e';
    const fixed = !sim.locked || locked;
    const counter = $<HTMLButtonElement>(`#toss-${k}`);
    set($(`#count-${k}`), String(n));
    const label = locked ? fill(s().nucleusLocked, { n, what: s().particles[k] }) : fixed ? some(n, k, lang) : fill(s().toss, { n, what: s().one[k] });
    if (counter.getAttribute('aria-label') !== label) counter.setAttribute('aria-label', label);
    counter.disabled = fixed || n === 0;
    counter.classList.toggle('locked', locked);
  }
  if (sim.overload) {
    updateStatus(run, ticks, '');
    showCountdown(sim.overload, overloadText(sim.overload.type));
  } else if (coaching && run.index === 0) updateStatus(run, ticks, coachNote(), 'coach');
  else if (!played) updateStatus(run, ticks, controlsHtml(GOALS[lang][run.stage.id], s().move, false));
  else updateStatus(run, ticks, sim.started ? '' : s().plan);
}

/** The very first atom, step by step: what to catch now and where the number comes from. */
function coachNote(): string {
  const { z, a } = run!.target;
  const { counts } = sim!;
  const w = c().coach;
  const step = counts.p < z ? fill(z === 1 ? w.p1 : w.p, { n: z }) : counts.n < a - z ? fill(w.n, { a, z }) : w.e;
  return `${played ? '' : controlsHtml(GOALS[lang].neutral, s().move, false)}<p>${step}</p>`;
}

/** The countdown that is ticking, and the time left at its next tick. */
let fuse: { of: object | null; next: number } = { of: null, next: 0 };

/** The overload's own note: the seconds left, large, what to do and what is at stake. */
function showCountdown(o: { left: number; total: number }, text: string): void {
  if (fuse.of !== o) fuse = { of: o, next: o.left - FIRST_TICK };
  if (o.left > 0 && o.left <= fuse.next) {
    sfx.play('tick');
    fuse.next = o.left - tickGap(o);
  }
  if (!plan.querySelector('#fuse')) plan.innerHTML = `<b id="fuse"></b><span>${text}</span><i></i>`;
  plan.dataset.note = '';
  plan.className = 'alarm';
  $('#hearts').classList.add('risk');
  set($('#fuse'), String(Math.max(0, Math.ceil(o.left))));
  $('i', plan).style.width = `${(100 * Math.max(0, o.left)) / o.total}%`;
  plan.hidden = false;
}

/** The hearts on a card, with the one just lost going out. */
const heartsHtml = (left: number): string => `<p class="hearts" role="img" aria-label="${fill(s().hearts, { n: left })}">${Array.from({ length: HEARTS }, (_, i) => icon('heart', i < left ? '' : i === left ? 'gone lost' : 'gone')).join('')}</p>`;

/** Hearts, streak, clock and rival time, and the note shown before the first move. */
function updateStatus(run: Standing, ticks: number, note: string, kind: 'plan' | 'hint' | 'coach' = 'plan'): void {
  const hearts = $('#hearts');
  const { hearts: left } = run;
  hearts.hidden = left === null;
  const label = fill(s().hearts, { n: left ?? 0 });
  if (left !== null && hearts.getAttribute('aria-label') !== label) {
    hearts.setAttribute('aria-label', label);
    hearts.innerHTML = Array.from({ length: HEARTS }, (_, i) =>
      icon('heart', i < left ? '' : 'gone')).join('');
  }
  set($('#streak'), run.streak > 1 ? fill(s().streak, { n: run.streak }) : '');
  set($('#clock'), time(ticks).slice(0, -2));
  const best = !run.solo && run.stage && progress.data.best[run.stage.id];
  set($('#rival'), best && !progress.data.slow ? `${s().rival} ${time(best.splits[run.index]!).slice(0, -2)}` : '');
  hearts.classList.remove('risk');
  plan.hidden = !note;
  if (!note) return;
  plan.className = kind === 'plan' ? '' : kind;
  if (plan.dataset.note === note) return;
  plan.dataset.note = note;
  plan.innerHTML = note;
}

/** A small jolt of the arena, for a mistake. */
function jolt(): void {
  if (calmQuery.matches) return;
  arena.classList.remove('jolt');
  void arena.offsetWidth;
  arena.classList.add('jolt');
}

const set = (node: HTMLElement, text: string): void => {
  if (node.textContent !== text) node.textContent = text;
};

function toss(k: Particle): void {
  if (mode !== 'play' || !sim?.toss(k)) return;
  sfx.play('toss');
  updateHud();
  for (const e of sim.events.splice(0)) onEvent(e);
}

function pop(text: string, color: string, x: number, y: number): void {
  pops.push({ text, color, x, y, age: 0 });
  if (pops.length > 5) pops.shift();
}

function onEvent(e: SimEvent): void {
  switch (e.kind) {
    case 'catch':
      pop(`+${e.n}`, PARTICLE_COLORS[e.type].hi, e.x, e.y);
      combo += 1;
      played = true;
      sfx.play(e.type, 0, 2 ** (Math.min(7, combo - 1) / 12));
      bursts.push({ x: e.x, y: e.y, color: PARTICLE_COLORS[e.type].hi, age: 0, n: 10 });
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
    case 'built':
      atomBuilt();
      break;
    case 'over':
      run!.slip();
      combo = 0;
      jolt();
      sfx.play('wrong');
      sfx.play('bark', 0.45);
      say(`${overloadText(e.type)} ${s().particles[e.type]}: ${sim!.counts[e.type]}.`);
      break;
    case 'cleared':
      sfx.play('toss');
      break;
    case 'late':
      ranOut(e.type);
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

const soundButton = (): string => button('psound', progress.data.sound ? s().soundOn : s().soundOff) + button('pmusic', progress.data.music ? s().musicOn : s().musicOff);
const soundAction = {
  psound: (): void => {
    toggleSound();
    $('#psound').textContent = progress.data.sound ? s().soundOn : s().soundOff;
  },
  pmusic: (): void => {
    toggleMusic();
    $('#pmusic').textContent = progress.data.music ? s().musicOn : s().musicOff;
  },
};

function pause(): void {
  const guest = visiting();
  if (guest) return guest.pause();
  if (mode !== 'play' || !run) return;
  mode = 'card';
  const t = run.target;
  const info = s().stageInfo[run.stage.id];
  showCard(
    `<h2 id="card-title">${s().paused}</h2><p class="lead">${s().build}: ${run.stage.id === 'symbols' ? nuclide(t) : formName(t, lang)}</p>
     <ul class="rules">${info.rules.map((r) => `<li>${r}</li>`).join('')}</ul>
     ${riskHtml(GOALS[lang][run.stage.id], s().risk)}<p>${info.tip}</p><p class="how how-keys">${s().keys}</p><p class="how how-touch">${s().touch}</p>
     <div class="row">${button('resume', s().resume, 'main')}${solo ? '' : button('restart', s().restart)}${soundButton()}${button('quit', solo ? s().stopHere : s().home)}</div>`,
    {
      resume,
      ...(solo ? {} : { restart: () => startStage(stageIndex) }),
      ...soundAction,
      quit: () => (solo ? solo.stop() : showHome(`#stage-${stageIndex}`)),
    },
    { escape: resume },
  );
}

const overloadText = (k: Particle): string => fill(s().overload, { what: s().particles[k] });

/** The overload ran out of time: play stops, a heart is lost and the card says why. */
function ranOut(k: Particle): void {
  if (!sim || !run) return;
  mode = 'card';
  const have = sim.counts;
  run.hearts -= 1; // the mistake itself was counted when the overload began
  sfx.play('heart');
  jolt();
  const why = tooMany(run.target, have, k, lang, run.misses > 1);
  const table = `<ul class="tally">${PARTICLES.map((p) => `<li class="${p === k ? 'bad' : 'open'}">${glyph(p)}<b>${have[p]}</b><span>${have[p] === 1 ? s().one[p] : s().particles[p]}</span></li>`).join('')}</ul>`;
  updateHud();
  if (run.over) return stageOver(why, table);
  const again = (): void => {
    sim!.restart();
    resume();
  };
  showCard(
    `${withLouie(s().timeUp, 'hint', true)}${heartsHtml(run.hearts)}<p>${fill(s().heartLost, { n: run.hearts })}</p>${table}
     <div class="why"><p class="over">${s().louieHint}</p>${why.map(line).join('')}</div>
     <div class="row">${button('fix', s().fix, 'main')}</div>`,
    { fix: again }, { tone: 'bad', escape: again },
  );
}

/** The atom is right: show it for a moment, then go on without a press. The button only skips the wait. */
function atomBuilt(): void {
  if (!sim || !run) return;
  mode = 'card';
  const t = run.target;
  const { xp } = run.hit(ticks);
  cheer = true;
  sfx.play('right');
  if (run.streak > 1) sfx.play('bark', BARK_WAIT);
  updateHud();
  bursts.push({ x: sim.w / 2, y: sim.floorY / 2, color: '#ffe14d', age: 0, n: 30 });
  const clean = run.misses === 0;
  const fresh = progress.collect(t);
  const gilded = clean && progress.gild('atom', formId(t));
  if (gilded) reveal('atom', formId(t));
  if (fresh || gilded) sfx.play('card', CARD_WAIT, gilded ? GOLD_PITCH : 1);
  const e = elementFor(t.z)!;
  const kind = t.charge > 0 ? ` (${s().cation})` : t.charge < 0 ? ` (${s().anion})` : '';
  coaching = false;
  const go = (): void => {
    if (solo) return solo.done({ ok: true, clean });
    if (run!.last) {
      const i = stageIndex;
      return stageClear(run!, ticks, s().stageInfo[run!.stage.id].name, STAGES[i + 1] ? () => brief(i + 1) : null, () => startStage(i), `#stage-${i}`);
    }
    run!.next();
    beginTarget();
  };
  showCard(
    `${withLouie(t.charge ? s().builtIon : s().built, 'bark', run.streak > 1)}
     <div class="ecard big g${e.col}${clean ? ' gold' : ''}">${clean ? `<strong>${s().gold}</strong>` : fresh ? `<strong>${s().newCard}</strong>` : ''}${nuclide(t)}<b>${formName(t, lang)}${kind}</b><span>${recipe(sim.counts, lang)}</span>${isRadioactive(t) ? `<em>${s().radioactive}</em>` : ''}</div>
     ${gainHtml(run, ticks, xp)}
     <div class="row">${button('next', solo ? s().goOn : run.last ? s().results : s().next, 'main')}</div>`,
    { next: go }, { tone: 'good', auto: go },
  );
}

/** Save a right answer's XP, and say what it brought. */
function gainHtml(run: Attempt<{ id: AnyStageId }, unknown>, ticks: number, xp: number): string {
  progress.streak(run.bestStreak);
  const gained = progress.addXp(xp);
  const best = run.solo ? undefined : progress.data.best[run.stage.id];
  let versus = '';
  if (best && !progress.data.slow) {
    const gap = (ticks - best.splits[run.index]!) * DT;
    versus = `<p class="${gap <= 0 ? 'ahead' : 'behind'}">${fill(gap <= 0 ? s().ahead : s().behind, { t: Math.abs(gap).toFixed(1) })}</p>`;
  }
  const told = fact;
  fact = '';
  return `<p class="gain">${fill(s().xpGained, { n: xp })}${run.streak > 1 ? ` · ${fill(s().streak, { n: run.streak })}` : ''}</p>${versus}${told}${levelUp(gained)}`;
}

/** Something true about a card that just turned gold, kept for the card that comes next. */
function reveal(world: WorldId, id: string): void {
  const text = factFor(world, id, lang);
  if (text) fact = factHtml(text, lang);
}

/** One line of a hint. A sum such as 16 + 2 = 18 is kept on one line of the screen. */
const line = (text: string): string => `<p>${text.replace(/(\d) ([−+=×]) (?=\d)/g, '$1\u00a0$2\u00a0')}</p>`;

/** A card's title with Louie next to it. */
const withLouie = (title: string, pose: 'hint' | 'bark', bark: boolean): string =>
  `<div class="top"><h2 id="card-title">${title}</h2><span class="louie">${bark ? `<span class="woof" aria-hidden="true">${s().woof}</span>` : ''}<img src="${louieImage(pose)}" width="${LOUIE_SIZE.w * 2}" height="${LOUIE_SIZE.h * 2}" alt="${pose === 'hint' ? s().louieHint : s().louieHappy}"></span></div>`;

function levelUp(g: { from: number; to: number; unlocked: Gear[] }): string {
  if (g.to === g.from) return '';
  setTimeout(() => sfx.play('level'), 1400);
  return `<p class="levelup"><b>${fill(s().levelUp, { n: g.to })}</b>${g.unlocked.length ? ` ${fill(s().unlocked, { x: g.unlocked.map(gearName).join(', ') })}` : ''}</p>`;
}

const stageFailed = (r: Attempt<{ id: AnyStageId }, unknown>): void => progress.slip(r.stage.id, HEARTS);

function stageOver(why: string[], table: string): void {
  stageFailed(run!);
  const t = run!.target;
  const again = (): void => startStage(stageIndex);
  const one = solo;
  const go = (): void => one!.done({ ok: false, clean: false });
  showCard(
    `${withLouie(s().stageOver, 'hint', false)}${heartsHtml(0)}${one ? '' : `<p class="lead">${fill(s().gotFar, { n: run!.index, m: run!.targets.length })}</p>`}${table}
     <div class="why">${why.map(line).join('')}</div>
     <p>${fill(s().stageOverNote, { x: recipe(solve(t), lang) })}</p>
     <div class="row">${one ? button('next', s().goOn, 'main') : button('again', s().again, 'main') + button('quit', s().home)}</div>`,
    one ? { next: go } : { again, quit: () => showHome(`#stage-${stageIndex}`) }, { tone: 'bad' },
  );
}

function stageClear(r: Attempt<{ id: AnyStageId }, unknown>, ticks: number, name: string, next: (() => void) | null, again: () => void, focus: string): void {
  mode = 'card';
  const timed = !progress.data.slow;
  const old = progress.data.best[r.stage.id];
  progress.slip(r.stage.id, HEARTS - r.hearts);
  sfx.play('clear');
  const isBest = progress.finish(r.stage.id, { ticks, splits: r.splits, score: r.score }, timed, r.stars);
  showCard(
    `<h2 id="card-title">${s().stageClear}</h2><p class="lead">${name}</p>
     ${starsHtml(r.stars)}<p class="bigtime">${time(ticks)}</p>
     <p class="${isBest ? 'ahead' : ''}">${!timed ? s().slowRun : isBest ? s().newBest : fill(s().rivalTime, { t: time(old!.ticks) })}</p>
     <ul class="facts"><li>${fill(r.checked ? s().firstTry : s().firstBuild, { n: r.firstTry, m: r.targets.length })}</li>${r.asked ? `<li>${fill(s().callScore, { n: r.called, m: r.asked })}</li>` : ''}<li>${fill(s().bestStreak, { n: r.bestStreak })}</li><li>${fill(s().score, { n: r.score })}</li><li>${fill(s().xpGained, { n: r.xp })}</li></ul>${quipHtml('win', lang)}${nudgeHtml(progress, names())}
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
  if (!w || !h || w / h > (w < 480 ? 1.5 : 1.25)) return { w: 480, h: 270 };
  return { w: 300, h: Math.round(Math.max(230, Math.min(340, (300 * h) / w))) };
}

function layout(): void {
  if (play.hidden || !(sim || visiting())) return drawHomeArt();
  const size = arenaSize();
  if (sim && (size.w !== sim.w || size.h !== sim.h)) sim.resize(size.w, size.h);
  const fit = Math.min(arena.clientWidth / size.w, arena.clientHeight / size.h);
  canvas.width = size.w;
  canvas.height = size.h;
  canvas.style.width = `${Math.floor(size.w * fit)}px`;
  canvas.style.height = `${Math.floor(size.h * fit)}px`;
  visiting()?.resize(size, fit);
  draw();
}

function flyBursts(): readonly Burst[] {
  for (const b of bursts) b.age += DT;
  return (bursts = calmQuery.matches ? [] : bursts.filter((b) => b.age < BURST_SECONDS));
}

function draw(): void {
  const guest = visiting();
  if (guest) return guest.draw();
  if (!sim) return;
  const d = progress.data;
  drawArena(ctx as Ctx, sim, { coat: d.coat, goggles: d.goggles, time: calmQuery.matches ? 0 : seconds, calm: calmQuery.matches, pops, bursts: flyBursts(), cheer, louie });
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  const guest = visiting();
  if (!(sim || guest) || play.hidden) return;
  if (mode === 'play') {
    const steps = clock.advance(now);
    for (let i = 0; i < steps; i++) step();
    if (steps === 0) return;
    updateHud();
  } else if (guest ? !guest.animating : !cheer) return;
  else if (!calmQuery.matches) seconds += 1 / 60;
  else return;
  draw();
}

function step(): void {
  const guest = visiting();
  if (guest) return guest.step(input.sample());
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
  if (!help.hidden) {
    if ((e.key === 'Escape' || e.code === 'KeyH') && !e.repeat) closeHelp();
    else trapTab(e, guide);
    return;
  }
  if (e.key === 'Escape' && !overlay.hidden) {
    closeCard?.();
    return;
  }
  if (!overlay.hidden) {
    // Letters, not digits: the answers are often numbers themselves.
    if (!e.repeat) card.querySelectorAll<HTMLButtonElement>('.calls .btn')[['KeyA', 'KeyB', 'KeyC', 'KeyD'].indexOf(e.code)]?.click();
    if (e.code === 'KeyH' && !e.repeat) openHelp();
    trapTab(e, card);
    return;
  }
  if (e.code === 'KeyM' && !e.repeat) {
    mute();
    if (mode === 'home' && page === 'menu') showHome('#sound');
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
  if (e.code === 'KeyH') return openHelp();
  const guest = visiting();
  if (guest) {
    if (e.code === 'Enter' || e.code === 'NumpadEnter') e.preventDefault(); // or the new card's button would be pressed by this same key
    guest.key(e.code);
    return;
  }
  const digit = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code.replace('Numpad', 'Digit'));
  if (digit >= 0) toss(PARTICLES[digit]!);
  else if (e.code === 'KeyP' || e.code === 'Escape') pause();
});
addEventListener('keyup', (e) => input.keyUp(e.code));

/** Keep Tab inside the open card or the help. */
function trapTab(e: KeyboardEvent, box: HTMLElement): void {
  if (e.key !== 'Tab') return;
  const items = [...box.querySelectorAll<HTMLElement>('button:not([tabindex="-1"]):not(:disabled), a, summary, textarea')];
  const [first, last] = [items[0], items[items.length - 1]];
  const at = document.activeElement;
  if (e.shiftKey ? at === first || at === box : at === last) {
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
  music.hush(document.hidden);
  if (document.hidden) pause();
});
new ResizeObserver(() => layout()).observe(arena);
addEventListener('resize', layout);

// The browser only lets sound start from a press, so a saved "on" waits for the first one.
const wake = (): void => {
  if (progress.data.sound) sfx.set(true);
  if (progress.data.music) music.set(true);
};
addEventListener('pointerdown', wake, { once: true });
addEventListener('keydown', wake, { once: true });
addEventListener('click', wake, { once: true }); // Safari on a phone waits for the finger to lift

// Worlds --------------------------------------------------------------------

const shell: Shell = {
  lang: () => lang, s, progress, sfx, canvas, ctx, hud,
  calm: () => calmQuery.matches,
  mode: () => mode,
  setMode: (m) => (mode = m),
  help: openHelp,
  resume, openPlay, layout, showHome, showCard, hideCard, button, withLouie, line, say, soundButton, soundAction, statusHtml, updateStatus, countdown: showCountdown, jolt, gainHtml, heartsHtml, stageClear, stageFailed,
  levelUp, starsHtml, showScene, reveal,
  nudge: () => nudgeHtml(progress, names()),
  quip: (mood) => quipHtml(mood, lang),
  fix: (stages) => rounds.fix(stages),
  stageName: (id) => (wordsOf(worldOf(id)).stageInfo as Record<string, { name: string }>)[id]!.name,
  worldName: (w) => wordsOf(w).world,
};
// A new world is added here and in registry.ts.
const guests: Record<Exclude<WorldId, 'atom'>, World> = {
  heights: new HeightsGame(shell, $('#labels')),
  harbor: new HarborGame(shell, $('#labels')),
  ridge: new RidgeGame(shell, $('#labels')),
  forest: new ForestGame(shell, $('#labels')),
  spark: new SparkGame(shell, $('#labels')),
  mines: new MinesGame(shell, $('#labels')),
  solutions: new BayGame(shell, $('#labels')),
  volcano: new VolcanoGame(shell, $('#labels')),
};

const battle = new BattleGame(shell, $('#labels'));
const rounds = new RoundsGame(shell, battle, {
  clearArena,
  skillMap: showSkills,
  switchLang: () => setLang(lang === 'es' ? 'en' : 'es'),
  goalOf: (id) => (wordsOf(worldOf(id)).stageInfo as Record<string, { name: string; goal: string; rules: string[] }>)[id]!,
  build: (id, one) => {
    const w = worldOf(id);
    const i = REGISTRY[w].stages.findIndex((x) => x.id === id);
    if (w === 'atom') startStage(i, one);
    else guests[w].round(i, one);
  },
});

void loadArt().then(() => {
  for (const k of PARTICLES) document.documentElement.style.setProperty(`--${k}`, `url(${particleImage(k)})`);
  for (const pad of document.querySelectorAll<HTMLElement>('[data-pad]')) pad.innerHTML = icon(pad.dataset.pad as Action);
  showHome();
  // A friend's link holds their rounds: ?c=q...
  const rival = readChallenge(query.get('c') ?? '');
  if (rival) rounds.invite(rival);
  else if (assigned) openAssigned(assigned); // a teacher's link: ?set=t...
  else if (query.has('set')) badLink();
  else if (query.has('teach')) showTeach();
  requestAnimationFrame(frame);
});

// Kept on the device after the first visit, so the game opens without a connection and can be installed.
if (import.meta.env.PROD && import.meta.env.MODE !== 'single') navigator.serviceWorker?.register('./sw.js').catch(() => undefined);

// The browser check's own build (npm run build:check) can see the arena. The published build cannot.
if (import.meta.env.MODE === 'check') {
  void import('../tests/bot.ts').then((bots) => {
    Object.assign(window, { rangers: { ...bots, ...guests, battle, rounds, music, sfx, tracks: TRACKS, get sim() { return sim; }, get run() { return run; }, get mode() { return mode; }, get call() { return openCall; } } });
  });
}

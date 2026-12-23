// What every world after Atom City shares: the shell the page lends it, the
// opening scene, the stage card, pause, pop-ups, and the start and end of a stage.

import type { Ctx, Look, Pop } from './art.ts';
import type { Sfx } from './audio.ts';
import type { Lang } from './chem.ts';
import { DT } from './loop.ts';
import { LOUIE_FOLLOW_GAP, Louie } from './louie.ts';
import type { Gear, Progress } from './progress.ts';
import type { AnyStageId, WorldId } from './registry.ts';
import type { Attempt } from './run.ts';
import { PLAYER, type SimInput } from './sim.ts';
import type { SceneId } from './story.ts';
import { fill } from './strings.ts';

export type CardButtons = Record<string, () => void>;

/** What the status line shows. A battle has no stage to race against, and a warm-up has no hearts. */
export interface Standing {
  hearts: number | null;
  streak: number;
  index: number;
  stage: { id: AnyStageId } | null;
}

/** What the page lends to a world. */
export interface Shell {
  lang(): Lang;
  /** The words shared by every world. */
  s(): Record<'stage' | 'start' | 'home' | 'check' | 'notYet' | 'louieHint' | 'results' | 'stageOver' | 'again' | 'paused' | 'resume' | 'restart' | 'streak' | 'close' | 'xpGained' | 'bestStreak', string>;
  progress: Progress;
  sfx: Sfx;
  canvas: HTMLCanvasElement;
  ctx: Ctx;
  hud: HTMLElement;
  calm(): boolean;
  mode(): string;
  /** Leave play for a card, or for the moment before one. */
  setMode(mode: 'card'): void;
  resume(): void;
  openPlay(): { w: number; h: number };
  layout(): void;
  showHome(focus?: string): void;
  /** `auto` runs by itself after a few seconds, unless a button is pressed first. */
  showCard(html: string, buttons: CardButtons, options?: { tone?: string; escape?: () => void; auto?: () => void }): void;
  hideCard(): void;
  button(id: string, label: string, kind?: string): string;
  withLouie(title: string, pose: 'hint' | 'bark', bark: boolean): string;
  line(text: string): string;
  say(text: string): void;
  soundButton(): string;
  soundAction: CardButtons;
  statusHtml(): string;
  updateStatus(run: Standing, ticks: number, started: boolean, plan: string): void;
  gainHtml(run: Attempt<{ id: AnyStageId }, unknown>, ticks: number, xp: number): string;
  /** The hearts on a card, with the one just lost going out. */
  heartsHtml(left: number): string;
  stageClear(run: Attempt<{ id: AnyStageId }, unknown>, ticks: number, name: string, next: (() => void) | null, again: () => void, focus: string): void;
  /** Remember the mistakes of a run that ended early. */
  stageFailed(run: Attempt<{ id: AnyStageId }, unknown>): void;
  /** The note about a new level, or nothing. */
  levelUp(g: { from: number; to: number; unlocked: Gear[] }): string;
  starsHtml(n: number): string;
  stageName(stage: AnyStageId): string;
  worldName(world: WorldId): string;
  /** Show a scene of the main story, remember it, and go on. */
  showScene(id: SceneId, then: () => void, focus: string): void;
}

/** The words every world has. */
export interface WorldWords {
  mode: string;
  world: string;
  /** The lines on the menu, and the name of the button that shows the opening again. */
  story: string;
  opening: string;
  /** Names of the lesson pages, in the order of `lessons.pages`. */
  lessonNames: string[];
  scene: string[][];
  toPlay: string;
  keys: string;
  touch: string;
  stageOverNote: string;
  stageInfo: Record<string, { name: string; goal: string; rules: string[]; tip: string; /** For a stage with controls of its own. */ keys?: string; touch?: string }>;
}

/** The parts of a world's simulation that do not depend on its topic. */
export interface WorldSim<E> {
  w: number;
  h: number;
  x: number;
  facing: -1 | 1;
  ticks: number;
  started: boolean;
  events: E[];
  step(input: SimInput): void;
  resize(w: number, h: number): void;
}

export const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document): T => root.querySelector<T>(sel)!;

/** What the page's frame loop, keys and pause button need from whatever is being played. */
export interface Playable {
  readonly sim: unknown;
  /** Something still moves while a card is up or on its way. */
  readonly animating: boolean;
  leave(): void;
  step(input: SimInput): void;
  updateHud(): void;
  key(code: string): void;
  pause(): void;
  resize(size: { w: number; h: number }, fit: number): void;
  draw(): void;
}

/** What the page needs from a world. */
export interface World extends Playable {
  readonly id: WorldId;
  /** Lesson pages on zornscience.org: the unit's folder and the pages in it. */
  readonly lessons: { unit: string; pages: readonly string[] };
  readonly h: WorldWords;
  /** The menu's collection: a title, a note and the list, as HTML. */
  collection(): { title: string; note: string; list: string };
  /** The picture on a stage's button, as HTML. */
  picture(stage: AnyStageId): string;
  /** The picture at the top of the menu. */
  drawMenu(ctx: Ctx, w: number, h: number, look: Pick<Look, 'coat' | 'goggles'>): void;
  enter(stage: number): void;
  scene(then: () => void, focus: string): void;
}

/** The lines of a scene. Who speaks decides the color. */
export const talkHtml = (lines: readonly (readonly string[])[]): string =>
  `<dl class="talk">${lines.map(([who, said]) => `<div class="who-${who === 'Mr. Zorn' ? 'zorn' : who === 'Louie' ? 'louie' : 'gremlin'}"><dt>${who}</dt><dd>${said}</dd></div>`).join('')}</dl>`;

/** An arena on the page: Mr. Zorn's simulation, Louie, the pop-ups and the labels laid over the picture. */
export abstract class ArenaGame<M extends WorldSim<E>, E> implements Playable {
  sim: M | null = null;
  protected ticks = 0;
  protected louie = new Louie(0);
  protected pops: Pop[] = [];
  protected cheer = false;
  protected seconds = 0;
  protected fit = 1;
  protected shell: Shell;
  protected layer: HTMLElement;

  constructor(shell: Shell, layer: HTMLElement) {
    this.shell = shell;
    this.layer = layer;
  }

  abstract get animating(): boolean;
  protected abstract onEvent(e: E): void;
  abstract updateHud(): void;
  abstract key(code: string): void;
  abstract pause(): void;
  abstract draw(): void;

  leave(): void {
    this.sim = null;
    this.layer.replaceChildren();
  }

  step(input: SimInput): void {
    const { sim } = this;
    if (!sim) return;
    const before = sim.ticks;
    sim.step(input);
    this.ticks += sim.ticks - before;
    this.seconds += DT;
    this.louie.step(sim.x + (sim.facing > 0 ? -4 : PLAYER.w), sim.facing, sim.w, DT);
    for (const p of this.pops) p.age += DT;
    this.pops = this.pops.filter((p) => p.age < 1.1);
    for (const e of sim.events.splice(0)) this.onEvent(e);
  }

  protected pop(text: string, color: string, x: number, y: number): void {
    this.pops.push({ text, color, x, y, age: 0 });
    if (this.pops.length > 5) this.pops.shift();
  }

  protected bump(sel: string): void {
    const node = $(sel);
    node.classList.remove('bump');
    void node.offsetWidth;
    node.classList.add('bump');
  }

  /** Give the arena a moment to move before the card covers it. */
  protected after(act: () => void, ms = 700): void {
    if (this.shell.calm()) act();
    else setTimeout(act, ms);
  }

  resize(size: { w: number; h: number }, fit: number): void {
    const { sim, layer, shell } = this;
    if (!sim) return;
    if (size.w !== sim.w || size.h !== sim.h) sim.resize(size.w, size.h);
    this.fit = fit;
    const { canvas } = shell;
    Object.assign(layer.style, { left: `${canvas.offsetLeft}px`, top: `${canvas.offsetTop}px`, width: canvas.style.width, height: canvas.style.height, fontSize: `${17 * fit}px` });
  }

  /** Centre a label on a point of the arena. */
  protected put(node: HTMLElement, x: number, y: number): void {
    node.style.transform = `translate(${(x * this.fit).toFixed(1)}px, ${(y * this.fit).toFixed(1)}px) translate(-50%, -50%)`;
  }
}

export abstract class WorldGame<S extends { id: AnyStageId }, T, M extends WorldSim<E>, E, W extends WorldWords> extends ArenaGame<M, E> implements World {
  abstract readonly id: WorldId;
  abstract readonly lessons: World['lessons'];
  run: Attempt<S, T> | null = null;
  protected stageIndex = 0;
  private stages: readonly S[];

  constructor(shell: Shell, layer: HTMLElement, stages: readonly S[]) {
    super(shell, layer);
    this.stages = stages;
  }

  /** This world's words in the language in use. */
  abstract get h(): W;
  abstract collection(): ReturnType<World['collection']>;
  abstract picture(stage: AnyStageId): string;
  abstract drawMenu(ctx: Ctx, w: number, h: number, look: Pick<Look, 'coat' | 'goggles'>): void;
  /** Set up `run`, the heads-up display and `sim` for a stage. */
  protected abstract open(stage: S, size: { w: number; h: number }, speed: number): void;
  protected abstract beginTarget(): void;
  /** What the pause card says is being worked on. */
  protected abstract targetLine(): string;

  override leave(): void {
    super.leave();
    this.run = null;
  }

  // Before play -------------------------------------------------------------

  /** The way in from the menu: the opening first, once, then the stage's own card. */
  enter(i: number): void {
    if (this.shell.progress.data.seen.includes(this.id)) this.brief(i);
    else this.scene(() => this.brief(i), `#stage-${i}`);
  }

  scene(then: () => void, focus: string): void {
    const { shell, h } = this;
    const go = (): void => {
      const { seen } = shell.progress.data;
      if (!seen.includes(this.id)) seen.push(this.id);
      shell.progress.save();
      then();
    };
    shell.showCard(
      `<p class="over">${h.world}</p>${shell.withLouie(h.mode, 'bark', false)}
       ${talkHtml(h.scene)}
       <div class="row">${shell.button('go', h.toPlay, 'main')}${shell.button('back', shell.s().home)}</div>`,
      { go, back: () => shell.showHome(focus) }, { escape: go },
    );
  }

  brief(i: number): void {
    const { shell, h } = this;
    const info = h.stageInfo[this.stages[i]!.id]!;
    const back = (): void => shell.showHome(`#stage-${i}`);
    shell.showCard(
      `<p class="over">${fill(shell.s().stage, { n: i + 1 })}</p><h2 id="card-title">${info.name}</h2>
       <p class="lead">${info.goal}</p>
       <ul class="rules">${info.rules.map((r) => `<li>${r}</li>`).join('')}</ul>
       <p>${info.tip}</p><p class="how how-keys">${info.keys ?? h.keys}</p><p class="how how-touch">${info.touch ?? h.touch}</p>
       <div class="row">${shell.button('go', shell.s().start, 'main')}${shell.button('back', shell.s().home)}</div>`,
      { go: () => this.start(i), back }, { escape: back },
    );
  }

  protected start(i: number): void {
    const { shell } = this;
    this.stageIndex = i;
    this.ticks = 0;
    shell.hideCard();
    shell.hud.className = `guest ${this.id}`;
    this.open(this.stages[i]!, shell.openPlay(), shell.progress.data.slow ? 0.6 : 1);
    this.louie = new Louie(this.sim!.x - LOUIE_FOLLOW_GAP);
    this.beginTarget();
  }

  // Play ----------------------------------------------------------------------

  // After play ----------------------------------------------------------------

  protected clear(): void {
    const i = this.stageIndex;
    this.shell.stageClear(this.run!, this.ticks, this.h.stageInfo[this.run!.stage.id]!.name,
      this.stages[i + 1] ? () => this.brief(i + 1) : null, () => this.start(i), `#stage-${i}`);
  }

  protected stageOver(why: string[], table: string, answer: string): void {
    const { shell, h } = this;
    shell.stageFailed(this.run!);
    const i = this.stageIndex;
    shell.showCard(
      `${shell.withLouie(shell.s().stageOver, 'hint', false)}${table}
       <div class="why">${why.map(shell.line).join('')}</div>
       <p>${fill(h.stageOverNote, { x: answer })}</p>
       <div class="row">${shell.button('again', shell.s().again, 'main')}${shell.button('quit', shell.s().home)}</div>`,
      { again: () => this.start(i), quit: () => shell.showHome(`#stage-${i}`) }, { tone: 'bad' },
    );
  }

  pause(): void {
    const { shell, run, h } = this;
    if (shell.mode() !== 'play' || !run) return;
    shell.setMode('card');
    const i = this.stageIndex;
    shell.showCard(
      `<h2 id="card-title">${shell.s().paused}</h2><p class="lead">${this.targetLine()}</p>
       <ul class="rules">${h.stageInfo[run.stage.id]!.rules.map((r) => `<li>${r}</li>`).join('')}</ul>
       <div class="row">${shell.button('resume', shell.s().resume, 'main')}${shell.button('restart', shell.s().restart)}${shell.soundButton()}${shell.button('quit', shell.s().home)}</div>`,
      { resume: () => shell.resume(), restart: () => this.start(i), ...shell.soundAction, quit: () => shell.showHome(`#stage-${i}`) },
      { escape: () => shell.resume() },
    );
  }

}

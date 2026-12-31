// What every world after Atom City shares: the shell the page lends it, the
// opening scene, the stage card, pause, pop-ups, and the start and end of a stage.

import { BURST_SECONDS, type Burst, type Ctx, type Look, type Pop } from './art.ts';
import { CARD_WAIT, GOLD_PITCH, type Sfx } from './audio.ts';
import { CALL_XP, type Call } from './calls.ts';
import type { Lang } from './chem.ts';
import { GOALS, type Goal } from './goals.ts';
import type { Recall } from './guide.ts';
import { icon } from './icons.ts';
import type { JudgeEvent, Overload } from './judge.ts';
import { DT } from './loop.ts';
import { LOUIE_FOLLOW_GAP, Louie } from './louie.ts';
import type { Track } from './music.ts';
import type { Gear, Progress } from './progress.ts';
import type { AnyStageId, WorldId } from './registry.ts';
import type { Attempt } from './run.ts';
import type { Solo } from './rounds.ts';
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
  /** One round of Quick Play, with no best time to race. */
  solo?: boolean;
}

/** What the page lends to a world. */
export interface Shell {
  lang(): Lang;
  /** The words shared by every world. */
  s(): Record<'stage' | 'start' | 'home' | 'check' | 'notYet' | 'louieHint' | 'results' | 'stageOver' | 'again' | 'paused' | 'resume' | 'restart' | 'streak' | 'close' | 'xpGained' | 'bestStreak' | 'move' | 'risk' | 'gotFar' | 'combo' | 'gold' | 'timeUp' | 'lostHeart' | 'goOn' | 'round' | 'stopHere' | 'callTitle' | 'callStake' | 'callRight' | 'callWrong' | 'helpFree', string>;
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
  /** Open the help for the stage being played. */
  help(): void;
  /** Show the arena and start its music: the chosen world's, unless a battle names another. */
  openPlay(track?: Track): { w: number; h: number };
  layout(): void;
  showHome(focus?: string): void;
  /** `auto` runs by itself once there was time to read, unless a button is pressed first. */
  showCard(html: string, buttons: CardButtons, options?: { tone?: string; escape?: () => void; auto?: () => void }): void;
  hideCard(): void;
  button(id: string, label: string, kind?: string): string;
  withLouie(title: string, pose: 'hint' | 'bark', bark: boolean): string;
  line(text: string): string;
  say(text: string): void;
  soundButton(): string;
  soundAction: CardButtons;
  statusHtml(): string;
  /** `note` is HTML for the strip over the arena, or empty to hide it. */
  updateStatus(run: Standing, ticks: number, note: string, kind?: 'plan' | 'hint'): void;
  /** The strip while an overload runs: the seconds left, large, and what to do. */
  countdown(o: Overload, text: string): void;
  /** A small jolt of the arena. Nothing moves for players who prefer less motion. */
  jolt(): void;
  gainHtml(run: Attempt<{ id: AnyStageId }, unknown>, ticks: number, xp: number): string;
  /** The hearts on a card, with the one just lost going out. */
  heartsHtml(left: number): string;
  stageClear(run: Attempt<{ id: AnyStageId }, unknown>, ticks: number, name: string, next: (() => void) | null, again: () => void, focus: string): void;
  /** Remember the mistakes of a run that ended early. */
  stageFailed(run: Attempt<{ id: AnyStageId }, unknown>): void;
  /** The note about a new level, or nothing. */
  levelUp(g: { from: number; to: number; unlocked: Gear[] }): string;
  starsHtml(n: number): string;
  /** On every card that ends something: what was just earned for Louie, and the next small goal. */
  nudge(): string;
  /** One dry line, from the Gremlin or Mr. Zorn. */
  quip(mood: 'win' | 'miss'): string;
  /** A short round on the kinds of questions that were missed. */
  fix(stages: readonly AnyStageId[]): void;
  /** Something true about a card that just turned gold, shown on the card that comes next. */
  reveal(world: WorldId, id: string): void;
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
  /** The stage whose help is shown, and the elements to light up in its periodic table. */
  readonly topic: AnyStageId | null;
  readonly marks: readonly string[];
  /** The part of the help that the question on screen asks for from memory, so it stays hidden. */
  readonly recall: Recall | null;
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
  /** One build from a stage, for a run of mixed rounds. */
  round(stage: number, solo: Solo): void;
  scene(then: () => void, focus: string): void;
}

/** The lines of a scene. Who speaks decides the color. */
export const talkHtml = (lines: readonly (readonly string[])[]): string =>
  `<dl class="talk">${lines.map(([who, said]) => `<div class="who-${who === 'Mr. Zorn' ? 'zorn' : who === 'Louie' ? 'louie' : 'gremlin'}"><dt>${who}</dt><dd>${said}</dd></div>`).join('')}</dl>`;

// The stage card and the line of play ------------------------------------------

/** Moving and the yellow button, for keys and for thumbs. The strip over the arena only adds the keys that build. */
export function controlsHtml(goal: Goal, move: string, all = true): string {
  const cap = (html: string, kind = ''): string => `<span class="cap ${kind}">${html}</span>`;
  const item = (key: string, what: string): string => `<li>${key} ${what}</li>`;
  return `<ul class="controls how-keys">${item(cap('← →'), move)}${item(cap('Space', 'go'), goal.act)}${(goal.keys ?? []).filter(([k]) => all || /^\d$/.test(k)).map(([k, what]) => item(cap(k), what)).join('')}</ul>
    <ul class="controls how-touch">${item(cap(icon('left')) + cap(icon('right')), move)}${item(cap(icon('jump'), 'go'), goal.act)}</ul>`;
}

/** What costs a heart, with the heart next to it. */
export const riskHtml = (goal: Goal, label: string): string => `<p class="risk-line"><span class="sr">${label}</span>${icon('heart')}<span>${goal.risk}</span></p>`;

/** The line over the target: where he is in the stage, and what to do, for as long as the stage lasts. */
export const missionHtml = (word: string, index: number, of: number, goal: Goal): string =>
  `<p class="over">${word} ${index + 1}/${of} <span class="mission">${goal.now}</span></p>`;

/** What a world tells the page when one part is overloaded. */
export interface Surge {
  /** Said while the countdown runs. */
  text: string;
  why: string[];
  table: string;
  /** The right answer, for the card at the end of the hearts. */
  answer: string;
}

/** An arena on the page: Mr. Zorn's simulation, Louie, the pop-ups and the labels laid over the picture. */
export abstract class ArenaGame<M extends WorldSim<E>, E> implements Playable {
  sim: M | null = null;
  protected ticks = 0;
  protected louie = new Louie(0);
  protected pops: Pop[] = [];
  protected bursts: Burst[] = [];
  /** Right pieces in a row since the last mistake. */
  protected combo = 0;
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
  abstract get topic(): AnyStageId | null;
  /** No element stands out unless a world says so. */
  get marks(): readonly string[] {
    return [];
  }
  /** Nothing is hidden unless a world says so. */
  get recall(): Recall | null {
    return null;
  }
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

  /** Age the bursts. Called once for each frame drawn, so they also move behind a card. */
  protected fly(): readonly Burst[] {
    if (this.shell.calm()) return (this.bursts = []);
    for (const b of this.bursts) b.age += DT;
    return (this.bursts = this.bursts.filter((b) => b.age < BURST_SECONDS));
  }

  /** Something right at a point of the arena. Each one in a row sounds a step higher. */
  protected good(x: number, y: number, color: string, big = false): void {
    this.combo += 1;
    const step = [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, this.combo - 1)]!;
    this.shell.sfx.play('good', 0, 2 ** (step / 12));
    this.bursts.push({ x, y, color, age: 0, n: big ? 26 : 12 });
    if (this.combo % 5 === 0) this.pop(fill(this.shell.s().combo, { n: this.combo }), '#ffe14d', x, y - 14);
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

/** The call that is on a card now. The browser check reads it to know the answer. */
export let openCall: Call | null = null;

/** Ask for a number before the build. A right one goes straight to play, a wrong one explains the rule first. */
export function askCall(shell: Shell, run: Attempt<{ id: AnyStageId }, unknown>, call: Call): void {
  const s = shell.s();
  const answer = (i: number) => (): void => {
    openCall = null;
    const right = i === call.right;
    run.call(right, CALL_XP);
    if (right) {
      const gained = shell.progress.addXp(CALL_XP);
      shell.sfx.play('good');
      const up = shell.levelUp(gained);
      if (!up) {
        shell.resume();
        return shell.say(fill(s.callRight, { n: CALL_XP }));
      }
      const go = (): void => shell.resume();
      return shell.showCard(`<h2 id="card-title">${fill(s.callRight, { n: CALL_XP })}</h2>${up}<div class="row">${shell.button('fix', s.goOn, 'main')}</div>`, { fix: go }, { tone: 'good', escape: go, auto: go });
    }
    shell.sfx.play('wrong');
    const go = (): void => shell.resume();
    shell.showCard(
      `${shell.withLouie(s.callWrong, 'hint', true)}<p class="lead">${call.show}</p><div class="why">${call.why(i).map(shell.line).join('')}</div>
       <div class="row">${shell.button('fix', s.goOn, 'main')}</div>`,
      { fix: go }, { escape: go },
    );
  };
  openCall = call;
  shell.setMode('card');
  shell.showCard(
    `<p class="over">${s.callTitle}</p><p class="lead called">${call.show}</p><h2 id="card-title">${call.ask}</h2>
     <div class="labels values calls">${call.options.map((o, i) => `<button type="button" class="btn" id="call-${i}"><kbd aria-hidden="true">${'ABCD'[i]}</kbd><span${/^\d+$/.test(o) ? ' class="num"' : ''}>${o}</span></button>`).join('')}</div>
     <p class="stake">${fill(s.callStake, { n: CALL_XP })}</p>`,
    Object.fromEntries(call.options.map((_, i) => [`call-${i}`, answer(i)])),
  );
}

/** Cut an attempt down to one target, one of the first three, for a round of a mixed run. */
export function single<T>(run: Attempt<unknown, T>, solo: Solo): void {
  run.targets = [run.targets[Math.floor(solo.rng() * Math.min(3, run.targets.length))]!];
  run.solo = true;
  run.streak = solo.streak;
}

export abstract class WorldGame<S extends { id: AnyStageId }, T, M extends WorldSim<E>, E, W extends WorldWords> extends ArenaGame<M, E> implements World {
  abstract readonly id: WorldId;
  abstract readonly lessons: World['lessons'];
  run: Attempt<S, T> | null = null;
  protected stageIndex = 0;
  /** Shown in the strip while play waits: why something went wrong. */
  protected hint = '';
  /** Set by the first right move of a stage. Until then the strip shows the controls. */
  protected played = false;
  /** Seconds in which presses do nothing, so a key still held cannot wipe a hint away. */
  private quiet = 0;
  private surge: Surge | null = null;
  private stages: readonly S[];
  /** Set while this is one round of a mixed run. */
  protected solo: Solo | null = null;
  /** Picks the targets. A round brings its own, so everybody gets the same one. */
  protected rng: () => number = Math.random;

  constructor(shell: Shell, layer: HTMLElement, stages: readonly S[]) {
    super(shell, layer);
    this.stages = stages;
  }

  get topic(): AnyStageId | null {
    return this.run?.stage.id ?? null;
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

  /** The stage's goal, its button and what costs a heart. */
  protected get goal(): Goal {
    return GOALS[this.shell.lang()][this.run!.stage.id];
  }

  protected mission(word: string): string {
    if (this.solo) return missionHtml(this.shell.s().round, this.solo.at, this.solo.of, this.goal);
    return missionHtml(word, this.run!.index, this.run!.targets.length, this.goal);
  }

  /** The hearts, the clock, and what the strip over the arena says now. */
  protected status(overload: Overload | null = null): void {
    const { shell, run, sim } = this;
    if (overload && this.surge) {
      shell.updateStatus(run!, this.ticks, '');
      return shell.countdown(overload, this.surge.text);
    }
    const waiting = this.sim !== null && !sim!.started;
    if (this.hint && waiting) return shell.updateStatus(run!, this.ticks, this.hint, 'hint');
    if (!this.played) return shell.updateStatus(run!, this.ticks, controlsHtml(this.goal, shell.s().move, false));
    shell.updateStatus(run!, this.ticks, waiting ? this.waitNote() : '');
  }

  /** What the strip says before the first move of a target. */
  protected abstract waitNote(): string;

  /** Hold play still with a note on what went wrong. It goes on with the next press. */
  protected rest(why: readonly string[]): void {
    this.hint = why.join(' ');
    this.quiet = 0.45;
    this.sim!.started = false;
    this.shell.resume();
    this.shell.say(this.hint.replace(/<[^>]+>/g, ''));
  }

  override step(input: SimInput): void {
    if (this.quiet > 0) {
      this.quiet -= DT;
      return super.step({ dir: 0, jumpHeld: false, jumpPressed: false });
    }
    if (this.hint && (input.dir !== 0 || input.jumpPressed)) this.hint = '';
    super.step(input);
  }

  /**
   * One part of the build went over, was reset at the pad, or was not reset in time.
   * At the pad play goes on at once: the countdown has already said what was wrong.
   * `surge` puts it into words, `clear` empties the part after a lost heart,
   * and `built` goes on once the build is right.
   */
  protected judged(e: JudgeEvent, surge: (part: number, again: boolean) => Surge, clear: (part: number) => void, built: () => void): void {
    const { shell, run } = this;
    if (e.kind === 'built') return built();
    if (e.kind === 'over') {
      run!.slip();
      this.combo = 0;
      this.surge = surge(e.part, run!.misses > 1);
      shell.sfx.play('wrong');
      shell.sfx.play('bark', 0.45);
      shell.jolt();
      return shell.say(this.surge.text.replace(/<[^>]+>/g, ''));
    }
    const { why, table, answer } = this.surge!;
    this.surge = null;
    if (e.kind === 'cleared') {
      shell.sfx.play('burst');
      this.bursts.push({ x: this.sim!.x + PLAYER.w / 2, y: this.sim!.h - 50, color: '#35e0b0', age: 0, n: 22 });
      return;
    }
    shell.setMode('card');
    run!.hearts -= 1; // the mistake itself was counted when the overload began
    shell.sfx.play('heart');
    shell.jolt();
    this.updateHud();
    if (run!.over) return this.stageOver(why, table, answer);
    const fix = (): void => {
      clear(e.part);
      this.sim!.started = false;
      shell.resume();
    };
    this.lostCard(shell.s().timeUp, why, table, fix);
  }

  /** The card after a lost heart. */
  protected lostCard(title: string, why: readonly string[], table: string, fix: () => void): void {
    const { shell, run } = this;
    shell.showCard(
      `${shell.withLouie(title, 'hint', true)}${shell.heartsHtml(run!.hearts)}<p>${fill(shell.s().lostHeart, { n: run!.hearts })}</p>${table}
       <div class="why"><p class="over">${shell.s().louieHint}</p>${why.map(shell.line).join('')}</div>
       <div class="row">${shell.button('fix', shell.s().goOn, 'main')}</div>`,
      { fix }, { tone: 'bad', escape: fix },
    );
  }

  /** Put what was built in the collection. A build with no mistake turns its cards gold. The chime waits for the sound of the right answer. */
  protected keep(ids: readonly string[], wait = CARD_WAIT): { fresh: number; gold: boolean } {
    const { progress, sfx } = this.shell;
    const gold = this.run!.misses === 0;
    const fresh = ids.filter((id) => progress.find(this.id, id)).length;
    const gilt = gold ? ids.filter((id) => progress.gild(this.id, id)) : [];
    for (const id of gilt) this.shell.reveal(this.id, id);
    if (fresh || gilt.length) sfx.play('card', wait, gilt.length ? GOLD_PITCH : 1);
    return { fresh, gold };
  }

  /** What the button of a finished card says. */
  protected onward(next: string): string {
    return this.solo ? this.shell.s().goOn : this.run!.last ? this.shell.s().results : next;
  }

  /** The ribbon on a finished card. */
  protected ribbon(kept: { fresh: number; gold: boolean }, fresh: string): string {
    return kept.gold ? `<strong>${this.shell.s().gold}</strong>` : kept.fresh ? `<strong>${fresh}</strong>` : '';
  }

  /** The class of a card in the collection. */
  protected gilt(id: string): string {
    return this.shell.progress.isGold(this.id, id) ? ' class="gold"' : '';
  }

  // Before play -------------------------------------------------------------

  /** The way in from the menu. The world's own scene waits until the first build is done. */
  enter(i: number): void {
    this.brief(i);
  }

  round(i: number, solo: Solo): void {
    this.start(i, solo);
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
    const { id } = this.stages[i]!;
    const info = h.stageInfo[id]!;
    const goal = GOALS[shell.lang()][id];
    const back = (): void => shell.showHome(`#stage-${i}`);
    shell.showCard(
      `<p class="over">${fill(shell.s().stage, { n: i + 1 })}</p><h2 id="card-title">${info.name}</h2>
       <p class="lead">${info.goal}</p>
       <ul class="rules">${info.rules.map((r) => `<li>${r}</li>`).join('')}</ul>
       ${riskHtml(goal, shell.s().risk)}${controlsHtml(goal, shell.s().move)}
       <p class="how">${shell.s().helpFree}</p>
       <div class="row">${shell.button('go', shell.s().start, 'main')}${shell.button('back', shell.s().home)}</div>`,
      { go: () => this.start(i), back }, { escape: back },
    );
  }

  protected start(i: number, solo: Solo | null = null): void {
    const { shell } = this;
    this.solo = solo;
    this.rng = solo?.rng ?? Math.random;
    this.stageIndex = i;
    this.ticks = 0;
    this.combo = 0;
    this.played = false;
    this.bursts = [];
    shell.hideCard();
    shell.hud.className = `guest ${this.id}`;
    this.open(this.stages[i]!, shell.openPlay(solo ? 'map' : undefined), shell.progress.data.slow ? 0.6 : 1);
    if (solo) single(this.run!, solo);
    this.louie = new Louie(this.sim!.x - LOUIE_FOLLOW_GAP);
    this.begin();
  }

  /** The next target, with nothing left over from the last one. */
  protected begin(): void {
    if (this.run!.index === 1 && !this.shell.progress.data.seen.includes(this.id)) return this.scene(() => this.begin(), `#stage-${this.stageIndex}`);
    this.hint = '';
    this.quiet = 0;
    this.surge = null;
    this.beginTarget();
    // The first target of a stage shows how it plays. From the second on, a number is called before building.
    const call = this.run!.index > 0 ? this.call() : null;
    if (call) askCall(this.shell, this.run!, call);
  }

  /** The number to work out before this target is built, in stages where pieces are counted. */
  protected call(): Call | null {
    return null;
  }

  // Play ----------------------------------------------------------------------

  // After play ----------------------------------------------------------------

  protected clear(): void {
    if (this.solo) return this.solo.done({ ok: true, clean: this.run!.misses === 0 });
    const i = this.stageIndex;
    this.shell.stageClear(this.run!, this.ticks, this.h.stageInfo[this.run!.stage.id]!.name,
      this.stages[i + 1] ? () => this.brief(i + 1) : null, () => this.start(i), `#stage-${i}`);
  }

  protected stageOver(why: string[], table: string, answer: string): void {
    const { shell, h } = this;
    shell.stageFailed(this.run!);
    const i = this.stageIndex;
    const { solo } = this;
    if (solo) {
      const go = (): void => solo.done({ ok: false, clean: false });
      return shell.showCard(
        `${shell.withLouie(shell.s().stageOver, 'hint', false)}${shell.heartsHtml(0)}${table}
         <div class="why">${why.map(shell.line).join('')}</div><p>${fill(h.stageOverNote, { x: answer })}</p>
         <div class="row">${shell.button('next', shell.s().goOn, 'main')}</div>`,
        { next: go }, { tone: 'bad', escape: go },
      );
    }
    shell.showCard(
      `${shell.withLouie(shell.s().stageOver, 'hint', false)}${shell.heartsHtml(0)}
       <p class="lead">${fill(shell.s().gotFar, { n: this.run!.index, m: this.run!.targets.length })}</p>${table}
       <div class="why">${why.map(shell.line).join('')}</div>
       <p>${fill(h.stageOverNote, { x: answer })}</p>
       <div class="row">${shell.button('again', shell.s().again, 'main')}${shell.button('quit', shell.s().home)}</div>`,
      { again: () => this.start(i), quit: () => shell.showHome(`#stage-${i}`) }, { tone: 'bad' },
    );
  }

  pause(): void {
    const { shell, run, h, solo } = this;
    if (shell.mode() !== 'play' || !run) return;
    shell.setMode('card');
    const i = this.stageIndex;
    const info = h.stageInfo[run.stage.id]!;
    shell.showCard(
      `<h2 id="card-title">${shell.s().paused}</h2><p class="lead">${this.targetLine()}</p>
       <ul class="rules">${info.rules.map((r) => `<li>${r}</li>`).join('')}</ul>
       ${riskHtml(this.goal, shell.s().risk)}<p>${info.tip}</p>
       <p class="how how-keys">${info.keys ?? h.keys}</p><p class="how how-touch">${info.touch ?? h.touch}</p>
       <div class="row">${shell.button('resume', shell.s().resume, 'main')}${solo ? '' : shell.button('restart', shell.s().restart)}${shell.soundButton()}${shell.button('quit', solo ? shell.s().stopHere : shell.s().home)}</div>`,
      { resume: () => shell.resume(), ...(solo ? {} : { restart: () => this.start(i) }), ...shell.soundAction, quit: () => (solo ? solo.stop() : shell.showHome(`#stage-${i}`)) },
      { escape: () => shell.resume() },
    );
  }

}

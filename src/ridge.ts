// The Reaction Ridge screen: Balance Bridge's heads-up display, cards and play.

import { bridgeCall, type Call } from './calls.ts';
import {
  ALL_EQUATIONS, RIDGE_STAGES, TYPES, classify, equationHtml, formulaHtml, pickEquations, tally, termHtml, type Equation, type ReactionType, type RidgeStage,
} from './equations.ts';
import { drawRidgeArena, drawRidgeScene, signY } from './ridgeArt.ts';
import { RidgeSim, type RidgeEvent } from './ridgeSim.ts';
import { RIDGE, atomTable, explainOver, explainType, type RidgeStrings } from './ridgeStrings.ts';
import { DT } from './loop.ts';
import type { AnyStageId } from './registry.ts';
import { Attempt } from './run.ts';
import { fill } from './strings.ts';
import { $, WorldGame, type CardButtons, type Shell, type Surge } from './world.ts';

/** XP for finishing before the cart arrives, and for naming the reaction type. */
const BONUS = 10;
/** Seconds the cart takes to cross a finished bridge. */
const CROSSING = 1.1;

export class RidgeGame extends WorldGame<RidgeStage, Equation, RidgeSim, RidgeEvent, RidgeStrings> {
  readonly id = 'ridge';
  readonly lessons = { unit: 'unit-3-ionic-bonding', pages: ['balancing-and-classifying', 'single-replacement-reactions', 'double-replacement-reactions'] };
  /** The sides that are short of an atom while a pier is too high, and how far they have sagged. */
  private short = { left: false, right: false };
  private sag = 0;
  /** How far the cart is over the finished bridge, from 0 to 1. */
  private crossed = 0;
  private signs: HTMLElement[] = [];
  private signMarks: HTMLElement[] = [];

  constructor(shell: Shell, layer: HTMLElement) {
    super(shell, layer, RIDGE_STAGES);
    // The formulas on the piers cannot be changed. Pressing one says why.
    layer.addEventListener('click', (e) => {
      const i = this.signs.indexOf((e.target as HTMLElement).closest<HTMLElement>('.pier-sign')!);
      if (i >= 0) this.locked(this.run!.target.formulas[i]!);
    });
  }

  get h(): RidgeStrings {
    return RIDGE[this.shell.lang()];
  }

  get animating(): boolean {
    return this.cheer && this.crossed < 1;
  }

  collection(): { title: string; note: string; list: string } {
    const { h } = this;
    const got = ALL_EQUATIONS.filter((e) => this.shell.progress.data.found.ridge?.includes(e.id));
    return {
      title: h.built,
      note: `${fill(h.builtNote, { n: got.length, m: ALL_EQUATIONS.length })} ${got.length ? '' : h.builtNone}`,
      list: `<ul class="manifest equations">${got.map((e) => `<li${this.gilt(e.id)}>${equationHtml(e)}</li>`).join('')}</ul>`,
    };
  }

  picture(stage: AnyStageId): string {
    const terms: Partial<Record<AnyStageId, [string, number]>> = { joinSplit: ['H2', 2], replace: ['HCl', 2], burn: ['CH4', 1], units: ['SO4', 3] };
    return `<b>${termHtml(...terms[stage]!)}</b>`;
  }

  readonly drawMenu = drawRidgeScene;

  protected open(stage: RidgeStage, size: { w: number; h: number }, speed: number): void {
    this.run = new Attempt(stage, pickEquations(stage, Math.random));
    this.shell.canvas.setAttribute('aria-label', this.h.arena);
    $('[data-pad=jump]').setAttribute('aria-label', this.h.lay);
    for (const side of ['left', 'right'] as const) $(`[data-pad=${side}]`).setAttribute('aria-label', this.h[side]);
    this.sim = new RidgeSim(stage, this.run.target, size.w, size.h, Math.random, speed);
  }

  protected beginTarget(): void {
    const { run, sim, shell, h } = this;
    sim!.setTarget(run!.target);
    this.pops = [];
    this.cheer = false;
    this.crossed = 0;
    this.level();
    this.showTarget();
    shell.layout();
    shell.resume();
    shell.say(`${this.targetLine().replace(/<[^>]+>/g, '')}. ${h.plan}`);
  }

  private level(): void {
    this.short = { left: false, right: false };
    this.sag = 0;
  }

  /** Only once the table stops counting for the student. Before that, trying planks is the way to learn it. */
  protected override call(): Call | null {
    const { id } = this.run!.stage;
    return id === 'burn' || id === 'units' ? bridgeCall(this.run!.target, this.shell.lang(), Math.random) : null;
  }

  protected targetLine(): string {
    return `${this.h.target}: ${equationHtml(this.run!.target, this.run!.target.formulas.map(() => 1))}`;
  }

  // Heads-up display ----------------------------------------------------------

  /** The number of piers changes with the equation, so the display is built for each one. */
  private showTarget(): void {
    const { shell, run, h } = this;
    const { formulas, left } = run!.target;
    shell.hud.innerHTML = `
      <div id="target"><div>${this.mission(h.target)}<div id="atoms"></div></div></div>
      <div id="counters" style="--piers:${formulas.length}">${formulas.map((f, i) => `<div class="counter pier" role="img" id="pier-${i}"><b></b><span class="formula">${formulaHtml(f)}</span></div>`).join('')}</div>
      ${shell.statusHtml()}`;
    $('#pause').onclick = () => this.pause();

    const span = (kind: string, text: string): HTMLElement => {
      const node = document.createElement('span');
      node.className = kind;
      node.innerHTML = text;
      return node;
    };
    this.signs = formulas.map(() => span('pier-sign', ''));
    this.signMarks = formulas.slice(1).map((_, i) => span('mark', i + 1 === left ? '→' : '+'));
    this.layer.replaceChildren(...this.signs, ...this.signMarks);
    this.updateHud(); // filled now, because its height decides the size of the arena
  }

  updateHud(): void {
    const { sim, run, h, shell } = this;
    if (!sim || !run) return;
    const eq = run.target;
    eq.formulas.forEach((f, i) => {
      const n = sim.stacks[i]!;
      const node = $(`#pier-${i}`);
      if (node.dataset.n === String(n)) return;
      node.dataset.n = String(n);
      node.setAttribute('aria-label', fill(h.coefficient, { f, n }));
      this.signs[i]!.classList.toggle('empty', n === 0);
      $('b', node).textContent = String(n);
      this.signs[i]!.innerHTML = termHtml(f, n);
    });
    // The table counts in the first stages, and after a miss in the later ones.
    const table = atomTable(eq, sim.stacks, run.stage.counted || run.misses > 0, shell.lang());
    const atoms = $('#atoms');
    if (atoms.dataset.html !== table) {
      atoms.dataset.html = table;
      atoms.innerHTML = table;
    }
    this.status(sim.judge.overload);
  }

  protected waitNote(): string {
    return this.h.plan;
  }

  // Play ----------------------------------------------------------------------

  key(code: string): void {
    if (code === 'KeyP' || code === 'Escape') this.pause();
  }

  protected onEvent(e: RidgeEvent): void {
    const { shell: { sfx }, h } = this;
    switch (e.kind) {
      case 'lay':
        this.bump(`#pier-${e.pier}`);
        sfx.play('plank');
        if (this.sim!.stacks[e.pier]! > this.run!.target.answer[e.pier]!) return;
        this.played = true;
        this.pop('+1', '#ffe14d', e.x, e.y);
        return this.good(e.x, e.y + 24, '#ffcf3f');
      case 'arrive':
        sfx.play('whistle');
        return this.pop(h.cartPop, '#ffe14d', 0, signY(this.sim!.floorY) - 34);
      case 'rock':
        sfx.play('spark');
        this.pop(e.lost === null ? h.missPop : h.lostPop, '#ffb0a6', e.x, e.y);
        if (e.lost !== null) this.bump(`#pier-${e.lost}`);
        return;
      default:
        return this.judged(e, (part, again) => this.surgeOf(part, again), (part) => this.sim!.clear(part), () => this.holds());
    }
  }

  /** A pier with too many planks: the bridge sags on the side that is short. */
  private surgeOf(part: number, again: boolean): Surge {
    const { shell, h } = this;
    const eq = this.run!.target;
    const have = [...this.sim!.stacks];
    const rows = tally(eq, have);
    this.short = { left: rows.some((r) => r.left < r.right), right: rows.some((r) => r.right < r.left) };
    this.sag = shell.calm() ? 1 : 0.01;
    return {
      text: fill(h.overload, { f: formulaHtml(eq.formulas[part]!) }),
      why: explainOver(eq, part, have, shell.lang(), again),
      table: `<p class="over">${h.counts}</p><ul class="tally atoms-tally">${rows.map((r) =>
        `<li class="${r.left === r.right ? 'good' : 'bad'}"><b>${r.left} | ${r.right}</b><span>${formulaHtml(r.unit)}</span></li>`).join('')}</ul>`,
      answer: equationHtml(eq),
    };
  }

  private locked(formula: string): void {
    const { shell, h } = this;
    if (shell.mode() !== 'play' || !/\d/.test(formula)) return;
    shell.setMode('card');
    const back = (): void => shell.resume();
    shell.showCard(
      `<h2 id="card-title">${h.lockedTitle}</h2><p>${fill(h.locked, { f: formulaHtml(formula) })}</p><div class="row">${shell.button('back', h.back, 'main')}</div>`,
      { back }, { escape: back },
    );
  }

  /** The bridge is right: the cart crosses, then the bonus question. */
  private holds(): void {
    const { shell, run, sim, h } = this;
    shell.setMode('card');
    const { xp } = run!.hit(this.ticks);
    const early = sim!.early;
    this.cheer = true;
    this.crossed = shell.calm() ? 1 : 0;
    this.pops = [];
    shell.sfx.play('right');
    shell.sfx.play('whistle', 0.5);
    for (const p of sim!.piers) this.good(p.x, signY(sim!.floorY), '#ffe14d', true);
    this.updateHud();
    const eq = run!.target;
    const buttons: CardButtons = {};
    for (const t of TYPES) buttons[`type-${t}`] = () => this.finished(t, xp, early);
    this.after(() => shell.showCard(
      `${shell.withLouie(h.typeTitle, 'bark', run!.streak > 1)}<p class="lead">${equationHtml(eq)}</p><p>${h.typeAsk}</p>
       <div class="labels types">${TYPES.map((t) => shell.button(`type-${t}`, h.types[t])).join('')}</div>`,
      buttons, { tone: 'good' },
    ), CROSSING * 1000 + 100);
  }

  private finished(picked: ReactionType, xp: number, early: boolean): void {
    const { shell, run, h } = this;
    const eq = run!.target;
    const type = classify(eq);
    const right = picked === type;
    const bonus = (right ? BONUS : 0) + (early ? BONUS : 0);
    run!.xp += bonus;
    const kept = this.keep([eq.id], 0);
    const go = (): void => {
      if (run!.last) return this.clear();
      run!.next();
      this.begin();
    };
    shell.showCard(
      `${shell.withLouie(h.done, 'bark', run!.streak > 1)}
       <div class="ecard bridge${kept.gold ? ' gold' : ''}">${this.ribbon(kept, h.newCard)}${equationHtml(eq)}</div>
       <div class="why"><p class="${right ? 'ahead' : 'behind'}">${fill(right ? h.typeRight : h.typeWrong, { n: BONUS, t: h.types[type], w: h.types[picked] })}</p><p>${explainType(eq, picked, shell.lang())}</p></div>
       <p>${fill(early ? h.early : h.late, { n: BONUS })}</p>
       ${shell.gainHtml(run!, this.ticks, xp + bonus)}
       <div class="row">${shell.button('next', run!.last ? shell.s().results : h.next, 'main')}</div>`,
      { next: go }, { tone: 'good', auto: go },
    );
  }

  // Drawing -------------------------------------------------------------------

  draw(): void {
    const { sim, shell } = this;
    if (!sim) return;
    const calm = shell.calm();
    if (shell.mode() !== 'play' && !calm) {
      this.seconds += DT;
      if (this.cheer) this.crossed = Math.min(1, this.crossed + DT / CROSSING);
    }
    if (!sim.judge.overload && !sim.judge.halt) this.level();
    else if (this.sag > 0) this.sag = Math.min(1, this.sag + DT * 3);
    const { coat, goggles } = shell.progress.data;
    drawRidgeArena(shell.ctx, sim, {
      coat, goggles, time: calm ? 0 : this.seconds, calm, pops: this.pops, bursts: this.fly(), cheer: this.cheer, louie: this.louie,
      left: this.run!.target.left, drop: { left: this.short.left ? this.sag : 0, right: this.short.right ? this.sag : 0 }, crossed: this.crossed,
    });
    const y = signY(sim.floorY);
    sim.piers.forEach((p, i) => {
      this.put(this.signs[i]!, p.x, y);
      const next = sim.piers[i + 1];
      if (next) this.put(this.signMarks[i]!, (p.x + p.w / 2 + next.x - next.w / 2) / 2, y);
    });
  }
}

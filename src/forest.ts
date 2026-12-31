// The Bond Forest screen: Molecule Forge's heads-up display, cards and play.

import { electronCall, type Call } from './calls.ts';
import { formulaHtml } from './equations.ts';
import { drawForestArena, drawForestScene } from './forestArt.ts';
import { ForestSim, type ForestEvent } from './forestSim.ts';
import {
  FOREST, answerLine, askHtml, bonusFor, explainForest, factsHtml, slotName, slotSign, slotValue, summary, worked, type Bonus, type ForestStrings,
} from './forestStrings.ts';
import { symbolsIn } from './guide.ts';
import { DT } from './loop.ts';
import { ALL_GROWN, FOREST_STAGES, checkForest, pickTargets, type ForestStage, type ForestTarget } from './molecules.ts';
import type { AnyStageId } from './registry.ts';
import { Attempt } from './run.ts';
import { fill } from './strings.ts';
import { $, WorldGame, type CardButtons, type Shell, type Surge } from './world.ts';

/** XP for finishing before sundown, and for the bonus question. */
const BONUS = 10;

export class ForestGame extends WorldGame<ForestStage, ForestTarget, ForestSim, ForestEvent, ForestStrings> {
  readonly id = 'forest';
  readonly lessons = { unit: 'unit-4-covalent-bonding', pages: ['lewis-structures', 'vsepr', 'bond-polarity', 'overall-polarity', 'naming-formulas'] };
  private signs: HTMLElement[] = [];
  /** How far the branches have bent since the shape last changed. */
  private bend = 1;

  constructor(shell: Shell, layer: HTMLElement) {
    super(shell, layer, FOREST_STAGES);
  }

  get h(): ForestStrings {
    return FOREST[this.shell.lang()];
  }

  get animating(): boolean {
    return this.cheer || this.bend < 1;
  }

  collection(): { title: string; note: string; list: string } {
    const { h } = this;
    const got = ALL_GROWN.filter((m) => this.shell.progress.data.found.forest?.includes(m.id));
    return {
      title: h.built,
      note: `${fill(h.builtNote, { n: got.length, m: ALL_GROWN.length })} ${got.length ? '' : h.builtNone}`,
      list: `<ul class="manifest grown">${got.map((m) => `<li${this.gilt(m.id)}><b class="formula">${formulaHtml(m.id)}</b></li>`).join('')}</ul>`,
    };
  }

  picture(stage: AnyStageId): string {
    const text: Partial<Record<AnyStageId, string>> = { lewis: 'O=O', shapes: '109.5°', polarity: 'H→F', covalentNames: 'N<sub>2</sub>O<sub>4</sub>' };
    return `<b>${text[stage]!}</b>`;
  }

  readonly drawMenu = drawForestScene;

  protected open(stage: ForestStage, size: { w: number; h: number }, speed: number): void {
    this.run = new Attempt(stage, pickTargets(stage, Math.random));
    this.run.checked = stage.id !== 'lewis';
    this.shell.canvas.setAttribute('aria-label', this.h.arena);
    $('[data-pad=jump]').setAttribute('aria-label', this.h.put);
    for (const side of ['left', 'right'] as const) $(`[data-pad=${side}]`).setAttribute('aria-label', this.h[side]);
    this.sim = new ForestSim(stage, this.run.target, size.w, size.h, Math.random, speed);
  }

  protected beginTarget(): void {
    const { run, sim, shell, h } = this;
    sim!.setTarget(run!.target);
    this.pops = [];
    this.cheer = false;
    this.bend = 1;
    this.showTarget();
    shell.layout();
    shell.resume();
    shell.say(`${this.targetLine().replace(/<[^>]+>/g, '')}. ${h.plan}`);
  }

  protected override call(): Call | null {
    const t = this.run!.target;
    return t.kind === 'lewis' ? electronCall(t.mol, this.shell.lang()) : null;
  }

  override get marks(): readonly string[] {
    return symbolsIn(this.run!.target.id);
  }

  protected targetLine(): string {
    return `${this.h.target}: ${askHtml(this.run!.target, this.shell.lang())}`;
  }

  // Heads-up display ----------------------------------------------------------

  private showTarget(): void {
    const { shell, run, sim, h } = this;
    const t = run!.target;
    shell.hud.innerHTML = `
      <div id="target"><div>${this.mission(h.target)}<h2>${askHtml(t, shell.lang())}</h2></div><div id="facts"></div></div>
      <div id="counters"><button type="button" class="counter undo" id="undo"><span class="what"></span><b></b><span class="minus">${h.undo}</span><kbd aria-hidden="true">X</kbd></button>${t.kind === 'lewis' ? '' : `<button type="button" class="btn go" id="check" aria-label="${h.checkLabel}">${shell.s().check}</button>`}</div>
      ${shell.statusHtml()}`;
    $('#undo').onclick = () => this.undo();
    if (t.kind !== 'lewis') $('#check').onclick = () => this.check();
    $('#pause').onclick = () => this.pause();
    this.signs = sim!.slots.map(() => {
      const node = document.createElement('span');
      node.className = 'stump-sign';
      return node;
    });
    this.layer.replaceChildren(...(t.kind === 'lewis' ? [] : this.signs));
    this.updateHud(); // filled now, because its height decides the size of the arena
  }

  updateHud(): void {
    const { sim, run, h, shell } = this;
    if (!sim || !run) return;
    const t = run.target;
    const lang = shell.lang();
    const set = (node: HTMLElement, html: string): void => {
      if (node.dataset.html === html) return;
      node.dataset.html = html;
      node.innerHTML = html;
    };
    const i = sim.near;
    const slot = sim.slots[i]!;
    const [name, value] = [slotName(t, slot, lang), slotValue(t, slot, sim.vals[i]!, lang)];
    const node = $<HTMLButtonElement>('#undo');
    set($('.what', node), name);
    set($('b', node), value);
    node.disabled = !slot.dial && sim.vals[i] === slot.min;
    node.setAttribute('aria-label', fill(h.undoAt, { x: name, n: value }));
    set($('#facts'), factsHtml(t, sim.vals, lang));
    if (t.kind !== 'lewis') {
      sim.slots.forEach((s, k) => {
        set(this.signs[k]!, slotSign(t, s, sim.vals[k]!, lang));
        this.signs[k]!.classList.toggle('near', k === i);
        this.signs[k]!.classList.toggle('tight', sim.slots.length > 2 && sim.w < 360);
      });
    }
    this.status(sim.judge.overload);
  }

  protected waitNote(): string {
    return this.h.plan;
  }

  // Play ----------------------------------------------------------------------

  key(code: string): void {
    if (code === 'KeyX' || code === 'ArrowDown' || code === 'KeyS' || code === 'Backspace') this.undo();
    else if (code === 'Enter' || code === 'NumpadEnter') this.check();
    else if (code === 'KeyP' || code === 'Escape') this.pause();
  }

  private undo(): void {
    if (this.shell.mode() !== 'play' || !this.sim?.take(this.sim.near)) return;
    this.shell.sfx.play('toss');
    this.moved(this.sim.near);
  }

  /** Something changed at a stump. */
  private moved(slot: number): void {
    if (this.sim!.slots[slot]!.part === 'shape' && !this.shell.calm()) this.bend = 0;
    this.updateHud();
  }

  protected onEvent(e: ForestEvent): void {
    const { sfx } = this.shell;
    const { h } = this;
    if (e.kind === 'place') {
      this.moved(e.slot);
      this.bump('#undo');
      this.played = true;
      if (this.run!.stage.id !== 'lewis') return sfx.play('plank');
      if (typeof this.sim!.verdict === 'object') return; // too many, which has its own sound
      this.good(e.x, e.y + 10, '#ffe14d');
      if (this.sim!.spent && this.sim!.verdict !== 'right') this.rethink();
    } else if (e.kind === 'full') {
      sfx.play('locked');
      this.pop(h.fullPop, '#ffe14d', e.x, e.y);
    } else if (e.kind === 'dusk') {
      sfx.play('hook');
      this.pop(h.duskPop, '#ffc06a', this.sim!.w / 2, 40);
    } else if (e.kind !== 'burr') {
      this.judged(e, (part, again) => this.surgeOf(part, again), (part) => this.sim!.clear(part), () => this.holds());
    } else {
      sfx.play('spark');
      this.pop(e.lost === null ? h.missPop : h.lostPop, '#ffb0a6', e.x, e.y);
      if (e.lost !== null) this.moved(e.lost);
    }
  }

  /** Every electron is placed, but not where they belong. Moving them is part of the method, so this costs nothing. */
  private rethink(): void {
    const { run, sim, shell } = this;
    const t = run!.target;
    shell.sfx.play('bark');
    sim!.placing = 0; // the next press counts
    this.rest(explainForest(t, sim!.vals, checkForest(t, sim!.vals), shell.lang(), false));
  }

  private surgeOf(part: number, again: boolean): Surge {
    const { shell, sim, h } = this;
    const t = this.run!.target;
    const lang = shell.lang();
    const vals = [...sim!.vals];
    return {
      text: fill(h.overload, { x: slotName(t, sim!.slots[part]!, lang) }),
      why: explainForest(t, vals, { ok: false, mistake: 'tooMany' }, lang, again),
      table: `<p class="lead">${askHtml(t, lang)}</p><p class="yours">${summary(t, vals, sim!.slots, lang)}</p>`,
      answer: answerLine(t, lang),
    };
  }

  private check(): void {
    const { shell, sim, run, h } = this;
    if (shell.mode() !== 'play' || !sim || !run || run.stage.id === 'lewis') return;
    shell.setMode('card');
    const t = run.target;
    const lang = shell.lang();
    const vals = [...sim.vals];
    const result = checkForest(t, vals);
    if (result.ok) return this.holds();
    run.miss();
    shell.sfx.play('heart');
    shell.sfx.play('bark', 0.45);
    this.updateHud();
    const why = explainForest(t, vals, result, lang, run.misses > 1);
    const table = `<p class="lead">${askHtml(t, lang)}</p><p class="yours">${summary(t, vals, sim.slots, lang)}</p>`;
    this.after(() => {
      if (run.over) return this.stageOver(why, table, answerLine(t, lang));
      const fix = (): void => shell.resume();
      shell.showCard(
        `${shell.withLouie(shell.s().notYet, 'hint', true)}${table}
         <div class="why"><p class="over">${shell.s().louieHint}</p>${why.map(shell.line).join('')}</div>
         <p>${fill(h.heartLost, { n: run.hearts })}</p>
         <div class="row">${shell.button('fix', h.fix, 'main')}</div>`,
        { fix }, { tone: 'bad', escape: fix },
      );
    }, 300);
  }

  /** The molecule is right: the forest blooms, then the bonus question. */
  private holds(): void {
    const { shell, run, sim, h } = this;
    shell.setMode('card');
    const { xp } = run!.hit(this.ticks);
    const early = sim!.early;
    this.cheer = true;
    this.pops = [];
    shell.sfx.play('right');
    this.good(sim!.w / 2, sim!.floorY / 2, '#ffd0e4', true);
    this.updateHud();
    const t = run!.target;
    const bonus = bonusFor(t, shell.lang(), Math.random);
    const buttons: CardButtons = {};
    bonus.options.forEach((_, i) => (buttons[`pick-${i}`] = () => this.finished(bonus, i, xp, early)));
    const long = bonus.options.some((o) => o.length > 18);
    this.after(() => shell.showCard(
      `${shell.withLouie(h.bonusTitle, 'bark', run!.streak > 1)}<p class="lead">${askHtml(t, shell.lang())}</p><p>${fill(h.bonus, { x: bonus.ask })}</p>
       <div class="labels types${long ? ' long' : ''}">${bonus.options.map((o, i) => shell.button(`pick-${i}`, o)).join('')}</div>`,
      buttons, { tone: 'good' },
    ), 900);
  }

  private finished(bonus: Bonus, picked: number, xp: number, early: boolean): void {
    const { shell, run, h } = this;
    const t = run!.target;
    const lang = shell.lang();
    const right = picked === bonus.right;
    const more = (right ? BONUS : 0) + (early ? BONUS : 0);
    run!.xp += more;
    const kept = this.keep([t.id], 0);
    const lines = worked(t, lang);
    const go = (): void => {
      if (run!.last) return this.clear();
      run!.next();
      this.begin();
    };
    shell.showCard(
      `${shell.withLouie(h.done, 'bark', run!.streak > 1)}
       <div class="ecard tree${kept.gold ? ' gold' : ''}">${this.ribbon(kept, h.newCard)}<span class="formula">${formulaHtml(t.id)}</span><span>${lines.join('<br>')}</span></div>
       <div class="why"><p class="${right ? 'ahead' : 'behind'}">${fill(right ? h.bonusRight : h.bonusWrong, { n: BONUS, t: bonus.options[bonus.right]! })}</p>${lines.includes(bonus.why) ? '' : `<p>${bonus.why}</p>`}</div>
       <p>${fill(early ? h.early : h.late, { n: BONUS })}</p>
       ${shell.gainHtml(run!, this.ticks, xp + more)}
       <div class="row">${shell.button('next', run!.last ? shell.s().results : h.next, 'main')}</div>`,
      { next: go }, { tone: 'good', auto: go },
    );
  }

  // Drawing -------------------------------------------------------------------

  draw(): void {
    const { sim, shell } = this;
    if (!sim) return;
    const calm = shell.calm();
    if (shell.mode() !== 'play' && !calm) this.seconds += DT;
    this.bend = calm ? 1 : Math.min(1, this.bend + DT * 6);
    const { coat, goggles } = shell.progress.data;
    drawForestArena(shell.ctx, sim, {
      coat, goggles, time: calm ? 0 : this.seconds, calm, pops: this.pops, bursts: this.fly(), cheer: this.cheer, louie: this.louie, target: this.run!.target, bend: this.bend,
    });
    if (this.run!.target.kind !== 'lewis') sim.stumps.forEach((x, i) => this.put(this.signs[i]!, x, sim.floorY + 13));
  }
}

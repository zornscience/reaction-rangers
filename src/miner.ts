// Mole Miner, for any topic: the display, the check of the setup, the question
// about its value, and play. A world turns each of its tasks into a Job and
// brings its own words and pictures. `chainJob` makes the Job for a conversion.

import type { Ctx, Look } from './art.ts';
import type { Lang } from './chem.ts';
import { checkChain, struck, unitsLeft, valueChoices, type Conversion, type Factor } from './convert.ts';
import { DT } from './loop.ts';
import { SIGN_H, signY, type MinerLook } from './minerArt.ts';
import { MinerSim, type Dig, type MinerEvent } from './minerSim.ts';
import { MINER, explainChain, explainValue, factorHtml, quantityHtml, setupHtml, unitsHtml, type MinerWords, type UnitHtml } from './minerStrings.ts';
import type { AnyStageId } from './registry.ts';
import { Attempt } from './run.ts';
import { fill } from './strings.ts';
import { $, WorldGame, type CardButtons } from './world.ts';

/** A button at the top: what is in one place of the cart. Pressing it takes that out. */
export interface Slot {
  html: string;
  label: string;
  /** Its place in the cart, or -1 when there is nothing to take out. */
  pick: number;
}

export interface Choice {
  html: string;
  ok: boolean;
  /** Said when a wrong one is picked. */
  why: string;
}

/** One task, ready to play in one language. */
export interface Job {
  /** What it adds to the collection. */
  find: string;
  /** The sign over each tunnel, as HTML. */
  signs: string[];
  limit: number;
  /** With a full cart, a new pick takes the place of the last one. */
  swap: boolean;
  /** A right cart: the tunnels to dig in, in order. */
  goal: readonly number[];
  /** The question, and a line under it. `help` is true when the student gets extra support. */
  ask: string;
  note(picks: readonly number[], help: boolean): string;
  slots(picks: readonly number[], help: boolean): Slot[];
  /** Null when the cart is right, otherwise what to say. */
  check(picks: readonly number[], again: boolean): string[] | null;
  /** The cart as it is, shown on the cards. */
  cart(picks: readonly number[]): string;
  /** What is asked once the cart is right. */
  valueAsk: string;
  choices: Choice[];
  /** The task worked out in one line, and what the card says about it. */
  answer: string;
  card: string;
}

export interface MinerStage {
  id: AnyStageId;
  rock: number;
  /** Extra support from the start. Otherwise it comes after a miss. */
  guided: boolean;
}

/** The Job for a conversion: each tunnel is a factor, and the cart holds the setup. */
export function chainJob(c: Conversion, steps: number, lang: Lang, unit: UnitHtml, rng: () => number, slip: (f: Factor) => string): Omit<Job, 'find' | 'card' | 'ask' | 'note'> & { left(picks: readonly number[]): string } {
  const words = MINER[lang];
  const chosen = (picks: readonly number[]): Factor[] => picks.map((i) => c.factors[i]!);
  const right = chosen(c.path);
  const plain = (html: string): string => html.replace(/<sup>/g, '^').replace(/<[^>]+>/g, '');
  return {
    signs: c.factors.map((f) => factorHtml(f, unit)),
    limit: steps,
    swap: true,
    goal: c.path,
    slots: (picks, help) => {
      const cut = help ? struck(c.start, chosen(picks)) : [];
      return Array.from({ length: steps }, (_, i) => {
        const f = c.factors[picks[i]!];
        return f ? { html: factorHtml(f, unit, [!!cut[1 + i * 2], !!cut[2 + i * 2]]), label: fill(words.takeOut, { x: plain(factorHtml(f, unit)) }), pick: i }
          : { html: fill(words.step, { n: i + 1 }), label: fill(words.emptyStep, { n: i + 1 }), pick: -1 };
      });
    },
    left: (picks) => fill(words.unitsLeft, { x: unitsHtml(unitsLeft(c.start, chosen(picks)), unit, words.noUnits) }),
    check: (picks, again) => {
      const result = checkChain(c, chosen(picks));
      return result.ok ? null : explainChain(c, chosen(picks), result, unit, lang, again, slip);
    },
    cart: (picks) => setupHtml(c, chosen(picks), unit),
    valueAsk: `${setupHtml(c, right, unit)} = ?`,
    choices: valueChoices(c, rng).map((o) => ({ html: quantityHtml({ n: o.n, unit: c.want }, unit), ok: !o.mistake, why: o.mistake ? explainValue(c, o.mistake, unit, lang) : '' })),
    answer: setupHtml(c, right, unit, true),
  };
}

/** Seconds the cart takes to roll away, or to settle after a wrong check. */
const ROLL = 0.9;

export abstract class MinerGame<S extends MinerStage & { id: AnyStageId }, T, W extends MinerWords> extends WorldGame<S, T, MinerSim, MinerEvent, W> {
  /** The task that is up, in the language in use. */
  job: Job | null = null;
  private signs: HTMLElement[] = [];
  private rolled = 0;
  private tip = 0;

  /** Five tasks for one run of a stage. */
  protected abstract pick(stage: S, rng: () => number): T[];
  protected abstract makeJob(task: T, stage: S, rng: () => number): Job;
  protected abstract drawArena(ctx: Ctx, sim: MinerSim, look: MinerLook): void;

  get animating(): boolean {
    return (this.cheer && this.rolled < 1) || (this.tip > 0 && this.tip < 1);
  }

  private get help(): boolean {
    return this.run!.stage.guided || this.run!.misses > 0;
  }

  protected open(stage: S, size: { w: number; h: number }, speed: number): void {
    const { shell, h } = this;
    this.run = new Attempt(stage, this.pick(stage, Math.random));
    shell.hud.classList.add('miner');
    shell.canvas.setAttribute('aria-label', h.arena);
    $('[data-pad=jump]').setAttribute('aria-label', h.dig);
    for (const side of ['left', 'right'] as const) $(`[data-pad=${side}]`).setAttribute('aria-label', h[side]);
    this.sim = new MinerSim(stage.rock, this.nextJob(), size.w, size.h, Math.random, speed);
  }

  private nextJob(): Dig {
    this.job = this.makeJob(this.run!.target, this.run!.stage, Math.random);
    const { signs, limit, swap } = this.job;
    return { tunnels: signs.length, limit, swap };
  }

  override leave(): void {
    super.leave();
    this.job = null;
  }

  protected beginTarget(): void {
    const { sim, shell, h } = this;
    sim!.setJob(this.nextJob());
    this.pops = [];
    this.cheer = false;
    this.rolled = this.tip = 0;
    this.showTarget();
    shell.layout();
    shell.resume();
    shell.say(`${this.targetLine().replace(/<[^>]+>/g, '')}. ${h.plan}`);
  }

  protected targetLine(): string {
    return `${this.h.target}: ${this.job!.ask}`;
  }

  // Heads-up display ----------------------------------------------------------

  private showTarget(): void {
    const { shell, run, h } = this;
    const job = this.job!;
    const n = job.slots([], false).length;
    shell.hud.innerHTML = `
      <div id="target"><div><p class="over">${h.target} ${run!.index + 1}/${run!.targets.length}</p><h2>${job.ask}</h2><p id="note"></p></div></div>
      <div id="counters" style="--slots:${n}">${Array.from({ length: n }, (_, i) => `<button type="button" class="counter slot" id="slot-${i}"><span class="load"></span><span class="minus" aria-hidden="true">${job.swap ? '−' : '−1'}</span><kbd aria-hidden="true">${i + 1}</kbd></button>`).join('')}
        <button type="button" class="btn go" id="check" aria-label="${h.checkLabel}">${shell.s().check}</button></div>
      ${shell.statusHtml()}`;
    for (let i = 0; i < n; i++) $(`#slot-${i}`).onclick = () => this.unload(i);
    $('#check').onclick = () => this.check();
    $('#pause').onclick = () => this.pause();
    this.signs = job.signs.map((html) => {
      const node = document.createElement('span');
      node.className = 'tunnel-sign';
      node.innerHTML = html;
      return node;
    });
    this.layer.replaceChildren(...this.signs);
    // Filled with a right cart first, and kept at that height, because the display
    // decides the size of the arena and the arena must not jump during play.
    this.fillHud(job.goal, true);
    for (const part of ['#target', '#counters'].map((sel) => $(sel))) part.style.minHeight = `${part.offsetHeight}px`;
    this.updateHud();
  }

  updateHud(): void {
    const { sim, run, h, shell } = this;
    if (!sim || !run || !this.job) return;
    const { hud } = shell;
    const before = hud.offsetHeight;
    this.fillHud(sim.picks, this.help);
    shell.updateStatus(run, this.ticks, sim.started, h.plan);
    if (hud.offsetHeight !== before && shell.mode() === 'play') shell.layout();
  }

  private fillHud(picks: readonly number[], help: boolean): void {
    const job = this.job!;
    job.slots(picks, help).forEach((slot, i) => {
      const node = $<HTMLButtonElement>(`#slot-${i}`);
      if (node.dataset.html === slot.html) return;
      node.dataset.html = slot.html;
      node.disabled = slot.pick < 0;
      node.setAttribute('aria-label', slot.label);
      $('.load', node).innerHTML = slot.html;
    });
    const note = job.note(picks, help);
    const line = $('#note');
    if (line.dataset.html !== note) {
      line.dataset.html = note;
      line.innerHTML = note;
    }
  }

  // Play ----------------------------------------------------------------------

  key(code: string): void {
    const slot = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(code.replace('Numpad', 'Digit'));
    if (slot >= 0) this.unload(slot);
    else if (code === 'Enter' || code === 'NumpadEnter') this.check();
    else if (code === 'KeyP' || code === 'Escape') this.pause();
  }

  private unload(i: number): void {
    const { shell, sim, job } = this;
    if (shell.mode() !== 'play' || !sim || !job) return;
    const slot = job.slots(sim.picks, false)[i];
    if (!slot || !sim.unload(slot.pick)) return;
    shell.sfx.play('toss');
    this.updateHud();
  }

  protected onEvent(e: MinerEvent): void {
    const { sfx } = this.shell;
    const { h } = this;
    if (e.kind === 'dig') {
      sfx.play('plank');
      this.pop('+1', '#ffe14d', e.x, e.y);
    } else if (e.kind === 'full') {
      sfx.play('locked');
      this.pop(h.fullPop, '#ffe14d', e.x, e.y);
    } else {
      sfx.play('spark');
      this.pop(e.lost === null ? h.missPop : h.lostPop, '#ffb0a6', e.x, e.y);
    }
  }

  private check(): void {
    const { shell, sim, run, h, job } = this;
    if (shell.mode() !== 'play' || !sim || !run || !job) return;
    shell.setMode('card');
    const picks = [...sim.picks];
    const why = job.check(picks, run.misses > 0);
    if (!why) {
      shell.sfx.play('hook');
      return this.askValue(new Set(), []);
    }
    this.tip = shell.calm() ? 1 : 0.01;
    run.miss();
    shell.sfx.play('wrong');
    shell.sfx.play('bark', 0.45);
    this.updateHud();
    const table = `<p class="over">${job.swap ? h.yourSetup : h.yourCart}</p><div class="lead cart">${job.cart(picks)}</div>`;
    this.after(() => {
      if (run.over) return this.stageOver(why, table, job.answer);
      const fix = (): void => {
        this.tip = 0;
        shell.resume();
      };
      shell.showCard(
        `${shell.withLouie(shell.s().notYet, 'hint', true)}${table}
         <div class="why"><p class="over">${shell.s().louieHint}</p>${why.map(shell.line).join('')}</div>
         <p>${fill(h.heartLost, { n: run.hearts })}</p>
         <div class="row">${shell.button('fix', h.fix, 'main')}</div>`,
        { fix }, { tone: 'bad', escape: fix },
      );
    });
  }

  /** The setup is right. Now its value, scored on its own. */
  private askValue(tried: ReadonlySet<number>, why: string[]): void {
    const { shell, run, h } = this;
    const job = this.job!;
    const buttons: CardButtons = {};
    job.choices.forEach((o, i) => {
      buttons[`value-${i}`] = () => {
        if (o.ok) return this.weighed();
        run!.miss();
        shell.sfx.play('wrong');
        this.updateHud();
        if (run!.over) return this.stageOver([o.why], '', job.answer);
        // The first miss names the mistake. The second also works it out.
        this.askValue(new Set([...tried, i]), run!.misses > 1 ? [o.why, job.answer] : [o.why]);
      };
    });
    shell.showCard(
      `${why.length ? shell.withLouie(h.valueAgain, 'hint', true) : `<h2 id="card-title">${h.valueTitle}</h2>`}
       <div class="lead cart">${job.valueAsk}</div>
       ${why.length ? `<div class="why">${why.map(shell.line).join('')}</div><p>${fill(h.valueHeart, { n: run!.hearts })}</p>` : ''}
       <div class="labels values">${job.choices.map((o, i) => `<button type="button" class="btn" id="value-${i}" ${tried.has(i) ? 'disabled' : ''}>${o.html}</button>`).join('')}</div>`,
      buttons, { tone: why.length ? 'bad' : '' },
    );
  }

  private weighed(): void {
    const { shell, run, h } = this;
    const job = this.job!;
    const { xp } = run!.hit(this.ticks);
    shell.hideCard();
    this.cheer = true;
    this.rolled = shell.calm() ? 1 : 0;
    this.pops = [];
    shell.sfx.play('right');
    if (run!.streak > 1) shell.sfx.play('bark', 0.6);
    this.updateHud();
    const fresh = shell.progress.find(this.id, job.find);
    const go = (): void => {
      if (run!.last) return this.clear();
      run!.next();
      this.beginTarget();
    };
    this.after(() => shell.showCard(
      `${shell.withLouie(h.done, 'bark', run!.streak > 1)}
       <div class="ecard ore">${fresh ? `<strong>${h.newCard}</strong>` : ''}${job.card}</div>
       <div class="lead cart">${job.answer}</div>
       ${shell.gainHtml(run!, this.ticks, xp)}
       <div class="row">${shell.button('next', run!.last ? shell.s().results : h.next, 'main')}</div>`,
      { next: go }, { tone: 'good' },
    ), ROLL * 1000 + 50);
  }

  // Drawing -------------------------------------------------------------------

  override resize(size: { w: number; h: number }, fit: number): void {
    super.resize(size, fit);
    this.fitSigns();
  }

  /** Make the words fit their signs: first the unit goes under its number, then the text gets smaller. */
  private fitSigns(): void {
    const { sim, signs, fit } = this;
    if (!sim || !signs[0]?.isConnected) return;
    const room = sim.tunnels[0]!.w - 7;
    const amounts = signs.flatMap((n) => [...n.querySelectorAll<HTMLElement>('.qty')]);
    for (const node of signs) node.style.fontSize = '';
    for (const node of amounts) node.classList.remove('stacked');
    amounts.filter((n) => n.offsetWidth > room * fit).forEach((n) => n.classList.add('stacked'));
    // Small text does not shrink evenly, since some browsers round each letter to
    // whole pixels. So measure again after each change.
    for (const n of signs) {
      let size = 1;
      for (let k = 0; k < 6; k++) {
        const over = Math.max(n.offsetWidth / (room * fit), n.offsetHeight / ((SIGN_H - 7) * fit));
        if (over <= 1) break;
        size /= Math.max(over, 1.02);
        n.style.fontSize = `${size}em`;
      }
    }
  }

  draw(): void {
    const { sim, shell } = this;
    if (!sim) return;
    const calm = shell.calm();
    if (shell.mode() !== 'play' && !calm) {
      this.seconds += DT;
      if (this.cheer) this.rolled = Math.min(1, this.rolled + DT / ROLL);
      if (this.tip > 0) this.tip = Math.min(1, this.tip + DT * 3);
    }
    const { coat, goggles }: Pick<Look, 'coat' | 'goggles'> = shell.progress.data;
    this.drawArena(shell.ctx, sim, {
      coat, goggles, time: calm ? 0 : this.seconds, calm, pops: this.pops, cheer: this.cheer, louie: this.louie, rolled: this.rolled, tip: this.tip,
    });
    const y = signY(sim.floorY);
    sim.tunnels.forEach((t, i) => this.put(this.signs[i]!, t.x, y));
  }
}

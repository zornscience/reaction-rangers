// Mole Miner, for any topic: the display, the check of the setup, the question
// about its value, and play. A world turns each of its tasks into a Job and
// brings its own words and pictures. `chainJob` makes the Job for a conversion.

import { BARK_WAIT } from './audio.ts';
import type { Ctx, Look } from './art.ts';
import type { Lang } from './chem.ts';
import { canFinish, checkChain, struck, unitsLeft, valueChoices, type Conversion, type Factor } from './convert.ts';
import { DT } from './loop.ts';
import { SIGN_H, signY, type MinerLook } from './minerArt.ts';
import { MinerSim, type Dig, type MinerEvent } from './minerSim.ts';
import { MINER, explainChain, explainValue, factorHtml, quantityHtml, setupHtml, unitsHtml, type MinerWords, type UnitHtml } from './minerStrings.ts';
import { countVerdict } from './judge.ts';
import type { AnyStageId } from './registry.ts';
import { Attempt } from './run.ts';
import { fill } from './strings.ts';
import { $, WorldGame, type CardButtons, type Surge } from './world.ts';

/** A box at the top: what is in one place of the cart. */
export interface Slot {
  html: string;
  /** The same, for screen readers. */
  label: string;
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
  /** A cart that is counted: how much of each tunnel it takes. Without it, the picks are factors, and each one is judged as it lands. */
  need?: readonly number[];
  /** A right cart: the tunnels to dig in, in order. */
  goal: readonly number[];
  /** The question, and a line under it. `help` is true when the student gets extra support. */
  ask: string;
  note(picks: readonly number[], help: boolean): string;
  slots(picks: readonly number[], help: boolean): Slot[];
  /** Is this cart right, on its way, or can it no longer be finished? */
  state(picks: readonly number[]): 'right' | 'open' | 'wrong';
  /** What is wrong with it. `part` is the tunnel that gave too much, in a cart that is counted. */
  explain(picks: readonly number[], again: boolean, part: number): string[];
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
    goal: c.path,
    slots: (picks, help) => {
      const cut = help ? struck(c.start, chosen(picks)) : [];
      return Array.from({ length: steps }, (_, i) => {
        const f = c.factors[picks[i]!];
        return f ? { html: factorHtml(f, unit, [!!cut[1 + i * 2], !!cut[2 + i * 2]]), label: fill(words.filledStep, { n: i + 1, x: plain(factorHtml(f, unit)) }) }
          : { html: fill(words.step, { n: i + 1 }), label: fill(words.emptyStep, { n: i + 1 }) };
      });
    },
    left: (picks) => fill(words.unitsLeft, { x: unitsHtml(unitsLeft(c.start, chosen(picks)), unit, words.noUnits) }),
    state: (picks) => (checkChain(c, chosen(picks)).ok ? 'right' : canFinish(c, picks, steps) ? 'open' : 'wrong'),
    explain: (picks, again) => explainChain(c, chosen(picks), checkChain(c, chosen(picks)), unit, lang, again, slip),
    cart: (picks) => setupHtml(c, chosen(picks), unit),
    valueAsk: `${setupHtml(c, right, unit)} = ?`,
    choices: valueChoices(c, rng).map((o) => ({ html: quantityHtml({ n: o.n, unit: c.want }, unit), ok: !o.mistake, why: o.mistake ? explainValue(c, o.mistake, unit, lang) : '' })),
    answer: setupHtml(c, right, unit, true),
  };
}

/** Seconds the cart takes to roll away. */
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
    return this.cheer && this.rolled < 1;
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
    const { signs, need } = this.job;
    return need ? { tunnels: signs.length, verdict: (picks) => countVerdict(signs.map((_, i) => picks.filter((p) => p === i).length), need) } : { tunnels: signs.length };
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
    const { shell, h } = this;
    const job = this.job!;
    const n = job.slots([], false).length;
    shell.hud.innerHTML = `
      <div id="target"><div>${this.mission(h.target)}<h2>${job.ask}</h2><p id="note"></p></div></div>
      <div id="counters" style="--slots:${n}">${Array.from({ length: n }, (_, i) => `<div class="counter slot" role="img" id="slot-${i}"><span class="load"></span></div>`).join('')}</div>
      ${shell.statusHtml()}`;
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
    const { sim, run, shell } = this;
    if (!sim || !run || !this.job) return;
    const { hud } = shell;
    const before = hud.offsetHeight;
    this.fillHud(sim.picks, this.help);
    this.status(sim.judge.overload);
    if (hud.offsetHeight !== before && shell.mode() === 'play') shell.layout();
  }

  protected waitNote(): string {
    return this.h.plan;
  }

  private fillHud(picks: readonly number[], help: boolean): void {
    const job = this.job!;
    job.slots(picks, help).forEach((slot, i) => {
      const node = $(`#slot-${i}`);
      if (node.dataset.html === slot.html) return;
      node.dataset.html = slot.html;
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
    if (code === 'KeyP' || code === 'Escape') this.pause();
  }

  protected onEvent(e: MinerEvent): void {
    const { sfx } = this.shell;
    const { h } = this;
    switch (e.kind) {
      case 'dig':
        sfx.play('plank');
        return this.dug(e);
      case 'rock':
        sfx.play('spark');
        return this.pop(e.lost === null ? h.missPop : h.lostPop, '#ffb0a6', e.x, e.y);
      default:
        return this.judged(e, (part, again) => this.surgeOf(part, again), (part) => this.sim!.clear(part), () => this.loaded());
    }
  }

  /** A pick has landed in the cart. In a cart of factors, one that leads nowhere drops back out. */
  private dug(e: { tunnel: number; x: number; y: number }): void {
    const { sim, run, shell } = this;
    const job = this.job!;
    const picks = [...sim!.picks];
    if (job.need) {
      if (picks.filter((p) => p === e.tunnel).length > job.need[e.tunnel]!) return; // one too many, which has its own sound
    } else if (job.state(picks) === 'wrong') {
      const free = run!.misses === 0;
      if (free) run!.slip();
      else run!.miss();
      this.combo = 0;
      shell.sfx.play(free ? 'wrong' : 'heart');
      shell.sfx.play('bark', 0.45);
      shell.jolt();
      const why = job.explain(picks, !free, e.tunnel);
      const table = this.cartHtml(picks);
      sim!.drop();
      if (free) return this.rest(why);
      shell.setMode('card');
      this.updateHud();
      if (run!.over) return this.stageOver(why, table, job.answer);
      return this.lostCard(this.h.wrongFactor, why, table, () => shell.resume());
    }
    this.played = true;
    this.pop('+1', '#ffe14d', e.x, e.y);
    this.good(e.x, e.y + 14, '#7df0d0');
    if (!job.need && job.state(picks) === 'right') this.loaded();
  }

  private cartHtml(picks: readonly number[]): string {
    const job = this.job!;
    return `<p class="over">${job.need ? this.h.yourCart : this.h.yourSetup}</p><div class="lead cart">${job.cart(picks)}</div>`;
  }

  private surgeOf(part: number, again: boolean): Surge {
    const job = this.job!;
    const picks = [...this.sim!.picks];
    const name = job.signs[part]!.replace(/<small>.*<\/small>/, '').replace(/<[^>]+>/g, '');
    return { text: fill(this.h.overload, { x: name }), why: job.explain(picks, again, part), table: this.cartHtml(picks), answer: job.answer };
  }

  /** The cart holds the right things: what is it worth? */
  private loaded(): void {
    const { shell } = this;
    shell.setMode('card');
    shell.sfx.play('hook');
    this.updateHud();
    this.after(() => this.askValue(new Set(), []), 350);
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
        shell.sfx.play('heart');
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
    const { shell, run, sim, h } = this;
    const job = this.job!;
    const { xp } = run!.hit(this.ticks);
    shell.hideCard();
    this.cheer = true;
    this.rolled = shell.calm() ? 1 : 0;
    this.pops = [];
    shell.sfx.play('right');
    if (run!.streak > 1) shell.sfx.play('bark', BARK_WAIT);
    this.updateHud();
    this.good(sim!.w / 2, sim!.floorY - 60, '#ffe14d', true);
    const kept = this.keep([job.find]);
    const go = (): void => {
      if (run!.last) return this.clear();
      run!.next();
      this.begin();
    };
    this.after(() => shell.showCard(
      `${shell.withLouie(h.done, 'bark', run!.streak > 1)}
       <div class="ecard ore${kept.gold ? ' gold' : ''}">${this.ribbon(kept, h.newCard)}${job.card}</div>
       <div class="lead cart">${job.answer}</div>
       ${shell.gainHtml(run!, this.ticks, xp)}
       <div class="row">${shell.button('next', run!.last ? shell.s().results : h.next, 'main')}</div>`,
      { next: go }, { tone: 'good', auto: go },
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
    }
    // The cart leans while it holds too much.
    const lean = sim.judge.overload || sim.judge.halt === 'late' ? 1 : 0;
    this.tip = calm ? lean : lean ? Math.min(1, this.tip + DT * 4) : Math.max(0, this.tip - DT * 4);
    const { coat, goggles }: Pick<Look, 'coat' | 'goggles'> = shell.progress.data;
    this.drawArena(shell.ctx, sim, {
      coat, goggles, time: calm ? 0 : this.seconds, calm, pops: this.pops, bursts: this.fly(), cheer: this.cheer, louie: this.louie, rolled: this.rolled, tip: this.tip,
    });
    const y = signY(sim.floorY);
    sim.tunnels.forEach((t, i) => this.put(this.signs[i]!, t.x, y));
  }
}

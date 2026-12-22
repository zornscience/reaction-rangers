// Reaction Sorter's screen: the heads-up display, the board, the gates' signs,
// the check and its cards. It knows nothing about the topic. A world extends it,
// says how its cards and gates are written and explained, and gives it a place.

import { drawSorterArena, boardY, signY, BOARD_W, type Place } from './sorterArt.ts';
import { SorterSim, type SorterEvent } from './sorterSim.ts';
import type { SorterWords } from './sorterStrings.ts';
import { checkTray, type Placed, type SortCard, type SorterStageBase, type Tray } from './sorter.ts';
import { DT } from './loop.ts';
import type { AnyStageId } from './registry.ts';
import { Attempt } from './run.ts';
import { fill } from './strings.ts';
import { $, WorldGame } from './world.ts';
import './sorter.css';

/** Seconds the power takes to come back after a right check. */
const POWER_UP = 0.9;

const plain = (html: string): string => html.replace(/<[^>]+>/g, '');

export abstract class SorterGame<S extends SorterStageBase & { id: AnyStageId }, C extends SortCard, W extends SorterWords>
  extends WorldGame<S, Tray<C>, SorterSim, SorterEvent, W> {
  private power = 0;
  private signs: HTMLElement[] = [];
  private board = document.createElement('div');
  /** What the board shows now, so it is only written when it changes. */
  private shown = '';

  // What a world says ----------------------------------------------------------

  /** Where the gates stand: the background and the colors of the cables. */
  protected abstract readonly place: Place;
  /** The trays of one run. */
  protected abstract pick(stage: S): Tray<C>[];
  /** The card as the board shows it, as HTML. */
  protected abstract cardHtml(card: C): string;
  /** A few letters for the card's button, as HTML, or nothing. */
  protected abstract cardTag(card: C): string;
  protected abstract gateLabel(gate: string): string;
  /** Why the card does not belong at `gate`. The answer is only given `again`, on a second miss. */
  protected abstract explain(card: C, gate: string, again: boolean): string[];
  /** The reason for the right answer, in a few signs, as HTML. */
  protected abstract because(card: C): string;

  // Set up -----------------------------------------------------------------------

  get animating(): boolean {
    return this.cheer && this.power < 1;
  }

  protected open(stage: S, size: { w: number; h: number }, speed: number): void {
    this.run = new Attempt(stage, this.pick(stage));
    this.shell.hud.classList.add('sorter');
    this.shell.canvas.setAttribute('aria-label', this.h.arena);
    $('[data-pad=jump]').setAttribute('aria-label', this.h.send);
    for (const side of ['left', 'right'] as const) $(`[data-pad=${side}]`).setAttribute('aria-label', this.h[side]);
    this.sim = new SorterSim(stage.spark, size.w, size.h, Math.random, speed);
  }

  protected beginTarget(): void {
    const { run, sim, shell, h } = this;
    const { cards, gates } = run!.target;
    sim!.setTray(cards.length, gates.length);
    this.pops = [];
    this.cheer = false;
    this.power = 0;
    this.showTarget();
    shell.layout();
    shell.resume();
    shell.say(`${this.targetLine()} ${gates.map((g) => this.gateLabel(g)).join(', ')}. ${this.sayCard()}. ${h.plan}`);
  }

  protected targetLine(): string {
    return this.h.ask[this.run!.stage.id]!;
  }

  private sayCard(): string {
    const { current } = this.sim!;
    return current === null ? this.h.allSent : `${fill(this.h.card, { n: current + 1 })}: ${plain(this.cardHtml(this.run!.target.cards[current]!))}`;
  }

  // Heads-up display -----------------------------------------------------------------

  private showTarget(): void {
    const { shell, run, h } = this;
    const { cards, gates } = run!.target;
    shell.hud.innerHTML = `
      <div id="target"><div><p class="over">${h.target} ${run!.index + 1}/${run!.targets.length}</p><h2>${this.targetLine()}</h2></div></div>
      <div id="counters" style="--cards:${cards.length}">${cards.map((c, i) => `<button type="button" class="counter slot" id="slot-${i}"><span class="slot-tag">${this.cardTag(c) || fill(h.card, { n: i + 1 })}</span><span class="slot-gate"></span><kbd aria-hidden="true">${i + 1}</kbd></button>`).join('')}
        <button type="button" class="btn go" id="check" aria-label="${h.checkLabel}">${shell.s().check}</button></div>
      ${shell.statusHtml()}`;
    cards.forEach((_, i) => ($(`#slot-${i}`).onclick = () => this.bring(i)));
    $('#check').onclick = () => this.check();
    $('#pause').onclick = () => this.pause();
    this.signs = gates.map((g) => {
      const node = document.createElement('span');
      node.className = 'gate-sign';
      node.textContent = this.gateLabel(g);
      return node;
    });
    this.board.className = 'sort-board';
    this.shown = '';
    this.layer.replaceChildren(this.board, ...this.signs);
    this.updateHud(); // filled now, because its height decides the size of the arena
  }

  updateHud(): void {
    const { sim, run, h, shell } = this;
    if (!sim || !run) return;
    const { cards, gates } = run.target;
    cards.forEach((c, i) => {
      const at = sim.placed[i] ?? null;
      const state = at !== null ? 'sent' : sim.current === i ? 'up' : 'waits';
      const node = $<HTMLButtonElement>(`#slot-${i}`);
      const key = `${state}${at}`;
      if (node.dataset.state === key) return;
      node.dataset.state = key;
      node.classList.toggle('sent', state === 'sent');
      node.classList.toggle('up', state === 'up');
      const said = { n: i + 1, x: plain(this.cardHtml(c)), g: at === null ? '' : this.gateLabel(gates[at]!) };
      node.setAttribute('aria-label', fill(state === 'sent' ? h.cardSent : state === 'up' ? h.cardUp : h.cardWaits, said));
      $('.slot-gate', node).textContent = at === null ? (state === 'up' ? '▲' : '?') : this.gateLabel(gates[at]!);
    });
    const text = sim.current === null ? `<b class="all-sent">${h.allSent}</b>` : this.cardHtml(cards[sim.current]!);
    if (text !== this.shown) {
      this.shown = text;
      this.board.innerHTML = text;
      this.fitBoard();
    }
    shell.updateStatus(run, this.ticks, sim.started, h.plan);
  }

  /** Shrink the words on the board only when a long reaction would not fit. */
  private fitBoard(): void {
    const { board, sim } = this;
    board.style.fontSize = '';
    const room = (Math.min(BOARD_W, sim!.w - 12) - 14) * this.fit;
    // Some systems round the width of each letter, so one step can end up too wide.
    for (let i = 0; i < 5 && board.offsetWidth > room; i++) {
      board.style.fontSize = `${((parseFloat(getComputedStyle(board).fontSize) * room) / board.offsetWidth - 0.05).toFixed(2)}px`;
    }
  }

  override resize(size: { w: number; h: number }, fit: number): void {
    super.resize(size, fit);
    if (this.sim && this.shown) this.fitBoard();
  }

  // Play ---------------------------------------------------------------------------------

  key(code: string): void {
    const card = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(code.replace('Numpad', 'Digit'));
    if (card >= 0) this.bring(card);
    else if (code === 'Enter' || code === 'NumpadEnter') this.check();
    else if (code === 'KeyP' || code === 'Escape') this.pause();
  }

  private bring(card: number): void {
    if (this.shell.mode() !== 'play' || !this.sim?.pick(card)) return;
    this.shell.sfx.play('toss');
    this.updateHud();
    this.shell.say(this.sayCard());
  }

  protected onEvent(e: SorterEvent): void {
    const { shell: { sfx, say }, h } = this;
    if (e.kind === 'send') {
      sfx.play('hook');
      this.bump(`#slot-${e.card}`);
      say(this.sayCard());
    } else if (e.kind === 'empty') {
      sfx.play('locked');
      this.pop(h.emptyPop, '#ffe14d', e.x, e.y);
    } else {
      sfx.play('spark');
      this.pop(e.lost === null ? h.missPop : h.lostPop, '#ffb0a6', e.x, e.y);
      if (e.lost !== null) this.bump(`#slot-${e.lost}`);
    }
  }

  /** The cards of the tray, one to a row. `sent` marks each one right or wrong. */
  private rows(sent: Placed | null): string {
    return `<ul class="sorted">${this.run!.target.cards.map((c, i) => {
      const good = !sent || sent[i] === c.gate;
      return `<li class="${good ? 'good' : 'bad'}"><span class="sorted-card">${this.cardHtml(c)}</span><b>${this.gateLabel(sent ? sent[i]! : c.gate)}</b>${sent ? '' : `<small>${this.because(c)}</small>`}</li>`;
    }).join('')}</ul>`;
  }

  private check(): void {
    const { shell, sim, run, h } = this;
    if (shell.mode() !== 'play' || !sim || !run) return;
    const { cards, gates } = run.target;
    const sent = sim.placed.map((g) => (g === null ? null : gates[g]!));
    const result = checkTray(run.target, sent);
    if (result.unsorted.length) {
      // An unfinished tray is not a mistake, so it costs nothing.
      shell.sfx.play('locked');
      this.pop(h.sortPop, '#ffe14d', sim.x + 10, sim.floorY - 48);
      return shell.say(h.sortPop);
    }
    shell.setMode('card');
    if (result.ok) return this.sorted();
    run.miss();
    shell.sfx.play('wrong');
    shell.sfx.play('bark', 0.45);
    this.updateHud();
    // The first time, only one mistake is explained and the others are only counted.
    const again = run.misses > 1 || run.over;
    const why = [...new Set((again ? result.wrong : result.wrong.slice(0, 1)).flatMap((i) => this.explain(cards[i]!, sent[i]!, again)))];
    const table = `<p class="lead">${fill(h.score, { n: cards.length - result.wrong.length, m: cards.length })}</p>${again ? this.rows(sent) : ''}`;
    this.after(() => {
      if (run.over) return this.stageOver(why, table, cards.map((c) => `${this.cardTag(c) || this.cardHtml(c)}: ${this.gateLabel(c.gate)}`).join('; '));
      const fix = (): void => shell.resume();
      shell.showCard(
        `${shell.withLouie(shell.s().notYet, 'hint', true)}${table}
         <div class="why"><p class="over">${shell.s().louieHint}</p>${why.map(shell.line).join('')}</div>
         <p>${fill(h.heartLost, { n: run.hearts })}</p>
         <div class="row">${shell.button('fix', h.fix, 'main')}</div>`,
        { fix }, { tone: 'bad', escape: fix },
      );
    }, 350);
  }

  private sorted(): void {
    const { shell, run, h } = this;
    const { xp } = run!.hit(this.ticks);
    this.cheer = true;
    this.power = shell.calm() ? 1 : 0;
    this.pops = [];
    shell.sfx.play('right');
    if (run!.streak > 1) shell.sfx.play('bark', 0.6);
    this.updateHud();
    const fresh = run!.target.finds.filter((id) => shell.progress.find(this.id, id)).length;
    const next = (): void => {
      if (run!.last) return this.clear();
      run!.next();
      this.beginTarget();
    };
    this.after(() => shell.showCard(
      `${shell.withLouie(h.done, 'bark', run!.streak > 1)}
       ${fresh ? `<p class="fresh">${h.newCard}: ${fresh}</p>` : ''}${this.rows(null)}
       ${shell.gainHtml(run!, this.ticks, xp)}
       <div class="row">${shell.button('next', run!.last ? shell.s().results : h.next, 'main')}</div>`,
      { next }, { tone: 'good' },
    ), POWER_UP * 1000 + 100);
  }

  // Drawing --------------------------------------------------------------------------------

  draw(): void {
    const { sim, shell, run } = this;
    if (!sim || !run) return;
    const calm = shell.calm();
    if (shell.mode() !== 'play' && !calm) {
      this.seconds += DT;
      if (this.cheer) this.power = Math.min(1, this.power + DT / POWER_UP);
    }
    const { coat, goggles } = shell.progress.data;
    drawSorterArena(shell.ctx, sim, {
      coat, goggles, time: calm ? 0 : this.seconds, calm, pops: this.pops, cheer: this.cheer, louie: this.louie,
      done: (run.index + this.power) / run.targets.length, power: this.power,
    }, this.place);
    this.put(this.board, sim.w / 2, boardY(sim.floorY));
    sim.gates.forEach((g, i) => this.put(this.signs[i]!, g.x, signY(sim.floorY)));
  }
}

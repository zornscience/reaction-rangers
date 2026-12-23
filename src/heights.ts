// The Electron Heights screen: Electron Stacker's heads-up display, cards and play.

import {
  ATOMS, HEIGHTS_STAGES, ORDER, TENANTS, atom, atomOf, checkConfig, checkDots, checkOrder, configHtml, dotsHtml, orderHtml, pickTargets, subHtml,
  type HeightsStage, type HeightsStageId, type PlaceMistake, type Spin, type Target,
} from './electrons.ts';
import { drawClimb, subLabels } from './climbArt.ts';
import { ClimbSim, type ClimbEvent } from './climbSim.ts';
import { drawHeightsArena, drawHeightsScene, plateY, signY, tileAt } from './heightsArt.ts';
import { HeightsSim, TUBES, judge, type HeightsEvent } from './heightsSim.ts';
import { HEIGHTS, answerHtml, askText, explainDots, explainFill, explainOrder, explainPlace, learned, type HeightsStrings } from './heightsStrings.ts';
import { DT } from './loop.ts';
import type { AnyStageId } from './registry.ts';
import { Attempt } from './run.ts';
import { capital, fill } from './strings.ts';
import { $, WorldGame, type Shell } from './world.ts';

const PICTURES: Partial<Record<AnyStageId, string>> = {
  orbitals: '<span class="boxes"><span><i><b>↑↓</b><b>↑</b><b>↑</b></i></span></span>',
  shorthand: '2p<sup>4</sup>',
  valence: dotsHtml('O', [2, 1, 1, 2]),
  trends: orderHtml(['Li', 'Na', 'K']),
};

export class HeightsGame extends WorldGame<HeightsStage, Target, HeightsSim | ClimbSim, HeightsEvent | ClimbEvent, HeightsStrings> {
  readonly id = 'heights';
  readonly lessons = { unit: 'unit-2-quantum', pages: ['orbital-filling-diagrams', 'shorthand-notation', 'lewis-structures', 'periodic-trends-periods', 'periodic-trends-groups'] };
  private names: HTMLElement[] = [];
  /** Why the last arrow dropped, until the next one is placed. */
  private hint = '';

  constructor(shell: Shell, layer: HTMLElement) {
    super(shell, layer, HEIGHTS_STAGES);
  }

  get h(): HeightsStrings {
    return HEIGHTS[this.shell.lang()];
  }

  get animating(): boolean {
    return this.cheer;
  }

  private get stage(): HeightsStageId {
    return this.run!.stage.id;
  }

  collection(): { title: string; note: string; list: string } {
    const { h } = this;
    const got = new Set(this.shell.progress.data.found.heights ?? []);
    return {
      title: h.tenants,
      note: `${fill(h.tenantsNote, { n: got.size, m: TENANTS.length })} ${got.size ? '' : h.tenantsNone}`,
      list: this.table(got),
    };
  }

  picture(stage: AnyStageId): string {
    return PICTURES[stage]!;
  }

  readonly drawMenu = drawHeightsScene;

  /** The table in eight columns, with the 3d metals in a row of their own. `lit` marks the elements housed so far. */
  private table(lit?: ReadonlySet<string>): string {
    const shown = lit ? ATOMS.filter((a) => TENANTS.some((t) => t.id === a.symbol)) : ATOMS;
    const cell = (a: (typeof ATOMS)[number], column: number, row: number): string =>
      `<li class="${!lit || lit.has(a.symbol) ? 'on' : ''}" style="grid-area:${row}/${column}"><small>${a.z}</small><b>${a.symbol}</b></li>`;
    const main = shown.filter((a) => a.group < 3 || a.group > 12);
    const metals = shown.filter((a) => a.group > 2 && a.group < 13);
    const heads = [1, 2, 13, 14, 15, 16, 17, 18].map((g, i) => `<li class="head" style="grid-area:1/${i + 2}">${g}</li>`).join('');
    const rows = [1, 2, 3, 4, 5, 6].map((p) => `<li class="head" style="grid-area:${p + 1}/1">${p}</li>`).join('');
    return `<ul class="mini">${heads}${rows}${main.map((a) => cell(a, a.group < 3 ? a.group + 1 : a.group - 9, a.period + 1)).join('')}</ul>
      <ul class="mini metals"><li class="head" style="grid-area:1/1">3d</li>${metals.map((a) => cell(a, a.group - 1, 1)).join('')}</ul>`;
  }

  protected open(stage: HeightsStage, size: { w: number; h: number }, speed: number): void {
    const { shell, h } = this;
    this.run = new Attempt(stage, pickTargets(stage, Math.random));
    this.run.checked = stage.id === 'trends';
    shell.canvas.setAttribute('aria-label', h.arena);
    $('[data-pad=jump]').setAttribute('aria-label', h.send[stage.id]);
    for (const side of ['left', 'right'] as const) $(`[data-pad=${side}]`).setAttribute('aria-label', h[side]);
    if (stage.id === 'orbitals') return this.openClimb(size);
    this.sim = new HeightsSim(stage, this.run.target, size.w, size.h, Math.random, speed);
    shell.hud.innerHTML = `
      <div id="target"></div>
      <div id="counters"><button type="button" class="btn" id="table" aria-label="${h.tableLabel}">${h.table}</button>
        ${this.run.checked ? `<button type="button" class="btn go" id="check">${shell.s().check}</button>` : ''}</div>
      ${shell.statusHtml()}`;
    $('#table').onclick = () => this.openTable();
    if (this.run.checked) $('#check').onclick = () => this.check();
    $('#pause').onclick = () => this.pause();
  }

  /** The climb has no Check: an arrow is judged as it lands. Its two arrow buttons are in the bar, or by the thumbs on a touch screen. */
  private openClimb(size: { w: number; h: number }): void {
    const { shell, h } = this;
    this.sim = new ClimbSim(this.run!.target, size.w, size.h, Math.random);
    const spins = (key: boolean): string => (['up', 'down'] as const).map((spin, i) =>
      `<button type="button" class="${key ? 'counter' : 'pad'} spin" data-spin="${spin}" aria-label="${h.spin[spin]}"><b>${spin === 'up' ? '↑' : '↓'}</b>${key ? `<kbd aria-hidden="true">${i + 1}</kbd>` : ''}</button>`).join('');
    shell.hud.innerHTML = `
      <div id="target"></div>
      <div id="counters">${spins(true)}
        <button type="button" class="btn" id="table" aria-label="${h.tableLabel}">${h.table}</button></div>
      ${shell.statusHtml()}`;
    const thumbs = document.createElement('div');
    thumbs.id = 'spins';
    thumbs.innerHTML = spins(false);
    $('#spins')?.remove();
    $('#pads').append(thumbs);
    for (const b of shell.hud.querySelectorAll<HTMLElement>('[data-spin]')) b.onclick = () => this.place(b.dataset.spin as Spin);
    // At once, and also while the other thumb holds an arrow, when a browser sends no click.
    for (const b of thumbs.querySelectorAll<HTMLElement>('[data-spin]')) b.onpointerdown = () => this.place(b.dataset.spin as Spin);
    $('#table').onclick = () => this.openTable();
    $('#pause').onclick = () => this.pause();
  }

  override leave(): void {
    super.leave();
    $('#spins')?.remove();
    this.setHint('');
  }

  private setHint(text: string): void {
    this.hint = text;
    $('#plan').classList.toggle('hint', text !== '');
  }

  protected beginTarget(): void {
    const { run, sim, shell, h } = this;
    sim!.setTarget(run!.target);
    this.pops = [];
    this.cheer = false;
    this.setHint('');
    this.showTarget();
    shell.layout();
    shell.resume();
    shell.say(`${this.targetLine()}. ${h.plan}`);
  }

  protected targetLine(): string {
    return capital(askText(this.run!.target, this.shell.lang()));
  }

  // Heads-up display ----------------------------------------------------------

  private showTarget(): void {
    const { run, sim, h, shell, stage } = this;
    const t = run!.target;
    const a = atom(t.atoms[0]!);
    const [title, note] = t.trend
      ? [h.trends[t.trend], h.ends[t.trend].join(' → ')]
      : [capital(a.name[shell.lang()]), stage !== 'valence' ? fill(h.electrons, { x: a.symbol, z: a.z }) + (t.core ? `. ${fill(h.core, { x: atomOf(t.core).symbol, n: t.core })}` : '') : t.clue === 'group' ? fill(h.group, { n: a.group }) : configHtml(a.z)];
    $('#target').innerHTML = `<div><p class="over">${h.target} ${run!.index + 1}/${run!.targets.length}</p><h2>${title}</h2><p class="clue">${note}</p></div>`;

    const span = (kind: string, text: string): HTMLElement => {
      const node = document.createElement('span');
      node.className = kind;
      node.innerHTML = text;
      return node;
    };
    if (sim!.mode === 'orbitals') this.names = subLabels(sim!).map(({ sub }) => span('sublevel', sub));
    else if (stage === 'shorthand') this.names = TUBES.map(() => span('sign plate', ''));
    else if (stage === 'valence') this.names = [span('symbol', a.symbol)];
    else this.names = sim!.order.map(() => span('atom', ''));
    this.layer.replaceChildren(...this.names);
    this.updateHud();
  }

  updateHud(): void {
    const { sim, run, h, shell, stage } = this;
    if (!sim || !run) return;
    if (sim.mode === 'orbitals') return shell.updateStatus(run, this.ticks, sim.started && !this.hint, this.hint || h.plan);
    const write = (node: HTMLElement, html: string): void => {
      if (node.dataset.html === html) return;
      node.dataset.html = html;
      node.innerHTML = html;
    };
    if (stage === 'shorthand') TUBES.forEach((s, i) => write(this.names[i]!, sim.slots[i] ? subHtml(s, sim.slots[i]!) : s));
    if (stage === 'trends') sim.order.forEach((s, i) => write(this.names[i]!, s));
    shell.updateStatus(run, this.ticks, sim.started, h.plan);
  }

  // Play ----------------------------------------------------------------------

  key(code: string): void {
    if (this.sim?.mode === 'orbitals' && this.shell.mode() === 'play') {
      if (code === 'Digit1' || code === 'Numpad1') return this.place('up');
      if (code === 'Digit2' || code === 'Numpad2') return this.place('down');
      if (code === 'ArrowDown' || code === 'KeyS') return this.sim.drop();
    }
    if (code === 'KeyT' || code === 'KeyC') this.openTable();
    else if (code === 'Enter' || code === 'NumpadEnter') this.check();
    else if (code === 'KeyP' || code === 'Escape') this.pause();
  }

  private place(spin: Spin): void {
    const { sim } = this;
    if (this.shell.mode() !== 'play' || sim?.mode !== 'orbitals') return;
    sim.put(spin);
    for (const e of sim.events.splice(0)) this.onEvent(e);
    this.updateHud();
  }

  /** A wrong arrow drops back out. One too many for its level or its orbital costs a heart. One that only points the wrong way does not. */
  private dropped(why: PlaceMistake): void {
    const { shell, run, h } = this;
    const sim = this.sim as ClimbSim;
    const costs = why.mistake !== 'spin';
    if (costs) run!.miss();
    else run!.slip();
    shell.sfx.play('wrong');
    shell.sfx.play('bark', 0.45);
    const text = explainPlace(run!.target, why, sim.next, shell.lang(), run!.misses > 1);
    if (!costs) {
      this.setHint(text.join(' '));
      shell.say(this.hint);
      return;
    }
    this.setHint('');
    shell.setMode('card');
    this.updateHud();
    this.after(() => {
      if (run!.over) return this.stageOver(text.slice(0, 1), shell.heartsHtml(0), answerHtml('orbitals', run!.target));
      const fix = (): void => {
        sim.dropping = null;
        shell.resume();
      };
      shell.showCard(
        `${shell.withLouie(h.dropTitle, 'hint', true)}${shell.heartsHtml(run!.hearts)}<p>${fill(h.dropCost, { n: run!.hearts })}</p>
         <div class="why"><p class="over">${shell.s().louieHint}</p>${text.map(shell.line).join('')}</div>
         <div class="row">${shell.button('fix', h.fix, 'main')}</div>`,
        { fix }, { tone: 'bad', escape: fix },
      );
    });
  }

  private onClimb(e: ClimbEvent): void {
    const { sfx } = this.shell;
    const { h } = this;
    if (e.kind === 'jump') sfx.play('jump');
    else if (e.kind === 'placed') {
      sfx.play('e');
      this.setHint('');
    } else if (e.kind === 'nudge') {
      sfx.play('locked');
      this.pop(h.nudge[e.why], '#ffe14d', e.x, e.y);
    } else if (e.kind === 'wrong') this.dropped(e.why);
    else if (e.kind === 'built') {
      this.shell.setMode('card');
      this.right();
    }
  }

  private openTable(): void {
    const { shell, h } = this;
    if (shell.mode() !== 'play') return;
    shell.setMode('card');
    const back = (): void => shell.resume();
    shell.showCard(
      `<h2 id="card-title">${h.tableTitle}</h2>${this.table()}<p>${h.tableNote}</p><div class="row">${shell.button('back', h.close, 'main')}</div>`,
      { back }, { escape: back },
    );
  }

  protected onEvent(e: HeightsEvent | ClimbEvent): void {
    if (this.sim?.mode === 'orbitals') return this.onClimb(e as ClimbEvent);
    this.onStreet(e as HeightsEvent);
  }

  private onStreet(e: HeightsEvent): void {
    const { sfx } = this.shell;
    const { h } = this;
    if (e.kind === 'send') {
      sfx.play('e');
      const verdict = judge(this.sim as HeightsSim, this.run!.target, e.slot);
      if (verdict === 'over') this.tooMany(e.slot);
      else if (verdict === 'built') {
        this.shell.setMode('card');
        this.right();
      }
    }
    else if (e.kind === 'full') {
      sfx.play('locked');
      this.pop(h.fullPop, '#ffe14d', e.x, e.y);
    } else if (e.kind === 'spark') {
      sfx.play('spark');
      this.pop(!e.lost ? h.missPop : this.stage === 'trends' ? h.swapPop : h.lostPop, '#ffb0a6', e.x, e.y);
    } else sfx.play(e.kind === 'grab' ? 'hook' : 'plank');
  }

  /** What the student has built, as it is written on cards. */
  private yours(): string {
    const { run, stage } = this;
    const { slots, order } = this.sim as HeightsSim;
    if (stage === 'trends') return orderHtml(order);
    if (stage === 'valence') return dotsHtml(run!.target.atoms[0]!, slots);
    return `<span class="config">${ORDER.map((s) => [s, slots[TUBES.indexOf(s)] ?? 0] as const).filter(([, n]) => n).map(([s, n]) => subHtml(s, n)).join(' ') || '0'}</span>`;
  }

  /** One electron too many: it costs a heart at once and goes back to the street. The rest stays in place. */
  private tooMany(slot: number): void {
    const { shell, run, h, stage } = this;
    const sim = this.sim as HeightsSim;
    shell.setMode('card');
    const t = run!.target;
    run!.miss();
    shell.sfx.play('wrong');
    shell.sfx.play('bark', 0.45);
    this.updateHud();
    const why = this.wrong()!(run!.misses > 1);
    const table = `<p class="lead">${fill(h.yours, { x: this.yours() })}</p>`;
    this.after(() => {
      if (run!.over) return this.stageOver(why, shell.heartsHtml(0) + table, answerHtml(stage, t));
      const fix = (): void => {
        sim.undo(slot);
        shell.resume();
      };
      shell.showCard(
        `${shell.withLouie(h.overTitle, 'hint', true)}${shell.heartsHtml(run!.hearts)}<p>${fill(h.overCost, { n: run!.hearts })}</p>${table}
         <div class="why"><p class="over">${shell.s().louieHint}</p>${why.map(shell.line).join('')}</div>
         <div class="row">${shell.button('fix', h.fix, 'main')}</div>`,
        { fix }, { tone: 'bad', escape: fix },
      );
    });
  }

  /** Null when it is right, or the reasons why not. */
  private wrong(): ((again: boolean) => string[]) | null {
    const { run, stage } = this;
    const sim = this.sim as HeightsSim;
    const t = run!.target;
    const a = atom(t.atoms[0]!);
    const lang = this.shell.lang();
    if (stage === 'trends') {
      const r = checkOrder(t.atoms, sim!.order);
      return r.ok ? null : (again) => explainOrder(t, r, lang, again);
    }
    if (stage === 'valence') {
      const r = checkDots(a, sim!.slots);
      return r.ok ? null : (again) => explainDots(t, r, lang, again);
    }
    const r = checkConfig(a.z, sim.config);
    return r.ok ? null : (again) => explainFill(t, r, lang, again);
  }

  private check(): void {
    const { shell, sim, run, h } = this;
    if (shell.mode() !== 'play' || !run?.checked || sim?.mode !== 'trends') return;
    shell.setMode('card');
    sim.held = null;
    const wrong = this.wrong();
    if (!wrong) return this.right();
    run.miss();
    shell.sfx.play('wrong');
    shell.sfx.play('bark', 0.45);
    this.updateHud();
    const why = wrong(run.misses > 1);
    const table = `<p class="lead">${fill(h.yours, { x: this.yours() })}</p>`;
    this.after(() => {
      if (run.over) return this.stageOver(why, table, answerHtml(this.stage, run.target));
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

  private right(): void {
    const { shell, run, h, stage } = this;
    const t = run!.target;
    const { xp } = run!.hit(this.ticks);
    this.cheer = true;
    this.pops = [];
    shell.sfx.play('right');
    this.updateHud();
    const fresh = t.atoms.map((s) => shell.progress.find(this.id, s)).some(Boolean);
    const go = (): void => {
      if (run!.last) return this.clear();
      run!.next();
      this.beginTarget();
    };
    this.after(() => shell.showCard(
      `${shell.withLouie(h.done[stage], 'bark', run!.streak > 1)}
       <div class="ecard tower">${fresh ? `<strong>${h.newCard}</strong>` : ''}${answerHtml(stage, t)}<b>${this.targetLine()}</b></div>
       <p>${learned(stage, t, shell.lang())}</p>
       ${shell.gainHtml(run!, this.ticks, xp)}
       <div class="row">${shell.button('next', run!.last ? shell.s().results : h.next, 'main')}</div>`,
      { next: go }, { tone: 'good', ...(run!.checked ? {} : { auto: go }) },
    ));
  }

  // Drawing -------------------------------------------------------------------

  draw(): void {
    const { sim, shell, stage } = this;
    if (!sim) return;
    const calm = shell.calm();
    if (shell.mode() !== 'play' && !calm) this.seconds += DT;
    const { coat, goggles } = shell.progress.data;
    const look = { coat, goggles, time: calm ? 0 : this.seconds, calm, pops: this.pops, cheer: this.cheer, louie: this.louie };
    if (sim.mode === 'orbitals') {
      drawClimb(shell.ctx, sim, look);
      subLabels(sim).forEach(({ x, y }, i) => this.put(this.names[i]!, x, y));
      return;
    }
    drawHeightsArena(shell.ctx, sim, look);
    if (stage === 'shorthand') sim.stations.forEach((s, i) => this.put(this.names[i]!, s.x, plateY(sim.floorY)));
    else if (stage === 'valence') this.put(this.names[0]!, sim.w / 2, signY(sim.floorY));
    else {
      sim.order.forEach((_, i) => {
        const { x, y } = tileAt(sim, i);
        this.put(this.names[i]!, x, y);
      });
    }
  }
}

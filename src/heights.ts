// The Electron Heights screen: Electron Stacker's heads-up display, cards and play.

import {
  ATOMS, HEIGHTS_STAGES, ORDER, TENANTS, atom, boxesHtml, checkConfig, checkDots, checkOrder, checkRooms, configHtml, dotsHtml, orderHtml, pickTargets, subHtml,
  type HeightsStage, type HeightsStageId, type Target,
} from './electrons.ts';
import { drawHeightsArena, drawHeightsScene, plateY, signY, subLabels, tileAt } from './heightsArt.ts';
import { HeightsSim, TUBES, judge, type HeightsEvent } from './heightsSim.ts';
import { HEIGHTS, answerHtml, askText, explainDots, explainFill, explainOrder, learned, type HeightsStrings } from './heightsStrings.ts';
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

export class HeightsGame extends WorldGame<HeightsStage, Target, HeightsSim, HeightsEvent, HeightsStrings> {
  readonly id = 'heights';
  readonly lessons = { unit: 'unit-2-quantum', pages: ['orbital-filling-diagrams', 'shorthand-notation', 'lewis-structures', 'periodic-trends-periods', 'periodic-trends-groups'] };
  private names: HTMLElement[] = [];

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

  protected beginTarget(): void {
    const { run, sim, shell, h } = this;
    sim!.setTarget(run!.target);
    this.pops = [];
    this.cheer = false;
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
      : [capital(a.name[shell.lang()]), stage !== 'valence' ? fill(h.electrons, { x: a.symbol, z: a.z }) : t.clue === 'group' ? fill(h.group, { n: a.group }) : configHtml(a.z)];
    $('#target').innerHTML = `<div><p class="over">${h.target} ${run!.index + 1}/${run!.targets.length}</p><h2>${title}</h2><p class="clue">${note}</p></div>`;

    const span = (kind: string, text: string): HTMLElement => {
      const node = document.createElement('span');
      node.className = kind;
      node.innerHTML = text;
      return node;
    };
    if (stage === 'orbitals') this.names = subLabels(sim!).map(({ sub }) => span('sublevel', sub));
    else if (stage === 'shorthand') this.names = TUBES.map(() => span('sign plate', ''));
    else if (stage === 'valence') this.names = [span('symbol', a.symbol)];
    else this.names = sim!.order.map(() => span('atom', ''));
    this.layer.replaceChildren(...this.names);
    this.updateHud();
  }

  updateHud(): void {
    const { sim, run, h, shell, stage } = this;
    if (!sim || !run) return;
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
    if (code === 'KeyT' || code === 'KeyC') this.openTable();
    else if (code === 'Enter' || code === 'NumpadEnter') this.check();
    else if (code === 'KeyP' || code === 'Escape') this.pause();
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

  protected onEvent(e: HeightsEvent): void {
    const { sfx } = this.shell;
    const { h } = this;
    if (e.kind === 'send') {
      sfx.play('e');
      const verdict = judge(this.sim!, this.run!.target, e.slot);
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
    const { sim, run, stage } = this;
    const { slots, base, rooms, order } = sim!;
    if (stage === 'trends') return orderHtml(order);
    if (stage === 'valence') return dotsHtml(run!.target.atoms[0]!, slots);
    if (stage === 'shorthand') return `<span class="config">${ORDER.map((s) => [s, slots[TUBES.indexOf(s)] ?? 0] as const).filter(([, n]) => n).map(([s, n]) => subHtml(s, n)).join(' ') || '0'}</span>`;
    const rows = ORDER.map((s) => [s, rooms.flatMap((r, i) => (r.sub === s ? [i] : []))] as const).filter(([, at]) => at.some((i) => slots[i]! > base[i]!));
    return rows.length ? boxesHtml(rows.map(([s, at]) => [s, at.map((i) => slots[i]!)] as const)) : '0';
  }

  /** One electron too many: it costs a heart at once and goes back to the street. The rest stays in place. */
  private tooMany(slot: number): void {
    const { shell, sim, run, h, stage } = this;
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
        sim!.undo(slot);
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
    const { sim, run, stage } = this;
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
    const r = stage === 'orbitals' ? checkRooms(a.z, sim!.rooms, sim!.slots) : checkConfig(a.z, sim!.config);
    return r.ok ? null : (again) => explainFill(stage, t, r, lang, again);
  }

  private check(): void {
    const { shell, sim, run, h } = this;
    if (shell.mode() !== 'play' || !sim || !run?.checked) return;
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
    drawHeightsArena(shell.ctx, sim, { coat, goggles, time: calm ? 0 : this.seconds, calm, pops: this.pops, cheer: this.cheer, louie: this.louie });
    if (stage === 'orbitals') subLabels(sim).forEach(({ x, y }, i) => this.put(this.names[i]!, x, y));
    else if (stage === 'shorthand') sim.stations.forEach((s, i) => this.put(this.names[i]!, s.x, plateY(sim.floorY)));
    else if (stage === 'valence') this.put(this.names[0]!, sim.w / 2, signY(sim.floorY));
    else {
      sim.order.forEach((_, i) => {
        const { x, y } = tileAt(sim, i);
        this.put(this.names[i]!, x, y);
      });
    }
  }
}

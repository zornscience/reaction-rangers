// The Ion Harbor screen: Formula Blaster's heads-up display, cards and play.
// The page around it (menu, cards, input, sound, saving) comes in as a shell.

import { BARK_WAIT } from './audio.ts';
import { ionCall, type Call } from './calls.ts';
import { drawHarborArena, drawHarborScene, signSpot } from './harborArt.ts';
import { HarborSim, SIDES, type HarborEvent } from './harborSim.ts';
import { HARBOR, answer, balance, explainLabel, explainOver, overText, ionName, type HarborStrings } from './harborStrings.ts';
import {
  ALL_COMPOUNDS, HARBOR_STAGES, IONS, POLYATOMIC, compoundName, formula, formulaOf, ionHtml, labels, pickCompounds,
  type Cargo, type Compound, type HarborStage, type Ion, type Label,
} from './ionic.ts';
import { DT } from './loop.ts';
import type { AnyStageId } from './registry.ts';
import { Attempt } from './run.ts';
import { capital, fill } from './strings.ts';
import { $, WorldGame, type CardButtons, type Shell, type Surge } from './world.ts';

export class HarborGame extends WorldGame<HarborStage, Compound, HarborSim, HarborEvent, HarborStrings> {
  readonly id = 'harbor';
  readonly lessons = { unit: 'unit-3-ionic-bonding', pages: ['valence-electrons-and-predicting-charge', 'binary-compounds', 'ternary-compounds', 'transition-metals'] };
  /** Where the crane is tipping to, and how far it has got. */
  private tiltTo = 0;
  private tilt = 0;
  private plates = new Map<number, HTMLElement>();
  private sign: HTMLElement;

  constructor(shell: Shell, layer: HTMLElement) {
    super(shell, layer, HARBOR_STAGES);
    this.sign = document.createElement('span');
    this.sign.className = 'sign';
  }

  get h(): HarborStrings {
    return HARBOR[this.shell.lang()];
  }

  /** Something on the dock still moves while a card is up or on its way. */
  get animating(): boolean {
    return this.cheer || Math.abs(this.tiltTo - this.tilt) > 0.02;
  }

  collection(): { title: string; note: string; list: string } {
    const { h } = this;
    const lang = this.shell.lang();
    const got = ALL_COMPOUNDS.filter((c) => this.shell.progress.data.found.harbor?.includes(c.id));
    return {
      title: h.manifest,
      note: `${fill(h.manifestNote, { n: got.length, m: ALL_COMPOUNDS.length })} ${got.length ? '' : h.manifestNone}`,
      list: `<ul class="manifest">${got.map((c) => `<li${this.gilt(c.id)}><b class="formula">${formulaOf(c)}</b><span>${compoundName(c, lang)}</span></li>`).join('')}</ul>`,
    };
  }

  picture(stage: AnyStageId): string {
    const ions = (...ids: string[]): string => ids.map((i) => `<b>${ionHtml(IONS.get(i)!)}</b>`).join('&nbsp;');
    return ({ equal: ions('Na', 'Cl'), ratio: '<b>MgCl<sub>2</sub></b>', poly: ions('NO3'), metals: ions('Fe3') } as Partial<Record<AnyStageId, string>>)[stage]!;
  }

  readonly drawMenu = drawHarborScene;

  override leave(): void {
    super.leave();
    this.plates.clear();
  }

  protected open(stage: HarborStage, size: { w: number; h: number }, speed: number): void {
    this.run = new Attempt(stage, pickCompounds(stage, Math.random));
    this.buildHud();
    this.sim = new HarborSim(stage, this.run.target, size.w, size.h, Math.random, speed);
  }

  protected beginTarget(): void {
    const { run, sim, shell, h } = this;
    sim!.setTarget(run!.target);
    this.pops = [];
    this.cheer = false;
    this.tiltTo = this.tilt = 0;
    this.showTarget();
    shell.layout();
    shell.resume();
    shell.say(`${this.targetLine()}. ${h.plan}`);
  }

  protected override call(): Call | null {
    return this.run!.stage.id === 'equal' ? null : ionCall(this.run!.target, this.shell.lang()); // there every ratio is 1 to 1
  }

  protected targetLine(): string {
    return `${this.h.crate}: ${compoundName(this.run!.target, this.shell.lang())}`;
  }

  // Heads-up display ----------------------------------------------------------

  private buildHud(): void {
    const { shell, h } = this;
    shell.hud.innerHTML = `
      <div id="target"></div>
      <div id="counters">${SIDES.map((side) => `<div class="counter bay ${side}" role="img" id="bay-${side}"><span class="bay-ion" id="ion-${side}"></span><span class="bay-n" id="n-${side}"></span></div>`).join('')}
        <button type="button" class="btn" id="chart" aria-label="${h.chartLabel}">${h.chart}</button></div>
      ${shell.statusHtml()}`;
    $('#chart').onclick = () => this.chart();
    $('#pause').onclick = () => this.pause();
    shell.canvas.setAttribute('aria-label', h.arena);
    $('[data-pad=jump]').setAttribute('aria-label', h.shoot);
    this.layer.replaceChildren(this.sign);
    this.plates.clear();
  }

  private showTarget(): void {
    const { run, h } = this;
    const c = run!.target;
    const early = this.stageIndex < 2;
    const groups = [c.cation, c.anion].filter((i) => i.group !== undefined);
    const note = early ? groups.map((i) => fill(h.group, { x: i.parts[0]![0], n: i.group! })).join(', ') : '';
    $('#target').innerHTML = `<div>${this.mission(h.crate)}<h2>${capital(compoundName(c, this.shell.lang()))}</h2>${note ? `<p>${note}</p>` : ''}</div>`;
  }

  updateHud(): void {
    const { sim, run, h, shell } = this;
    if (!sim || !run) return;
    for (const side of SIDES) {
      const bay = sim.cargo[side];
      const node = $(`#bay-${side}`);
      const label = bay ? fill(h.bayLabel, { ion: `${ionName(bay.ion, shell.lang())}`, n: bay.n }) : h.bayEmpty[side];
      const key = `${bay?.ion.id}:${bay?.n}:${label}`;
      if (node.dataset.key === key) continue;
      node.dataset.key = key;
      node.setAttribute('aria-label', label);
      node.classList.toggle('empty', !bay);
      $(`#ion-${side}`).innerHTML = bay ? ionHtml(bay.ion) : h.emptyBay[side];
      $(`#n-${side}`).textContent = bay ? `×${bay.n}` : '';
      this.sign.innerHTML = this.written(sim.cargo);
    }
    this.status(sim.judge.overload);
  }

  protected waitNote(): string {
    return this.h.plan;
  }

  /** The sign on the crane. In the last two stages the student writes the formula instead. */
  private written({ cation, anion }: Cargo): string {
    if (this.run!.stage.label) return '?';
    if (cation && anion) return formula(cation.ion, cation.n, anion.ion, anion.n);
    const one = cation ?? anion;
    return one ? one.ion.parts.map(([s]) => s).join('') + (one.n > 1 ? `<sub>${one.n}</sub>` : '') : '';
  }

  // Play ----------------------------------------------------------------------

  key(code: string): void {
    if (code === 'KeyC') this.chart();
    else if (code === 'KeyP' || code === 'Escape') this.pause();
  }

  protected onEvent(e: HarborEvent): void {
    const { shell: { sfx }, h } = this;
    switch (e.kind) {
      case 'shoot':
        return sfx.play('hook');
      case 'load': {
        this.bump(`#bay-${e.side}`);
        if (typeof this.sim!.verdict === 'object') return; // one too many, or the wrong ion
        this.played = true;
        this.pop('+1', e.side === 'cation' ? '#ffb0a6' : '#a8dcff', e.x, e.y);
        return this.good(e.x, e.y, e.side === 'cation' ? '#ff8f86' : '#8fd0ff');
      }
      case 'spark':
        sfx.play('spark');
        if (!e.lost) return;
        this.pop(h.lostPop, '#ffe14d', e.x, e.y - 20);
        return this.bump(`#bay-${e.lost}`);
      default:
        return this.judged(e, (part, again) => this.surgeOf(part, again), (part) => this.sim!.clear(part), () => this.launch());
    }
  }

  /** What went over, said while the bays still hold it. */
  private surgeOf(part: number, again: boolean): Surge {
    const { target } = this.run!;
    const lang = this.shell.lang();
    const have = this.sim!.cargo;
    this.tiltTo = part === 0 ? -1 : 1;
    return { text: overText(target, SIDES[part]!, have, lang), why: explainOver(target, SIDES[part]!, have, lang, again), table: this.tally(have), answer: answer(target, lang) };
  }

  /** The charges cancel, so the hook goes up and the crate opens. In the last two stages the label comes first. */
  private launch(): void {
    const { run, shell } = this;
    shell.setMode('card');
    if (run!.stage.label) this.askLabel(labels(run!.target, Math.random), new Set(), '');
    else this.opened();
  }

  private tally(have: Cargo): string {
    return `<p class="over">${this.h.loaded}</p><ul class="tally pair">${SIDES.map((side) => {
      const bay = have[side];
      return `<li class="${side}"><b>${bay ? `${bay.n} × ${ionHtml(bay.ion)}` : this.h.nothing}</b><span>${this.h.emptyBay[side]}</span></li>`;
    }).join('')}</ul>`;
  }

  private askLabel(options: Label[], tried: Set<number>, why: string): void {
    const { shell, run, h } = this;
    const c = run!.target;
    const buttons: CardButtons = {};
    options.forEach((o, i) => {
      buttons[`label-${i}`] = () => {
        if (!o.mistake) return this.opened();
        run!.miss();
        shell.sfx.play('heart');
        this.updateHud();
        const said = explainLabel(c, o, shell.lang());
        if (run!.over) return this.stageOver([said], '', answer(c, shell.lang()));
        this.askLabel(options, new Set([...tried, i]), said);
      };
    });
    shell.showCard(
      `${why ? shell.withLouie(h.tryLabel, 'hint', true) : `<h2 id="card-title">${h.pickTitle}</h2>`}
       ${why ? `<div class="why">${shell.line(why)}</div><p>${fill(h.labelHeart, { n: run!.hearts })}</p>` : `<p class="lead">${fill(h.pickLabel, { name: compoundName(c, shell.lang()) })}</p>`}
       <div class="labels">${options.map((o, i) => `<button type="button" class="btn formula" id="label-${i}" ${tried.has(i) ? 'disabled' : ''}>${o.html}</button>`).join('')}</div>`,
      buttons, { tone: why ? 'bad' : '' },
    );
  }

  private opened(): void {
    const { shell, run, h } = this;
    const c = run!.target;
    const result = run!.hit(this.ticks);
    shell.hideCard();
    this.cheer = true;
    this.pops = [];
    shell.sfx.play('right');
    if (run!.streak > 1) shell.sfx.play('bark', BARK_WAIT);
    this.updateHud();
    this.good(this.sim!.w / 2, this.sim!.floorY - 40, '#ffe14d', true);
    const kept = this.keep([c.id]);
    const go = (): void => {
      if (run!.last) return this.clear();
      run!.next();
      this.begin();
    };
    this.after(() => shell.showCard(
      `${shell.withLouie(h.opened, 'bark', run!.streak > 1)}
       <div class="ecard big crate${kept.gold ? ' gold' : ''}">${this.ribbon(kept, h.newCard)}<span class="formula">${formulaOf(c)}</span><b>${capital(compoundName(c, shell.lang()))}</b><span>${ionHtml(c.cation)} ${ionHtml(c.anion)}</span><span class="nowrap">${balance(c)}</span></div>
       ${shell.gainHtml(run!, this.ticks, result.xp)}
       <div class="row">${shell.button('next', run!.last ? shell.s().results : h.next, 'main')}</div>`,
      { next: go }, { tone: 'good', auto: go },
    ));
  }

  /** The ion chart. It stops the clock, and gives rules and names but never the answer to a main-group charge. */
  private chart(): void {
    const { shell, run, h } = this;
    if (shell.mode() !== 'play' || !run) return;
    shell.setMode('card');
    const lang = shell.lang();
    const all = [...IONS.values()];
    const row = (i: Ion): string => `<li>${ionHtml(i)}<span>${i.name[lang]}</span></li>`;
    const list = (ions: Ion[]): string => `<ul class="ions">${ions.map(row).join('')}</ul>`;
    const groups = `<p>${h.chartGroups}</p><table class="groups"><thead><tr>${h.chartHead.map((t) => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${[1, 2, 13, 15, 16, 17].map((g) =>
      `<tr><th scope="row">${g}</th><td>${all.filter((i) => i.group === g).map((i) => i.parts[0]![0]).join(', ')}</td><td>${g > 10 ? g - 10 : g}</td></tr>`).join('')}</tbody></table>`;
    const poly = `<p>${h.chartPoly}</p>${list([...POLYATOMIC])}`;
    const metals = `<p>${h.chartMetals}</p>${list(all.filter((i) => i.numeral))}<p>${h.chartOne}</p>${list(['Ag', 'Zn'].map((id) => IONS.get(id)!))}`;
    const parts = { equal: [groups], ratio: [groups], poly: [poly, groups], metals: [metals, poly, groups] }[run.stage.id];
    const back = (): void => shell.resume();
    shell.showCard(
      `<h2 id="card-title">${h.chartTitle}</h2>${parts.join('')}<div class="row">${shell.button('back', h.back, 'main')}</div>`,
      { back }, { escape: back },
    );
  }

  // Drawing -------------------------------------------------------------------

  draw(): void {
    const { sim, shell } = this;
    if (!sim) return;
    const calm = shell.calm();
    if (shell.mode() !== 'play' && !calm) this.seconds += DT;
    if (!sim.judge.overload && !sim.judge.halt) this.tiltTo = 0;
    this.tilt = calm ? this.tiltTo : this.tilt + (this.tiltTo - this.tilt) * 0.12;
    const { coat, goggles } = shell.progress.data;
    drawHarborArena(shell.ctx, sim, { coat, goggles, time: calm ? 0 : this.seconds, calm, pops: this.pops, bursts: this.fly(), cheer: this.cheer, louie: this.louie, tilt: this.tilt });
    this.placeLabels(sim);
  }

  /** The formulas are real text with real sub and sup, laid over the plates. */
  private placeLabels(sim: HarborSim): void {
    const gone = new Set(this.plates.keys());
    for (const t of sim.tokens) {
      let node = this.plates.get(t.id);
      if (!node) {
        node = document.createElement('span');
        node.innerHTML = ionHtml(t.ion);
        this.layer.append(node);
        this.plates.set(t.id, node);
      }
      gone.delete(t.id);
      this.put(node, Math.round(t.x), sim.laneY(t.lane));
    }
    for (const id of gone) {
      this.plates.get(id)!.remove();
      this.plates.delete(id);
    }
    const spot = signSpot(sim.w, sim.h);
    this.put(this.sign, spot.x, spot.y);
  }
}

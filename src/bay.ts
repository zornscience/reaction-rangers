// Solution Bay's screen. It runs two modes: Mole Miner for molarity and dilution,
// Reaction Sorter for solubility curves and pH. Each half knows every stage and
// hands over the ones that belong to the other, so the menu, the save and "next
// stage" work as in any other world.

import type { Ctx, Look } from './art.ts';
import { BAY_PLACE, drawBay, drawBayScene } from './bayArt.ts';
import {
  BAY_MINE, BAY_SORT, askHtml, bayUnit, because, cardHtml, cardTag, explainCard, explainSlip, gateLabel, type BayMineWords, type BaySortWords,
} from './bayStrings.ts';
import { formulaHtml } from './equations.ts';
import type { Recall } from './guide.ts';
import { MinerGame, chainJob, type Job } from './miner.ts';
import { drawMiner, type MinerLook } from './minerArt.ts';
import type { MinerSim } from './minerSim.ts';
import { molarMass } from './moles.ts';
import type { AnyStageId } from './registry.ts';
import type { Solo } from './rounds.ts';
import type { SimInput } from './sim.ts';
import {
  BAY_SOLUTES, BAY_STAGES, BAY_THINGS, CURVES, EVERYDAY, SOLUTES, SORT_BAY_STAGES, pickBayTrays, pickSolutions,
  type BayCard, type BayTray, type CurveCard, type MineBayStage, type SolutionTask, type SortBayStage,
} from './solutions.ts';
import { SorterGame } from './sorterGame.ts';
import { fill } from './strings.ts';
import { $, type Shell, type World, type WorldWords } from './world.ts';
import './bay.css';

const LESSONS = {
  unit: 'unit-7-solutions',
  // The last two are in the next unit.
  pages: ['molarity-calculations', 'dilutions', 'solubility-curves', '../unit-8-kinetics/classifying-acids-and-bases', '../unit-8-kinetics/ph-calculations'],
};
const sorted = (i: number): boolean => SORT_BAY_STAGES.some((s) => s.id === BAY_STAGES[i]!.id);

/** The other half of the world. */
interface Partner {
  brief(stage: number): void;
  leave(): void;
}

// Molarity and dilution -----------------------------------------------------------------

export class BayMiner extends MinerGame<MineBayStage, SolutionTask, BayMineWords> {
  readonly id = 'solutions';
  readonly lessons = LESSONS;
  partner!: Partner;

  constructor(shell: Shell, layer: HTMLElement) {
    super(shell, layer, BAY_STAGES as readonly MineBayStage[]); // `brief` never opens a stage of the other half
  }

  get h(): BayMineWords {
    return BAY_MINE[this.shell.lang()];
  }

  override brief(i: number): void {
    if (sorted(i)) this.partner.brief(i);
    else super.brief(i);
  }

  protected override start(i: number, solo: Solo | null = null): void {
    this.partner.leave();
    super.start(i, solo);
  }

  collection = (): ReturnType<World['collection']> => shelf(this.shell);
  picture = picture;
  readonly drawMenu = drawBayScene;

  protected drawArena(ctx: Ctx, sim: MinerSim, look: MinerLook): void {
    const { run } = this;
    drawMiner(ctx, sim, look, (c, w, h, lean) => drawBay(c, w, h, lean, (run!.index + look.rolled) / run!.targets.length));
  }

  protected pick(stage: MineBayStage, rng: () => number): SolutionTask[] {
    return pickSolutions(stage, rng);
  }

  protected makeJob(t: SolutionTask, _stage: MineBayStage, rng: () => number): Job {
    const { h } = this;
    const lang = this.shell.lang();
    const { conversion: c } = t;
    const job = chainJob(c, c.path.length, lang, bayUnit, rng, (f) => explainSlip(t, f, lang));
    const diluting = 'to water stock total'.includes(t.kind);
    return {
      ...job,
      find: t.find,
      ask: askHtml(t, lang),
      note: (picks, help) => (diluting ? (help ? 'M<sub>1</sub>V<sub>1</sub> = M<sub>2</sub>V<sub>2</sub>' : h.same) : `<span>${h.meaning}</span> <span>${job.left(picks)}</span>`),
      card: `<b>${formulaHtml(t.solute)}</b>${SOLUTES.get(t.solute)![lang]}${t.kind === 'grams' ? `<span>${fill(h.cardMass, { n: molarMass(t.solute) })}</span>` : ''}`,
    };
  }
}

// Solubility curves and pH ----------------------------------------------------------------

const COLORS: Record<string, string> = { KNO3: '#ff8f86', NaNO3: '#ffb84d', NH4Cl: '#7df0a8', KCl: '#8fd0ff', NaCl: '#f6f3ff', NH3: '#e3a5ff' };

/** The solubility graph: 0 to 100 °C across, 0 to 150 g up, a line for every 10 of each. */
export function curveSvg(solutes: readonly string[], axisT: string, axisG: string, points: readonly CurveCard[] = []): string {
  const [L, T, W, H, TOP] = [34, 8, 300, 225, 150];
  const x = (t: number): number => L + (t / 100) * W;
  const y = (g: number): number => T + H - (g / TOP) * H;
  const lines = [
    ...Array.from({ length: 11 }, (_, i) => `<path class="${i % 2 ? 'fine' : ''}" d="M${x(i * 10)} ${T}V${T + H}"/>${i % 2 ? '' : `<text x="${x(i * 10)}" y="${T + H + 14}" text-anchor="middle">${i * 10}</text>`}`),
    ...Array.from({ length: 16 }, (_, i) => `<path class="${i % 3 ? 'fine' : ''}" d="M${L} ${y(i * 10)}H${L + W}"/>${i % 3 ? '' : `<text x="${L - 5}" y="${y(i * 10) + 5}" text-anchor="end">${i * 10}</text>`}`),
  ].join('');
  // Where each name stands, clear of the other curves.
  const names: Record<string, readonly [number, number]> = { KNO3: [59, 80], NaNO3: [30, 103], NH4Cl: [89, 78], KCl: [94, 58], NaCl: [92, 25], NH3: [18, 70] };
  const curves = solutes.map((s) => `<polyline points="${CURVES[s]!.map(([t, g]) => `${x(t)},${y(g).toFixed(1)}`).join(' ')}" stroke="${COLORS[s]}"${s === 'NH3' ? ' stroke-dasharray="6 4"' : ''}/><text class="name" x="${x(names[s]![0])}" y="${y(names[s]![1])}" fill="${COLORS[s]}" text-anchor="middle">${s.replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]!)}</text>`).join('');
  const dots = points.map((p) => `<circle cx="${x(p.t)}" cy="${y(p.g)}" r="4.5"/><text class="dot" x="${x(p.t) + (p.t > 80 ? -8 : 8)}" y="${y(p.g) + 4}" text-anchor="${p.t > 80 ? 'end' : 'start'}">${p.g} g</text>`).join('');
  return `<svg class="curve" viewBox="0 0 345 270" role="img" aria-label="${solutes.map((s) => `${s}: ${CURVES[s]!.map(([t, g]) => `${t} °C ${g} g`).join(', ')}`).join('. ')}"><g class="grid">${lines}</g><g class="lines">${curves}</g>${dots}<text class="axis" x="${L + W / 2}" y="266" text-anchor="middle">${axisT}</text><text class="axis" x="${-(T + H / 2)}" y="9" transform="rotate(-90)" text-anchor="middle">${axisG}</text></svg>`;
}

export class BaySorter extends SorterGame<SortBayStage, BayCard, BaySortWords> {
  readonly id = 'solutions';
  readonly lessons = LESSONS;
  protected readonly place = BAY_PLACE;
  partner!: Partner;

  constructor(shell: Shell, layer: HTMLElement) {
    super(shell, layer, BAY_STAGES as readonly SortBayStage[]); // as above
  }

  get h(): BaySortWords {
    return BAY_SORT[this.shell.lang()];
  }

  override brief(i: number): void {
    if (sorted(i)) super.brief(i);
    else this.partner.brief(i);
  }

  protected override start(i: number, solo: Solo | null = null): void {
    this.partner.leave();
    super.start(i, solo);
  }

  collection = (): ReturnType<World['collection']> => shelf(this.shell);
  picture = picture;
  readonly drawMenu = drawBayScene;

  override get recall(): Recall | null {
    return this.tray.ask === 'type' || this.tray.ask === 'strength' ? 'strength' : null;
  }

  private get tray(): BayTray {
    return this.run!.target as BayTray;
  }

  protected pick(stage: SortBayStage): BayTray[] {
    return pickBayTrays(stage, this.rng);
  }

  protected override targetLine(): string {
    const { ask, than = 0 } = this.tray;
    return fill(this.h.ask[ask]!, { n: than });
  }

  protected override beginTarget(): void {
    super.beginTarget();
    const { shell, h, tray } = this;
    if (!tray.solute) return;
    $('#target').insertAdjacentHTML('beforeend', `<button type="button" class="btn" id="curve" aria-label="${h.curveLabel}">${h.curve}</button>`);
    $('#curve').onclick = () => this.graph();
    shell.layout();
  }

  override key(code: string): void {
    if (code === 'KeyC') this.graph();
    else super.key(code);
  }

  private shownCurves(): string[] {
    const { solute, all } = this.tray;
    return all ? Object.keys(CURVES) : [solute!];
  }

  /** The solubility graph. It stops the clock, and the student places the cards on it. */
  private graph(): void {
    const { shell, run, h } = this;
    if (shell.mode() !== 'play' || !run || !this.tray.solute) return;
    shell.setMode('card');
    const back = (): void => shell.resume();
    shell.showCard(
      `<h2 id="card-title">${h.curveTitle}</h2>${curveSvg(this.shownCurves(), h.axisT, h.axisG)}<p>${h.curveNote}</p><div class="row">${shell.button('back', h.back, 'main')}</div>`,
      { back }, { escape: back },
    );
  }

  protected cardHtml = (card: BayCard): string => cardHtml(card, this.shell.lang());
  protected cardTag = cardTag;

  protected gateLabel(gate: string): string {
    return gateLabel(gate, this.shell.lang());
  }

  protected explain(card: BayCard, gate: string, again: boolean): string[] {
    const { h, tray } = this;
    const why = explainCard(card, gate, this.shell.lang(), again);
    // A second miss also puts the card on the graph.
    return again && tray.solute ? [...why, curveSvg(this.shownCurves(), h.axisT, h.axisG, [card as CurveCard])] : why;
  }

  protected because(card: BayCard): string {
    return because(card, this.shell.lang());
  }
}

// Both ------------------------------------------------------------------------------------------

function picture(stage: AnyStageId): string {
  return `<b>${({ molarity: 'mol/L', dilution: 'M<sub>1</sub>V<sub>1</sub>', solubility: 'g / °C', phScale: 'pH' } as Partial<Record<AnyStageId, string>>)[stage]!}</b>`;
}

/** The collection: a bottle for every solute, and the everyday things with their pH. */
function shelf(shell: Shell): ReturnType<World['collection']> {
  const lang = shell.lang();
  const h = BAY_MINE[lang];
  const found = shell.progress.data.found.solutions ?? [];
  const gilt = (id: string): string => (shell.progress.isGold('solutions', id) ? ' class="gold"' : '');
  const solutes = BAY_SOLUTES.filter((f) => found.includes(f));
  const things = BAY_THINGS.filter((f) => found.includes(f));
  return {
    title: h.finds,
    note: `${fill(h.findsNote, { n: solutes.length, m: BAY_SOLUTES.length, a: things.length, b: BAY_THINGS.length })} ${found.length ? '' : h.findsNone}`,
    list: `<ul class="manifest">${solutes.map((f) => `<li${gilt(f)}><b>${formulaHtml(f)}</b><span>${SOLUTES.get(f)![lang]}</span></li>`).join('')}${things.map((f) => `<li${gilt(f)}><b>pH ${EVERYDAY.get(f)!.ph}</b><span>${EVERYDAY.get(f)![lang]}</span></li>`).join('')}</ul>`,
  };
}

/** The world the menu sees. Whichever half has a stage open is the one that plays. */
export class BayGame implements World {
  readonly id = 'solutions';
  readonly lessons = LESSONS;
  readonly miner: BayMiner;
  readonly sorter: BaySorter;
  readonly picture = picture;
  readonly drawMenu = (ctx: Ctx, w: number, h: number, look: Pick<Look, 'coat' | 'goggles'>): void => drawBayScene(ctx, w, h, look);

  constructor(shell: Shell, layer: HTMLElement) {
    this.miner = new BayMiner(shell, layer);
    this.sorter = new BaySorter(shell, layer);
    this.miner.partner = this.sorter;
    this.sorter.partner = this.miner;
  }

  private get on(): BayMiner | BaySorter {
    return this.sorter.sim ? this.sorter : this.miner;
  }

  get h(): WorldWords {
    return this.on.h;
  }

  get sim(): unknown {
    return this.on.sim;
  }

  get animating(): boolean {
    return this.on.animating;
  }

  get topic(): AnyStageId | null {
    return this.on.topic;
  }

  get marks(): readonly string[] {
    return this.on.marks;
  }

  get recall(): Recall | null {
    return this.on.recall;
  }

  collection(): ReturnType<World['collection']> {
    return this.miner.collection();
  }

  enter(stage: number): void {
    this.miner.enter(stage);
  }

  round(stage: number, solo: Solo): void {
    (sorted(stage) ? this.sorter : this.miner).round(stage, solo);
  }

  scene(then: () => void, focus: string): void {
    this.miner.scene(then, focus);
  }

  leave(): void {
    this.miner.leave();
    this.sorter.leave();
  }

  step(input: SimInput): void {
    this.on.step(input);
  }

  updateHud(): void {
    this.on.updateHud();
  }

  key(code: string): void {
    this.on.key(code);
  }

  pause(): void {
    this.on.pause();
  }

  resize(size: { w: number; h: number }, fit: number): void {
    this.on.resize(size, fit);
  }

  draw(): void {
    this.on.draw();
  }
}

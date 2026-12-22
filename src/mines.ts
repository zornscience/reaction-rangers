// The Mole Mines screen: turns each task into a Job for Mole Miner, and keeps
// the collection. Play itself is in miner.ts.

import type { Ctx } from './art.ts';
import { WHOLE_MASSES } from './config.ts';
import { ALL_EQUATIONS, equationHtml, formulaHtml } from './equations.ts';
import { MinerGame, chainJob, type Job } from './miner.ts';
import { drawMiner, type MinerLook } from './minerArt.ts';
import type { MinerSim } from './minerSim.ts';
import { quantityHtml } from './minerStrings.ts';
import { drawCave, drawMinesScene } from './minesArt.ts';
import { MINES, atomList, explainAtoms, explainMass, explainRatio, massSum, mineUnit, type MinesStrings } from './minesStrings.ts';
import {
  MINE_STAGES, ORES, RECIPES, SUBSTANCES, atomMass, atomsOf, checkAtoms, classMass, elementsOf, massChoices, molarMass, pickTasks,
  type CountTask, type MineStage, type MineTask, type MoleTask, type RatioTask,
} from './moles.ts';
import type { AnyStageId } from './registry.ts';
import { fill } from './strings.ts';
import type { Shell } from './world.ts';

/** The most atoms one cart holds. The largest formula here has 9. */
const CART = 12;
const equationOf = (id: string) => ALL_EQUATIONS.find((e) => e.id === id)!;

export class MinesGame extends MinerGame<MineStage, MineTask, MinesStrings> {
  readonly id = 'mines';
  readonly lessons = { unit: 'unit-6-stoichiometry', pages: ['sig-figs-and-molar-mass', '1-step-conversions', '2-step-conversions', 'mole-ratios'] };

  constructor(shell: Shell, layer: HTMLElement) {
    super(shell, layer, MINE_STAGES);
  }

  get h(): MinesStrings {
    return MINES[this.shell.lang()];
  }

  collection(): { title: string; note: string; list: string } {
    const { h } = this;
    const found = this.shell.progress.data.found.mines ?? [];
    const ores = ORES.filter((f) => found.includes(f));
    const recipes = RECIPES.filter((id) => found.includes(id));
    return {
      title: h.finds,
      note: `${fill(h.findsNote, { n: ores.length, m: ORES.length, a: recipes.length, b: RECIPES.length })} ${found.length ? '' : h.findsNone}`,
      list: `<ul class="manifest">${ores.map((f) => `<li><b>${formulaHtml(f)}</b><span>${SUBSTANCES.get(f)!.name[this.shell.lang()]}</span><span>${fill(h.sign, { n: molarMass(f) })}</span></li>`).join('')}</ul>
        <ul class="manifest equations">${recipes.map((id) => `<li>${equationHtml(equationOf(id))}</li>`).join('')}</ul>`,
    };
  }

  picture(stage: AnyStageId): string {
    const text: Partial<Record<AnyStageId, string>> = { molarMass: 'g/mol', gramsMoles: 'g → mol', particles: '10<sup>23</sup>', moleRatio: '3 : 2' };
    return `<b>${text[stage]!}</b>`;
  }

  readonly drawMenu = drawMinesScene;

  protected drawArena(ctx: Ctx, sim: MinerSim, look: MinerLook): void {
    drawMiner(ctx, sim, look, drawCave);
  }

  protected pick(stage: MineStage, rng: () => number): MineTask[] {
    return pickTasks(stage, rng);
  }

  protected makeJob(t: MineTask, stage: MineStage, rng: () => number): Job {
    return t.kind === 'mass' ? this.massJob(t, rng) : t.kind === 'mole' ? this.moleJob(t, stage, rng) : this.ratioJob(t, stage, rng);
  }

  /** The card of one substance: its name, its molar mass, and the value used in class. */
  private oreCard(formula: string): string {
    const { h } = this;
    return `<b>${formulaHtml(formula)}</b>${SUBSTANCES.get(formula)!.name[this.shell.lang()]}<span>${fill(h.cardMass, { n: molarMass(formula) })}</span>${WHOLE_MASSES ? `<small>${fill(h.inClass, { n: classMass(formula).toFixed(2) })}</small>` : ''}`;
  }

  /** Load the atoms of a formula, then add up their masses. */
  private massJob({ formula, find }: CountTask, rng: () => number): Job {
    const { h } = this;
    const lang = this.shell.lang();
    const elements = elementsOf(formula);
    const need = atomsOf(formula);
    const counts = (picks: readonly number[]): number[] => elements.map((_, i) => picks.filter((p) => p === i).length);
    const right = molarMass(formula);
    const sum = massSum(formula, need);
    const name = SUBSTANCES.get(formula)!.name[lang];
    return {
      find,
      signs: elements.map((s) => `<b>${s}</b><small>${fill(h.sign, { n: atomMass(s) })}</small>`),
      limit: CART,
      swap: false,
      goal: need.flatMap((n, i) => Array<number>(n).fill(i)),
      ask: fill(h.massAsk, { f: formulaHtml(formula) }),
      note: (picks) => (picks.length ? fill(h.massSoFar, { x: massSum(formula, counts(picks)) }) : fill(h.massStart, { name: name[0]!.toUpperCase() + name.slice(1) })),
      slots: (picks) => elements.map((s, i) => {
        const n = counts(picks)[i]!;
        return { html: `<b>${n}</b> ${s}`, label: fill(n ? h.takeOut : h.noneIn, { x: n ? `1 ${s} (${n})` : s }), pick: picks.lastIndexOf(i) };
      }),
      check: (picks, again) => {
        const result = checkAtoms(formula, counts(picks));
        return result.ok ? null : explainAtoms(formula, counts(picks), result, lang, again);
      },
      cart: (picks) => atomList(formula, counts(picks)),
      valueAsk: `${formulaHtml(formula)}: ${sum} = ?`,
      choices: massChoices(formula, rng).map((o) => ({ html: `${o.n} g/mol`, ok: !o.mistake, why: explainMass(o, right, lang) })),
      answer: `${formulaHtml(formula)}: ${sum} = ${right} g/mol`,
      card: this.oreCard(formula),
    };
  }

  /** Convert grams, moles or particles of one substance. */
  private moleJob({ formula, find, conversion: c }: MoleTask, stage: MineStage, rng: () => number): Job {
    const { h } = this;
    const lang = this.shell.lang();
    const unit = mineUnit(lang);
    const job = chainJob(c, stage.steps, lang, unit, rng, () => '');
    return {
      ...job,
      find,
      ask: `${quantityHtml(c.start, unit)} ${formulaHtml(formula)} = ? ${unit(c.want)}`,
      note: (picks, help) => (help ? job.left(picks) : h.steps),
      card: this.oreCard(formula),
    };
  }

  /** Go from one substance to another in a balanced equation. */
  private ratioJob(t: RatioTask, stage: MineStage, rng: () => number): Job {
    const { h } = this;
    const lang = this.shell.lang();
    const unit = mineUnit(lang);
    const { conversion: c, eq } = t;
    const job = chainJob(c, stage.steps, lang, unit, rng, (f) => explainRatio(t, f, lang));
    const [from, to] = [eq.formulas.indexOf(t.given) < eq.left, eq.formulas.indexOf(t.want) < eq.left];
    const verb = from ? (to ? h.verbs.with : h.verbs.makes) : to ? h.verbs.from : h.verbs.beside;
    return {
      ...job,
      find: t.find,
      ask: `${quantityHtml(c.start, unit)} ${verb} ? ${unit(c.want)}`,
      note: (picks, help) => `${equationHtml(eq)}${help ? ` <span>${job.left(picks)}</span>` : ''}`,
      card: equationHtml(eq),
    };
  }
}

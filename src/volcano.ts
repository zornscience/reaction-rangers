// Energy Volcano: Reaction Sorter with energy, reaction rate and equilibrium. The
// sorting is in sorterGame.ts, the chemistry in energy.ts and the words in
// volcanoStrings.ts.

import type { Ctx, Look } from './art.ts';
import { ALL_ENERGY, ENERGY_STAGES, pickEnergy, type EnergyCard, type EnergyStage, type EnergyTray, type HillCard } from './energy.ts';
import type { AnyStageId } from './registry.ts';
import { SorterGame } from './sorterGame.ts';
import { fill } from './strings.ts';
import { VOLCANO_PLACE, drawVolcanoScene } from './volcanoArt.ts';
import { VOLCANO, because, cardHtml, explainCard, gateLabel, hillHtml } from './volcanoStrings.ts';
import type { Shell } from './world.ts';
import './volcano.css';

export class VolcanoGame extends SorterGame<EnergyStage, EnergyCard, (typeof VOLCANO)['en']> {
  readonly id = 'volcano';
  // The first lesson is in the next unit's folder.
  readonly lessons = { unit: 'unit-8-kinetics', pages: ['../unit-9-thermochemistry/pe-diagrams', 'factors-affecting-reaction-rate', 'le-chateliers-principle'] };
  protected readonly place = VOLCANO_PLACE;

  constructor(shell: Shell, layer: HTMLElement) {
    super(shell, layer, ENERGY_STAGES);
  }

  get h(): (typeof VOLCANO)['en'] {
    return VOLCANO[this.shell.lang()];
  }

  collection(): { title: string; note: string; list: string } {
    const { h } = this;
    const lang = this.shell.lang();
    const got = ALL_ENERGY.filter((c) => this.shell.progress.data.found.volcano?.includes(c.id));
    return {
      title: h.found,
      note: `${fill(h.foundNote, { n: got.length, m: ALL_ENERGY.length })} ${got.length ? '' : h.foundNone}`,
      list: `<ul class="manifest charged energy">${got.map((c) => `<li${this.gilt(c.id)}>${cardHtml(c, lang)}<span>${gateLabel(c.gate, lang)}</span></li>`).join('')}</ul>`,
    };
  }

  picture(stage: AnyStageId): string {
    const hill = (ENERGY_STAGES[1]!.pools[0]!.cards[0] as HillCard);
    return `<b>${({ heatFlow: '± ΔH', energyHill: hillHtml(hill, this.shell.lang()), fastSlow: '▶▶', shiftSides: '⇌' } as Partial<Record<AnyStageId, string>>)[stage]}</b>`;
  }

  readonly drawMenu = (ctx: Ctx, w: number, h: number, look: Pick<Look, 'coat' | 'goggles'>): void => drawVolcanoScene(ctx, w, h, look);

  protected pick(stage: EnergyStage): EnergyTray[] {
    return pickEnergy(stage, Math.random);
  }

  /** A stage asks more than one kind of question, so the gates decide the words. */
  protected override targetLine(): string {
    return this.h.ask[this.run!.target.gates[0]!]!;
  }

  protected cardHtml(card: EnergyCard): string {
    return cardHtml(card, this.shell.lang());
  }

  /** The cards are too long for their buttons, so those say "Card 1". */
  protected cardTag(): string {
    return '';
  }

  protected gateLabel(gate: string): string {
    return gateLabel(gate, this.shell.lang());
  }

  protected explain(card: EnergyCard, _gate: string, again: boolean): string[] {
    return explainCard(card, this.shell.lang(), again);
  }

  protected because(card: EnergyCard): string {
    return because(card, this.shell.lang());
  }
}

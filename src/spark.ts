// Spark Station: Reaction Sorter with simple redox. The sorting is in
// sorterGame.ts, the chemistry in redox.ts and the words in sparkStrings.ts.

import type { Ctx, Look } from './art.ts';
import { ALL_REDOX, REDOX_STAGES, pickTrays, type RedoxCard, type RedoxStage, type RedoxTray } from './redox.ts';
import type { AnyStageId } from './registry.ts';
import { SorterGame } from './sorterGame.ts';
import { SPARK_PLACE, drawSparkScene } from './sparkArt.ts';
import { SPARK, because, cardHtml, cardTag, explainCard, gateLabel } from './sparkStrings.ts';
import { fill } from './strings.ts';
import type { Shell } from './world.ts';

export class SparkGame extends SorterGame<RedoxStage, RedoxCard, (typeof SPARK)['en']> {
  readonly id = 'spark';
  readonly lessons = { unit: 'unit-5-reactions', pages: ['intro-to-redox-reactions', 'identifying-redox-reactions'] };
  protected readonly place = SPARK_PLACE;

  constructor(shell: Shell, layer: HTMLElement) {
    super(shell, layer, REDOX_STAGES);
  }

  get h(): (typeof SPARK)['en'] {
    return SPARK[this.shell.lang()];
  }

  collection(): { title: string; note: string; list: string } {
    const { h } = this;
    const lang = this.shell.lang();
    const got = ALL_REDOX.filter((c) => this.shell.progress.data.found.spark?.includes(c.id));
    return {
      title: h.found,
      note: `${fill(h.foundNote, { n: got.length, m: ALL_REDOX.length })} ${got.length ? '' : h.foundNone}`,
      list: `<ul class="manifest charged">${got.map((c) => `<li${this.gilt(c.id)}>${cardHtml(c)}<span>${gateLabel(c.gate, lang)}</span></li>`).join('')}</ul>`,
    };
  }

  picture(stage: AnyStageId): string {
    const e = 'e<sup>−</sup>';
    return `<b>${({ loseGain: e, oxNumbers: '+4', upDown: '▲ ▼', redoxOrNot: 'redox?' } as Partial<Record<AnyStageId, string>>)[stage]}</b>`;
  }

  readonly drawMenu = (ctx: Ctx, w: number, h: number, look: Pick<Look, 'coat' | 'goggles'>): void => drawSparkScene(ctx, w, h, look);

  protected pick(stage: RedoxStage): RedoxTray[] {
    return pickTrays(stage, Math.random);
  }

  protected cardHtml = cardHtml;
  protected cardTag = cardTag;

  protected gateLabel(gate: string): string {
    return gateLabel(gate, this.shell.lang());
  }

  protected explain(card: RedoxCard, gate: string, again: boolean): string[] {
    return explainCard(card, gate, this.shell.lang(), again);
  }

  protected because(card: RedoxCard): string {
    return because(card, this.shell.lang());
  }
}

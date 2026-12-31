// The screen of the boss fights, the final battle and the Warm-Up Mission. A
// question and its answers stand over the arena. Picking an answer sends Mr. Zorn
// to that console to fire a repair beam. A right answer goes straight on to the
// next question. A wrong one stops for the rule.

import { drawBattle } from './battleArt.ts';
import { Battle, BattleSim, bossPlan, finalPlan, isRestored, stagesOf, warmupPlan, worldOf, type BattleEvent, type BattleKind } from './battle.ts';
import { recallOf, symbolsIn, type Recall } from './guide.ts';
import { DT } from './loop.ts';
import { LOUIE_FOLLOW_GAP, Louie } from './louie.ts';
import type { Gear } from './progress.ts';
import { question, type Quick } from './quick.ts';
import { QUEST } from './questStrings.ts';
import type { AnyStageId, WorldId } from './registry.ts';
import { bossName } from './story.ts';
import { capital, fill } from './strings.ts';
import { $, ArenaGame, type Shell } from './world.ts';
import './battle.css';

/** Seconds between the Gremlin's sparks. */
const SPARK_EVERY = 5;
const plain = (html: string): string => html.replace(/<sup>−<\/sup>/g, '−').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/** XP for the first warm-up of a day. */
export const DAILY_BONUS = 50;

export class BattleGame extends ArenaGame<BattleSim, BattleEvent> {
  battle: Battle | null = null;
  /** The question that is up. */
  quick: Quick | null = null;
  private hit: 'good' | 'bad' | null = null;
  private used = new Set<string>();
  private slips: AnyStageId[] = [];
  private level = 1;
  private unlocked: Gear[] = [];

  constructor(shell: Shell, layer: HTMLElement) {
    super(shell, layer);
  }

  private get q() {
    return QUEST[this.shell.lang()];
  }

  get animating(): boolean {
    return this.hit === 'bad';
  }

  get topic(): AnyStageId | null {
    return this.quick?.stage ?? null;
  }

  /** The elements in the question. A polyatomic ion is one unit, so its atoms are left alone. */
  override get marks(): readonly string[] {
    const { stage, show, options } = this.quick!;
    if (stage === 'poly' || stage === 'metals') return [];
    const shown = symbolsIn(show);
    return shown.length ? shown : symbolsIn(options.join(' '));
  }

  override get recall(): Recall | null {
    return this.quick ? recallOf(this.quick.id) : null;
  }

  override leave(): void {
    super.leave();
    this.battle = null;
    this.quick = null;
  }

  // Before play -----------------------------------------------------------------------

  private title(kind: BattleKind): string {
    return kind === 'warmup' ? this.q.warmup : bossName(kind, this.shell.lang());
  }

  private home(kind: BattleKind): string {
    return kind === 'warmup' ? '#warmup' : kind === 'final' ? '#final' : '#boss';
  }

  /** The way in from the menu: the machine's scene first, once, then the rules. A warm-up has no scene. */
  enter(kind: BattleKind): void {
    const { shell } = this;
    const scene = `boss-${kind}` as const;
    if (kind === 'warmup' || shell.progress.data.scenes.includes(scene as never)) this.brief(kind);
    else shell.showScene(scene as never, () => this.brief(kind), this.home(kind));
  }

  brief(kind: BattleKind): void {
    const { shell, q } = this;
    const warm = kind === 'warmup';
    const back = (): void => shell.showHome(this.home(kind));
    const n = kind === 'final' ? 18 : 10;
    shell.showCard(
      `<p class="over">${warm ? q.warmupNote : kind === 'final' ? q.finalName : `${q.boss}: ${shell.worldName(kind)}`}</p><h2 id="card-title">${this.title(kind)}</h2>
       <ul class="rules">${(warm ? q.warmupRules : q.bossRules).map((r) => `<li>${fill(r, { n })}</li>`).join('')}</ul>
       <p>${q.waits}</p><p class="how how-keys">${q.keys}</p><p class="how how-touch">${q.touch}</p>
       <div class="row">${shell.button('go', shell.s().start, 'main')}${shell.button('back', shell.s().home)}</div>`,
      { go: () => this.start(kind), back }, { escape: back },
    );
  }

  private start(kind: BattleKind): void {
    const { shell } = this;
    const { data } = shell.progress;
    const plan = kind === 'warmup' ? warmupPlan(data, Math.random) : kind === 'final' ? finalPlan(data.misses, Math.random) : bossPlan(kind, data.misses, Math.random);
    this.battle = new Battle(kind, plan);
    this.ticks = 0;
    this.used.clear();
    this.slips = [];
    this.unlocked = [];
    this.level = shell.progress.addXp(0).from;
    shell.hideCard();
    shell.hud.className = 'battle';
    this.layer.replaceChildren();
    const size = shell.openPlay(kind === 'final' ? 'final' : kind === 'warmup' ? 'map' : 'boss');
    this.sim = new BattleSim(kind === 'warmup' ? 0 : SPARK_EVERY, size.w, size.h, Math.random, data.slow ? 0.6 : 1);
    this.louie = new Louie(this.sim.x - LOUIE_FOLLOW_GAP);
    shell.canvas.setAttribute('aria-label', this.q.arena);
    $('[data-pad=jump]').setAttribute('aria-label', this.q.fire);
    this.ask();
  }

  /** The place behind the machine. A warm-up goes wherever its question comes from. */
  private get world(): WorldId {
    const { kind } = this.battle!;
    return kind === 'final' ? 'atom' : kind === 'warmup' ? worldOf(this.quick!.stage) : kind;
  }

  private ask(): void {
    const { shell, battle, sim, q } = this;
    this.quick = question(battle!.stage, shell.lang(), Math.random, this.used);
    this.used.add(this.quick.id);
    this.hit = null;
    this.cheer = false;
    const { ask, show, options } = this.quick;
    sim!.setAnswers(options.length);
    shell.hud.innerHTML = `
      <div id="target"><div><p class="over"><span id="repairs"></span><span class="from">${shell.stageName(this.quick.stage)}</span></p><h2>${ask}</h2><p class="quick-show">${show}</p></div></div>
      <div id="answers" class="of${options.length}">${options.map((o, i) => `<button type="button" class="btn answer answer-${i + 1}" id="answer-${i}" aria-label="${fill(q.answer, { n: i + 1, x: plain(o) })}"><i aria-hidden="true">${i + 1}</i><span>${o}</span></button>`).join('')}</div>
      ${shell.statusHtml()}`;
    options.forEach((_, i) => ($(`#answer-${i}`).onclick = () => this.choose(i)));
    $('#pause').onclick = () => this.pause();
    this.updateHud();
    this.fitAnswers();
    shell.layout();
    shell.resume();
    shell.say(`${plain(ask)} ${plain(show)}. ${options.map((o, i) => `${i + 1}: ${plain(o)}`).join('. ')}`);
  }

  /** Shrink all the answers together when a long word would stick out of its button. */
  private fitAnswers(): void {
    const row = $('#answers');
    const buttons = [...row.querySelectorAll<HTMLElement>('.answer')];
    row.style.removeProperty('--fit');
    for (let fit = 0.95; fit > 0.6 && buttons.some((b) => b.scrollWidth > b.clientWidth); fit -= 0.05) row.style.setProperty('--fit', fit.toFixed(2));
  }

  override resize(size: { w: number; h: number }, fit: number): void {
    super.resize(size, fit);
    if (this.quick) this.fitAnswers();
  }

  // Play --------------------------------------------------------------------------------------

  updateHud(): void {
    const { battle, sim, shell, q } = this;
    if (!battle || !sim) return;
    const warm = battle.kind === 'warmup';
    const text = warm ? fill(q.question, { n: Math.min(battle.index + (this.cheer ? 0 : 1), battle.needed), m: battle.needed }) : fill(q.repairs, { n: battle.repaired, m: battle.needed });
    const node = $('#repairs');
    if (node.textContent !== text) node.textContent = text;
    this.quick!.options.forEach((_, i) => $(`#answer-${i}`).classList.toggle('up', sim.aim === i || sim.beam?.console === i));
    shell.updateStatus({ hearts: battle.hearts, streak: battle.streak, index: battle.index, stage: null }, this.ticks, sim.started ? '' : q.plan);
  }

  key(code: string): void {
    const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(code.replace('Numpad', 'Digit'));
    if (n >= 0) this.choose(n);
    else if (code === 'KeyP' || code === 'Escape') this.pause();
  }

  private choose(i: number): void {
    if (this.shell.mode() !== 'play' || !this.sim?.choose(i)) return;
    this.shell.sfx.play('toss');
    this.updateHud();
  }

  protected onEvent(e: BattleEvent): void {
    const { sfx } = this.shell;
    if (e.kind === 'fire') sfx.play('whistle');
    else if (e.kind === 'land') this.judge(e.console);
    else if (e.kind === 'spark') {
      sfx.play('spark');
      this.pop(this.q.sparkPop, '#ffb0a6', e.x, e.y);
    } else if (this.battle!.won) this.end();
    else this.ask();
  }

  private gain(xp: number): void {
    this.unlocked.push(...this.shell.progress.addXp(xp).unlocked);
  }

  private judge(picked: number): void {
    const { battle, quick, shell, sim, q } = this;
    const { progress, sfx } = shell;
    const { stage, right } = quick!;
    const warm = battle!.kind === 'warmup';
    if (picked === right) {
      const { xp, healed } = battle!.hit();
      progress.streak(battle!.bestStreak);
      progress.forgive(stage, 1);
      if (warm) progress.practiced(stage);
      this.gain(xp);
      this.hit = 'good';
      this.cheer = true;
      sfx.play('right');
      if (healed) sfx.play('bark', 0.3);
      this.pop(healed ? q.healPop : warm ? q.rightPop : q.goodPop, '#7df0a8', sim!.w / 2, sim!.floorY - 120);
      sim!.admire();
      return shell.say(fill(q.right, { x: plain(quick!.options[right]!) }));
    }
    shell.setMode('card');
    this.gain(battle!.miss());
    progress.slip(stage, 1);
    this.slips.push(stage);
    this.hit = 'bad';
    sfx.play(warm ? 'wrong' : 'heart');
    sfx.play('bark', 0.45);
    this.updateHud();
    this.after(() => {
      const over = battle!.lost || battle!.won;
      const go = (): void => {
        this.hit = null;
        if (over) this.end();
        else this.ask();
      };
      shell.showCard(
        `${shell.withLouie(shell.s().notYet, 'hint', true)}
         <p class="asked"><b>${quick!.ask}</b> ${quick!.show}</p>
         <ul class="verdict"><li class="bad">${fill(q.yours, { x: quick!.options[picked]! })}</li><li class="good">${fill(q.right, { x: quick!.options[right]! })}</li></ul>
         <div class="why"><p class="over">${shell.s().louieHint}</p>${quick!.why(picked).map((w) => shell.line(capital(w))).join('')}</div>
         ${over ? '' : `<p>${battle!.hearts === null ? q.noHeart : fill(q.heartLost, { n: battle!.hearts })}</p>`}
         <div class="row">${shell.button('next', over ? shell.s().results : q.nextQuestion, 'main')}</div>`,
        { next: go }, { tone: 'bad', escape: go },
      );
    }, 450);
  }

  // After play ------------------------------------------------------------------------------------

  private end(): void {
    const { battle, shell, q } = this;
    shell.setMode('card');
    const b = battle!;
    const { kind } = b;
    const focus = this.home(kind);
    // The bonus comes once a day. There is no streak of days to lose.
    const daily = kind === 'warmup' && shell.progress.dailyBonus();
    if (daily) this.gain(DAILY_BONUS);
    const names = (list: readonly AnyStageId[]): string => [...new Set(list)].map((s) => shell.stageName(s)).join(', ');
    const again = (): void => this.start(kind);
    const quit = (): void => shell.showHome(focus);
    const level = shell.levelUp({ from: this.level, to: shell.progress.addXp(0).to, unlocked: this.unlocked });
    const gained = `<p class="gain">${fill(shell.s().xpGained, { n: b.xp })}</p>${level}`;

    if (kind === 'warmup') {
      return shell.showCard(
        `${shell.withLouie(q.warmupDone, 'bark', b.missed === 0)}<p class="bigtime">${fill(q.warmupScore, { n: b.needed - b.missed })}</p>
         <p>${fill(q.practiced, { x: names(b.queue) })}.</p>${daily ? `<p class="fresh">${fill(q.daily, { n: DAILY_BONUS })}</p>` : ''}${gained}
         <div class="row">${shell.button('quit', shell.s().home, 'main')}${shell.button('again', q.oneMore)}</div>`,
        { quit, again: () => this.start('warmup') }, { tone: 'good' },
      );
    }
    shell.sfx.play(b.lost ? 'lost' : 'won');
    if (b.lost) {
      return shell.showCard(
        `${shell.withLouie(q.lost, 'hint', false)}<p class="lead">${this.title(kind)}</p>
         <p>${fill(q.lostNote, { n: b.repaired, m: b.needed })}</p><p>${fill(q.practice, { x: names(this.slips) })}.</p>${gained}
         <div class="row">${shell.button('again', shell.s().again, 'main')}${shell.button('quit', shell.s().home)}</div>`,
        { again, quit }, { tone: 'bad' },
      );
    }

    const { data } = shell.progress;
    const before = kind !== 'final' && isRestored(data, kind);
    shell.progress.beat(kind, b.stars);
    const scene = `close-${kind}` as const;
    const onward = (): void => (data.scenes.includes(scene) ? quit() : shell.showScene(scene, quit, focus));
    let world = '';
    if (kind !== 'final') {
      const left = stagesOf(kind).filter((s) => !data.stars[s]);
      world = left.length ? `<p>${fill(q.stillNeeds, { x: names(left) })}.</p>` : before ? '' : `<p class="fresh">${fill(q.nowRestored, { x: shell.worldName(kind) })}</p>`;
    }
    shell.showCard(
      `${shell.withLouie(kind === 'final' ? q.wonFinal : q.won, 'bark', true)}<p class="lead">${this.title(kind)}</p>
       ${shell.starsHtml(b.stars)}${world}
       <ul class="facts"><li>${fill(q.misses, { n: b.missed })}</li><li>${fill(shell.s().bestStreak, { n: b.bestStreak })}</li></ul>${gained}
       <div class="row">${shell.button('onward', q.goOn, 'main')}${shell.button('again', shell.s().again)}</div>`,
      { onward, again }, { tone: 'good' },
    );
  }

  pause(): void {
    const { shell, battle, quick } = this;
    if (shell.mode() !== 'play' || !battle) return;
    shell.setMode('card');
    const { kind } = battle;
    shell.showCard(
      `<h2 id="card-title">${shell.s().paused}</h2><p class="lead">${this.title(kind)}</p><p class="asked"><b>${quick!.ask}</b> ${quick!.show}</p>
       <div class="row">${shell.button('resume', shell.s().resume, 'main')}${shell.button('restart', shell.s().again)}${shell.soundButton()}${shell.button('quit', shell.s().home)}</div>`,
      { resume: () => shell.resume(), restart: () => this.start(kind), ...shell.soundAction, quit: () => shell.showHome(this.home(kind)) },
      { escape: () => shell.resume() },
    );
  }

  // Drawing ------------------------------------------------------------------------------------------

  draw(): void {
    const { sim, shell, battle } = this;
    if (!sim || !battle || !this.quick) return;
    const calm = shell.calm();
    if (shell.mode() !== 'play' && !calm) this.seconds += DT;
    const { coat, goggles } = shell.progress.data;
    drawBattle(shell.ctx, sim, {
      coat, goggles, time: calm ? 0 : this.seconds, calm, pops: this.pops, bursts: this.fly(), cheer: this.cheer, louie: this.louie,
      kind: battle.kind, world: this.world, repaired: battle.repaired, needed: battle.needed, hit: this.hit,
    });
  }
}

// Runs of mixed rounds on the page: Quick Play, the Daily Reaction, a friend's
// challenge, Fix my misses and practice for one skill. Each round is a small
// build in its own world or one question. A miss costs nothing and comes back.

import { assignedPlan } from './assigned.ts';
import { today } from './battle.ts';
import type { BattleGame } from './battleGame.ts';
import { CASUAL } from './casualStrings.ts';
import { skillOf } from './closet.ts';
import { GAME_TITLE } from './config.ts';
import { GOALS } from './goals.ts';
import { COATS_BY_LEVEL, levelFor } from './progress.ts';
import { worldOf } from './battle.ts';
import type { AnyStageId } from './registry.ts';
import {
  DAILY_ROUNDS, challengeCode, challengeSeed, dailyPlan, fixPlan, quickPlan, retry, shareText, skillPlan, squares, stillToCome, type Challenge, type Mark, type Round, type Solo,
} from './rounds.ts';
import { seeded } from './sim.ts';
import { fill } from './strings.ts';
import { SKILL_NOTES, TEACHER } from './teacherStrings.ts';
import { $, controlsHtml, type CardButtons, type Shell } from './world.ts';

export type Mode = 'quick' | 'daily' | 'challenge' | 'fix' | 'skill';

/** What the page does for a run: start one build, and clear the arena between rounds. */
export interface Host {
  build(stage: AnyStageId, solo: Solo): void;
  clearArena(): void;
  skillMap(focus: string): void;
  goalOf(stage: AnyStageId): { name: string; goal: string; rules: string[] };
  switchLang(): void;
}

/** The day as students write it, such as Dec 31 or 31 dic. */
export const dayName = (day: number, lang: 'en' | 'es'): string =>
  new Date(day * 86_400_000).toLocaleDateString(lang === 'es' ? 'es-MX' : 'en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/** The address of the game, without anything after it. Empty where the page has no address to share. */
export const address = (): string => (/^https?:$/.test(location.protocol) ? location.origin + location.pathname : '');

/** Without clipboard access the text is selected, ready to copy by hand. */
export function copyText(text: string, source: string, button: string, copied: string, say: (text: string) => void): void {
  const pick = (): void => void getSelection()?.selectAllChildren($(source));
  const done = (): void => {
    const node = document.querySelector(button);
    if (node) node.textContent = copied;
    say(copied);
  };
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, pick);
  else pick();
}

export class RoundsGame {
  mode: Mode = 'quick';
  queue: Round[] = [];
  index = 0;
  private seed = 0;
  /** Right the first time, the run going on now, and the longest one. */
  private right = 0;
  private streak = 0;
  private longest = 0;
  private marks = '';
  private day = 0;
  private missed: AnyStageId[] = [];
  private used = new Set<string>();
  private returned = new Set<string>();
  private xp = 0;
  private rival: Challenge | null = null;
  private skill: AnyStageId | null = null;
  /** The skills of a teacher's link while its runs are played, and how often each one came up. */
  private assigned: readonly AnyStageId[] | null = null;
  private dealt = new Map<AnyStageId, number>();
  private shell: Shell;
  private battle: BattleGame;
  private host: Host;

  constructor(shell: Shell, battle: BattleGame, host: Host) {
    this.shell = shell;
    this.battle = battle;
    this.host = host;
  }

  private get w() {
    return CASUAL[this.shell.lang()];
  }

  // Starting -------------------------------------------------------------------------

  quick(): void {
    const { data } = this.shell.progress;
    const seed = challengeSeed(Math.random);
    this.begin('quick', quickPlan(data, data.topics, seed), seed);
  }

  /** The skills of a teacher's link, whether or not they were played before. */
  assign(stages: readonly AnyStageId[]): void {
    this.assigned = stages;
    this.dealt.clear();
    this.more();
  }

  /** One more run of the same kind: of the teacher's skills if a link brought the student here. */
  private more(): void {
    if (!this.assigned) return this.quick();
    const seed = challengeSeed(Math.random);
    this.begin('quick', assignedPlan(this.assigned, this.shell.progress.data.misses, seed, this.dealt), seed);
  }

  fix(stages: readonly AnyStageId[]): void {
    const seed = challengeSeed(Math.random);
    this.begin('fix', fixPlan(stages, seed), seed);
  }

  practice(stage: AnyStageId): void {
    const seed = challengeSeed(Math.random);
    this.skill = stage;
    this.begin('skill', skillPlan(stage, seed), seed);
  }

  /** Today's rounds, from the first one not finished yet. The first result of a day stands. */
  daily(day = today()): void {
    const { data } = this.shell.progress;
    const marks = data.daily.day === day ? data.daily.marks : '';
    this.day = day;
    if (marks.length >= DAILY_ROUNDS) {
      this.reset('daily', dailyPlan(day), day);
      this.marks = marks;
      return this.end();
    }
    this.reset('daily', dailyPlan(day), day);
    this.marks = marks;
    this.index = marks.length;
    this.right = [...marks].filter((m) => m !== 'r').length;
    this.next();
  }

  challenge(rival: Challenge): void {
    this.begin('challenge', rival.rounds, rival.seed);
    this.rival = rival;
  }

  private reset(mode: Mode, queue: readonly Round[], seed: number): void {
    Object.assign(this, { mode, queue: [...queue], seed, index: 0, right: 0, streak: 0, longest: 0, marks: '', missed: [], used: new Set<string>(), returned: new Set<string>(), xp: this.shell.progress.data.xp, rival: null });
  }

  private begin(mode: Mode, queue: readonly Round[], seed: number): void {
    this.reset(mode, queue, seed);
    this.next();
  }

  // Round by round ----------------------------------------------------------------------

  private next(): void {
    const { shell, host, queue } = this;
    const round = queue[this.index];
    if (!round) {
      shell.sfx.play('clear');
      return this.end();
    }
    host.clearArena();
    const canReturn = this.mode !== 'daily' && !round.again;
    const solo: Solo = {
      at: this.index, of: queue.length, right: this.right, streak: this.streak, rng: seeded(round.seed),
      used: round.again ? this.forReturn() : this.used,
      afterMiss: this.mode === 'daily' && !round.again ? this.w.secondTry : canReturn ? this.w.backLater : this.w.moveOn,
      done: (result) => this.done(round, result),
      stop: () => this.stop(),
    };
    if (round.kind === 'ask') return this.battle.round(round.stage, solo);
    const { data } = shell.progress;
    if (data.played[round.stage] !== undefined || data.stars[round.stage]) return host.build(round.stage, solo);
    // A stage never played: what to do and what the buttons do, on one short card.
    const { name, goal, rules } = host.goalOf(round.stage);
    const lang = shell.lang();
    shell.setMode('card');
    shell.showCard(
      `<p class="over">${this.w.primer}: ${shell.worldName(worldOf(round.stage))}</p><h2 id="card-title">${name}</h2><p class="lead">${goal}</p>
       <ul class="rules">${rules.map((r) => `<li>${r}</li>`).join('')}</ul>${controlsHtml(GOALS[lang][round.stage], shell.s().move)}<p class="how">${shell.s().helpFree}</p>
       <div class="row">${shell.button('go', shell.s().start, 'main')}${shell.button('stop', shell.s().stopHere)}</div>`,
      { go: () => host.build(round.stage, solo), stop: solo.stop },
    );
  }

  /**
   * What a round that came back must not ask: anything asked so far or still to come,
   * so nobody sees one question twice running. It is a copy that the other rounds never
   * see, because everybody with the same link or date must get the same questions.
   */
  private forReturn(): Set<string> {
    const ahead = stillToCome(this.queue.slice(this.index + 1), this.shell.lang(), this.used);
    for (const id of this.returned) ahead.add(id);
    this.returned = ahead; // the question about to be asked lands in here too
    return ahead;
  }

  private done(round: Round, { ok, clean }: { ok: boolean; clean: boolean }): void {
    const { progress } = this.shell;
    const { stage } = round;
    if (round.kind === 'build') {
      if (ok) progress.practiced(stage);
      if (clean) progress.forgive(stage, 1);
      else if (ok) progress.slip(stage, 1);
    }
    if (this.mode === 'daily') this.markDaily(round, ok, clean);
    else if (!round.again) {
      this.dealt.set(stage, (this.dealt.get(stage) ?? 0) + 1);
      if (clean) {
        this.right += 1;
        this.streak += 1;
        this.longest = Math.max(this.longest, this.streak);
      } else {
        this.streak = 0;
        this.missed.push(stage);
      }
      // Two turns later, or at the end.
      if (!ok) this.queue.splice(Math.min(this.index + 2, this.queue.length), 0, retry(round));
    }
    this.index += 1;
    this.next();
  }

  private markDaily(round: Round, ok: boolean, clean: boolean): void {
    const { progress } = this.shell;
    if (!clean && !round.again) this.missed.push(round.stage);
    if (!ok && round.kind === 'ask' && !round.again) return void this.queue.splice(this.index + 1, 0, retry(round));
    const mark: Mark = !ok ? 'r' : clean && !round.again ? 'g' : 'y';
    if (mark !== 'r') this.right += 1;
    this.streak = mark === 'g' ? this.streak + 1 : 0;
    this.marks += mark;
    progress.data.daily = { day: this.day, marks: this.marks };
    if (this.marks.length === DAILY_ROUNDS) progress.data.dailies += 1;
    progress.save();
  }

  /** Stop at any time. What was finished counts. */
  private stop(): void {
    if (this.mode === 'daily' || this.index === 0) this.home();
    else this.end(true);
  }

  private home(): void {
    this.assigned = null;
    if (this.mode === 'skill') this.host.skillMap(`#skill-${this.skill}`);
    else this.shell.showHome(this.mode === 'daily' ? '#daily' : '#quick');
  }

  // The end of a run -------------------------------------------------------------------------

  private end(stopped = false): void {
    const { shell, host, w } = this;
    const { progress } = shell;
    const { data } = progress;
    host.clearArena();
    shell.setMode('card');
    if (this.mode === 'daily') return this.dailyCard();
    const scored = this.queue.filter((r, i) => !r.again && (!stopped || i < this.index)).length;
    const longer = this.mode === 'quick' && this.longest > data.quickBest;
    if (longer) data.quickBest = this.longest;
    if ((this.mode === 'quick' || this.mode === 'challenge') && !stopped) data.quicks += 1;
    progress.streak(this.longest);
    progress.save();

    const misses = [...new Set(this.missed)];
    const { rival, mode } = this;
    const buttons: CardButtons = { quit: () => this.home() };
    const row: string[] = [];
    const add = (id: string, label: string, act: () => void): void => {
      row.push(shell.button(id, label, row.length ? '' : 'main'));
      buttons[id] = act;
    };
    // A practice round for misses offers the misses again first. Everything else offers one more.
    if (mode === 'fix' && misses.length) add('misses', w.fix, () => this.fix(misses));
    add('again', w.oneMore, () => (mode === 'skill' ? this.practice(this.skill!) : this.more()));
    if (mode !== 'fix' && misses.length) add('misses', w.fix, () => this.fix(misses));
    if (mode === 'quick' && !stopped) add('dare', w.challenge, () => this.dare());

    let title = this.assigned ? TEACHER[shell.lang()].from : w.quickDone;
    let score = `<p class="bigtime">${fill(w.inARow, { n: this.longest })}</p><p class="lead">${fill(w.firstTime, { n: this.right, m: scored })}</p>`;
    if (mode === 'quick' && this.longest > 0) score += `<p class="${longer ? 'ahead' : ''}">${longer ? w.newBest : fill(w.best, { n: data.quickBest })}</p>`;
    if (mode === 'fix') [title, score] = [w.fixDone, `<p class="bigtime">${this.right}/${scored}</p><p class="lead">${fill(w.fixScore, { n: this.right, m: scored })}</p>`];
    if (mode === 'skill') {
      title = w.skillDone;
      const now = skillOf(data, this.skill!);
      score = `<p class="lead">${shell.stageName(this.skill!)} <span class="state ${now}">${w.state[now]}</span></p><p>${fill(w.firstTime, { n: this.right, m: scored })}</p>`;
    }
    if (rival && !stopped) {
      const gap = this.right - rival.right || this.longest - rival.run;
      title = gap > 0 ? w.won : gap < 0 ? w.lost : w.tied;
      score = `<p class="lead">${fill(w.versus, { n: this.right, k: this.longest, a: rival.right, b: rival.run })}</p>`;
    }
    const good = this.right * 2 >= scored;
    shell.showCard(
      `${shell.withLouie(title, 'bark', good)}${score}${stopped ? `<p>${fill(w.stopped, { n: scored })}</p>` : ''}${this.gained()}${shell.quip(good ? 'win' : 'miss')}${shell.nudge()}
       <div class="row">${row.join('')}${shell.button('quit', shell.s().home)}</div>`,
      buttons, { tone: 'good', escape: buttons.quit! },
    );
  }

  /** The XP of the whole run, and a new level if there is one. */
  private gained(): string {
    const { shell } = this;
    const { xp } = shell.progress.data;
    if (xp <= this.xp) return '';
    const [from, to] = [levelFor(this.xp), levelFor(xp)];
    return `<p class="gain">${fill(shell.s().xpGained, { n: xp - this.xp })}</p>${shell.levelUp({ from, to, unlocked: COATS_BY_LEVEL.filter((g) => g.level > from && g.level <= to) })}`;
  }

  private dailyCard(): void {
    const { shell, w, marks } = this;
    const text = shareText(GAME_TITLE, dayName(this.day, shell.lang()), marks);
    const misses = [...new Set(this.missed)];
    const quit = (): void => this.home();
    shell.showCard(
      `${shell.withLouie(w.dailyTitle, 'bark', !marks.includes('r'))}<p class="squares" role="img" aria-label="${[...marks].map((m) => w.markNames[m as Mark]).join(', ')}">${squares(marks)}</p>
       <p class="lead">${fill(w.dailyScore, { n: [...marks].filter((m) => m !== 'r').length, m: [...marks].filter((m) => m === 'g').length })}</p><p class="how">${w.legend}</p>
       <p class="code share" id="share">${text}</p><p>${w.dailyTomorrow}</p>${this.gained()}${shell.nudge()}
       <div class="row">${shell.button('copy', w.copy, 'main')}${misses.length ? shell.button('misses', w.fix) : ''}${shell.button('again', w.quick)}${shell.button('quit', shell.s().home)}</div>`,
      { copy: () => this.copy(text, '#share', '#copy'), ...(misses.length ? { misses: () => this.fix(misses) } : {}), again: () => this.quick(), quit },
      { tone: 'good', escape: quit },
    );
  }

  /** The same rounds for a friend, in a link that holds the rounds and the score and nothing else. */
  private dare(): void {
    const { shell, w } = this;
    const rounds = this.queue.filter((r) => !r.again);
    const code = challengeCode({ seed: this.seed, rounds, right: this.right, run: this.longest });
    const link = address() ? `${address()}?c=${code}` : code;
    const quit = (): void => this.home();
    shell.showCard(
      `<h2 id="card-title">${w.challengeTitle}</h2><p>${fill(w.challengeNote, { m: rounds.length })}</p><p class="code share" id="share">${link}</p>
       <div class="row">${shell.button('copy', w.copyLink, 'main')}${shell.button('again', w.oneMore)}${shell.button('quit', shell.s().home)}</div>`,
      { copy: () => this.copy(link, '#share', '#copy'), again: () => this.more(), quit }, { escape: quit },
    );
  }

  /** Someone else's rounds, before they start. */
  invite(rival: Challenge): void {
    const { shell, w } = this;
    const quit = (): void => shell.showHome('#quick');
    shell.showCard(
      `${shell.withLouie(w.challenged, 'bark', true)}<p class="lead">${fill(w.challengedNote, { m: rival.rounds.length, n: rival.right, k: rival.run })}</p>
       <div class="row">${shell.button('go', w.accept, 'main')}${shell.button('quit', shell.s().home)}</div>`,
      { go: () => this.challenge(rival), quit }, { escape: quit },
    );
  }

  /** The skills of a teacher's link, before the first round. */
  inviteAssigned(stages: readonly AnyStageId[]): void {
    const { shell } = this;
    const lang = shell.lang();
    const w = TEACHER[lang];
    const quit = (): void => shell.showHome('#assigned');
    const other = (): void => {
      this.host.switchLang();
      this.inviteAssigned(stages);
    };
    shell.showCard(
      `${shell.withLouie(w.from, 'bark', true)}<p class="lead">${w.about}</p>
       <ul class="rules skills-in">${stages.map((s) => `<li>${shell.stageName(s)} <small>${SKILL_NOTES[s][lang]}</small></li>`).join('')}</ul><p>${w.stays}</p>
       <div class="row">${shell.button('go', shell.s().start, 'main')}${shell.button('other-lang', w.otherLang)}${shell.button('quit', shell.s().home)}</div>`,
      { go: () => this.assign(stages), 'other-lang': other, quit }, { escape: quit },
    );
  }

  private copy(text: string, source: string, button: string): void {
    copyText(text, source, button, this.w.copied, (said) => this.shell.say(said));
  }
}

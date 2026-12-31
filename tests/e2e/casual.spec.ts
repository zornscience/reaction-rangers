// The first visit, Quick Play, the Daily Reaction, challenges, the class battle,
// the skill map and the locker, in the built game with real keys and emulated touch.

import { expect, test, type Page } from '@playwright/test';
import { classify, type Equation } from '../../src/equations.ts';
import { assignedCode } from '../../src/assigned.ts';
import { ALL_STAGES } from '../../src/battle.ts';
import { bonusFor } from '../../src/forestStrings.ts';
import { formulaOf, type Compound } from '../../src/ionic.ts';
import { answerFor, checkForest, type ForestTarget } from '../../src/molecules.ts';
import { WORLDS, type AnyStageId } from '../../src/registry.ts';
import { challengeCode, dailyPlan, mix } from '../../src/rounds.ts';
import { breather, keys, thumbs, type Hands } from './hands.ts';

// The check build shows the page its own objects, and this file only reads from them.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const rangers: any;

const KEY = 'reaction-rangers.save.v1';
const DAY = Math.floor(Date.UTC(2026, 11, 31) / 86_400_000);
const all = Object.fromEntries(ALL_STAGES.map((s) => [s, DAY]));
/** Someone who has played every stage. */
const veteran = { xp: 260, scenes: ['opening'], seen: WORLDS, played: all };

async function open(page: Page, save: object, query = '?lang=en'): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00'));
  await page.addInitScript(([key, s]) => {
    if (sessionStorage.getItem('set')) return;
    sessionStorage.setItem('set', '1');
    localStorage.setItem(key!, s!);
  }, [KEY, JSON.stringify(save)]);
  await page.goto(query);
  await expect(page.locator('#quick, #card #go').first()).toBeVisible();
  return errors;
}
const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), KEY);
const ready = (page: Page) => page.waitForTimeout(420);
async function press(page: Page, sel: string): Promise<void> {
  await expect(page.locator(sel)).toBeVisible();
  await ready(page);
  await page.locator(sel).click();
}

/** Answer the question that is up, by key. */
async function answer(page: Page, right: boolean): Promise<void> {
  await page.waitForFunction(() => rangers.mode === 'play' && rangers.battle.sim && !rangers.battle.sim.beam && rangers.battle.sim.rest <= 0);
  const [at, id] = await page.evaluate((ok) => {
    const q = rangers.battle.quick;
    return [ok ? q.right : (q.right + 1) % q.options.length, q.id] as [number, string];
  }, right);
  await page.keyboard.press(String(at + 1));
  await page.waitForFunction((was) => rangers.mode === 'card' || rangers.battle.quick?.id !== was, id, { timeout: 15_000 });
}

/** The next move of whichever arena is open, a question to answer, or a card. */
const see = (page: Page) => page.evaluate(() => {
  const r = rangers;
  const card = !(document.querySelector('#overlay') as HTMLElement).hidden;
  const has = (sel: string): boolean => card && !!document.querySelector(`#card ${sel}`);
  if (r.mode !== 'play') return { kind: has('.types') ? 'types' : has('.values') ? 'values' : has('.labels') ? 'labels' : has('.nudge') ? 'end' : has('#fix') ? 'fix' : has('#next') ? 'next' : has('#go') ? 'go' : 'wait' };
  if (r.battle.sim) return { kind: 'ask' };
  const move = (o: object): object => ({ kind: 'move', ...o });
  if (r.sim) return move(r.botInput(r.sim, r.run.target));
  if (r.harbor.sim) return move(r.harborInput(r.harbor.sim, r.harbor.run.target));
  if (r.ridge.sim) return move(r.ridgeInput(r.ridge.sim, r.ridge.run.target));
  if (r.mines.sim && r.mines.job) return move(r.minerInput(r.mines.sim, r.mines.job.goal));
  if (r.forest.sim) return move({ forest: { t: r.forest.run.target, vals: r.forest.sim.vals, near: r.forest.sim.near }, ...r.forestInput(r.forest.sim, r.forest.run.target) });
  for (const w of [r.spark, r.volcano, r.solutions.sorter]) if (w.sim) return move(r.sorterInput(w.sim, w.run.target));
  if (r.heights.sim) {
    const { sim, run } = r.heights;
    if (sim.mode === 'orbitals') return { kind: 'wait' };
    const t = run.target;
    const done = !!t.trend && sim.held === null && sim.order.join() === t.atoms.join();
    return move({ done, ...r.heightsInput(sim, t) });
  }
  return { kind: 'wait' };
}) as Promise<{ kind: string; dir?: number; jumpHeld?: boolean; jumpPressed?: boolean; done?: boolean; forest?: { t: ForestTarget; vals: number[]; near: number } }>;

/** Play a run of rounds to its end card. `wrong` says which questions to miss, counted from 0. */
async function playRun(page: Page, hands: Hands, wrong: readonly number[] = [], seconds = 200): Promise<void> {
  const end = Date.now() + seconds * 1000;
  const breathe = breather(hands);
  let asked = 0;
  while (Date.now() < end) {
    await breathe();
    const now = await see(page);
    if (now.kind === 'move') {
      const { forest } = now;
      if (forest && forest.t.kind !== 'lewis') {
        now.done = checkForest(forest.t, forest.vals).ok;
        if (forest.vals[forest.near]! > answerFor(forest.t)[forest.near]!) {
          await hands.move(0, false);
          await page.click('#undo'); // a late press can turn a dial too far
          continue;
        }
      }
      if (now.done) {
        await hands.move(0, false);
        await hands.check();
      } else await hands.move(now.dir!, now.jumpPressed ?? now.jumpHeld ?? false);
      await page.waitForTimeout(8);
      continue;
    }
    await hands.move(0, false);
    if (now.kind === 'end') return;
    if (now.kind === 'ask') await answer(page, !wrong.includes(asked++));
    else if (now.kind === 'types') {
      const [w, target] = await page.evaluate(() => (rangers.ridge.sim ? ['ridge', rangers.ridge.run.target] : ['forest', rangers.forest.run.target]) as [string, unknown]);
      await ready(page);
      if (w === 'ridge') await page.click(`#type-${classify(target as Equation)}`);
      else {
        const bonus = bonusFor(target as ForestTarget, 'en', Math.random);
        await page.click(`#card .types .btn:text-is("${bonus.options[bonus.right]}")`);
      }
      await expect(page.locator('#card .types')).toHaveCount(0);
    } else if (now.kind === 'labels') {
      const target = await page.evaluate(() => rangers.harbor.run.target as Compound);
      const texts = await page.locator('#card .labels .btn').evaluateAll((all) => all.map((b) => b.innerHTML));
      await ready(page);
      await page.click(`#label-${texts.indexOf(formulaOf(target))}`);
      await expect(page.locator('#card .labels')).toHaveCount(0);
    } else if (now.kind === 'values') {
      const at = await page.evaluate(() => (rangers.mines.job ?? rangers.solutions.miner.job).choices.findIndex((o: { ok: boolean }) => o.ok));
      await ready(page);
      await page.click(`#value-${at}`);
      await expect(page.locator('#card .values')).toHaveCount(0);
    } else if (['next', 'fix', 'go'].includes(now.kind)) {
      await ready(page);
      await page.locator(`#card #${now.kind}`).click({ timeout: 1500 }).catch(() => undefined); // it may have left by itself
    }
    await page.waitForTimeout(20);
  }
  throw new Error('The run did not end in time.');
}

test('a first visit is one press from the first atom, and the story comes after it', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await open(page, {});
  await page.click('#play-next');
  await expect(page.locator('#overlay')).toBeHidden();
  await expect(page.locator('#plan')).toHaveClass('coach');
  await expect(page.locator('#plan')).toContainText(/Catch \d protons?\. That number is the atomic number/);
  await expect(page.locator('#plan')).toContainText('Move');
  const hands = keys(page);
  await hands.move(1, false);
  await page.evaluate(() => { rangers.sim.counts = { ...rangers.solve(rangers.run.target), e: 0 }; });
  await expect(page.locator('#plan')).toContainText('Now electrons.');
  await page.evaluate(() => { rangers.sim.counts = { p: 0, n: 0, e: 0 }; });
  const end = Date.now() + 90_000;
  while (Date.now() < end && !(await page.locator('#card .ecard').count())) {
    const now = await see(page);
    if (now.kind === 'move') await hands.move(now.dir!, now.jumpHeld!);
    await page.waitForTimeout(8);
  }
  await hands.move(0, false);
  await expect(page.locator('#card .fact')).toContainText('Strange but true');
  await expect(page.locator('#card-title')).toHaveText('The Great Table', { timeout: 12_000 });
  await expect(page.locator('#card #back')).toHaveCount(0);
  await press(page, '#go');
  await expect(page.locator('.calls')).toBeVisible(); // on to the second atom
  const save = await saved(page);
  expect([save.scenes, save.gold.length]).toEqual([['opening'], 1]);
  await page.reload();
  await expect(page.locator('#play-next')).toHaveText('Play: Neutral atoms');
  expect(errors).toEqual([]);
});

test('Quick Play builds and asks, brings a miss back, and offers one more', async ({ page }) => {
  test.setTimeout(260_000);
  const errors = await open(page, { ...veteran, topics: ['atom'] });
  await expect(page.locator('#topics')).toContainText('Atom City');
  await page.click('#quick');
  await expect(page.locator('#hud')).toContainText('Round 1/8');
  await playRun(page, keys(page), [1]);
  await expect(page.locator('#card')).toContainText(/\d in a row/);
  await expect(page.locator('#card')).toContainText(/[67] of 8 right the first time/);
  expect(await page.evaluate(() => rangers.rounds.queue.length)).toBeGreaterThanOrEqual(9);
  await expect(page.locator('#card .nudge')).toContainText('Next up:');
  await expect(page.locator('#card .main')).toHaveText('One more');
  await expect(page.locator('#card #misses')).toBeVisible();
  const save = await saved(page);
  expect([save.quicks, save.quickBest > 0]).toEqual([1, true]);
  await press(page, '#dare');
  const link = (await page.locator('#share').textContent())!;
  expect(link).toMatch(/\/reaction-rangers\/\?c=q[0-9a-z]{24}$/);
  // A friend opens the link and plays the same rounds.
  await page.goto(link);
  await expect(page.locator('#card-title')).toHaveText('You have been challenged');
  await press(page, '#go');
  await expect(page.locator('#hud')).toContainText('Round 1/8');
  await page.waitForFunction(() => rangers.mode === 'play');
  await page.keyboard.press('KeyP');
  await press(page, '#quit');
  await expect(page.locator('#quick')).toBeVisible();
  expect(errors).toEqual([]);
});

test('help works in every new mode, stops the clock and changes nothing', async ({ page }) => {
  const errors = await open(page, {});
  const lookUp = async (stage: string): Promise<void> => {
    await page.waitForFunction(() => rangers.mode === 'play');
    const before = await page.evaluate(() => [rangers.rounds.index, rangers.rounds.right]);
    await page.keyboard.press('h');
    await expect(page.locator('#guide-title')).toHaveText(await page.evaluate((s) => rangers.rounds.shell.stageName(s), stage));
    const ticks = () => page.evaluate(() => (rangers.battle.sim ?? rangers.sim ?? rangers.harbor.sim).ticks);
    const at = await ticks();
    await page.waitForTimeout(300);
    expect(await ticks()).toBe(at);
    await page.keyboard.press('Escape');
    await expect(page.locator('#help')).toBeHidden();
    expect(await page.evaluate(() => [rangers.mode, rangers.rounds.index, rangers.rounds.right])).toEqual(['play', ...before]);
  };
  // The first atom, which has no card before it.
  await page.click('#play-next');
  await lookUp('neutral');
  // A build and a question, in each kind of run.
  await page.goto('?lang=en');
  await page.evaluate((played) => Object.assign(rangers.rounds.shell.progress.data, { played }), all);
  for (const mode of ['quick', 'daily', 'challenge', 'fix', 'skill']) {
    for (const [stage, kind] of [['isotopes', 'build'], ['poly', 'build'], ['poly', 'ask']] as const) {
      await page.evaluate(([m, s, k]) => rangers.rounds.begin(m, [{ stage: s, kind: k, seed: 5 }], 5), [mode, stage, kind] as const);
      await lookUp(stage);
    }
  }
  // A miss: help is on the card, and the card is still there after it.
  await answer(page, false);
  await press(page, '#card [data-help]');
  await expect(page.locator('#guide')).toBeVisible();
  await page.click('#help-back');
  await expect(page.locator('#card #next')).toBeVisible();
  // The class battle.
  await page.goto('?lang=en');
  await page.click('#class');
  await press(page, '#go');
  await lookUp(await page.evaluate(() => rangers.battle.quick.stage));
  expect(errors).toEqual([]);
});

test('a short build from every world counts as a round', async ({ page }) => {
  test.setTimeout(330_000);
  const errors = await open(page, veteran);
  const stages: AnyStageId[] = ['neutral', 'valence', 'trends', 'equal', 'joinSplit', 'lewis', 'loseGain', 'molarMass', 'solubility', 'heatFlow'];
  await page.evaluate(([list, seeds]) => rangers.rounds.begin('quick', list!.map((stage, i) => ({ stage, kind: 'build', seed: seeds![i] })), 5), [stages, stages.map((_, i) => mix(5, i))] as [string[], number[]]);
  await playRun(page, keys(page), [], 300);
  await expect(page.locator('#card')).toContainText(/\d+ of 10 right the first time/);
  const { rights } = await saved(page);
  expect(Object.keys(rights).length).toBeGreaterThanOrEqual(9);
  expect(errors).toEqual([]);
});

test('the Daily Reaction keeps its place, gives a second try and shares squares', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await open(page, { ...veteran, daily: { day: DAY, marks: 'gg' } });
  await expect(page.locator('#daily')).toContainText('2 of 5 done');
  await page.click('#daily');
  await expect.poll(() => page.evaluate(() => rangers.rounds.queue.map((r: { stage: string }) => r.stage))).toEqual(dailyPlan(DAY).map((r) => r.stage));
  await playRun(page, keys(page), [0]); // miss the third round once, then get it
  const { daily, dailies } = await saved(page);
  expect(daily.marks).toMatch(/^ggy[gyr]g$/);
  expect(dailies).toBe(1);
  await expect(page.locator('#share')).toHaveText(/^Reaction Rangers, Dec 31: (🟩|🟨|🟥){5}$/);
  await press(page, '#quit');
  await expect(page.locator('#daily')).toContainText('Today: 🟩🟩🟨');
  await page.click('#daily'); // the first result stands
  await expect(page.locator('#share')).toBeVisible();
  expect((await saved(page)).dailies).toBe(1);
  expect(errors).toEqual([]);
});

test('a challenge compares two scores, and a bad code is refused', async ({ page }) => {
  const errors = await open(page, veteran);
  await page.click('#topics');
  await page.click('#card summary');
  await page.fill('#typed', 'q123');
  await press(page, '#open-code');
  await expect(page.locator('#code-note')).toContainText('mistake');
  const rounds = (['ions', 'poly', 'units'] as const).map((stage, i) => ({ stage, kind: 'ask' as const, seed: mix(99, i) }));
  await page.fill('#typed', challengeCode({ seed: 99, rounds, right: 2, run: 2 }).toUpperCase());
  await press(page, '#open-code');
  await expect(page.locator('#card')).toContainText('3 rounds. The score to beat: 2 right the first time, 2 in a row.');
  await press(page, '#go');
  for (let i = 0; i < 3; i++) await answer(page, true);
  await expect(page.locator('#card-title')).toHaveText('You beat the challenge');
  await expect(page.locator('#card')).toContainText('You: 3 right, 3 in a row. Your friend: 2 right, 2 in a row.');
  expect(errors).toEqual([]);
});

test('a class battle takes turns, forgives misses and saves nothing', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await open(page, veteran);
  const before = await saved(page);
  await page.click('#class');
  await page.click('#pick-harbor');
  await press(page, '#go');
  await expect(page.locator('#repairs')).toContainText('Left side');
  await answer(page, true);
  await expect(page.locator('#repairs')).toContainText('Right side');
  await answer(page, false);
  await expect(page.locator('#card')).toContainText('No hearts to lose');
  await press(page, '#next');
  for (let i = 0; i < 9; i++) await answer(page, true);
  await expect(page.locator('#card-title')).toHaveText('Repaired together');
  const after = await saved(page);
  expect([after.xp, after.misses ?? {}, after.rights ?? {}]).toEqual([before.xp, {}, {}]);
  expect(errors).toEqual([]);
});

test('the skill map practices one skill and fixes misses', async ({ page }) => {
  const errors = await open(page, { ...veteran, misses: { poly: 3 }, rights: { ions: 9 } });
  await page.click('#open-skills');
  await expect(page.locator('.state.solid')).toHaveCount(1);
  await expect(page.locator('.weakest')).toContainText('Polyatomic ions');
  await page.click('#fix-now');
  for (let i = 0; i < 3; i++) await answer(page, true);
  await expect(page.locator('#card-title')).toHaveText('Misses fixed');
  await press(page, '#quit');
  await page.click('#open-skills');
  await expect(page.locator('.weakest')).toHaveCount(0);
  await page.click('#skill-gramsMoles');
  for (let i = 0; i < 4; i++) await answer(page, true);
  await expect(page.locator('#card')).toContainText('Practice done');
  await expect(page.locator('#card .state')).toHaveText('Solid');
  await press(page, '#quit');
  await expect(page.locator('.page-skills')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a teacher picks skills, copies a link, and a new student plays those skills', async ({ page }) => {
  test.setTimeout(200_000);
  const errors = await open(page, { scenes: ['opening'] });
  await page.click('#open-teach');
  await expect(page.locator('#copy')).toBeDisabled();
  await page.click('#teach-energyHill');
  await page.click('#all-ridge');
  await expect(page.locator('#teach-count')).toContainText('5 skills picked. Every full run covers all of them.');
  for (const s of ['joinSplit', 'replace', 'burn']) await page.click(`#teach-${s}`);
  await expect(page.locator('#all-ridge')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#teach-count')).toContainText('2 skills picked');
  await page.click('#lang-es'); // the picks survive a change of language
  await expect(page.locator('#teach-count')).toContainText('2 habilidades elegidas');
  await page.click('#lang-en');
  const link = (await page.locator('#share').textContent())!;
  expect(link).toMatch(/\/reaction-rangers\/\?set=t[0-9a-z]{9}$/);
  await page.goto(link);
  await expect(page.locator('#card-title')).toHaveText('Practice from your teacher');
  await expect(page.locator('#card .skills-in li')).toHaveCount(2);
  await press(page, '#other-lang');
  await expect(page.locator('#card-title')).toHaveText('Práctica de tu docente');
  await press(page, '#other-lang');
  await press(page, '#go');
  for (const wrong of [true, false]) { // two runs, the second from "One more"
    await expect(page.locator('#hud')).toContainText('Round 1/8');
    const stages = await page.evaluate(() => rangers.rounds.queue.map((r: { stage: string }) => r.stage));
    expect(new Set(stages)).toEqual(new Set(['units', 'energyHill']));
    for (let i = 0; i < (wrong ? 9 : 8); i++) {
      await answer(page, !(wrong && i === 0));
      if (wrong && i === 0) await press(page, '#next');
    }
    await expect(page.locator('#card-title')).toHaveText('Practice from your teacher');
    await expect(page.locator('#card')).toContainText(`${wrong ? 7 : 8} of 8 right the first time`);
    if (wrong) await press(page, '#again');
  }
  await press(page, '#quit');
  await expect(page.locator('#assigned')).toContainText('8 short rounds on 2 skills');
  await page.click('#quick'); // the student's own Quick Play is not held to the link
  expect(await page.evaluate(() => rangers.rounds.assigned)).toBeNull();
  expect(errors).toEqual([]);
});

test('a practice code works under Topics, and a damaged link says so', async ({ page }) => {
  const errors = await open(page, veteran);
  await page.click('#topics');
  await page.click('#card summary');
  await page.fill('#typed', assignedCode(['poly']).toUpperCase());
  await press(page, '#open-code');
  await expect(page.locator('#card .skills-in')).toContainText('Polyatomic ions');
  await page.goto('?lang=en&set=t123');
  await expect(page.locator('#card-title')).toHaveText('This link has a mistake in it');
  await press(page, '#back');
  await expect(page.locator('#assigned')).toHaveCount(0);
  await page.goto('?lang=en&teach');
  await expect(page.locator('#page-h')).toHaveText('Make a practice link');
  expect(errors).toEqual([]);
});

test('Louie wears what was earned, and the lab partner changes', async ({ page }) => {
  const errors = await open(page, { ...veteran, rights: { ions: 12 } });
  await page.click('#open-locker');
  const louie = () => page.locator('.closet .model').getAttribute('src');
  const bare = await louie();
  await expect(page.locator('#wear-teal')).toBeDisabled();
  await page.click('#wear-red');
  await expect(page.locator('#wear-red')).toHaveAttribute('aria-pressed', 'true');
  expect(await louie()).not.toBe(bare);
  await page.click('#wear-red');
  expect(await louie()).toBe(bare);
  const partner = await page.locator('.partner .model').getAttribute('src');
  await page.click('#partner-hair');
  await expect(page.locator('#partner-hair')).toHaveText('Hairstyle 3/6');
  await expect(page.locator('#partner-hair')).toBeFocused();
  expect(await page.locator('.partner .model').getAttribute('src')).not.toBe(partner);
  await page.click('#lang-es');
  await expect(page.locator('#closet-h')).toHaveText('El clóset de Louie');
  expect(errors).toEqual([]);
});

test.describe('on a phone, emulated touch, Spanish', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  test('plays an atom round with thumbs and stops early', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await open(page, { ...veteran, lang: 'es' }, '?lang=es');
    await page.evaluate((s) => rangers.rounds.begin('quick', [{ stage: 'neutral', kind: 'build', seed: s }, { stage: 'ions', kind: 'ask', seed: 4 }], 3), 12);
    const hands = await thumbs(page);
    const end = Date.now() + 100_000;
    for (;;) {
      const now = await see(page);
      if (now.kind === 'ask' || Date.now() > end) break;
      if (now.kind === 'move') await hands.move(now.dir!, now.jumpHeld!);
      else {
        await hands.move(0, false);
        if (now.kind === 'fix') await press(page, '#fix');
      }
      await page.waitForTimeout(10);
    }
    await hands.move(0, false);
    await page.tap('#pause');
    await ready(page);
    await page.tap('#quit');
    await expect(page.locator('#card')).toContainText('Rondas terminadas: 1.');
    expect(errors).toEqual([]);
  });
});

for (const [width, height] of [[320, 568], [360, 740], [740, 360], [1366, 650]] as const) {
  test.describe(`${width} x ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 800, contextOptions: { reducedMotion: 'reduce' } });
    test(`the new screens fit ${width} x ${height} in both languages`, async ({ page }) => {
      test.setTimeout(200_000);
      const errors = await open(page, { ...veteran, topics: WORLDS, misses: { covalentNames: 2 }, gold: [], daily: { day: DAY, marks: 'ggyrg' }, quicks: 9, dailies: 9, rights: { ions: 200 } });
      const check = async (at: string): Promise<void> => {
        const bad = await page.evaluate(() => {
          const out: string[] = [];
          if (document.documentElement.scrollWidth > innerWidth) out.push('page too wide');
          for (const n of document.querySelectorAll<HTMLElement>('button, #card, #card *, .page *, .modes *')) {
            const r = n.getBoundingClientRect();
            if (!r.width || n.closest('.sr') || n.closest('.ptable')) continue;
            const name = n.id || n.className || n.tagName;
            if (r.left < -1 || r.right > innerWidth + 1) out.push(`${name} leaves the screen`);
            if (n.tagName === 'BUTTON' && (r.height < 43.5 || r.width < 43.5)) out.push(`${name} is small`);
            if (n.tagName === 'BUTTON' && (n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1)) out.push(`${name} is cut off`);
          }
          return out;
        });
        expect(bad, at).toEqual([]);
      };
      for (const lang of ['en', 'es']) {
        await page.click(`#lang-${lang}`);
        await check(`${lang} menu`);
        for (const screen of ['skills', 'cards', 'locker']) {
          await page.click(`#open-${screen}`);
          await check(`${lang} ${screen}`);
          await page.click('#back-home');
        }
        await page.click('#open-teach');
        for (const w of WORLDS) if ((await page.locator(`#all-${w}`).getAttribute('aria-pressed')) === 'false') await page.click(`#all-${w}`);
        await check(`${lang} teach`);
        await page.click('#try-link');
        await check(`${lang} practice link`);
        await press(page, '#quit');
        await check(`${lang} menu with a practice link`);
        for (const [id, back] of [['topics', 'back'], ['class', 'back'], ['daily', 'quit']] as const) {
          await page.click(`#${id}`);
          if (id === 'topics') await page.click('#card summary');
          await check(`${lang} ${id}`);
          await press(page, `#${back}`);
        }
        // The end cards, with the longest set of buttons.
        for (const [stage, kind] of [['neutral', 'build'], ['ratio', 'build'], ['covalentNames', 'ask']] as const) {
          await page.evaluate(([s, k]) => rangers.rounds.begin('quick', [{ stage: s, kind: k, seed: 3 }], 3), [stage, kind]);
          await expect(page.locator('#status [data-help]')).toBeInViewport({ ratio: 1 });
          await check(`${lang} ${stage} round`);
        }
        await answer(page, false);
        await expect(page.locator('#card [data-help]')).toBeVisible();
        await check(`${lang} miss`);
        await press(page, '#next');
        await answer(page, true);
        await check(`${lang} end`);
        await press(page, '#dare');
        await check(`${lang} dare`);
        await press(page, '#quit');
        // The first round of a stage never played starts with a card of its own.
        await page.evaluate(() => {
          delete rangers.rounds.shell.progress.data.played.solubility;
          rangers.rounds.begin('quick', [{ stage: 'solubility', kind: 'build', seed: 3 }], 3);
        });
        await check(`${lang} primer`);
        await press(page, '#stop');
      }
      expect(errors).toEqual([]);
    });
  });
}

// Boss fights, the final battle, warm-ups, stars, save codes and the story, in the built game.

import { expect, test, type Page } from '@playwright/test';

type Kind = 'right' | 'wrong';
declare const window: { rangers: { mode: string; battle: { sim: { aim: number | null; beam: unknown; rest: number; started: boolean } | null; battle: { won: boolean; lost: boolean; repaired: number; hearts: number; missed: number } | null; quick: { id: string; right: number; options: string[] } | null } } };

const WORLDS = ['atom', 'heights', 'harbor', 'ridge', 'forest', 'spark', 'mines', 'solutions', 'volcano'];
const STAGES = ['neutral', 'isotopes', 'ions', 'symbols', 'orbitals', 'shorthand', 'valence', 'trends', 'equal', 'ratio', 'poly', 'metals', 'joinSplit', 'replace', 'burn', 'units', 'lewis', 'shapes', 'polarity', 'covalentNames',
  'loseGain', 'oxNumbers', 'upDown', 'redoxOrNot', 'molarMass', 'gramsMoles', 'particles', 'moleRatio', 'molarity', 'dilution', 'solubility', 'phScale', 'heatFlow', 'energyHill', 'fastSlow', 'shiftSides'];
const SCENES = ['opening', 'two', 'four', 'six', 'nine'];

/** Open the game with this save. */
async function open(page: Page, save: object, query = '?lang=en'): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((s) => {
    if (sessionStorage.getItem('set')) return;
    sessionStorage.setItem('set', '1');
    localStorage.setItem('reaction-rangers.save.v1', s);
  }, JSON.stringify(save));
  await page.goto(query);
  await expect(page.locator('#boss')).toBeVisible();
  return errors;
}
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('reaction-rangers.save.v1')!));
/** A card ignores presses for its first moment. */
async function press(page: Page, sel: string, touch = false): Promise<void> {
  await expect(page.locator(sel)).toBeVisible();
  await page.waitForTimeout(400);
  await (touch ? page.tap(sel) : page.locator(sel).press('Enter'));
}
/** Answer the question that is up, and wait for the next one or for a card. */
async function answer(page: Page, kind: Kind, touch = false): Promise<void> {
  await page.waitForFunction(() => window.rangers.mode === 'play' && window.rangers.battle.sim && !window.rangers.battle.sim.beam && window.rangers.battle.sim.rest <= 0);
  const [at, id] = await page.evaluate((k) => {
    const q = window.rangers.battle.quick!;
    return [k === 'right' ? q.right : (q.right + 1) % q.options.length, q.id] as const;
  }, kind);
  if (touch) await page.tap(`#answer-${at}`);
  else await page.keyboard.press(String(at + 1));
  await page.waitForFunction((was) => window.rangers.mode === 'card' || window.rangers.battle.quick?.id !== was, id, { timeout: 15_000 });
}
const everything = (bosses: Record<string, number> = Object.fromEntries(WORLDS.map((w) => [w, 1]))): object => ({
  xp: 5000, seen: WORLDS, scenes: [...SCENES, ...Object.keys(bosses).map((b) => `boss-${b}`)], bosses, stars: Object.fromEntries(STAGES.map((s) => [s, 2])),
});

test('a first visit tells how it began, once, and then plays', async ({ page }) => {
  const errors = await open(page, {});
  await press(page, '#stage-0');
  await expect(page.locator('#card-title')).toHaveText('The Great Table');
  await press(page, '#go');
  await expect(page.locator('#card')).toContainText('Forty-two signs');
  await press(page, '#go');
  await expect(page.locator('#card .rules')).toBeVisible();
  await press(page, '#back');
  await press(page, '#stage-0');
  await expect(page.locator('#card .rules')).toBeVisible();
  await press(page, '#back');
  await press(page, '#scenes');
  await press(page, '#scene-opening');
  await expect(page.locator('#card')).toContainText('Reaction Rangers, let’s bring them home.');
  expect(errors).toEqual([]);
});

test('a boss on a laptop: scene, rules, one miss, ten repairs, closing scene, world restored', async ({ page }) => {
  const save = everything(Object.fromEntries([]));
  const errors = await open(page, { ...save, scenes: ['opening'], world: 'harbor' });
  await press(page, '#boss');
  await expect(page.locator('#card-title')).toHaveText('The Lopsided Crane');
  await press(page, '#go');
  await press(page, '#go');
  await answer(page, 'right');
  await answer(page, 'wrong');
  await expect(page.locator('.verdict .good')).toBeVisible();
  await expect(page.locator('.why')).not.toBeEmpty();
  await press(page, '#next');
  await page.keyboard.press('p');
  await press(page, '#resume');
  for (let i = 0; i < 9; i++) await answer(page, 'right');
  await expect(page.locator('#card-title')).toHaveText('Machine repaired');
  await expect(page.locator('#card')).toContainText('Ion Harbor is restored');
  await press(page, '#onward');
  await expect(page.locator('#card-title')).toHaveText('Ships away');
  await press(page, '#go');
  await expect(page.locator('#world-harbor')).toContainText('Restored');
  const after = await saved(page);
  expect(after.bosses).toEqual({ harbor: 2 });
  expect(after.xp).toBeGreaterThan(5150);
  expect(Object.values(after.misses)).toEqual([]);
  expect(errors).toEqual([]);
});

test('three wrong answers end a boss fight, keep the XP and remember what to practice', async ({ page }) => {
  await open(page, { ...everything({ mines: 1 }), world: 'mines' });
  await press(page, '#boss');
  await press(page, '#go');
  for (let i = 0; i < 3; i++) {
    await answer(page, 'wrong');
    await press(page, '#next');
  }
  await expect(page.locator('#card-title')).toHaveText('Out of hearts');
  await expect(page.locator('#card')).toContainText('Practice this next');
  const { misses, bosses } = await saved(page);
  expect(Object.values(misses as Record<string, number>).reduce((a, b) => a + b, 0)).toBe(3);
  expect(bosses).toEqual({ mines: 1 });
  await press(page, '#again');
  await expect(page.locator('#repairs')).toHaveText('Repairs 0/10');
});

test('walking to a console and pressing Space answers too', async ({ page }) => {
  await open(page, { ...everything(), world: 'atom' });
  await press(page, '#boss');
  await press(page, '#go');
  await page.waitForFunction(() => window.rangers.mode === 'play');
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(1400);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.rangers.battle.battle!.repaired + window.rangers.battle.battle!.missed === 1);
});

test('the final battle opens at nine worlds and leads to the ending', async ({ page }) => {
  await open(page, everything({ atom: 1 }));
  await expect(page.locator('#final')).toBeDisabled();
  await page.evaluate((s) => localStorage.setItem('reaction-rangers.save.v1', s), JSON.stringify({ ...everything(), scenes: ['opening', 'two'] }));
  await page.reload();
  // The scene for nine worlds, and only that one.
  await expect(page.locator('#card-title')).toHaveText('Back to the Great Table');
  await press(page, '#go');
  await press(page, '#final');
  await expect(page.locator('#card')).toContainText('Two questions from every world.');
  await press(page, '#go');
  await press(page, '#go');
  for (let i = 0; i < 18; i++) await answer(page, 'right');
  await expect(page.locator('#card-title')).toHaveText('The Great Table holds');
  await press(page, '#onward');
  await expect(page.locator('#card')).toContainText('Want a job?');
  await press(page, '#go');
  await expect(page.locator('.quest')).toContainText('The Gremlin works here now.');
  expect((await saved(page)).bosses.final).toBe(3);
});

test('a stage left for three weeks asks for a tune-up, and a warm-up takes care of it', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-02-01T10:00:00') });
  const day = Math.floor(Date.UTC(2027, 1, 1) / 86_400_000);
  await open(page, { ...everything({}), played: { ...Object.fromEntries(STAGES.map((s) => [s, day])), isotopes: day - 21 } });
  await expect(page.locator('.due')).toHaveCount(1);
  await expect(page.locator('#stage-1')).toContainText('Needs a tune-up');
  await press(page, '#warmup');
  await press(page, '#go');
  await expect(page.locator('#hearts')).toBeHidden();
  for (let i = 0; i < 5; i++) await answer(page, 'right');
  await expect(page.locator('#card')).toContainText('5 of 5 right');
  await press(page, '#quit');
  await expect(page.locator('.due')).toHaveCount(0);
});

test('a save code moves progress to another browser, and a typo is caught', async ({ page, browser }) => {
  await open(page, { ...everything({ atom: 3, ridge: 2 }), coat: 'gold' });
  await press(page, '#code');
  const code = (await page.locator('#short-code').textContent())!;
  expect(code).toMatch(/^([0-9A-Z]{4}-){6}[0-9A-Z]{4}$/);
  const other = await (await browser.newContext()).newPage();
  await open(other, { scenes: ['opening', ...SCENES] });
  await press(other, '#code');
  await other.fill('#typed', `${code.slice(0, -1)}${code.endsWith('7') ? '8' : '7'}`);
  await press(other, '#load');
  await expect(other.locator('#code-note')).toContainText('mistake');
  await other.fill('#typed', code.toLowerCase());
  await press(other, '#load');
  await expect(other.locator('#code-note')).toContainText('Code loaded');
  await press(other, '#close');
  await expect(other.locator('#world-ridge')).toContainText('Restored');
  const [a, b] = [await saved(page), await saved(other)];
  expect(b).toMatchObject({ xp: a.xp, bosses: a.bosses, stars: a.stars, coat: 'gold' });
});

test.describe('on a phone, emulated touch, Spanish', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  test('wins a boss with thumbs only', async ({ page }) => {
    const errors = await open(page, { ...everything(), world: 'forest' }, '?lang=es');
    await press(page, '#boss', true);
    await press(page, '#go', true);
    for (let i = 0; i < 10; i++) await answer(page, 'right', true);
    await expect(page.locator('#card-title')).toHaveText('Máquina reparada');
    expect(errors).toEqual([]);
  });
});

for (const [width, height] of [[320, 568], [360, 740], [740, 360], [1366, 650]] as const) {
  test.describe(`${width} x ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 800, contextOptions: { reducedMotion: 'reduce' } });
    test.setTimeout(300_000);
    test(`questions and menus fit ${width} x ${height} in both languages`, async ({ page }) => {
      await open(page, { ...everything(), scenes: [...SCENES, ...[...WORLDS, 'final'].flatMap((w) => [`boss-${w}`, `close-${w}`])], played: { neutral: 1, isotopes: 1, ions: 1, symbols: 1 } });
      const wide = (): Promise<number> => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      for (const lang of ['en', 'es']) {
        await page.click(`#lang-${lang}`);
        for (const w of WORLDS) {
          await page.click(`#world-${w}`);
          expect(await wide(), `${lang} ${w} menu`).toBeLessThanOrEqual(0);
          expect(await page.evaluate(() => [...document.querySelectorAll('.worlds .btn, .quest .btn, .boss, .stage-name')].filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.id || n.textContent)), `${lang} ${w}`).toEqual([]);
        }
        // The final battle asks about every world.
        await press(page, '#final');
        await press(page, '#go');
        await page.waitForFunction(() => window.rangers.mode === 'play' && window.rangers.battle.sim);
        // Many questions of every stage, put up one after another.
        const bad = await page.evaluate((stages) => {
          const out: string[] = [];
          const box = (n: Element) => n.getBoundingClientRect();
          const game = window.rangers.battle as unknown as { battle: { queue: string[]; index: number }; quick: { id: string }; ask(): void };
          const { queue } = game.battle;
          const first = queue[0]!;
          for (const stage of stages) {
            queue[0] = stage;
            for (let i = 0; i < 25; i++) {
              game.ask();
              const say = (what: string | null) => out.push(`${game.quick.id}: ${what}`);
              for (const n of document.querySelectorAll<HTMLElement>('.answer, #pause')) {
                const b = box(n);
                if (b.left < 0 || b.right > innerWidth + 0.5 || b.height < 43.5 || n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1) say(n.textContent);
                const words = n.querySelector('span');
                if (words && parseFloat(getComputedStyle(words).fontSize) < 12) say(`small: ${n.textContent}`);
              }
              const target = document.querySelector('#target')!;
              if (box(target).right > box(document.querySelector('#status')!).left + 1 || target.scrollWidth > target.clientWidth + 1) say(target.textContent);
              const canvas = box(document.querySelector('#game')!);
              if (canvas.height < 135) say(`arena ${canvas.height}`);
            }
          }
          queue[0] = first;
          game.ask();
          return [...new Set(out)];
        }, STAGES);
        expect(bad, lang).toEqual([]);
        for (let i = 0; i < 18; i++) await answer(page, 'right');
        await press(page, '#onward');
        for (const card of ['#scenes', '#code']) {
          await press(page, card);
          expect(await page.evaluate(() => { const c = document.querySelector('#card')!; return c.scrollWidth - c.clientWidth; }), `${lang} ${card}`).toBeLessThanOrEqual(1);
          await press(page, '#close');
        }
      }
    });
  });
}

// The Help button: it opens over play, a question and a battle, stops the clock,
// costs nothing, gives back what was under it, and fits every stage on every screen.

import { expect, test, type Page } from '@playwright/test';

interface Guest { sim: { ticks: number }; run: { index: number; hearts: number; misses: number }; begin(): void }
interface Hook { mines: Guest; harbor: Guest; solutions: { sorter: Guest }; battle: { sim: { ticks: number }; quick: { stage: string }; battle: { hearts: number } }; call: unknown; mode: string }
declare const rangers: Hook;

const WORLDS = ['atom', 'heights', 'harbor', 'ridge', 'forest', 'spark', 'mines', 'solutions', 'volcano'] as const;
const settle = (page: Page) => page.waitForTimeout(400); // a new card ignores presses for a moment
const SAVE = JSON.stringify({ scenes: ['opening', 'boss-heights'], seen: WORLDS });

async function open(page: Page, world: string, stage: number, lang = 'en'): Promise<void> {
  await page.addInitScript((save) => localStorage.setItem('reaction-rangers.save.v1', save), SAVE);
  await page.goto(`?lang=${lang}&world=${world}`);
  await page.click(`#stage-${stage}`);
  await expect(page.locator('#card')).toContainText(lang === 'es' ? 'Ayuda' : 'Help'); // the stage card says it is there
  await settle(page);
  await page.click('#go');
  await expect(page.locator('#overlay')).toBeHidden();
}

test('help stops the clock, lights up the atom, and Escape goes back to play', async ({ page }) => {
  await open(page, 'harbor', 0);
  await page.keyboard.press('h');
  await expect(page.locator('#guide')).toContainText('Mini periodic table');
  await expect(page.locator('#help-back')).toBeFocused();
  await expect(page.locator('.pt.on')).toHaveCount(2);
  const ticks = await page.evaluate(() => rangers.harbor.sim.ticks);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => rangers.harbor.sim.ticks)).toBe(ticks);
  await page.click('[data-el=Ba]');
  await expect(page.locator('#element')).toHaveText('Ba barium: atomic number 56, group 2, period 6');
  // The same without a mouse: Tab goes to the table, and the arrows move from element to element.
  await page.click('[data-el=Na]');
  await page.locator('#help-back').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-el=Na]')).toBeFocused();
  for (const [key, el] of [['ArrowRight', 'Mg'], ['ArrowRight', 'Al'], ['ArrowUp', 'B'], ['ArrowDown', 'Al'], ['ArrowDown', 'Ga'], ['ArrowLeft', 'Zn']] as const) {
    await page.keyboard.press(key);
    await expect(page.locator(`[data-el=${el}]`)).toBeFocused();
  }
  await expect(page.locator('#element')).toContainText('Zn zinc');
  await page.keyboard.press('Tab');
  await expect(page.locator('#help-back')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#help')).toBeHidden();
  expect(await page.evaluate(() => [rangers.mode, rangers.harbor.run.hearts, rangers.harbor.run.misses])).toEqual(['play', 3, 0]);
  await page.waitForTimeout(200);
  await page.click('#status [data-help]');
  await page.click('#help-back');
  expect(await page.evaluate(() => rangers.mode)).toBe('play');
});

test('help opens over a question, which waits unanswered', async ({ page }) => {
  await open(page, 'harbor', 1);
  await page.evaluate(() => {
    rangers.harbor.run.index = 1;
    rangers.harbor.begin();
  });
  await expect(page.locator('.calls')).toBeVisible();
  await settle(page);
  await page.click('#card [data-help]');
  await expect(page.locator('#guide')).toContainText('Valence electrons');
  await page.keyboard.press('a'); // the answer keys do not reach the question underneath
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.locator('#help-back')).toBeFocused(); // Tab stays inside the help
  await page.keyboard.press('Escape');
  await expect(page.locator('#help')).toBeHidden();
  await expect(page.locator('.calls')).toBeVisible();
  expect(await page.evaluate(() => [rangers.mode, rangers.call !== null])).toEqual(['card', true]);
  await page.keyboard.press('a');
  await expect(page.locator('.calls')).toHaveCount(0);
});

test('a battle has the help of the stage its question comes from', async ({ page }) => {
  await page.addInitScript((save) => localStorage.setItem('reaction-rangers.save.v1', save), SAVE);
  await page.goto('?lang=en&world=heights');
  await page.click('#boss');
  await settle(page);
  await page.click('#go');
  await expect(page.locator('#answers')).toBeVisible();
  const name = await page.locator('.from').textContent();
  await page.keyboard.press('h');
  await expect(page.locator('#guide-title')).toHaveText(name!);
  const ticks = await page.evaluate(() => rangers.battle.sim.ticks);
  await page.keyboard.press('1');
  await page.keyboard.press('Escape');
  await expect(page.locator('#help')).toBeHidden();
  expect(await page.evaluate(() => rangers.battle.battle.hearts)).toBe(3);
  expect(await page.evaluate(() => rangers.battle.sim.ticks) - ticks).toBeLessThan(60);
});

test('the list of strong acids is hidden only while a tray asks for it', async ({ page }) => {
  await open(page, 'solutions', 3);
  const asks = new Map<string, boolean>();
  for (let i = 0; i < 5; i++) {
    await page.evaluate((n) => {
      rangers.solutions.sorter.run.index = n;
      rangers.solutions.sorter.begin();
    }, i);
    const ask = (await page.locator('#target h2').textContent())!;
    await page.keyboard.press('h');
    await expect(page.locator('#guide .ph')).toBeVisible();
    asks.set(ask, (await page.locator('#guide').textContent())!.includes('Strong acids'));
    await page.keyboard.press('Escape');
    await expect(page.locator('#help')).toBeHidden();
  }
  expect(asks.get('Acid or base?') ?? asks.get('Strong or weak?')).toBe(false);
  expect(asks.get('What is the pH?')).toBe(true);
  for (const [ask, shown] of asks) expect(shown, ask).toBe(!/^(Acid or base|Strong or weak)/.test(ask));
});

test('the menu and the pause card have no help, so H does nothing there', async ({ page }) => {
  await open(page, 'mines', 0);
  await page.keyboard.press('p');
  await page.keyboard.press('h');
  await expect(page.locator('#help')).toBeHidden();
  await settle(page);
  await page.click('#quit');
  await page.keyboard.press('h');
  await expect(page.locator('#help')).toBeHidden();
});

for (const [name, width, height, touch, lang] of [
  ['a Chromebook', 1366, 650, false, 'es'], ['a phone', 360, 740, true, 'es'], ['a small phone', 320, 568, true, 'es'], ['a phone on its side', 740, 360, true, 'en'],
] as const) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    for (const world of WORLDS) {
      test(`the help of ${world} fits`, async ({ page }) => {
        for (let stage = 0; stage < 4; stage++) {
          await open(page, world, stage, lang);
          const button = page.locator('#status [data-help]');
          await expect(button).toBeInViewport({ ratio: 1 });
          expect(await page.evaluate(() => [...document.querySelectorAll('#hud *')].filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && !e.closest('.sr') && (r.right > innerWidth + 1 || r.left < -1);
          }).map((e) => e.id || e.className))).toEqual([]);
          expect(await page.locator('#arena').evaluate((e) => e.clientHeight)).toBeGreaterThan(150);
          await (touch ? button.tap() : button.click());
          await expect(page.locator('#help-back')).toBeInViewport({ ratio: 1 });
          const out = await page.evaluate(() => {
            const guide = document.querySelector('#guide')!;
            const { right } = guide.getBoundingClientRect();
            return [guide.scrollWidth > guide.clientWidth, right > innerWidth, ...[...guide.querySelectorAll('td, th, li, p, .pt')].filter((e) => e.getBoundingClientRect().right > right).map((e) => e.textContent)];
          });
          expect(out).toEqual([false, false]);
          await page.click('#help-back');
        }
      });
    }
  });
}

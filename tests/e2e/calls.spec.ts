// The number asked for before a build, in every counting world: what a wrong and
// a right answer do, and that each card fits.

import { expect, test, type Page } from '@playwright/test';
import { STAGE_SECONDS } from './hands.ts';

interface Guest { shell: { progress: { data: { seen: string[] } } }; run: { index: number; target: unknown; targets: unknown[]; stage: { pools: unknown[][] }; misses: number; hearts: number; asked: number; called: number }; begin(): void }
interface Hook { harbor: Guest; ridge: Guest; mines: Guest; forest: Guest; call: { right: number; options: string[] } | null; mode: string }
declare const rangers: Hook;

const WORLDS = [['harbor', 1], ['harbor', 2], ['harbor', 3], ['ridge', 2], ['ridge', 3], ['mines', 0], ['forest', 0]] as const;
const settle = (page: Page) => page.waitForTimeout(420); // a new card ignores presses for a moment

async function open(page: Page, world: string, stage: number, lang: string): Promise<void> {
  await page.goto(`?lang=${lang}&world=${world}`);
  await page.click(`#stage-${stage}`);
  await settle(page);
  await page.click('#go');
  await expect(page.locator('#overlay')).toBeHidden();
}

/** Go to the second target, where the first call comes. */
const second = (page: Page, world: 'harbor' | 'ridge' | 'mines' | 'forest') => page.evaluate((w) => {
  rangers[w].shell.progress.data.seen.push(w); // its scene is not what this checks
  rangers[w].run.index = 1;
  rangers[w].begin();
}, world);

test('a wrong call explains the rule and costs no heart, and a right one starts the build', async ({ page }) => {
  await open(page, 'mines', 0, 'en');
  await expect(page.locator('.calls')).toHaveCount(0); // the first target has none
  await second(page, 'mines');
  await expect(page.locator('#card')).toContainText('Call it before you build');
  await settle(page);
  // A letter answers, and a digit does nothing, because the answers are numbers.
  await page.keyboard.press('1');
  await expect(page.locator('.calls')).toBeVisible();
  const right = await page.evaluate(() => rangers.call!.right);
  await page.keyboard.press('abcd'[right === 0 ? 1 : 0]!);
  await expect(page.locator('#card-title')).toHaveText('Not that one');
  await expect(page.locator('.why')).toContainText('small number');
  expect(await page.evaluate(() => { const { misses, hearts, asked, called } = rangers.mines.run; return { misses, hearts, asked, called }; })).toEqual({ misses: 1, hearts: 3, asked: 1, called: 0 });
  await settle(page);
  await page.keyboard.press('Enter');
  await expect(page.locator('#overlay')).toBeHidden();
  await second(page, 'mines');
  await settle(page);
  await page.click(`#call-${await page.evaluate(() => rangers.call!.right)}`);
  await expect(page.locator('.calls')).toHaveCount(0);
  expect(await page.evaluate(() => rangers.mines.run.called)).toBe(1);
});

for (const [name, width, height] of [['a laptop', 1366, 650], ['a phone', 360, 740], ['a small phone', 320, 568], ['a phone on its side', 740, 360]] as const) {
  test(`every call fits on ${name}`, async ({ page }) => {
    test.setTimeout(STAGE_SECONDS * 1000);
    await page.setViewportSize({ width, height });
    for (const lang of ['en', 'es']) for (const [world, stage] of WORLDS) {
      await open(page, world, stage, lang);
      const bad = await page.evaluate((w) => {
        const out: string[] = [];
        const { run } = rangers[w];
        // Five targets are drawn for a stage. The other fits come from drawing again.
        for (let i = 0; i < run.targets.length; i++) {
          run.index = i || 1;
          rangers[w].begin();
          const card = document.querySelector('#card')!;
          const asked = document.querySelector('#card-title')!.textContent;
          if (card.scrollWidth > card.clientWidth + 1) out.push(`${asked}: card`);
          for (const b of document.querySelectorAll<HTMLElement>('.calls .btn')) {
            const r = b.getBoundingClientRect();
            if (r.height < 44 || r.bottom > innerHeight || b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1) out.push(`${asked}: ${b.textContent}`);
          }
        }
        return out;
      }, world);
      expect(bad, `${lang} ${world} ${stage + 1}`).toEqual([]);
    }
  });
}

// Plays Electron Heights in the built game with real key presses and emulated
// touches. The tower's state is read through the check build's hook; every move
// goes through the browser's own input.

import { expect, test, type Page } from '@playwright/test';
import { HEIGHTS_STAGES, TENANTS, type Target } from '../../src/electrons.ts';
import type { HeightsSim } from '../../src/heightsSim.ts';
import { STAGE_SECONDS, keys, thumbs, type Hands } from './hands.ts';

interface Hook {
  heights: { sim: HeightsSim | null; run: { target: Target; index: number } | null };
  mode: string;
  heightsInput(sim: HeightsSim, t: Target): { dir: number; jumpPressed: boolean };
  solution(sim: HeightsSim, t: Target): number[];
}
declare const rangers: Hook;

const look = (page: Page) => page.evaluate(() => {
  const { heights: { sim, run }, mode } = rangers;
  if (!sim || !run || mode !== 'play') return null;
  const t = run.target;
  const done = t.trend ? sim.held === null && sim.order.join() === t.atoms.join() : rangers.solution(sim, t).join() === sim.slots.join();
  const input = rangers.heightsInput(sim, t);
  return { done, index: run.index, slots: sim.slots, order: sim.order, held: sim.held, ...input };
});
const ready = (page: Page) => page.waitForTimeout(420); // a new card ignores presses for a moment

async function openStage(page: Page, i: number, tap: (sel: string) => Promise<void>): Promise<void> {
  await tap(`#stage-${i}`);
  await ready(page);
  await tap('#go'); // the opening scene
  await ready(page);
  await tap('#go');
}

async function clearStage(page: Page, hands: Hands, checked: boolean): Promise<void> {
  const end = Date.now() + STAGE_SECONDS * 1000;
  while (Date.now() < end) {
    const see = await look(page);
    if (!checked && await page.locator('#next').isVisible()) {
      // It got here by itself. The last card is followed by the results, by itself too.
      await hands.move(0, false);
      await expect(page.locator('#next')).toBeHidden({ timeout: 8000 });
      if (await page.locator('#card').getByText(/Stage clear|Etapa completada/).isVisible()) return;
    } else if (see?.done) {
      await hands.move(0, false);
      if (!(await look(page))?.done) continue;
      await hands.check();
      await expect(page.locator('#next')).toBeVisible();
      await ready(page);
      await hands.next();
      if (see.index === 4) return;
    } else if (see) await hands.move(see.dir, see.jumpPressed);
    await page.waitForTimeout(8);
  }
  throw new Error('The stage was not cleared in time.');
}

test.describe('Electron Heights on a laptop, keyboard, English', () => {
  test.use({ viewport: { width: 1366, height: 650 } });
  for (const i of [0, 1, 2, 3]) {
    test(`clears stage ${i + 1} and keeps the result`, async ({ page }) => {
      test.setTimeout((STAGE_SECONDS + 40) * 1000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('?lang=en');
      await page.click('#world-heights');
      await openStage(page, i, (sel) => page.locator(sel).press('Enter'));
      await clearStage(page, keys(page), i === 3);
      await expect(page.locator('#card')).toContainText('Stage clear');
      await expect(page.locator('#card')).toContainText(i === 3 ? '5 of 5 right on the first check' : '5 of 5 built with no mistakes');
      await page.reload();
      await expect(page.locator('h1')).toHaveText('Electron Stacker');
      await expect(page.locator(`#stage-${i}`)).toContainText('Best: ');
      if (i < 3) await expect(page.locator('.table')).toContainText(`5 of ${TENANTS.length} elements`);
      expect(errors).toEqual([]);
    });
  }

  test('one electron too many costs a heart and explains itself, a second one answers, and three end the stage', async ({ page }) => {
    await page.goto('?lang=en&world=heights');
    await openStage(page, 1, (sel) => page.click(sel));
    // Beryllium with 1s full, and he stands under it.
    await page.evaluate(() => {
      const { sim, run } = rangers.heights;
      run!.target.atoms = ['Be'];
      sim!.slots = [2, 0, 0, 0, 0, 0, 0];
      sim!.x = sim!.stations[0]!.x - 10;
    });
    for (const left of [2, 1]) {
      await page.keyboard.press('Space');
      await expect(page.locator('#card-title')).toHaveText('One too many');
      await expect(page.locator('.why')).toContainText('1s holds 2 electrons at most');
      if (left === 1) await expect(page.locator('.why')).toContainText('The answer is');
      else await expect(page.locator('.why')).not.toContainText('The answer is');
      await expect(page.locator('#card')).toContainText(`You have ${left} left`);
      await ready(page);
      await page.keyboard.press('Enter');
      await expect(page.locator('#overlay')).toBeHidden();
      expect((await look(page))!.slots[0]).toBe(2); // the extra one is gone, the rest is not
    }
    await page.keyboard.press('Space');
    await expect(page.locator('#card-title')).toHaveText('Out of hearts');
  });

  test('pairing a dot too early is named, T opens the table, and Enter checks the trends', async ({ page }) => {
    await page.goto('?lang=en&world=heights');
    await openStage(page, 2, (sel) => page.click(sel));
    await page.keyboard.press('KeyT');
    await expect(page.locator('#card-title')).toHaveText('Periodic table');
    await page.keyboard.press('Escape');
    await expect(page.locator('#overlay')).toBeHidden();
    await page.evaluate(() => {
      const { sim, run } = rangers.heights;
      run!.target.atoms = ['C'];
      sim!.slots = [1, 0, 0, 0];
      sim!.x = sim!.stations[0]!.x - 10;
    });
    await page.keyboard.press('Space');
    await expect(page.locator('.why')).toContainText('one dot on each side before you pair');

    await page.goto('?lang=en&world=heights');
    await page.click('#stage-3');
    await ready(page);
    await page.click('#go');
    await page.keyboard.press('Enter');
    await expect(page.locator('#card')).toContainText('That check cost a heart. You have 2 left');
  });
});

test.describe('Electron Heights on a phone, emulated touch, Spanish', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  for (const i of [0, 3]) {
    test(`clears stage ${i + 1}`, async ({ page }) => {
      test.setTimeout((STAGE_SECONDS + 40) * 1000);
      await page.goto('?lang=es&world=heights');
      await openStage(page, i, (sel) => page.tap(sel));
      await clearStage(page, await thumbs(page), i === 3);
      await expect(page.locator('#card')).toContainText('Etapa completada');
    });
  }
});

for (const [w, h] of [[320, 568], [360, 740], [740, 360], [1366, 650]] as const) {
  test(`Electron Heights fits ${w} x ${h} in both languages`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    for (const lang of ['en', 'es']) {
      await page.goto(`?lang=${lang}&world=heights`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      for (const [i, stage] of HEIGHTS_STAGES.entries()) {
        await page.goto(`?lang=${lang}&world=heights`);
        await page.click(`#stage-${i}`);
        await ready(page);
        await page.click('#go');
        if (lang === 'en' && i === 0) {
          await ready(page);
          await page.click('#go');
        }
        // Every target, at its answer, put straight into play.
        const bad = await page.evaluate(async (all) => {
          const heights = rangers.heights as unknown as { run: { target: Target; misses: number }; sim: HeightsSim; beginTarget(): void; updateHud(): void };
          const out: string[] = [];
          for (const t of all) {
            Object.defineProperty(heights.run, 'target', { value: t, configurable: true });
            heights.run.misses = 1;
            heights.beginTarget();
            if (!t.trend) heights.sim.slots = rangers.solution(heights.sim, t);
            heights.updateHud();
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
            const box = (n: Element) => n.getBoundingClientRect();
            const buttons = [...document.querySelectorAll('#counters button')].map(box);
            if (buttons.some((r, k) => k > 0 && r.left < buttons[k - 1]!.right)) out.push(`${t.id}: buttons overlap`);
            for (const n of document.querySelectorAll<HTMLElement>('#hud button, #hud button *, #target, #target *, #status')) {
              const r = box(n);
              const home = n.closest('button') ? box(n.closest('button')!) : { left: 0, right: innerWidth };
              const small = n.tagName === 'BUTTON' && (r.width < 44 || r.height < 44);
              if (r.width > 1 && (r.left < home.left - 1 || r.right > home.right + 1 || r.top < 0 || small)) out.push(`${t.id}: ${n.id || n.className || n.tagName}`);
            }
            const [title, middle, status] = ['#target > div', '#counters', '#status'].map((sel) => box(document.querySelector(sel)!)) as [DOMRect, DOMRect, DOMRect];
            const meet = (a: DOMRect, b: DOMRect): boolean => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
            if (meet(title, middle) || meet(middle, status) || meet(title, status)) out.push(`${t.id}: display overlaps`);
            // The arena is not cut off, and its words stay inside it and off each other.
            const canvas = box(document.querySelector('#game')!);
            const arena = box(document.querySelector('#arena')!);
            if (canvas.bottom > arena.bottom + 1 || canvas.top < arena.top - 1) out.push(`${t.id}: arena cut off`);
            const words = [...document.querySelectorAll('#labels > span')].map(box);
            if (words.some((r) => r.left < canvas.left || r.right > canvas.right || r.top < canvas.top || r.bottom > canvas.bottom)) out.push(`${t.id}: a label leaves the arena`);
            if (heights.sim.mode !== 'orbitals' && words.some((r, k) => k > 0 && r.left < words[k - 1]!.right)) out.push(`${t.id}: labels overlap`);
          }
          return out;
        }, stage.pools.flat());
        expect(bad, `${lang} ${stage.id}`).toEqual([]);
      }
    }
  });
}

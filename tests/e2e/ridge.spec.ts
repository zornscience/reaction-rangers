// Plays Reaction Ridge in the built game with real key presses and emulated
// touches. The gorge's state is read through the check build's hook; every move
// goes through the browser's own input.

import { expect, test, type Page } from '@playwright/test';
import { ALL_EQUATIONS, checkBridge, classify, type Equation } from '../../src/equations.ts';
import { STAGE_SECONDS, keys, thumbs, type Hands } from './hands.ts';

interface Hook { ridge: { sim: { stacks: number[] } | null; run: { target: Equation; index: number } | null }; mode: string; ridgeInput(sim: unknown, eq: unknown): { dir: number; jumpPressed: boolean } }
declare const rangers: Hook;

const look = (page: Page) => page.evaluate(() => {
  const { ridge: { sim, run }, mode } = rangers;
  return sim && run && mode === 'play' ? { stacks: sim.stacks, eq: run.target, index: run.index, ...rangers.ridgeInput(sim, run.target) } : null;
});
const ready = (page: Page) => page.waitForTimeout(420); // a new card ignores presses for a moment

async function openStage(page: Page, i: number, tap: (sel: string) => Promise<void>): Promise<void> {
  await tap(`#stage-${i}`);
  await ready(page);
  await tap('#go'); // the opening scene
  await ready(page);
  await tap('#go');
}

async function clearStage(page: Page, hands: Hands, pick: (sel: string) => Promise<void>): Promise<void> {
  const end = Date.now() + STAGE_SECONDS * 1000;
  while (Date.now() < end) {
    const see = await look(page);
    const extra = see ? see.stacks.findIndex((n, i) => n > see.eq.answer[i]!) : -1;
    if (see && checkBridge(see.eq, see.stacks).ok) {
      await hands.move(0, false);
      const now = await look(page);
      if (!now || !checkBridge(now.eq, now.stacks).ok) continue;
      await hands.check();
      await expect(page.locator('.types')).toBeVisible();
      await ready(page);
      await pick(`#type-${classify(see.eq)}`);
      await expect(page.locator('#card .ahead').first()).toBeVisible();
      await ready(page);
      await hands.next();
      if (see.index === 4) return;
    } else if (extra >= 0) {
      // A late press can lay one plank too many. Taking it off again is free.
      await hands.move(0, false);
      await pick(`#pier-${extra}`);
    } else if (see) await hands.move(see.dir, see.jumpPressed);
    await page.waitForTimeout(8);
  }
  throw new Error('The stage was not cleared in time.');
}

test.describe('Reaction Ridge on a laptop, keyboard, English', () => {
  test.use({ viewport: { width: 1366, height: 650 } });
  for (const i of [0, 1, 2]) {
    test(`clears stage ${i + 1} and keeps the result`, async ({ page }) => {
      test.setTimeout((STAGE_SECONDS + 40) * 1000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('?lang=en');
      await page.click('#world-ridge');
      await openStage(page, i, (sel) => page.locator(sel).press('Enter'));
      await clearStage(page, keys(page), (sel) => page.locator(sel).press('Enter'));
      await expect(page.locator('#card')).toContainText('Stage clear');
      await expect(page.locator('#card')).toContainText('5 of 5 right on the first check');
      await page.reload();
      await expect(page.locator('h1')).toHaveText('Balance Bridge');
      await expect(page.locator(`#stage-${i}`)).toContainText('Best: ');
      await expect(page.locator('.table')).toContainText(`5 of ${ALL_EQUATIONS.length} equations`);
      expect(errors).toEqual([]);
    });
  }

  test('a wrong check explains itself, fills in the table, and three end the stage', async ({ page }) => {
    await page.goto('?lang=en&world=ridge');
    await openStage(page, 2, (sel) => page.click(sel));
    await expect(page.locator('#atoms')).toContainText('?');
    for (const left of [2, 1]) {
      await page.keyboard.press('Enter');
      await expect(page.locator('.why')).toContainText('With one plank on every pier');
      await expect(page.locator('.why')).toContainText(left === 1 ? 'The balanced equation is' : 'left 1 ×');
      await expect(page.locator('#card')).toContainText(`You have ${left} left`);
      await ready(page);
      await page.keyboard.press('Enter');
      await expect(page.locator('#overlay')).toBeHidden();
      await expect(page.locator('#atoms')).not.toContainText('?');
    }
    await page.keyboard.press('Enter');
    await expect(page.locator('#card-title')).toHaveText('Out of hearts');
  });

  test('subscripts are locked, number keys take planks off, and Escape returns from pause', async ({ page }) => {
    await page.goto('?lang=en&world=ridge');
    await openStage(page, 2, (sel) => page.click(sel));
    await page.locator('.pier-sign', { hasText: 'O2' }).first().click();
    await expect(page.locator('#card-title')).toHaveText('Subscripts are locked');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Space');
    await expect.poll(async () => (await look(page))!.stacks.reduce((a, b) => a + b)).toBe((await look(page))!.stacks.length + 1);
    for (const k of ['1', '2', '3', '4']) await page.keyboard.press(k);
    expect(new Set((await look(page))!.stacks)).toEqual(new Set([1]));
    await page.keyboard.press('KeyP');
    await expect(page.locator('#card-title')).toHaveText('Paused');
    await page.keyboard.press('Escape');
    await expect(page.locator('#overlay')).toBeHidden();
  });
});

test.describe('Reaction Ridge on a phone, emulated touch, Spanish', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  test('clears stage 4', async ({ page }) => {
    test.setTimeout((STAGE_SECONDS + 40) * 1000);
    await page.goto('?lang=es&world=ridge');
    await openStage(page, 3, (sel) => page.tap(sel));
    const hands = await thumbs(page);
    await clearStage(page, hands, (sel) => page.tap(sel));
    await expect(page.locator('#card')).toContainText('Etapa completada');
  });
});

for (const [w, h] of [[320, 568], [360, 740], [740, 360], [1366, 650]] as const) {
  test(`Reaction Ridge fits ${w} x ${h} in both languages`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    // Every equation, at its answer, put straight into play.
    for (const lang of ['en', 'es']) {
      await page.goto(`?lang=${lang}&world=ridge`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await page.click('#stage-0');
      await ready(page);
      await page.click('#go');
      if (lang === 'en') {
        await ready(page);
        await page.click('#go');
      }
      const bad = await page.evaluate(async (all) => {
        const { ridge } = rangers as unknown as { ridge: { run: { target: Equation }; sim: { stacks: number[]; piers: { x: number; w: number }[]; w: number }; beginTarget(): void; updateHud(): void } };
        const out: string[] = [];
        for (const eq of all) {
          Object.defineProperty(ridge.run, 'target', { value: eq, configurable: true });
          ridge.beginTarget();
          ridge.sim.stacks = [...eq.answer];
          ridge.updateHud();
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
          const box = (n: Element) => n.getBoundingClientRect();
          const buttons = [...document.querySelectorAll('#counters .pier')].map(box);
          if (buttons.some((r, i) => i > 0 && r.left < buttons[i - 1]!.right)) out.push(`${eq.id}: buttons overlap`);
          for (const n of document.querySelectorAll<HTMLElement>('#hud button, #hud button *, #target, #target *, #status')) {
            const r = box(n);
            const home = n.closest('button') ? box(n.closest('button')!) : { left: 0, right: innerWidth };
            const small = n.tagName === 'BUTTON' && (r.width < 44 || r.height < 44);
            if (r.width > 1 && (r.left < home.left - 1 || r.right > home.right + 1 || r.top < 0 || small)) out.push(`${eq.id}: ${n.id || n.className || n.tagName}`);
          }
          // Each formula stays on its own board, and the arena is not cut off.
          const canvas = box(document.querySelector('#game')!);
          const arena = box(document.querySelector('#arena')!);
          if (canvas.bottom > arena.bottom + 1 || canvas.top < arena.top - 1) out.push(`${eq.id}: arena cut off`);
          const k = canvas.width / ridge.sim.w;
          document.querySelectorAll('.pier-sign').forEach((n, i) => {
            const p = ridge.sim.piers[i]!;
            const text = document.createRange();
            text.selectNodeContents(n);
            const r = text.getBoundingClientRect();
            if (r.left < canvas.left + (p.x - p.w / 2) * k - 1 || r.right > canvas.left + (p.x + p.w / 2) * k + 1) out.push(`${eq.id}: sign ${i} is ${(r.width / k).toFixed(1)} on ${p.w}`);
          });
        }
        return out;
      }, ALL_EQUATIONS as Equation[]);
      expect(bad, lang).toEqual([]);
    }
  });
}

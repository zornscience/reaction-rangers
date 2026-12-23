// Plays Bond Forest in the built game with real key presses and emulated
// touches. The clearing's state is read through the check build's hook; every
// move goes through the browser's own input.

import { expect, test, type Page } from '@playwright/test';
import { bonusFor } from '../../src/forestStrings.ts';
import { ALL_GROWN, FOREST_STAGES, answerFor, checkForest, stageTargets, type ForestTarget } from '../../src/molecules.ts';
import { STAGE_SECONDS, keys, playStage, thumbs, type Hands } from './hands.ts';

interface Hook { forest: { sim: { vals: number[]; near: number } | null; run: { target: ForestTarget; index: number } | null }; mode: string; forestInput(sim: unknown, t: unknown): { dir: number; jumpPressed: boolean } }
declare const rangers: Hook;

/** Puts water into play, with these pairs down and Mr. Zorn at a stump. */
const stand = (page: Page, vals: number[], at: number): Promise<void> => page.evaluate(([vals, at, water]) => {
  const { forest } = rangers as unknown as { forest: { run: { target: ForestTarget }; sim: { vals: number[]; x: number; stumps: number[] }; beginTarget(): void } };
  if (forest.run.target.id !== water.id) {
    Object.defineProperty(forest.run, 'target', { value: water, configurable: true });
    forest.beginTarget();
  }
  forest.sim.vals = [...vals];
  forest.sim.x = forest.sim.stumps[at]! - 10;
}, [vals, at, FOREST_STAGES.flatMap(stageTargets).find((t) => t.kind === 'lewis' && t.id === 'H2O')!] as const);

const look = (page: Page) => page.evaluate(() => {
  const { forest: { sim, run }, mode } = rangers;
  return sim && run && mode === 'play' ? { vals: sim.vals, near: sim.near, t: run.target, index: run.index, ...rangers.forestInput(sim, run.target) } : null;
});
const ready = (page: Page) => page.waitForTimeout(420); // a new card ignores presses for a moment

async function openStage(page: Page, i: number, tap: (sel: string) => Promise<void>): Promise<void> {
  await tap(`#stage-${i}`);
  await ready(page);
  await tap('#go'); // the opening scene
  await ready(page);
  await tap('#go');
}

const clearStage = (page: Page, hands: Hands, lang: 'en' | 'es', pick: (sel: string) => Promise<void>): Promise<void> =>
  playStage(page, hands, pick, async () => {
    const see = await look(page);
    if (!see) return null;
    if (see.t.kind !== 'lewis') {
      if (checkForest(see.t, see.vals).ok) return { ...see, done: true };
      if (see.vals[see.near]! > answerFor(see.t)[see.near]!) {
        // A late press can turn a dial too far. Undoing it is free.
        await hands.move(0, false);
        await pick('#undo');
      }
    }
    return see;
  }, '.types', async () => {
    const bonus = bonusFor(await page.evaluate(() => rangers.forest.run!.target), lang, Math.random);
    return `#card .types .btn:text-is("${bonus.options[bonus.right]}")`;
  });

test.describe('Bond Forest on a laptop, keyboard, English', () => {
  test.use({ viewport: { width: 1366, height: 650 } });
  for (const i of [0, 1, 3]) {
    test(`clears stage ${i + 1} and keeps the result`, async ({ page }) => {
      test.setTimeout((STAGE_SECONDS + 40) * 1000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('?lang=en');
      await page.click('#world-forest');
      await openStage(page, i, (sel) => page.locator(sel).press('Enter'));
      await clearStage(page, keys(page), 'en', (sel) => page.locator(sel).press('Enter'));
      await expect(page.locator('#card')).toContainText('Stage clear');
      await expect(page.locator('#card')).toContainText(i ? '5 of 5 right on the first check' : /[345] of 5 with no mistakes/);
      await page.reload();
      await expect(page.locator('h1')).toHaveText('Molecule Forge');
      await expect(page.locator(`#stage-${i}`)).toContainText('Best: ');
      await expect(page.locator('.table')).toContainText(`5 of ${ALL_GROWN.length} molecules`);
      expect(errors).toEqual([]);
    });
  }

  test('a wrong check explains itself, the second works out the answer, and three end the stage', async ({ page }) => {
    await page.goto('?lang=en&world=forest');
    await openStage(page, 1, (sel) => page.click(sel));
    for (const left of [2, 1]) {
      await page.keyboard.press('Enter');
      await expect(page.locator('.why')).not.toBeEmpty();
      await expect(page.locator('#card')).toContainText(`You have ${left} left`);
      await ready(page);
      await page.keyboard.press('Enter');
      await expect(page.locator('#overlay')).toBeHidden();
    }
    await page.keyboard.press('Enter');
    await expect(page.locator('#card-title')).toHaveText('Out of hearts');
  });

  test('a Lewis structure has no Check: a misplaced pair is a free hint, and one pair too many starts a countdown', async ({ page }) => {
    await page.goto('?lang=en&world=forest');
    await openStage(page, 0, (sel) => page.click(sel));
    await expect(page.locator('#check')).toHaveCount(0);
    // Water has 8 valence electrons, or 4 pairs. Three are on the center, and a fourth would leave no bond.
    await stand(page, [0, 0, 3, 0, 0], 2);
    await page.keyboard.press('Space');
    await expect(page.locator('#plan.hint')).toBeVisible();
    await expect(page.locator('#hearts')).toHaveAttribute('aria-label', /^3 /);
    await page.waitForTimeout(500);
    await stand(page, [0, 0, 4, 0, 0], 0);
    await page.keyboard.press('Space');
    await expect(page.locator('#plan.alarm')).toContainText('Reach the glowing pad or lose a heart.');
    await expect(page.locator('#card-title')).toHaveText('Time ran out', { timeout: 9000 });
    await expect(page.locator('#card')).toContainText('You have 2 left');
  });

  test('holding Space keeps placing, X undoes, and Escape returns from pause', async ({ page }) => {
    await page.goto('?lang=en&world=forest');
    await openStage(page, 0, (sel) => page.click(sel));
    await stand(page, [0, 0, 0, 0, 0], 1);
    await page.keyboard.down('Space');
    await expect.poll(async () => (await look(page))!.vals[1]).toBe(3);
    await page.keyboard.up('Space');
    for (let k = 0; k < 4; k++) await page.keyboard.press('KeyX');
    expect((await look(page))!.vals).toEqual([0, 0, 0, 0, 0]);
    await expect(page.locator('#undo')).toBeDisabled();
    await page.keyboard.press('KeyP');
    await expect(page.locator('#card-title')).toHaveText('Paused');
    await page.keyboard.press('Escape');
    await expect(page.locator('#overlay')).toBeHidden();
  });
});

test.describe('Bond Forest on a phone, emulated touch, Spanish', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  test('clears stage 3', async ({ page }) => {
    test.setTimeout((STAGE_SECONDS + 40) * 1000);
    await page.goto('?lang=es&world=forest');
    await openStage(page, 2, (sel) => page.tap(sel));
    const hands = await thumbs(page);
    await clearStage(page, hands, 'es', (sel) => page.tap(sel));
    await expect(page.locator('#card')).toContainText('Etapa completada');
  });
});

for (const [w, h] of [[320, 568], [360, 740], [740, 360], [1366, 650]] as const) {
  test(`Bond Forest fits ${w} x ${h} in both languages`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    // Every target, at its answer, put straight into play, with Mr. Zorn at each stump.
    const all = FOREST_STAGES.flatMap(stageTargets).map((t) => ({ t, vals: answerFor(t) }));
    for (const lang of ['en', 'es']) {
      await page.goto(`?lang=${lang}&world=forest`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await page.click('#stage-0');
      await ready(page);
      await page.click('#go');
      if (lang === 'en') {
        await ready(page);
        await page.click('#go');
      }
      const bad = await page.evaluate(async (list) => {
        const { forest } = rangers as unknown as { forest: { run: { target: ForestTarget }; sim: { vals: number[]; x: number; stumps: number[]; w: number }; beginTarget(): void; updateHud(): void } };
        const out = new Set<string>();
        for (const { t, vals } of list) {
          Object.defineProperty(forest.run, 'target', { value: t, configurable: true });
          forest.beginTarget();
          forest.sim.vals = [...vals];
          const box = (n: Element) => n.getBoundingClientRect();
          for (const x of forest.sim.stumps) {
            forest.sim.x = x - 10;
            forest.updateHud();
            for (const n of document.querySelectorAll<HTMLElement>('#hud button, #hud button *, #target, #target *, #status')) {
              const r = box(n);
              const home = n.closest('button') ? box(n.closest('button')!) : { left: 0, right: innerWidth };
              const small = n.tagName === 'BUTTON' && (r.width < 44 || r.height < 44);
              if (r.width > 1 && (r.left < home.left - 1 || r.right > home.right + 1 || r.top < 0 || small)) out.add(`${t.kind} ${t.id}: ${n.id || n.className || n.tagName} ${n.textContent}`);
            }
            const [what, undo] = [document.querySelector('#undo .what')!, document.querySelector('#undo .minus')!];
            const text = document.createRange();
            for (const n of [what, document.querySelector('#undo b')!]) {
              text.selectNodeContents(n);
              const [a, b] = [text.getBoundingClientRect(), box(undo)];
              if (getComputedStyle(undo).visibility !== 'hidden' && a.right > b.left && a.left < b.right && a.bottom > b.top + 2 && a.top < b.bottom - 2) out.add(`${t.kind} ${t.id}: undo covers ${n.textContent}`);
              if (a.right > box(document.querySelector('#undo')!).right - 2) out.add(`${t.kind} ${t.id}: ${n.textContent} is too long`);
            }
          }
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
          const canvas = box(document.querySelector('#game')!);
          const arena = box(document.querySelector('#arena')!);
          if (canvas.bottom > arena.bottom + 1 || canvas.top < arena.top - 1) out.add(`${t.id}: arena cut off`);
          // The signs stay in the arena and off each other, with room to spare: text is a little wider on some systems.
          const signs = [...document.querySelectorAll('.stump-sign')].map(box);
          signs.forEach((r, i) => {
            if (r.left < canvas.left - 1 || r.right > canvas.right + 1 || r.bottom > canvas.bottom + 1) out.add(`${t.kind} ${t.id}: sign ${i} leaves the arena`);
            if (i && r.left < signs[i - 1]!.right + 4) out.add(`${t.kind} ${t.id}: signs ${i - 1} and ${i} overlap`);
          });
        }
        return [...out];
      }, all);
      expect(bad, lang).toEqual([]);
    }
  });
}

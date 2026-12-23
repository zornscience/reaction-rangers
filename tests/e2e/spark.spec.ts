// Plays Spark Station in the built game with real key presses and emulated
// touches. The station's state is read through the check build's hook; every move
// goes through the browser's own input.

import { expect, test, type Page } from '@playwright/test';
import { ALL_REDOX, REDOX_STAGES, type RedoxTray } from '../../src/redox.ts';
import { STAGE_SECONDS, keys, playStage, thumbs, type Hands } from './hands.ts';

interface Hook { spark: { sim: { placed: (number | null)[]; current: number | null } | null; run: { target: RedoxTray; index: number } | null }; mode: string; sorterInput(sim: unknown, tray: unknown): { dir: number; jumpPressed: boolean } }
declare const rangers: Hook;

const look = (page: Page) => page.evaluate(() => {
  const { spark: { sim, run }, mode } = rangers;
  if (!sim || !run || mode !== 'play') return null;
  const { gates } = run.target;
  const sent = sim.placed.map((g) => (g === null ? null : gates[g]!));
  return { sent, index: run.index, ...rangers.sorterInput(sim, run.target) };
});
const ready = (page: Page) => page.waitForTimeout(420); // a new card ignores presses for a moment

async function openStage(page: Page, i: number, tap: (sel: string) => Promise<void>): Promise<void> {
  await tap(`#stage-${i}`);
  await ready(page);
  await tap('#go'); // the opening scene
  await ready(page);
  await tap('#go');
}

const clearStage = (page: Page, hands: Hands, pick: (sel: string) => Promise<void>): Promise<void> => playStage(page, hands, pick, () => look(page));

test.describe('Spark Station on a laptop, keyboard, English', () => {
  test.use({ viewport: { width: 1366, height: 650 } });
  for (const i of [0, 1, 3]) {
    test(`clears stage ${i + 1} and keeps the result`, async ({ page }) => {
      test.setTimeout((STAGE_SECONDS + 40) * 1000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('?lang=en');
      await page.click('#world-spark');
      await openStage(page, i, (sel) => page.locator(sel).press('Enter'));
      await clearStage(page, keys(page), (sel) => page.locator(sel).press('Enter'));
      await expect(page.locator('#card')).toContainText('Stage clear');
      await expect(page.locator('#card')).toContainText(/[345] of 5 with no mistakes/);
      await page.reload();
      await expect(page.locator('h1')).toHaveText('Reaction Sorter');
      await expect(page.locator(`#stage-${i}`)).toContainText('Best: ');
      const sorted = REDOX_STAGES[i]!.sizes.reduce((a, b) => a + b);
      await expect(page.locator('.table')).toContainText(`${sorted} of ${ALL_REDOX.length} cards sorted`);
      expect(errors).toEqual([]);
    });
  }

  test('a wrong card comes back: the first is a warning, the next ones cost a heart, and three end the stage', async ({ page }) => {
    await page.goto('?lang=en&world=spark');
    await openStage(page, 0, (sel) => page.click(sel));
    await expect(page.locator('#check')).toHaveCount(0);
    const wrong = async (): Promise<void> => {
      await page.evaluate(() => {
        const { sim, run } = rangers.spark;
        const s = sim as unknown as { x: number; gates: { x: number }[]; current: number };
        const { cards, gates } = run!.target;
        s.x = s.gates[gates.findIndex((g) => g !== cards[s.current]!.gate)]!.x - 10;
      });
      await page.keyboard.press('Space');
    };
    await wrong();
    await expect(page.locator('#plan.hint')).toContainText('Remember OIL RIG');
    await expect(page.locator('#hearts')).toHaveAttribute('aria-label', /^3 /);
    expect((await look(page))!.sent).toEqual([null, null, null]);
    for (const left of [2, 1]) {
      await page.waitForTimeout(500);
      await wrong();
      await expect(page.locator('.why')).toContainText('Remember OIL RIG');
      await expect(page.locator('#card .sorted .bad')).toHaveCount(1);
      await expect(page.locator('#card')).toContainText(`You have ${left} left`);
      await ready(page);
      await page.keyboard.press('Enter');
      await expect(page.locator('#overlay')).toBeHidden();
    }
    await page.waitForTimeout(500);
    await wrong();
    await expect(page.locator('#card-title')).toHaveText('Out of hearts');
  });

  test('number keys choose the card on the board, a sorted card stays, and Escape returns from pause', async ({ page }) => {
    await page.goto('?lang=en&world=spark');
    await openStage(page, 0, (sel) => page.click(sel));
    await page.keyboard.press('3');
    expect(await page.evaluate(() => rangers.spark.sim!.current)).toBe(2);
    await page.evaluate(() => {
      const { sim, run } = rangers.spark;
      const s = sim as unknown as { x: number; gates: { x: number }[] };
      s.x = s.gates[run!.target.gates.indexOf(run!.target.cards[2]!.gate)]!.x - 10;
    });
    await page.keyboard.press('Space');
    await expect(page.locator('#slot-2')).toBeDisabled();
    await page.waitForTimeout(500);
    await page.keyboard.press('3');
    expect((await look(page))!.sent[2]).not.toBeNull();
    await page.keyboard.press('KeyP');
    await expect(page.locator('#card-title')).toHaveText('Paused');
    await page.keyboard.press('Escape');
    await expect(page.locator('#overlay')).toBeHidden();
  });
});

test.describe('Spark Station on a phone, emulated touch, Spanish', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  test('clears stage 3', async ({ page }) => {
    test.setTimeout((STAGE_SECONDS + 40) * 1000);
    await page.goto('?lang=es&world=spark');
    await openStage(page, 2, (sel) => page.tap(sel));
    const hands = await thumbs(page);
    await clearStage(page, hands, (sel) => page.tap(sel));
    await expect(page.locator('#card')).toContainText('Etapa completada');
  });
});

// Every card on the board, every gate name and every button label, in both languages.
for (const [name, width, height] of [['a laptop', 1366, 650], ['a phone', 360, 740], ['a small phone', 320, 568], ['a phone on its side', 740, 360]] as const) {
  test(`every card and gate fits on ${name}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height });
    for (const lang of ['en', 'es']) for (const [i, stage] of REDOX_STAGES.entries()) {
      await page.goto(`?lang=${lang}&world=spark`);
      await page.click(`#stage-${i}`);
      await ready(page);
      if (i === 0 && lang === 'en') { // the opening scene, once
        await page.click('#go');
        await ready(page);
      }
      await page.click('#go');
      await page.evaluate(() => document.fonts.ready);
      const bad = await page.evaluate(async (id) => {
        type Tray = { gates: string[]; cards: { gate: string }[] };
        const { spark } = rangers as unknown as { spark: { pick(stage: unknown): Tray[]; run: { target: Tray; stage: unknown }; sim: { w: number; gates: { x: number; w: number }[]; pick(i: number): void; placed: (number | null)[] }; beginTarget(): void; updateHud(): void } };
        const out = new Set<string>();
        const box = (n: Element) => n.getBoundingClientRect();
        for (let run = 0; run < 8; run++) for (const tray of spark.pick(spark.run.stage)) {
          Object.defineProperty(spark.run, 'target', { value: tray, configurable: true });
          spark.beginTarget();
          for (let c = 0; c < tray.cards.length; c++) {
            // Every other card is shown sent, because then its button names a gate.
            spark.sim.pick(c);
            spark.sim.placed = tray.cards.map((x, k) => (k === c ? null : tray.gates.indexOf(x.gate)));
            spark.updateHud();
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
            const canvas = box(document.querySelector('#game')!);
            const arena = box(document.querySelector('#arena')!);
            const k = canvas.width / spark.sim.w;
            const board = document.querySelector<HTMLElement>('.sort-board')!;
            const r = box(board);
            const at = `${id} "${board.textContent}"`;
            if (r.left < canvas.left || r.right > canvas.right || r.width > 330 * k) out.add(`${at}: board`);
            if (parseFloat(getComputedStyle(board).fontSize) < 11) out.add(`${at}: board text ${getComputedStyle(board).fontSize}`);
            if (canvas.bottom > arena.bottom + 1 || canvas.top < arena.top - 1) out.add(`${at}: arena cut off`);
            document.querySelectorAll('.gate-sign').forEach((n, g) => {
              const s = box(n);
              const gate = spark.sim.gates[g]!;
              if (s.left < canvas.left + (gate.x - gate.w / 2) * k - 1 || s.right > canvas.left + (gate.x + gate.w / 2) * k + 1) out.add(`gate ${n.textContent}`);
            });
            for (const n of document.querySelectorAll<HTMLElement>('#hud button, #hud button *, #target, #target *, #status')) {
              const s = box(n);
              const home = n.closest('button') ? box(n.closest('button')!) : { left: 0, right: innerWidth };
              const small = n.tagName === 'BUTTON' && (s.width < 44 || s.height < 44);
              if (s.width > 1 && (s.left < home.left - 1 || s.right > home.right + 1 || s.top < 0 || small)) out.add(`${n.className || n.id || n.tagName} "${n.textContent}" ${Math.round(s.width)}x${Math.round(s.height)}`);
            }
          }
        }
        return [...out];
      }, stage.id);
      expect(bad, `${lang} ${stage.id}`).toEqual([]);
    }
  });
}

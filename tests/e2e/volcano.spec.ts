// Plays Energy Volcano in the built game with real key presses and emulated
// touches. The volcano's state is read through the check build's hook; every move
// goes through the browser's own input.

import { expect, test, type Page } from '@playwright/test';
import { ALL_ENERGY, ENERGY_STAGES, type EnergyTray } from '../../src/energy.ts';
import { STAGE_SECONDS, keys, thumbs, type Hands } from './hands.ts';

interface Hook { volcano: { sim: { placed: (number | null)[]; current: number | null } | null; run: { target: EnergyTray; index: number } | null }; mode: string; sorterInput(sim: unknown, tray: unknown): { dir: number; jumpPressed: boolean } }
declare const rangers: Hook;

const look = (page: Page) => page.evaluate(() => {
  const { volcano: { sim, run }, mode } = rangers;
  if (!sim || !run || mode !== 'play') return null;
  const { cards, gates } = run.target;
  const sent = sim.placed.map((g) => (g === null ? null : gates[g]!));
  return { sent, index: run.index, answers: cards.map((c) => c.gate), wrong: cards.findIndex((c, i) => sent[i] !== null && sent[i] !== c.gate), done: cards.every((c, i) => sent[i] === c.gate), ...rangers.sorterInput(sim, run.target) };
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
    if (see?.done) {
      await hands.move(0, false);
      if (!(await look(page))?.done) continue;
      await hands.check();
      await expect(page.locator('#card .sorted li')).toHaveCount(see.answers.length);
      await ready(page);
      await hands.next();
      if (see.index === 4) return;
    } else if (see && see.wrong >= 0) {
      // A late press can send a card to the wrong gate. Bringing it back is free.
      await hands.move(0, false);
      await pick(`#slot-${see.wrong}`);
    } else if (see) await hands.move(see.dir, see.jumpPressed);
    await page.waitForTimeout(8);
  }
  throw new Error('The stage was not cleared in time.');
}

test.describe('Energy Volcano on a laptop, keyboard, English', () => {
  test.use({ viewport: { width: 1366, height: 650 } });
  for (const i of [0, 1, 3]) {
    test(`clears stage ${i + 1} and keeps the result`, async ({ page }) => {
      test.setTimeout((STAGE_SECONDS + 40) * 1000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('?lang=en');
      await page.click('#world-volcano');
      await openStage(page, i, (sel) => page.locator(sel).press('Enter'));
      await clearStage(page, keys(page), (sel) => page.locator(sel).press('Enter'));
      await expect(page.locator('#card')).toContainText('Stage clear');
      await expect(page.locator('#card')).toContainText('5 of 5 right on the first check');
      await page.reload();
      await expect(page.locator('h1')).toHaveText('Reaction Sorter');
      await expect(page.locator(`#stage-${i}`)).toContainText('Best: ');
      const sorted = ENERGY_STAGES[i]!.pools.reduce((a, p) => a + p.size, 0);
      await expect(page.locator('.table')).toContainText(`${sorted} of ${ALL_ENERGY.length} cards sorted`);
      expect(errors).toEqual([]);
    });
  }

  test('asks first, answers on the second miss, and three misses end the stage', async ({ page }) => {
    await page.goto('?lang=en&world=volcano');
    await openStage(page, 0, (sel) => page.click(sel));
    await page.keyboard.press('Enter');
    await expect(page.locator('#overlay')).toBeHidden();
    // Everything goes to the gate he stands at. A tray always needs both.
    for (let i = 0; i < 3; i++) {
      await expect.poll(async () => page.evaluate(() => (rangers.volcano.sim as unknown as { sending: unknown }).sending)).toBeNull();
      await page.keyboard.press('Space');
      await expect.poll(async () => (await look(page))!.sent.filter(Boolean).length).toBe(i + 1);
    }
    for (const left of [2, 1]) {
      await page.keyboard.press('Enter');
      await expect(page.locator('.why')).toContainText(left === 1 ? 'Answer: ' : '?');
      await expect(page.locator('#card')).toContainText('of 3 cards are at the right gate');
      await expect(page.locator('#card')).toContainText(`You have ${left} left`);
      if (left === 2) await expect(page.locator('.why')).not.toContainText('Answer: ');
      await expect(page.locator('#card .sorted')).toHaveCount(left === 1 ? 1 : 0);
      await ready(page);
      await page.keyboard.press('Enter');
      await expect(page.locator('#overlay')).toBeHidden();
    }
    await page.keyboard.press('Enter');
    await expect(page.locator('#card-title')).toHaveText('Out of hearts');
  });
});

test.describe('Energy Volcano on a phone, emulated touch, Spanish', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  test('clears stage 3', async ({ page }) => {
    test.setTimeout((STAGE_SECONDS + 40) * 1000);
    await page.goto('?lang=es&world=volcano');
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
    for (const lang of ['en', 'es']) for (const [i, stage] of ENERGY_STAGES.entries()) {
      await page.goto(`?lang=${lang}&world=volcano`);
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
        const { volcano } = rangers as unknown as { volcano: { run: { target: Tray; stage: { pools: (Tray & { size: number })[] } }; sim: { w: number; gates: { x: number; w: number }[]; pick(i: number): void; placed: (number | null)[] }; beginTarget(): void; updateHud(): void } };
        const out = new Set<string>();
        const box = (n: Element) => n.getBoundingClientRect();
        // Every card there is, not a random draw, so a card that is too long always fails.
        const trays = volcano.run.stage.pools.flatMap(({ gates, size, cards }) => Array.from({ length: Math.ceil(cards.length / size) }, (_, n): Tray => ({ gates, cards: cards.slice(n * size, (n + 1) * size) })));
        for (const tray of trays) {
          Object.defineProperty(volcano.run, 'target', { value: tray, configurable: true });
          volcano.beginTarget();
          for (let c = 0; c < tray.cards.length; c++) {
            // Every other card is shown sent, because then its button names a gate.
            volcano.sim.pick(c);
            volcano.sim.placed = tray.cards.map((x, k) => (k === c ? null : tray.gates.indexOf(x.gate)));
            volcano.updateHud();
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
            const canvas = box(document.querySelector('#game')!);
            const arena = box(document.querySelector('#arena')!);
            const k = canvas.width / volcano.sim.w;
            const board = document.querySelector<HTMLElement>('.sort-board')!;
            const r = box(board);
            const at = `${id} "${board.textContent}"`;
            if (r.left < canvas.left || r.right > canvas.right || r.width > 322 * k) out.add(`${at}: board`);
            if (parseFloat(getComputedStyle(board).fontSize) < 11) out.add(`${at}: board text ${getComputedStyle(board).fontSize}`);
            if (canvas.bottom > arena.bottom + 1 || canvas.top < arena.top - 1) out.add(`${at}: arena cut off`);
            document.querySelectorAll('.gate-sign').forEach((n, g) => {
              const s = box(n);
              const gate = volcano.sim.gates[g]!;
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

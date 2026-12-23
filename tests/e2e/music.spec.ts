import { expect, test, type Page } from '@playwright/test';

const now = (page: Page) => page.evaluate(() => (window as unknown as { rangers?: { music: { now: string | null } } }).rangers?.music.now ?? null);

test('music is off until asked for, has its own switch and follows the game', async ({ page }) => {
  const tracks: string[] = [];
  page.on('request', (r) => {
    const name = /\/(\w+)-[^/]*\.mp3$/.exec(r.url());
    if (name) tracks.push(name[1]!);
  });
  await page.goto('?lang=en');
  await expect(page.locator('#music')).toHaveText('Music: off');
  await page.click('#stage-0');
  await page.waitForTimeout(400);
  await page.click('#back');
  expect(tracks).toEqual([]);

  await page.click('#music');
  await expect(page.locator('#music')).toHaveText('Music: on');
  await expect(page.locator('#sound')).toHaveText('Effects: off');
  await expect.poll(() => now(page)).toBe('map');

  // Into a stage, and off and on again from the pause card.
  await page.click('#stage-0');
  await page.waitForTimeout(400);
  await page.click('#go');
  await expect.poll(() => now(page)).toBe('atom');
  await page.click('#pause');
  await page.waitForTimeout(400);
  await page.click('#pmusic');
  await expect(page.locator('#pmusic')).toHaveText('Music: off');
  expect(await now(page)).toBe(null);
  await page.waitForTimeout(400);
  await page.click('#pmusic');
  await expect.poll(() => now(page)).toBe('atom');
  await page.click('#quit');
  await expect.poll(() => now(page)).toBe('map');

  // M silences everything, and brings back only what was on.
  await page.keyboard.press('m');
  await expect(page.locator('#music')).toHaveText('Music: off');
  expect(await now(page)).toBe(null);
  await page.keyboard.press('m');
  await expect(page.locator('#music')).toHaveText('Music: on');
  await expect(page.locator('#sound')).toHaveText('Effects: off');

  // Another world, and its machine.
  await page.click('#world-mines');
  await page.click('#boss');
  await page.waitForTimeout(400);
  if (await page.locator('#card #go').count()) await page.click('#go');
  await page.waitForTimeout(400);
  if (await page.locator('#card #go').count()) await page.click('#go');
  await expect.poll(() => now(page)).toBe('boss');
  expect([...new Set(tracks)]).toEqual(['map', 'atom', 'boss']);

  // The choice is remembered. After a reload it waits for the first press.
  await page.reload();
  await expect(page.locator('#music')).toHaveText('Music: on');
  await page.click('#world-atom');
  await expect.poll(() => now(page)).toBe('map');
});

test('every track can be decoded, and is longer than its loop', async ({ page }) => {
  await page.goto('?lang=en');
  const bad = await page.evaluate(async () => {
    const { tracks } = (window as unknown as { rangers: { tracks: Record<string, { url: string; loop?: [number, number] }> } }).rangers;
    const ctx = new OfflineAudioContext(2, 1, 44100);
    const out: string[] = [];
    for (const [name, { url, loop }] of Object.entries(tracks)) {
      const { duration } = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
      if (duration < 30 || (loop && (loop[1] > duration || loop[1] - loop[0] < 30))) out.push(name);
    }
    return out;
  });
  expect(bad).toEqual([]);
});

test('a track that was played is kept for offline use, and no other is', async ({ page, context }) => {
  await page.goto('?lang=en');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // from here on the worker answers
  await page.click('#music');
  await expect.poll(() => now(page)).toBe('map');
  const kept = () => page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => r.url)))).flat().filter((u) => u.endsWith('.mp3')).length);
  await expect.poll(kept).toBe(1);
  await context.setOffline(true);
  await page.reload();
  await page.click('#world-atom');
  await expect.poll(() => now(page)).toBe('map');
  // One never heard before is missing, and the game goes on without it.
  await page.click('#stage-0');
  await page.waitForTimeout(400);
  await page.click('#go');
  await expect(page.locator('#play')).toBeVisible();
  expect(await now(page)).toBe(null);
});

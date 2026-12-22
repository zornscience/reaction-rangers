// The build that goes on GitHub Pages, served at the path it has there.

import { expect, test } from '@playwright/test';
import { WORLDS } from '../../src/registry.ts';

const PAGE = 'http://127.0.0.1:4198/reaction-rangers/';

test('test page keeps out of search and says it is a test', async ({ page, request }) => {
  // In the HTML as sent, so a crawler that runs no scripts sees it too.
  expect(await (await request.get(PAGE)).text()).toContain('<meta name="robots" content="noindex" />');
  await page.setViewportSize({ width: 320, height: 568 });
  for (const [lang, words] of [['en', 'Test version.'], ['es', 'Versión de prueba.']] as const) {
    await page.goto(`${PAGE}?lang=${lang}`);
    await expect(page.locator('.test-note')).toContainText(words);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test('test page installs under its own path and every world opens offline', async ({ page, context }) => {
  await page.goto(PAGE);
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(scope).toBe(PAGE);
  const link = (await page.locator('link[rel=manifest]').getAttribute('href'))!;
  const url = new URL(link, PAGE).href;
  const manifest = await (await page.request.get(url)).json();
  expect(manifest.name).toContain('(test)');
  expect([manifest.start_url, manifest.scope, manifest.id].map((p: string) => new URL(p, url).href)).toEqual([PAGE, PAGE, PAGE]);
  await context.setOffline(true);
  for (const world of WORLDS) {
    await page.goto(`${PAGE}?world=${world}`);
    await expect(page.locator(`#world-${world}`)).toHaveAttribute('aria-pressed', 'true');
    await page.click('#stage-0');
    await expect(page.locator('#card-title')).toBeVisible();
    expect(await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => (r as PerformanceResourceTiming).responseStatus >= 400).length)).toBe(0);
  }
});

test('the ordinary build carries no test label', async ({ page }) => {
  await page.goto('');
  await expect(page.locator('#stage-0')).toBeVisible();
  await expect(page.locator('.test-note')).toHaveCount(0);
});

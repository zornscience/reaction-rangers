import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { GAME_TITLE, TEST_PAGE_MODE } from './src/config.ts';

/**
 * Makes the built game an installable app that works offline: a manifest, and a
 * service worker holding every file of this build except the music, which it keeps once played.
 */
function installable(name: string): Plugin {
  return {
    name: 'installable',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const icon = (size: number, purpose: string) => ({ src: `./icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose });
      const manifest = JSON.stringify({
        id: './', start_url: './', scope: './', name, short_name: name,
        display: 'standalone', background_color: '#15123a', theme_color: '#15123a', categories: ['education', 'games'],
        icons: [icon(192, 'any'), icon(512, 'any'), icon(512, 'maskable')],
      });
      this.emitFile({ type: 'asset', fileName: 'app.webmanifest', source: manifest });

      const hash = createHash('sha256').update(manifest);
      for (const file of Object.values(bundle)) hash.update(file.type === 'chunk' ? file.code : file.source);
      const extra = readdirSync('public');
      for (const name of extra) hash.update(readFileSync(`public/${name}`));
      const files = ['./', ...new Set([...Object.keys(bundle).filter((f) => f !== 'index.html' && !f.endsWith('.mp3')), 'app.webmanifest', ...extra].map((f) => `./${f}`))];
      const worker = readFileSync('src/sw.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__FILES__', JSON.stringify(files));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker });
    },
  };
}

// base './' keeps every asset URL relative, so the built folder works from any
// nested path with no server rewrites.
export default defineConfig(({ mode }) => ({
  base: './',
  // The test page installs under its own name, so its icon is not mistaken for the final game's.
  plugins: [installable(mode === TEST_PAGE_MODE ? `${GAME_TITLE} (test)` : GAME_TITLE)],
  build: { target: 'es2020', outDir: 'dist', emptyOutDir: true },
  // Some tests go through every possible answer, which takes a while on a busy machine.
  test: { environment: 'node', testTimeout: 30_000, include: ['tests/*.test.ts'] },
}));

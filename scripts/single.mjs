#!/usr/bin/env node
// The whole game as one HTML file, for trying it without a server or a website.
//
//   node scripts/single.mjs out.html

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { build } from 'vite';

const out = resolve(process.argv[2] ?? 'dist-single.html');
const { output } = await build({ mode: 'single', logLevel: 'warn', build: { write: false, assetsInlineLimit: () => true } });
const text = (test) => output.filter((f) => test(f.fileName)).map((f) => ('code' in f ? f.code : f.source)).join('\n');
const data = async (path) => `data:image/png;base64,${(await readFile(path)).toString('base64')}`;
const logo = await data('public/logo.png');

const html = text((n) => n.endsWith('.html'))
  .replace(/\s*<link rel="(manifest|apple-touch-icon|stylesheet)"[^>]*>/g, '')
  .replace(/\s*<script type="module"[^>]*><\/script>/, '')
  .replace('./logo.png', logo)
  .replace('</head>', () => `<style>${text((n) => n.endsWith('.css'))}</style>\n  </head>`)
  .replace('</body>', () => `<script type="module">${text((n) => n.endsWith('.js') && n !== 'sw.js').replaceAll('./logo.png', logo).replaceAll('</script', '<\\/script')}</script>\n  </body>`);
await mkdir(dirname(out), { recursive: true });
await writeFile(out, html);
console.log(`${out}: ${Math.round(html.length / 1024)} kB`);

// Illustrated distant scenery. All worlds keep their original interactive foregrounds,
// floor heights, educational overlays and progress effects. A failed image load falls
// back to the original procedural scenery. Assets are local and included in offline builds.
import atom from './assets/atom-scenery.webp';
import heights from './assets/heights-scenery.webp';
import harbor from './assets/harbor-scenery.webp';
import ridge from './assets/ridge-scenery.webp';
import forest from './assets/forest-scenery.webp';
import spark from './assets/spark-scenery.webp';
import mines from './assets/mines-scenery.webp';
import solutions from './assets/solutions-scenery.webp';
import volcano from './assets/volcano-scenery.webp';
import type { WorldId } from './registry.ts';
import { FLOOR } from './sim.ts';

const urls = { atom, heights, harbor, ridge, forest, spark, mines, solutions, volcano };
const images = new Map<WorldId, HTMLImageElement>();
export function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}
export async function loadScenery(): Promise<void> {
  await Promise.all((Object.keys(urls) as WorldId[]).map(async (id) => {
    const image = await loadImage(urls[id]);
    if (image) images.set(id, image);
  }));
}

/** Cover the arena without deforming the pixel-art panorama; modest camera drift
 * and a dark veil keep the foreground and readable chemistry symbols dominant. */
export function drawScenery(ctx: CanvasRenderingContext2D, id: WorldId, w: number, h: number, lean: number, dark = 0.2): boolean {
  const image = images.get(id);
  if (!image) return false;
  const floor = h - FLOOR;
  if (floor <= 0) return false;
  const scale = Math.max((w + 10) / image.width, floor / image.height);
  const width = Math.ceil(image.width * scale), height = Math.ceil(image.height * scale);
  const x = Math.round((w - width) / 2 - lean * 8), y = Math.round((floor - height) * 0.42);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.beginPath();
  ctx.rect(0, 0, w, floor);
  ctx.clip();
  ctx.drawImage(image, x, y, width, height);
  // Darken the distant art, not the gameplay sprite or educational object.
  ctx.fillStyle = `rgba(8,12,29,${dark})`;
  ctx.fillRect(0, 0, w, floor);
  ctx.restore();
  return true;
}

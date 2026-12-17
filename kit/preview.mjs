// Stills straight from a composition (no encode): node kit/preview.mjs <project-dir> <out-dir> 1.5 4 9 ...
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [projectDir, outDir, ...times] = process.argv.slice(2);
if (!projectDir || !outDir || !times.length) throw new Error('Usage: node kit/preview.mjs <project-dir> <out-dir> <seconds...>');
await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(pathToFileURL(resolve(projectDir, 'index.html')).href);
  const { width, height } = await page.evaluate(() => window.teaser);
  await page.setViewportSize({ width, height });
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); });
  for (const t of times) {
    await page.evaluate((t) => window.teaser.renderAt(t), +t);
    await page.screenshot({ path: resolve(outDir, `still-${t}.png`) });
  }
  console.log(`Wrote ${times.length} stills to ${outDir}`);
} finally {
  await browser.close();
}
